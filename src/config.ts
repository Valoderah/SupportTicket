/**
 * The server and Recall client import this module on startup. Validate settings
 * before accepting requests so a missing key never looks like a failed join.
 */
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

// Node preserves existing environment variables, so a local file is optional.
if (existsSync(".env")) loadEnvFile();

/**
 * Read a required setting once at startup without logging its value.
 * @param name Environment variable to read.
 * @returns The trimmed setting.
 * @throws If the variable is absent or blank.
 */
function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Set ${name} in .env (see .env.example).`);
  return value;
}

// Only allow a single region label in the host that receives the API key.
// https://docs.recall.ai/docs/regions
const region = required("RECALL_REGION");
if (!/^[a-z]+-[a-z]+-\d+$/.test(region)) {
  throw new Error("RECALL_REGION must be a region such as us-west-2, not a URL.");
}

// Separate sockets let the tunnel expose only the signed webhook route.
const port = Number(process.env.PORT ?? 3000);
const webhookPort = Number(process.env.WEBHOOK_PORT ?? 3001);
for (const [name, value] of Object.entries({ PORT: port, WEBHOOK_PORT: webhookPort })) {
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`);
  }
}
if (port === webhookPort) throw new Error("PORT and WEBHOOK_PORT must be different.");

// Fail before listening if the dashboard secret is missing or cannot be decoded.
// https://docs.recall.ai/docs/authenticating-requests-from-recallai
const webhookSecret = required("RECALL_WEBHOOK_SECRET");
if (!/^whsec_[A-Za-z0-9+/]{2,}={0,2}$/.test(webhookSecret)) {
  throw new Error("RECALL_WEBHOOK_SECRET must be a whsec_ signing secret from Recall.");
}

// Reject a dashboard endpoint pasted in place of the base URL. The client appends
// the transcript route. https://docs.recall.ai/docs/bot-real-time-transcription
const publicWebhookUrl = required("PUBLIC_WEBHOOK_URL").replace(/\/$/, "");
if (!URL.canParse(publicWebhookUrl) || !publicWebhookUrl.startsWith("https://") ||
    new URL(publicWebhookUrl).origin !== publicWebhookUrl) {
  throw new Error("PUBLIC_WEBHOOK_URL must be the HTTPS tunnel origin without a path.");
}

// Send API requests to the region that issued the key. https://docs.recall.ai/docs/regions
export const config = {
  port,
  webhookPort,
  webhookSecret,
  publicWebhookUrl,
  openaiApiKey: required("OPENAI_API_KEY"),
  openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-5.4-mini",
  recallBaseUrl: `https://${region}.recall.ai/api/v1`,
  recallApiKey: required("RECALL_API_KEY"), // https://docs.recall.ai/reference/authentication
};
