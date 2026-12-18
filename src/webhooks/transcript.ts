/**
 * The real-time webhook route sends verified utterances here. Reduce each one
 * to the speaker, elapsed time and text the browser and future ticket need.
 */
import type { Request, Response } from "express";
import { publish, type TranscriptLine } from "../store.js";

// Only the fields we read from https://docs.recall.ai/docs/bot-real-time-transcription
type Payload = {
  event?: unknown;
  data?: {
    bot?: { id?: unknown };
    data?: { participant?: { name?: unknown }; words?: unknown };
  };
};

/**
 * Extract one final utterance when a real-time delivery arrives.
 * https://docs.recall.ai/docs/bot-real-time-transcription
 * @param payload Parsed JSON from the signed request.
 * @returns The bot ID and line, or null for malformed or non-final events.
 * @throws No expected errors. Missing fields are checked before use.
 */
export function parseTranscript(payload: Payload | null): { botId: string; line: TranscriptLine } | null {
  // Partial hypotheses can change. Only final utterances belong in the history.
  const botId = payload?.data?.bot?.id;
  const details = payload?.data?.data;
  const words = details?.words;
  if (payload?.event !== "transcript.data" || typeof botId !== "string" || !botId ||
      !Array.isArray(words) || !words.length) return null;

  // The first word marks the start of the utterance in seconds since recording.
  // Final results can still have a null end timestamp, which we do not need.
  const seconds = words[0]?.start_timestamp?.relative;
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  const parts: string[] = [];
  for (const word of words) {
    if (typeof word?.text !== "string") return null;
    parts.push(word.text.trim());
  }

  // Meeting platforms may omit the display name. Avoid exposing email addresses
  // or other participant metadata as a fallback.
  const text = parts.join(" ").trim();
  if (!text) return null;
  const name = details?.participant?.name;
  const speaker = typeof name === "string" && name.trim() ? name.trim() : "Unknown speaker";
  return { botId, line: { speaker, text, seconds } };
}

/**
 * Publish finalized speech after the shared guard verifies a transcript webhook.
 * https://docs.recall.ai/docs/bot-real-time-transcription
 * @param req Verified JSON from the endpoint configured during bot creation.
 * @param res Acknowledges unrequested events or accepted lines with 200.
 * @returns Nothing. A malformed final payload receives 400.
 * @throws No expected errors. No network calls are made here.
 */
export function handleTranscript(req: Request, res: Response): void {
  // Acknowledge other event types without adding partial text to the session.
  if (typeof req.body?.event === "string" && req.body.event !== "transcript.data") {
    res.sendStatus(200);
    return;
  }

  // Keep the browser and replay history in sync with a single publication.
  const parsed = parseTranscript(req.body);
  if (!parsed) {
    res.sendStatus(400);
    return;
  }
  publish(res.locals.deliveryId, parsed.botId, { type: "transcript", data: parsed.line });
  res.sendStatus(200);
}
