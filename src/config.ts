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

// Reject invalid ports before Express tries to open a socket.
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

export const config = {
  port,
  recallBaseUrl: `https://${region}.recall.ai/api/v1`, // https://docs.recall.ai/docs/regions
  recallApiKey: required("RECALL_API_KEY"), // https://docs.recall.ai/reference/authentication
};
