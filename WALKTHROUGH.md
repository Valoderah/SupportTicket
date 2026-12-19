# From Send bot to a finished ticket

Follow one meeting through the two Express listeners. Both run inside the
same Node process, so they can read the same session without another API call.
See the [integration notes](docs/integration-notes.md) for setup details.

## Before the click

[Configuration](src/config.ts#L30) (lines 30–65) checks the two ports, the
signing secret and the HTTPS tunnel origin. [Server setup](src/server.ts#L15)
(lines 15–24 and 129–137) assigns the browser and webhook routes to different
listeners. Forwarding only port 3001 lets Recall deliver events while the
unauthenticated bot controls stay on port 3000. It also keeps the JSON parser
away from the bytes Recall signed.

## Creating the session

1. [The form](public/index.html#L356) (lines 356–384) posts the link and
   recording acknowledgement to the local API. It disables the button during
   the request and clears the checkbox for the next call.
2. [The create route](src/server.ts#L33) (lines 33–61) checks both inputs and
   calls [the Recall client](src/recall/client.ts#L16) (lines 16–63).
   The client asks for low-latency English transcription, supplies the public
   transcript URL and disables media retention. A bot ID means Recall accepted
   the request. The host may still need to admit the bot and permit recording.
3. [The store](src/store.ts#L44) (lines 44–46) creates an empty history and
   listener set for that ID. The server returns the ID to the browser.
4. [The browser](public/index.html#L114) (lines 114–136) opens an EventSource on
   port 3000. [The stream route](src/server.ts#L70) (lines 70–111) replays any
   events received before the connection opened, then subscribes the tab.
   On reconnect, the last event ID tells the server how many rows to skip.

## Two routes feed one stream

1. Both routes receive raw bytes on port 3001. [The verifier](src/recall/verify.ts#L17)
   (lines 17–51) checks the timestamp, signs the message ID, timestamp and
   raw body with HMAC-SHA256, and compares signatures in constant time.
2. [The delivery guard](src/webhooks/delivery.ts#L19) (lines 19–40) rejects invalid
   signatures with 401 and acknowledges repeat IDs with 200. It parses the
   signed JSON and passes the verified delivery ID to the handler.
3. [The status handler](src/webhooks/status.ts#L18) (lines 18–43) extracts
   the bot ID, code, optional sub-code and update time from a dashboard event.
   For example, `in_call_recording` tells the user when to start speaking.
   The [sub-code mapper](src/recall/subCodes.ts#L69) returns a reason and
   next step for familiar errors. Unknown codes remain visible with a docs link
   through [showSubCode](public/index.html#L166) (lines 166–189).
4. After a pause, Recall sends a final utterance to the URL from the create
   request. [The transcript handler](src/webhooks/transcript.ts#L59) (lines
   59–74) ignores partials. [The parser](src/webhooks/transcript.ts#L24)
   (lines 24–49) joins the words and keeps the first word's elapsed time.
   A missing display name becomes “Unknown speaker”.
5. [The store](src/store.ts#L56) (lines 56–81) remembers the delivery ID,
   appends the event and notifies subscribed tabs. The numeric stream ID
   identifies the event's position in this bot's combined history. A retry
   cannot duplicate a row, but a new delivery can repeat a status code.
6. [The two browser handlers](public/index.html#L197) (lines 197–242) put
   statuses on the timeline and speech below it. They insert names and speech
   as text. Even a spoken HTML snippet stays plain text.

## Generating the ticket

1. The status handler acknowledges the `done` delivery with HTTP 200,
   then [queueTicket](src/outputs/run.ts#L21) (lines 21–30) reserves one job and
   schedules it outside the webhook response.
2. [generate](src/outputs/run.ts#L38) (lines 38–59) extracts final utterances,
   sorts them by offset and skips OpenAI if no speech was captured.
3. [OutputGenerator](src/outputs/types.ts#L7) defines the extension contract.
   [createGenerator](src/outputs/ticket.ts#L110) (lines 110–136) sends the
   transcript as untrusted input to OpenAI's structured-output endpoint.
   [parseTicket](src/outputs/ticket.ts#L50) and [renderMarkdown](src/outputs/ticket.ts#L81)
   (lines 50–73 and 81–101) validate the response and format the draft.
4. The store broadcasts progress and result events. [showTicket](public/index.html#L286)
   (lines 286–296) renders the validated fields through [renderTicket](public/index.html#L249)
   (lines 249–278). Empty sections are omitted and all content uses text nodes.
5. [Copy and download](public/index.html#L303) (lines 303–329) use the original
   Markdown string. [Regenerate](public/index.html#L336) (lines 336–348)
   posts to the [local route](src/server.ts#L120) (lines 120–127), which queues
   another attempt and sends its result through the same stream.
