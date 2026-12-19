/**
 * The status handler looks up a short explanation for the browser timeline.
 * Keep the original code alongside the hint so users can look it up in Recall.
 */
export type StatusHint = { reason: string; nextStep: string };

// Fatal join failures. Where Recall gives no action, suggest a check the host
// or caller can make. https://docs.recall.ai/docs/sub-codes
const hints = new Map<string, StatusHint>([
  ["meeting_not_found", {
    reason: "The bot could not find the meeting.",
    nextStep: "Open the invite link in your browser to check that the meeting still exists.",
  }],
  ["meeting_link_invalid", {
    reason: "The link is invalid or the meeting no longer exists.",
    nextStep: "Copy the full join link from the latest invitation.",
  }],
  ["meeting_password_incorrect", {
    reason: "The meeting rejected the bot’s passcode.",
    nextStep: "Ask the host for a fresh invitation with the current passcode in the link.",
  }],
  ["meeting_not_accessible", {
    reason: "The meeting’s access settings blocked the bot.",
    nextStep: "Ask the organizer to check whether the meeting allows external participants.",
  }],
  ["meeting_requires_sign_in", {
    reason: "The meeting only admits signed-in participants.",
    nextStep: "Check whether the bot can sign in with an account the host allows.",
  }],
  ["failed_to_launch_in_time", {
    reason: "Recall could not launch the bot in time.",
    nextStep: "If the call is still running, send a new bot.",
  }],

  // A bot may also leave normally or reach a waiting-room timeout.
  // https://docs.recall.ai/docs/sub-codes
  ["meeting_not_started", {
    reason: "The meeting had not started when the bot tried to join.",
    nextStep: "Wait for the host to start the call, then send the bot again.",
  }],
  ["timeout_exceeded_waiting_room", {
    reason: "The bot timed out while waiting for admission.",
    nextStep: "Send the bot again when the host is ready to admit it.",
  }],
  ["timeout_exceeded_noone_joined", {
    reason: "Nobody joined the bot before its waiting time ran out.",
    nextStep: "Check the meeting time and link, then send the bot when participants are present.",
  }],
  ["bot_kicked_from_call", {
    reason: "The host removed the bot from the meeting.",
    nextStep: "Confirm the host wants the bot to return before sending it again.",
  }],
  ["timeout_exceeded_everyone_left", {
    reason: "The bot left after everyone else disconnected.",
    nextStep: "Review the transcript and ticket when processing finishes.",
  }],
  ["call_ended_by_host", {
    reason: "The host ended the meeting.",
    nextStep: "Review the transcript and ticket when processing finishes.",
  }],
]);

/**
 * Look up guidance when a signed status arrives, including unfamiliar codes.
 * @param code Optional sub-code from the bot status payload.
 * @returns Guidance or null. The timeline uses the raw code for unknown values.
 * @throws No expected errors. New codes do not require a deployment.
 */
export function explainSubCode(code: string | null): StatusHint | null {
  return code ? hints.get(code) ?? null : null;
}
