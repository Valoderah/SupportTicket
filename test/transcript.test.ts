/**
 * npm test checks the final utterance parser with synthetic webhook data.
 * The parser runs independently of the server and any workspace credentials.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { parseTranscript } from "../src/webhooks/transcript.js";

/**
 * Exercise accepted and rejected utterances in the parser test.
 * https://docs.recall.ai/docs/bot-real-time-transcription
 * @returns Nothing.
 * @throws AssertionError if a line is incomplete or malformed speech gets through.
 */
test("extracts a final line and skips partial or malformed speech", () => {
  // A recording-relative timestamp can start at zero and an end time can be null.
  const words = [
    { text: "Export", start_timestamp: { relative: 0 } },
    { text: "failed.", start_timestamp: { relative: 0.5 }, end_timestamp: null },
  ];
  const data = { bot: { id: "demo" }, data: { participant: { name: "Sam" }, words } };
  const payload = { event: "transcript.data", data };
  assert.deepEqual(parseTranscript(payload), {
    botId: "demo", line: { speaker: "Sam", text: "Export failed.", seconds: 0 },
  });

  // A missing speaker name is recoverable, but corrupt words should not be published.
  const anonymous = { ...data, data: { participant: { name: null }, words } };
  assert.equal(parseTranscript({ ...payload, data: anonymous })?.line.speaker, "Unknown speaker");
  assert.equal(parseTranscript({ ...payload, event: "transcript.partial_data" }), null);
  assert.equal(parseTranscript(null), null);
  assert.equal(parseTranscript({ event: payload.event, data: { data: data.data } }), null);
  for (const invalid of [[], null, [null], [{ text: "oops" }], [words[0], { text: 1 }]]) {
    assert.equal(parseTranscript({ ...payload, data: { ...data, data: { words: invalid } } }), null);
  }
});
