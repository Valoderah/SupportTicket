/**
 * The create route opens a session. Both webhook routes add events and the browser
 * stream reads them. A restart clears the sessions and delivery IDs together.
 */

import type { StatusHint } from "./recall/subCodes.js";

// Keep the fields the timeline needs. https://docs.recall.ai/docs/bot-status-change-events
export type BotStatus = {
  code: string;
  sub_code: string | null;
  hint: StatusHint | null;
  time: string;
};

// One history keeps the browser's reconnect cursor valid across all event types.
export type TranscriptLine = { speaker: string; text: string; seconds: number };
type TicketUpdate =
  | { state: "generating" }
  | { state: "empty" | "error"; message: string }
  | { state: "ready"; result: unknown; markdown: string };
export type SessionEvent =
  | { type: "status"; data: BotStatus }
  | { type: "transcript"; data: TranscriptLine }
  | { type: "ticket"; data: TicketUpdate };

export type Session = {
  meetingUrl: string;
  events: SessionEvent[];
  listeners: Set<(event: SessionEvent) => void>;
  ticketState?: TicketUpdate["state"];
};

export const sessions = new Map<string, Session>();
export const handledIds = new Set<string>();

/**
 * Start a history immediately after Recall accepts the create request.
 * @param botId ID returned by the create route's Recall client.
 * @param meetingUrl Private link retained only on the server.
 * @returns Nothing. The session is available to subsequent requests.
 * @throws No expected errors.
 */
export function startSession(botId: string, meetingUrl: string): void {
  sessions.set(botId, { meetingUrl, events: [], listeners: new Set() });
}

/**
 * Save and broadcast a validated webhook before the handler acknowledges it.
 * @param deliveryId Verified ID to remember for retries.
 * @param botId Target session from the signed payload.
 * @param event Status or final transcript line, in delivery order.
 * @returns Nothing. Events for unrelated bots are ignored.
 * @throws No expected errors. Listeners only enqueue local stream writes.
 */
export function publish(deliveryId: string, botId: string, event: SessionEvent): void {
  // Dashboard subscriptions may include bots created outside this app.
  handledIds.add(deliveryId);
  const session = sessions.get(botId);
  if (!session) {
    console.info("Ignoring event for unknown bot", JSON.stringify(botId));
    return;
  }

  // Only status codes belong in logs. Speech and generated tickets stay private.
  if (event.type === "status") console.info("Bot status", JSON.stringify(event.data.code));
  broadcast(session, event);
}

/**
 * Append a webhook or ticket event at the same position for all listeners.
 * @param session The current bot's history and subscribers.
 * @param event The new update to replay on future connections.
 * @returns Nothing.
 * @throws No expected errors. Called on delivery and during ticket generation.
 */
export function broadcast(session: Session, event: SessionEvent): void {
  if (event.type === "ticket") session.ticketState = event.data.state;
  session.events.push(event);
  for (const notify of session.listeners) notify(event);
}
