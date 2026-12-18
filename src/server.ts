/**
 * npm start runs the local form and status stream here. A separate listener
 * receives signed webhooks so a public tunnel never exposes bot creation.
 */
import { once } from "node:events";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { queueTicket } from "./outputs/run.js";
import { createBot, RecallError } from "./recall/client.js";
import { sessions, startSession, type SessionEvent } from "./store.js";
import { verifyDelivery } from "./webhooks/delivery.js";
import { handleStatus } from "./webhooks/status.js";
import { handleTranscript } from "./webhooks/transcript.js";

// Keep signed bytes away from express.json() on the browser-facing app.
// https://docs.recall.ai/docs/authenticating-requests-from-recallai
const webhooks = express();
const signed = [express.raw({ type: "*/*" }), verifyDelivery];
webhooks.post("/webhooks/recall/status", signed, handleStatus);
webhooks.post("/webhooks/recall/transcript", signed, handleTranscript);

const app = express();
app.use(express.static("public"));
app.use(express.json({ limit: "8kb" }));

/**
 * Handle one click on Send bot after Express parses the JSON body.
 * @param req The browser request containing a meeting URL and recording acknowledgement.
 * @param res Sends the bot ID or a short error to the form.
 * @returns Resolves once the HTTP response is sent.
 * @throws No expected errors. Invalid input returns 400 and upstream failures return 502.
 */
async function sendBot(req: Request, res: Response): Promise<void> {
  // Validate the scheme here and let Recall handle meeting-specific URL formats.
  // Preserve the original link because the query string can contain a passcode.
  const link = req.body?.meetingUrl;
  if (typeof link !== "string" || !URL.canParse(link) || new URL(link).protocol !== "https:") {
    res.status(400).json({ error: "Enter a complete HTTPS meeting link." });
    return;
  }

  // Older tabs still advertise a non-recording bot. Require the new form's
  // acknowledgement before sending a bot that captures speech.
  if (req.body.recordingAcknowledged !== true) {
    res.status(400).json({ error: "Reload the page and confirm recording before sending a bot." });
    return;
  }

  // The client supplies safe messages for HTTP errors. Hide unexpected network
  // and parsing details because they may include parts of the request or response.
  try {
    const botId = await createBot(link.trim());
    startSession(botId, link.trim());
    res.status(201).json({ botId });
  } catch (error) {
    const message = error instanceof RecallError
      ? error.message
      : "Could not confirm bot creation. Check the Recall dashboard before retrying.";
    res.status(502).json({ error: message });
  }
}

/**
 * Replay a bot's history and stream statuses, speech and tickets when EventSource connects.
 * @param req Includes the bot ID and, on reconnect, the last event ID seen.
 * @param res Long-lived response for one browser tab.
 * @returns Nothing. The connection stays open until the browser disconnects.
 * @throws No expected errors. An unknown session receives a 404.
 */
function streamEvents(req: Request<{ id: string }>, res: Response): void {
  const session = sessions.get(req.params.id);
  if (!session) {
    res.sendStatus(404);
    return;
  }

  // Flush immediately, even if the first webhook has yet to arrive.
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
  });
  res.flushHeaders();

  // Event IDs count the delivered entries so reconnects skip previously seen rows.
  const last = Number(req.get("Last-Event-ID"));
  let count = Number.isInteger(last) && last > 0 && last <= session.events.length ? last : 0;

  /**
   * Write one named event during replay or on arrival from either webhook.
   * @param event A status, transcript line or ticket update. Meeting links stay in memory.
   * @returns Nothing.
   * @throws No expected errors while the response is open.
   */
  function send(event: SessionEvent): void {
    res.write(`id: ${++count}\nevent: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
  }

  /**
   * Release the subscription when a tab closes or switches to another bot.
   * @returns Nothing.
   * @throws No expected errors.
   */
  function disconnect(): void {
    session?.listeners.delete(send);
  }

  // Replay and subscribe synchronously so no event can slip between them.
  for (const event of session.events.slice(count)) send(event);
  session.listeners.add(send);
  res.once("close", disconnect);
}

/**
 * Queue another ticket when the user clicks Regenerate on a completed call.
 * @param req Local request containing the bot ID.
 * @param res Returns 202 for accepted jobs, 404 for missing sessions or 409 if unavailable.
 * @returns Nothing. The existing event stream carries the result.
 * @throws No expected errors.
 */
function regenerateTicket(req: Request<{ id: string }>, res: Response): void {
  const { id } = req.params;
  if (!sessions.has(id)) {
    res.sendStatus(404);
    return;
  }
  res.sendStatus(queueTicket(id, true) ? 202 : 409);
}

// Both listeners bind to loopback. Forward only the webhook port to Recall.
app.post("/api/bots", sendBot);
app.get("/api/bots/:id/events", streamEvents);
app.post("/api/bots/:id/ticket", regenerateTicket);
const server = app.listen(config.port, "127.0.0.1");
const receiver = webhooks.listen(config.webhookPort, "127.0.0.1");
await Promise.all([once(server, "listening"), once(receiver, "listening")]);
console.log(`Open http://127.0.0.1:${config.port}`);
console.log(`Forward the webhook tunnel to http://127.0.0.1:${config.webhookPort}`);
