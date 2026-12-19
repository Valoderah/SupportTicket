/**
 * Express sends verified dashboard events here. Extract the status fields
 * and publish them to the session shared with the transcript handler.
 */
import type { Request, Response } from "express";
import { explainSubCode } from "../recall/subCodes.js";
import { publish } from "../store.js";
import { queueTicket } from "../outputs/run.js";

/**
 * Process one bot status delivery when Recall posts to the dashboard endpoint.
 * https://docs.recall.ai/docs/bot-status-change-events
 * @param req Verified JSON from the delivery guard.
 * @param res Returns 400 for malformed data, otherwise 200.
 * @returns Nothing. Ticket generation is queued after acknowledgement.
 * @throws No expected errors. The store ignores unfamiliar bots.
 */
export function handleStatus(req: Request, res: Response): void {
  // Validate the shape without restricting which status strings Recall may add.
  const botId = req.body?.data?.bot?.id;
  const details = req.body?.data?.data;
  if (typeof botId !== "string" || typeof details?.code !== "string" ||
      typeof details.updated_at !== "string" ||
      (details.sub_code != null && typeof details.sub_code !== "string")) {
    res.sendStatus(400);
    return;
  }

  // Preserve new codes even when the sample has no guidance for them yet.
  const subCode = details.sub_code ?? null;
  const status = {
    code: details.code,
    sub_code: subCode,
    hint: explainSubCode(subCode),
    time: details.updated_at,
  };
  publish(res.locals.deliveryId, botId, { type: "status", data: status });
  res.sendStatus(200);

  // Wait for shutdown so speech arriving after call_ended can still be included.
  // https://docs.recall.ai/docs/bot-status-change-events
  if (status.code === "done") queueTicket(botId);
}
