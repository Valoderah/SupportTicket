/**
 * npm test runs these node:test checks against the verifier without a server,
 * a dashboard account or a real signing secret.
 */
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import test from "node:test";
import { verifyWebhook } from "../src/recall/verify.js";

// Include non-ASCII text and whitespace to catch accidental JSON normalization.
const body = Buffer.from('{ "note": "café" }\n');
const key = randomBytes(32);
const secret = "whsec_" + key.toString("base64");
const id = "msg_example";

/**
 * Sign the original test body before each check using the provider's wire format.
 * https://docs.recall.ai/docs/authenticating-requests-from-recallai
 * @param ageSeconds Number of seconds before now to sign the message.
 * @returns A set of delivery headers for the original payload.
 * @throws No expected errors with the generated key.
 */
function signedHeaders(ageSeconds = 0) {
  const timestamp = String(Math.floor(Date.now() / 1000) - ageSeconds);
  const digest = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${body.toString("utf8")}`)
    .digest("base64");
  return {
    "webhook-id": id,
    "webhook-timestamp": timestamp,
    "webhook-signature": `v1,${digest}`,
  };
}

/**
 * Check the exact signed bytes during the normal delivery test.
 * @returns Nothing.
 * @throws AssertionError if the verified ID is lost.
 */
test("accepts the original bytes and returns the delivery ID", () => {
  assert.equal(verifyWebhook(signedHeaders(), body, secret), id);
});

/**
 * Check the same JSON with different spacing during the tampering test.
 * @returns Nothing.
 * @throws AssertionError if a modified body passes verification.
 */
test("rejects a tampered body", () => {
  const altered = Buffer.from('{"note":"café"}');
  assert.equal(verifyWebhook(signedHeaders(), altered, secret), null);
});

/**
 * Generate another signing key during the wrong-secret test.
 * @returns Nothing.
 * @throws AssertionError if a different key authenticates this delivery.
 */
test("rejects the wrong secret", () => {
  const other = "whsec_" + randomBytes(32).toString("base64");
  assert.equal(verifyWebhook(signedHeaders(), body, other), null);
});

/**
 * Sign old and future deliveries during the clock-skew test.
 * @returns Nothing.
 * @throws AssertionError if a valid signature bypasses the freshness check.
 */
test("rejects stale and far-future timestamps", () => {
  assert.equal(verifyWebhook(signedHeaders(301), body, secret), null);
  assert.equal(verifyWebhook(signedHeaders(-600), body, secret), null);
});

/**
 * Exercise endpoint headers and a second signature during the rotation test.
 * @returns Nothing.
 * @throws AssertionError if a valid legacy delivery is rejected.
 */
test("accepts legacy Svix headers with multiple signatures", () => {
  const headers = signedHeaders();
  const legacy = {
    "svix-id": id,
    "svix-timestamp": headers["webhook-timestamp"],
    "svix-signature": `v1,invalid ${headers["webhook-signature"]}`,
  };
  assert.equal(verifyWebhook(legacy, body, secret), id);
});
