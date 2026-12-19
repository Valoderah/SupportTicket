# Support call to ticket

Support Call to Ticket is a forkable example for developers at Recall.ai
customers building support and customer success tools. Invite a meeting bot,
watch the live English transcript, and review, copy or download a draft
engineering ticket when the call ends. **Recording is on.**
Use a test call where everyone agrees to recording, transcription and sending
the final transcript to OpenAI.

## Why this use case?

Support engineers often hear the exact reproduction steps, error codes and
customer impact on a call. Those details get lost when notes are transferred
to an issue tracker. This example turns the call into a structured draft
for a human to review before handing it to engineering.

![Finished fictional support call and ticket](docs/finished-run.png)

*Screenshot of the app using simulated events and fictional support data.*

## Quickstart

Use Node.js 20.12 or newer, a Recall workspace and an OpenAI API project.
The dashboard links below
are for US West. If you use another region, use its dashboard and credentials.

1. Run `npm ci` from the repository root. If you don't have a local `.env`,
   copy [the example](.env.example) to `.env`. Set `OPENAI_API_KEY` to your
   [OpenAI project key](https://platform.openai.com/api-keys).
   `OPENAI_MODEL` defaults to `gpt-5.4-mini`. If you change it, choose a model
   that supports [structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs).
   Expect npm to finish installing dependencies without errors.
2. In [API Keys & Secrets](https://us-west-2.recall.ai/dashboard/developers/api-keys),
   get an API key and choose **Create Workspace Secret** if you need a signing
   secret. Set `RECALL_API_KEY` and `RECALL_WEBHOOK_SECRET` respectively.
   Keep the full `whsec_` prefix. The sample expects a workspace that uses
   [one signing secret for both routes](https://docs.recall.ai/docs/authenticating-requests-from-recallai).
   Your local settings now contain both Recall credentials.
3. Run `ngrok http 3001` in an authenticated terminal. Set `PUBLIC_WEBHOOK_URL`
   in `.env` to the HTTPS forwarding address without a path. In another terminal
   run `npm start`. Keep both processes running.
   Expect ngrok to show an HTTPS forwarding address and the server to print
   the local form URL and webhook port.
4. In [Webhooks](https://us-west-2.recall.ai/dashboard/webhooks/), select
   **Add Endpoint**. Append `/webhooks/recall/status` to the tunnel's HTTPS
   forwarding address. Subscribe to the [bot status events](https://docs.recall.ai/docs/bot-status-change-events),
   including `bot.joining_call`, `bot.in_waiting_room`, `bot.in_call_not_recording`,
   `bot.recording_permission_allowed`, `bot.recording_permission_denied`,
   `bot.in_call_recording`, `bot.call_ended`, `bot.done` and `bot.fatal`.
   Save the endpoint. The [bot request](src/recall/client.ts) subscribes to
   `transcript.data` separately at `/webhooks/recall/transcript`.
   The dashboard should list the saved endpoint.
5. Open [the local form](http://127.0.0.1:3000/), paste a Zoom, Google Meet
   or Teams link, confirm permission and click **Send bot**. Admit the bot and
   allow recording if prompted. Once **In call · recording** appears, say a
   few sentences about a fictional issue. Describe what you did, what you
   expected, what happened and who it affected. Pause between sentences.
   End the call after the text appears. The dashboard should show HTTP 200
   for the status deliveries.
6. After **Finished**, review the draft below the transcript and click
   **Copy as Markdown** or **Download .md**. Use **Regenerate** if a request failed or a line
   arrived late. Each generation with speech makes a new OpenAI request.
   A silent call displays “No speech captured.” and skips the model.

## Architecture

```mermaid
flowchart LR
  Browser -->|Create bot, regenerate| Local["Express · port 3000"]
  Local -->|SSE| Browser
  Local -->|Create Bot| Recall["Recall.ai"]
  Recall -->|Dashboard status webhook| Tunnel["HTTPS tunnel"]
  Recall -->|Real-time transcript webhook| Tunnel
  Tunnel --> Hooks["Express · port 3001"]
  Hooks -->|Verify and publish| Store["In-memory session"]
  Store --> Local
  Hooks -->|After bot.done ACK| Generator["Output generator"]
  Store --> Generator
  Generator -->|Final transcript| OpenAI
  OpenAI -->|Validated JSON| Generator
  Generator --> Store
```

### Why two ports?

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
Run `npm test` to check signatures, transcript parsing and ticket output offline.

## Try it with this script

Use the [fictional support call](docs/demo-script.md) with two participants
or read both roles yourself. Pause between lines to see the transcript update.

## Extend this

To swap the ticket for a CRM note or an interview scorecard, edit
[src/outputs/ticket.ts](src/outputs/ticket.ts). Define the new result type
and JSON fields, then update the instructions, validator and Markdown renderer.
Keep the exported factory and its [OutputGenerator](src/outputs/types.ts)
contract. It receives final lines in speaking order and returns a typed
`result` and `markdown`. The workflow handles the webhook acknowledgement,
ordering, regeneration on request and delivery to the browser. Update the
preview's field list and any ticket-specific labels in `public/index.html`
if your new output uses different fields.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Bot stuck in waiting room | Have the host admit the bot. Use the timeline's raw sub-code and next step if it leaves. |
| No transcript lines | Wait for **In call · recording**, check microphone audio, speak English and pause. Verify `PUBLIC_WEBHOOK_URL` and transcript deliveries in the tunnel inspector. |
| Webhooks return 401 | Check the raw body and the workspace `whsec_` secret. Current accounts use `webhook-*` headers. Legacy dashboard events can use `svix-*` and a separate endpoint secret. Check the timestamp and clock too. |
| Tunnel address changed | Update both the dashboard status endpoint and `PUBLIC_WEBHOOK_URL`, restart the server and create a fresh bot. |
| Wrong region | Compare `RECALL_REGION` to the workspace region that issued the API key. Use its dashboard URL. |
| Ticket generation failed | Check OpenAI project access, available credits and the configured model, then click **Regenerate**. |

## Known limits

The sample requests [zero media retention](https://docs.recall.ai/docs/zero-data-retention)
from Recall. The app keeps final lines in memory and displays them in the
browser. Ticket generation sends the final lines, including speaker names, to
OpenAI with response storage disabled. Recall's retention setting applies only
to Recall. Tunnel inspectors may also capture webhook bodies, so use synthetic
support details. The low-latency provider supports English only.

Legacy Svix workspaces may require separate signing secrets for dashboard
events and real-time webhooks. This sample recognizes both header formats
but uses a single secret.

The in-memory `sessions` map and `handledIds` set grow without a size limit.
Restarting the process clears both, including the meeting links and event
history. A production service could persist sessions with a retention policy
and store delivery IDs in a shared cache with an expiration long enough to
cover webhook retries.

Next I would add a ticket-system integration, persistent sessions, explicit
speaker roles and partial transcript rendering.

## How this was built

Valentine directed the project using a written spec and tested it with live
calls. Codex implemented each step, and Claude reviewed the changes against
the spec before the next step. The [code walkthrough](WALKTHROUGH.md)
explains the implementation from bot creation through ticket generation.
