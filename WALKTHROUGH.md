# From Send bot to the first line of speech

Follow one meeting through the two Express listeners. Both run inside the
same Node process, so they can read the same session without another API call.

## Before the click

[Configuration](src/config.ts#L30) (lines 30–63) checks the two ports, the
signing secret and the HTTPS tunnel origin. [Server setup](src/server.ts#L14)
(lines 14–23 and 112–119) assigns the browser and webhook routes to different
listeners. Forwarding only port 3001 lets Recall deliver events while the
unauthenticated bot controls stay on port 3000. It also keeps the JSON parser
away from the bytes Recall signed.

## Creating the session

1. [The form](public/index.html#L180) (lines 180–210) posts the link and
   recording acknowledgement to the local API. It disables the button during
   the request and clears the checkbox for the next call.
2. [The create route](src/server.ts#L32) (lines 32–60) checks both inputs and
   calls [the Recall client](src/recall/client.ts#L16) (lines 16–63).
   The client asks for low-latency English transcription, supplies the public
   transcript URL and disables media retention. A bot ID means Recall accepted
   the request. The host may still need to admit the bot and permit recording.
3. [The store](src/store.ts#L13) (lines 13–37) creates an empty history and
   listener set for that ID. The server returns the ID to the browser.
4. [The browser](public/index.html#L86) (lines 86–102) opens an EventSource on
   port 3000. [The stream route](src/server.ts#L69) (lines 69–110) replays any
   events received before the connection opened, then subscribes the tab.
   On reconnect, the last event ID tells the server how many rows to skip.

## Two routes feed one stream

1. Both routes receive raw bytes on port 3001. [The verifier](src/recall/verify.ts#L17)
   (lines 17–51) checks the timestamp, signs the message ID, timestamp and
   raw body with HMAC-SHA256, and compares signatures in constant time.
2. [The delivery guard](src/webhooks/delivery.ts#L19) (lines 19–40) rejects invalid
   signatures with 401 and acknowledges repeat IDs with 200. It parses the
   signed JSON and passes the verified delivery ID to the handler.
3. [The status handler](src/webhooks/status.ts#L16) (lines 16–31) extracts
   the bot ID, code, optional sub-code and update time from a dashboard event.
   For example, `in_call_recording` tells the user when to start speaking.
4. After a pause, Recall sends a final utterance to the URL from the create
   request. [The transcript handler](src/webhooks/transcript.ts#L59) (lines
   59–74) ignores partials. [The parser](src/webhooks/transcript.ts#L24)
   (lines 24–49) joins the words and keeps the first word's elapsed time.
   A missing display name becomes “Unknown speaker”.
5. [The store](src/store.ts#L47) (lines 47–60) remembers the delivery ID,
   appends the event and notifies subscribed tabs. The numeric stream ID
   identifies the event's position in this bot's combined history. A retry
   cannot duplicate a row, but a new delivery can repeat a status code.
6. [The two browser handlers](public/index.html#L130) (lines 130–172) put
   statuses on the timeline and speech below it. They insert names and speech
   as text. Even a spoken HTML snippet stays plain text.
