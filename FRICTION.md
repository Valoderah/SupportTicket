# Recall.ai integration notes

- **Joining without recording.** [Create Bot](https://docs.recall.ai/reference/bot_create)
  lists `recording_config` as nullable. Clarify that null joins without recording
  or transcript events, as [Recording control](https://docs.recall.ai/docs/recording-control) does.
- **Legacy signing.** The [verification guide](https://docs.recall.ai/docs/authenticating-requests-from-recallai)
  distinguishes accounts created before December 15, 2025. Show a setup
  checklist pairing the dashboard endpoint secret with `svix-*` headers
  and the workspace secret with real-time `webhook-*` headers.
- **Transcript latency.** The [quickstart](https://docs.recall.ai/docs/quickstart)
  uses default settings. Include a live English example with
  `prioritize_low_latency` and `en`, pointing to the
  [real-time endpoint guide](https://docs.recall.ai/docs/bot-real-time-transcription)
  and the latency explanation in [Create Bot](https://docs.recall.ai/reference/bot_create).
- **Replay protection.** The [verification example](https://docs.recall.ai/docs/authenticating-requests-from-recallai)
  signs the timestamp. Add a freshness check and delivery ID deduplication
  example. This sample chooses a five-minute clock window.
- **Payload paths.** The [status table](https://docs.recall.ai/docs/bot-status-change-events)
  uses shorthand such as `data.sub_code`; the JSON schema has
  `data.data.sub_code` and `data.bot.id`. Use consistent full paths.
- **Media retention.** The [real-time example](https://docs.recall.ai/docs/bot-real-time-transcription)
  leaves retention unspecified. Link to [zero data retention](https://docs.recall.ai/docs/zero-data-retention)
  and show `recording_config.retention: null` when streaming without media storage.
- **Sub-code advice.** The [sub-code reference](https://docs.recall.ai/docs/sub-codes)
  gives no action column for call-ended codes, and several fatal codes have
  empty actions. Add practical steps such as checking the invitation or
  waiting for the host to start, and label normal departures accordingly.
