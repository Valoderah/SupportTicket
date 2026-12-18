# Support call to ticket

This sample shows how to invite a Recall.ai bot to a support call and display
its progress and live English transcript in a browser. Each completed utterance
appears with the speaker's name and the elapsed time since recording started.
**Recording is on.** Use a test call where everyone agrees to recording and
transcription.

## Run the live transcript

Use Node.js 20.12 or newer and a Recall workspace. The dashboard links below
are for US West. If you use another region, use its dashboard and credentials.

1. Run `npm ci` from the repository root. If you don't have a local `.env`,
   copy [the example](.env.example) to `.env`.
2. In [API Keys & Secrets](https://us-west-2.recall.ai/dashboard/developers/api-keys),
   get an API key and choose **Create Workspace Secret** if you need a signing
   secret. Set `RECALL_API_KEY` and `RECALL_WEBHOOK_SECRET` respectively.
   Keep the full `whsec_` prefix. The sample expects a workspace that uses
   [one signing secret for both routes](https://docs.recall.ai/docs/authenticating-requests-from-recallai).
3. Run `ngrok http 3001` in an authenticated terminal. Set `PUBLIC_WEBHOOK_URL`
   in `.env` to the HTTPS forwarding address without a path. In another terminal
   run `npm start`. Keep both processes running.
4. In [Webhooks](https://us-west-2.recall.ai/dashboard/webhooks/), select
   **Add Endpoint**. Append `/webhooks/recall/status` to the tunnel's HTTPS
   forwarding address. Subscribe to the [bot status events](https://docs.recall.ai/docs/bot-status-change-events),
   including `bot.joining_call`, `bot.in_waiting_room`, `bot.in_call_not_recording`,
   `bot.recording_permission_allowed`, `bot.recording_permission_denied`,
   `bot.in_call_recording`, `bot.call_ended`, `bot.done` and `bot.fatal`.
   Save the endpoint. The [bot request](src/recall/client.ts) subscribes to
   `transcript.data` separately at `/webhooks/recall/transcript`.
5. Open [the local form](http://127.0.0.1:3000/), paste a Zoom, Google Meet
   or Teams link, confirm permission and click **Send bot**. Admit the bot and
   allow recording if prompted. Once **In call · recording** appears, say a
   sentence and pause to let Recall finalize it. End the call after the text
   appears. The dashboard should show HTTP 200 for the status deliveries.

## Why two ports?

One Node process runs two Express listeners. The browser uses `PORT` (3000)
for the form, bot creation and the live event stream. Anyone who can reach
that form can spend your Recall credits by sending a bot. Keep it local.

Forward **only `WEBHOOK_PORT` (3001)**. This listener accepts signed deliveries
and shares session state with the browser listener. Any HTTPS tunnel that
preserves the signed headers and body can work. Prefer a stable address.
If a quick tunnel changes address, update the dashboard endpoint and
`PUBLIC_WEBHOOK_URL`, restart the app and send a fresh bot. Each bot gets its
transcript destination when it is created.

See [the walkthrough](WALKTHROUGH.md) to trace a status from Recall to the page.
Run `npm test` to check signature handling and transcript parsing offline.

## Known limits

The sample requests [zero media retention](https://docs.recall.ai/docs/zero-data-retention)
from Recall. The app keeps final lines in memory and displays them in the
browser. Tunnel inspectors may also capture webhook bodies, so use synthetic
support details. The low-latency provider supports English only.

Legacy Svix workspaces may require separate signing secrets for dashboard
events and real-time webhooks. This sample recognizes both header formats
but uses a single secret.

The in-memory `sessions` map and `handledIds` set grow without a size limit.
Restarting the process clears both, including the meeting links and event
history. A production service could persist sessions with a retention policy
and store delivery IDs in a shared cache with an expiration long enough to
cover webhook retries.
