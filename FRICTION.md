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

## Verifying status deliveries

The [verification example](https://docs.recall.ai/docs/authenticating-requests-from-recallai)
signs the timestamp but does not check its age. This sample accepts up to five
minutes of clock skew in either direction and ignores repeated delivery IDs
until the server restarts. The five-minute window is a choice for this demo.

The [status event table](https://docs.recall.ai/docs/bot-status-change-events)
uses shorthand such as `data.sub_code`. The JSON schema on the same page places
the value at `data.data.sub_code` and the bot ID at `data.bot.id`.

## Live speech and storage

The [real-time transcription example](https://docs.recall.ai/docs/bot-real-time-transcription)
configures live delivery without specifying media retention. The
[zero data retention guide](https://docs.recall.ai/docs/zero-data-retention)
explains that omitting retention can leave media stored indefinitely. Set
`recording_config.retention` to `null` for live processing without media
storage. Setting the entire `recording_config` to `null` would also disable
transcription.

## Explaining why a bot left

Recall’s [sub-code reference](https://docs.recall.ai/docs/sub-codes) explains
call endings but has no recommended-action column for them. For example,
`timeout_exceeded_everyone_left` can describe a normal end to a meeting. The
sample suggests reviewing the transcript once processing finishes.

The fatal table also leaves the action blank for `meeting_link_invalid`,
`meeting_password_incorrect` and `meeting_not_started`. The invite and
start-time checks in the timeline are suggestions from this sample. For an
unrecognized code the page shows the exact value and links to the reference.
