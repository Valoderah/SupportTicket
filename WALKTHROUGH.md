# From Send bot to a status on screen

Follow one meeting through the two Express listeners. Both run inside the
same Node process, so they can read the same session without another API call.

## Before the click

[Configuration](src/config.ts#L30) (lines 30–54) checks that the ports differ
and that the signing secret is present. [Server setup](src/server.ts#L12)
(lines 12–19 and 101–108) assigns the browser and webhook routes to different
listeners. Forwarding only port 3001 lets Recall deliver events while the
unauthenticated bot controls stay on port 3000. It also keeps the JSON parser
away from the bytes Recall signed.

## Creating the session

1. [The form](public/index.html#L128) (lines 128–157) posts the link to the
   local API. It disables the button while the request is in flight.
2. [The create route](src/server.ts#L28) (lines 28–49) checks for an HTTPS
   link and calls [the Recall client](src/recall/client.ts#L16) (lines 16–49).
   The client requests an immediate join with recording disabled. Receiving a
   bot ID means Recall accepted the request. The host may still need to admit it.
3. [The store](src/store.ts#L13) (lines 13–31) creates an empty history and
   listener set for that ID. The server returns the ID to the browser.
4. [The browser](public/index.html#L70) (lines 70–80) opens an EventSource on
   port 3000. [The stream route](src/server.ts#L58) (lines 58–99) replays any
   statuses received before the connection opened, then subscribes the tab.
   On reconnect, the last event ID tells the server how many rows to skip.

## Receiving a status

1. Recall posts a status through the tunnel to port 3001. [The verifier](src/recall/verify.ts#L17)
   (lines 17–51) checks the timestamp, signs the message ID, timestamp and
   raw body with HMAC-SHA256, and compares signatures in constant time.
2. [The status handler](src/webhooks/status.ts#L18) (lines 18–57) rejects invalid
   signatures with 401 and acknowledges repeat IDs with 200. It parses the
   signed JSON and uses the bot ID to find the session. Other workspace bots
   receive a 200 without adding anything to this timeline.
3. [The handler](src/webhooks/status.ts#L59) (lines 59–65) saves the event,
   acknowledges delivery and notifies each subscribed tab. The webhook ID
   identifies the delivery. The stream's numeric ID identifies its position
   in this bot's history. Two distinct deliveries can share a status code.
4. [The timeline](public/index.html#L108) (lines 108–120) displays the event's
   local time and a readable label. An unfamiliar code appears as plain text
   so a new Recall status remains visible without a code change.
