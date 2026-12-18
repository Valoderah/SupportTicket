/**
 * npm start runs the local form and status stream here. A separate listener
 * receives signed webhooks so a public tunnel never exposes bot creation.
 */
import { once } from "node:events";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { createBot, RecallError } from "./recall/client.js";
import { sessions, startSession, type BotStatus } from "./store.js";
import { handleStatus } from "./webhooks/status.js";

// Keep signed bytes away from express.json() on the browser-facing app.
// https://docs.recall.ai/docs/authenticating-requests-from-recallai
const webhooks = express();
webhooks.post("/webhooks/recall/status", express.raw({ type: "*/*" }), handleStatus);

const app = express();
app.use(express.static("public"));
app.use(express.json({ limit: "8kb" }));

/**
 * Handle one click on Send bot after Express parses the JSON body.
 * @param req The browser request containing a meeting URL.
 * @param res Sends the bot ID or a short error to the form.
 * @returns Resolves once the HTTP response is sent.
 * @throws No expected errors. Invalid links return 400 and upstream failures return 502.
 */
async function sendBot(req: Request, res: Response): Promise<void> {
  // Validate the scheme here and let Recall handle meeting-specific URL formats.
  // Preserve the original link because the query string can contain a passcode.
  const link = req.body?.meetingUrl;
  if (typeof link !== "string" || !URL.canParse(link) || new URL(link).protocol !== "https:") {
    res.status(400).json({ error: "Enter a complete HTTPS meeting link." });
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
 * Replay a bot's history and stream new statuses when EventSource connects.
 * @param req Includes the bot ID and, on reconnect, the last event ID seen.
 * @param res Long-lived response for one browser tab.
 * @returns Nothing. The connection stays open until the browser disconnects.
 * @throws No expected errors. An unknown session receives a 404.
 */
function streamStatuses(req: Request<{ id: string }>, res: Response): void {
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
  let count = Number.isInteger(last) && last > 0 && last <= session.statuses.length ? last : 0;

  /**
   * Write one event during replay or when the webhook handler receives a status.
   * @param status Public timeline fields only. Meeting links stay in memory.
   * @returns Nothing.
   * @throws No expected errors while the response is open.
   */
  function send(status: BotStatus): void {
    res.write(`id: ${++count}\ndata: ${JSON.stringify(status)}\n\n`);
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
  for (const status of session.statuses.slice(count)) send(status);
  session.listeners.add(send);
  res.once("close", disconnect);
}

// Both listeners bind to loopback. Forward only the webhook port to Recall.
app.post("/api/bots", sendBot);
app.get("/api/bots/:id/events", streamStatuses);
const server = app.listen(config.port, "127.0.0.1");
const receiver = webhooks.listen(config.webhookPort, "127.0.0.1");
await Promise.all([once(server, "listening"), once(receiver, "listening")]);
console.log(`Open http://127.0.0.1:${config.port}`);
console.log(`Forward the webhook tunnel to http://127.0.0.1:${config.webhookPort}`);
