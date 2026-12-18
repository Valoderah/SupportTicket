# Recall.ai integration notes

## Joining a meeting without recording

[Create Bot](https://docs.recall.ai/reference/bot_create) lists
`recording_config` as nullable but leaves the effect of sending `null`
unclear. [Recording control](https://docs.recall.ai/docs/recording-control)
explains that this lets the bot join without capturing meeting data. For a
join check, look for the bot in the participant list. No transcript will arrive.

## Two details to check before enabling webhooks

- The [verification guide](https://docs.recall.ai/docs/authenticating-requests-from-recallai)
  describes one workspace secret, with an exception for accounts created before
  December 15, 2025. Their dashboard events use an endpoint secret and
  `svix-*` headers. Their real-time events still use the workspace secret
  and `webhook-*` headers.
- The [quickstart](https://docs.recall.ai/docs/quickstart) uses the default
  streaming settings for its recording example. [Create Bot](https://docs.recall.ai/reference/bot_create)
  warns that the default can delay transcripts by 3–10 minutes. For live English
  text, choose `prioritize_low_latency` with language code `en` and configure
  a [real-time endpoint](https://docs.recall.ai/docs/bot-real-time-transcription).
