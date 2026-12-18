/**
 * The create route opens a session. Status webhooks add events and the browser
 * stream reads them. A restart clears the sessions and delivery IDs together.
 */

// Keep the fields the timeline needs. https://docs.recall.ai/docs/bot-status-change-events
export type BotStatus = {
  code: string;
  sub_code: string | null;
  time: string;
};

type Session = {
  meetingUrl: string;
  statuses: BotStatus[];
  listeners: Set<(status: BotStatus) => void>;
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
  sessions.set(botId, { meetingUrl, statuses: [], listeners: new Set() });
}
