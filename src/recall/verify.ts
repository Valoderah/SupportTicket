/**
 * Webhook handlers call this before parsing JSON. Only authenticated requests
 * get a delivery ID that the handler can safely use for deduplication.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";

/**
 * Authenticate one delivery on arrival using Recall's signed message format.
 * https://docs.recall.ai/docs/authenticating-requests-from-recallai
 * @param headers Lowercase HTTP headers supplied by Node.
 * @param body Original bytes from the route's raw body parser.
 * @param secret Workspace signing secret, or the endpoint secret for legacy Svix.
 * @returns The verified message ID, or null for an invalid or stale request.
 * @throws No expected errors. Missing or malformed signature fields fail closed.
 */
export function verifyWebhook(
  headers: IncomingHttpHeaders,
  body: Buffer,
  secret: string,
): string | null {
  // Use a complete header family so fields from two deliveries cannot be mixed.
  const prefix = headers["webhook-id"] === undefined ? "svix" : "webhook";
  const id = headers[`${prefix}-id`];
  const timestamp = headers[`${prefix}-timestamp`];
  const signatures = headers[`${prefix}-signature`];
  if (typeof id !== "string" || !id || typeof timestamp !== "string" ||
      typeof signatures !== "string" || !Buffer.isBuffer(body)) return null;

  // Limit replay to five minutes and allow for clock skew in either direction.
  const now = Math.floor(Date.now() / 1000);
  if (!/^\d+$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300) return null;

  // Sign the original bytes. Parsing and re-serializing JSON can change whitespace.
  if (!secret.startsWith("whsec_")) return null;
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  if (!key.length) return null;
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.`)
    .update(body)
    .digest();

  // Rotation can produce several signatures. Check the v1 SHA-256 values only.
  // Validate the encoding first because Node tolerates junk in base64 input.
  for (const signature of signatures.split(" ")) {
    if (!/^v1,[A-Za-z0-9+/]{43}=$/.test(signature)) continue;
    const received = Buffer.from(signature.slice(3), "base64");
    if (timingSafeEqual(expected, received)) return id;
  }
  return null;
}
