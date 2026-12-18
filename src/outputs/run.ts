/**
 * The done webhook and local regenerate route share this workflow. The
 * generator owns the output format. This module owns scheduling and delivery.
 */
import OpenAI from "openai";
import { config } from "../config.js";
import { broadcast, sessions, type Session, type TranscriptLine } from "../store.js";
import { createGenerator, InvalidTicket } from "./ticket.js";

// Leave retries to the user and keep SDK request and response contents out of logs.
const client = new OpenAI({ apiKey: config.openaiApiKey, maxRetries: 0, logLevel: "off" });
const generator = createGenerator(client, config.openaiModel);

/**
 * Schedule a single generation after acknowledging a webhook or local request.
 * @param botId Session to use.
 * @param regenerate True only for an explicit request from the local browser.
 * @returns False if the session is missing, still active, busy or already handled.
 * @throws No expected errors. The background task reports failures on the stream.
 */
export function queueTicket(botId: string, regenerate = false): boolean {
  // Reserve the first job synchronously, even when two distinct done events arrive.
  const session = sessions.get(botId);
  if (!session || session.ticketState === "generating") return false;
  const hasAttempt = session.ticketState !== undefined;
  if (regenerate !== hasAttempt) return false;
  broadcast(session, { type: "ticket", data: { state: "generating" } });
  setImmediate(generate, session);
  return true;
}

/**
 * Produce the output on the next event-loop turn, outside webhook processing.
 * @param session Completed call with final lines and subscribers.
 * @returns Resolves after publishing a result, empty state or safe error.
 * @throws No expected errors. Provider details are never sent to the browser.
 */
async function generate(session: Session): Promise<void> {
  // Network arrival order can differ from speaking order. Sort a separate list
  // so the browser's replay cursor still points into the original history.
  const lines: TranscriptLine[] = [];
  for (const event of session.events) {
    if (event.type === "transcript") lines.push(event.data);
  }
  if (!lines.length) {
    broadcast(session, { type: "ticket", data: { state: "empty", message: "No speech captured." } });
    return;
  }

  // Expose only our own validation message. SDK errors may echo private text.
  try {
    const output = await generator.generate(lines.sort(byTime));
    broadcast(session, { type: "ticket", data: { state: "ready", ...output } });
  } catch (error) {
    const message = error instanceof InvalidTicket ? error.message
      : "Ticket generation failed. Check OpenAI access and regenerate.";
    broadcast(session, { type: "ticket", data: { state: "error", message } });
  }
}

/**
 * Order two lines by recording offset before generating a ticket.
 * @param a First line to compare.
 * @param b Second line to compare.
 * @returns Signed difference in seconds. Ties preserve arrival order.
 * @throws No expected errors.
 */
function byTime(a: TranscriptLine, b: TranscriptLine): number {
  return a.seconds - b.seconds;
}
