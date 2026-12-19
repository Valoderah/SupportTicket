# Things worth knowing before you build on this

- **Webhook routes.** Configure bot status events in the dashboard and
  subscribe to transcript events in the bot creation request. Use the two
  separate routes described in [Bot Webhooks](https://docs.recall.ai/docs/bot-status-change-events)
  and [real-time transcription](https://docs.recall.ai/docs/bot-real-time-transcription).
- **Signature headers.** Create a workspace verification secret before
  expecting signed workspace deliveries. See the
  [verification guide](https://docs.recall.ai/docs/authenticating-requests-from-recallai).
- **Signing secrets.** Use the workspace secret with `webhook-*` headers.
  Legacy dashboard deliveries may use a separate endpoint secret and
  `svix-*` headers. If your workspace uses both secrets, adapt the verifier
  for each route. See the [verification guide](https://docs.recall.ai/docs/authenticating-requests-from-recallai).
- **Live transcripts.** Use Recall streaming with `prioritize_low_latency`
  and language `en` for this sample. See
  [real-time transcription](https://docs.recall.ai/docs/bot-real-time-transcription).
- **Recording and retention.** Set `recording_config: null` to join without
  recording or transcripts. For live delivery with zero media retention,
  supply a recording configuration with `retention: null`.
  See [recording control](https://docs.recall.ai/docs/recording-control) and
  [zero data retention](https://docs.recall.ai/docs/zero-data-retention).
- **Local tunnel.** Forward to port 3001, the webhook listener. If the public
  URL changes, update the dashboard status endpoint and `PUBLIC_WEBHOOK_URL`,
  restart the server and create a new bot. See
  [local webhook development](https://docs.recall.ai/docs/local-webhook-development).
