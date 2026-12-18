/**
 * Express sends raw dashboard webhook requests here. Verify each delivery
 * before reading JSON, then update the session and notify connected browsers.
 */
import type { Request, Response } from "express";
import { config } from "../config.js";
import { verifyWebhook } from "../recall/verify.js";
import { handledIds, sessions } from "../store.js";

/**
 * Process one bot status delivery when Recall posts to the dashboard endpoint.
 * https://docs.recall.ai/docs/bot-status-change-events
 * @param req Request with the untouched body bytes.
 * @param res Returns 401 for failed verification, 400 for malformed data, otherwise 200.
 * @returns Nothing. All processing is synchronous and in memory.
 * @throws No expected errors. Invalid JSON and unfamiliar bots are handled here.
 */
export function handleStatus(req: Request, res: Response): void {
  // Authenticate before trusting even the delivery ID. A retry needs only an ACK.
  // https://docs.recall.ai/docs/authenticating-requests-from-recallai
  const id = verifyWebhook(req.headers, req.body, config.webhookSecret);
  if (!id) {
    res.sendStatus(401);
    return;
  }
  if (handledIds.has(id)) {
    res.sendStatus(200);
    return;
  }

  // The bot and the status details are siblings inside the outer data object.
  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    res.sendStatus(400);
    return;
  }

  // Validate the shape without restricting which status strings Recall may add.
  const botId = payload?.data?.bot?.id;
  const details = payload?.data?.data;
  if (typeof botId !== "string" || typeof details?.code !== "string" ||
      typeof details.updated_at !== "string" ||
      (details.sub_code != null && typeof details.sub_code !== "string")) {
    res.sendStatus(400);
    return;
  }

  // The dashboard also delivers events for other bots in the workspace.
  handledIds.add(id);
  const session = sessions.get(botId);
  if (!session) {
    console.info("Ignoring status for unknown bot", JSON.stringify(botId));
    res.sendStatus(200);
    return;
  }

  // Append in delivery order. A repeated code with a new ID is a real event.
  const status = { code: details.code, sub_code: details.sub_code ?? null, time: details.updated_at };
  session.statuses.push(status);
  console.info("Bot status", JSON.stringify(status.code));
  res.sendStatus(200);
  for (const notify of session.listeners) notify(status);
}
