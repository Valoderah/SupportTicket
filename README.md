# Support call to ticket

This sample shows how to invite a Recall.ai bot to a support call and follow
its progress in a browser. The current version joins with recording off.
Use a meeting you control to check that the bot moves from the waiting room
into the call and that your app receives signed status updates.

## Run the status timeline

Use Node.js 20.12 or newer and a Recall workspace. The dashboard links below
are for US West. If you use another region, use its dashboard and credentials.

1. Run `npm ci` from the repository root. If you don't have a local `.env`,
   copy [the example](.env.example) to `.env`.
2. In [API Keys & Secrets](https://us-west-2.recall.ai/dashboard/developers/api-keys),
   get an API key and choose **Create Workspace Secret** if you need a signing
   secret. Set `RECALL_API_KEY` and `RECALL_WEBHOOK_SECRET` respectively.
   Keep the full `whsec_` prefix. For legacy Svix accounts, see the
   [signing guide](https://docs.recall.ai/docs/authenticating-requests-from-recallai)
   for the endpoint-specific secret used for dashboard events.
3. Run `npm start`. In a second terminal, start an authenticated ngrok tunnel
   with `ngrok http 3001`. Keep both processes running.
4. In [Webhooks](https://us-west-2.recall.ai/dashboard/webhooks/), select
   **Add Endpoint**. Append `/webhooks/recall/status` to the tunnel's HTTPS
   forwarding address. Subscribe to the [bot status events](https://docs.recall.ai/docs/bot-status-change-events),
   including `bot.joining_call`, `bot.in_waiting_room`, `bot.in_call_not_recording`,
   `bot.call_ended`, `bot.done` and `bot.fatal`. Save the endpoint.
5. Open [the local form](http://127.0.0.1:3000/), paste a Zoom, Google Meet
   or Teams link and click **Send bot**. Admit the bot if prompted. Look for
   **In call · recording off**, then end the call. Check that the delivery
   attempts in the dashboard show HTTP 200.

## Why two ports?

One Node process runs two Express listeners. The browser uses `PORT` (3000)
for the form, bot creation and the live event stream. Anyone who can reach
that form can spend your Recall credits by sending a bot. Keep it local.

Forward **only `WEBHOOK_PORT` (3001)**. This listener accepts signed deliveries
and shares session state with the browser listener. Any HTTPS tunnel that
preserves the signed headers and body can work. Prefer a stable address.
Quick-tunnel addresses can change on restart, so update the dashboard endpoint
whenever the address changes.

See [the walkthrough](WALKTHROUGH.md) to trace a status from Recall to the page.
Run `npm test` to check signature handling without a live meeting.

## Known limits

The in-memory `sessions` map and `handledIds` set grow without a size limit.
Restarting the process clears both, including the meeting links and event
history. A production service could persist sessions with a retention policy
and store delivery IDs in a shared cache with an expiration long enough to
cover webhook retries.
