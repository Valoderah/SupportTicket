/**
 * The Express route calls this module to send a meeting bot. Keep credentials,
 * Recall field names and HTTP details here, away from the browser.
 */
import { config } from "../config.js";

/** Only these client-authored messages can be shown in the meeting form. */
export class RecallError extends Error {}

/**
 * Request an immediate join when the user submits the meeting form.
 * @param meetingUrl Full meeting link, including any embedded passcode.
 * @returns The bot ID. Admission still depends on the meeting host.
 * @throws If the request fails, times out or returns no usable ID.
 */
export async function createBot(meetingUrl: string): Promise<string> {
  // Omit join_at for an immediate join. Never repeat a timed-out POST because
  // the first request may already have created a bot. https://docs.recall.ai/reference/bot_create
  const response = await fetch(`${config.recallBaseUrl}/bot/`, {
    method: "POST",
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: config.recallApiKey, // https://docs.recall.ai/reference/authentication
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      meeting_url: meetingUrl,
      bot_name: "Support Ticket Bot",
      // Stream finalized English utterances to the app. Dashboard status events
      // use a separate route. https://docs.recall.ai/docs/bot-real-time-transcription
      recording_config: {
        retention: null, // Stream without storing media. https://docs.recall.ai/docs/zero-data-retention
        transcript: {
          provider: {
            recallai_streaming: { mode: "prioritize_low_latency", language_code: "en" },
          },
          diarization: { use_separate_streams_when_available: true },
        },
        realtime_endpoints: [{
          type: "webhook",
          url: `${config.publicWebhookUrl}/webhooks/recall/transcript`,
          events: ["transcript.data"],
        }],
      },
    }),
  });

  // An upstream error body could echo a private meeting link. Expose only the
  // HTTP status and an actionable hint. https://docs.recall.ai/reference/authentication
  if (!response.ok) {
    const hint = response.status === 401
      ? "Check the API key and workspace region."
      : "Check the meeting link and the Recall dashboard.";
    throw new RecallError(`Recall returned HTTP ${response.status}. ${hint}`);
  }

  // Return only the ID from the created bot. https://docs.recall.ai/reference/bot_create
  const bot = await response.json();
  if (typeof bot?.id !== "string" || !bot.id) {
    throw new RecallError("Recall returned no bot ID. Check the dashboard before retrying.");
  }
  return bot.id;
}
