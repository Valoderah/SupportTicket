/**
 * Express runs this guard between the raw parser and both webhook handlers.
 * Only verified, unseen messages reach the status and transcript parsers.
 */
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { verifyWebhook } from "../recall/verify.js";
import { handledIds } from "../store.js";

/**
 * Authenticate a delivery before parsing or trusting any fields.
 * https://docs.recall.ai/docs/authenticating-requests-from-recallai
 * @param req Original request with a raw Buffer, replaced by JSON after verification.
 * @param res Holds the verified ID for the route that accepts the event.
 * @param next Invokes the matching handler synchronously for a new delivery.
 * @returns Nothing. Invalid signatures get 401, retries 200 and invalid JSON 400.
 * @throws No expected errors. Malformed JSON is handled here.
 */
export function verifyDelivery(req: Request, res: Response, next: NextFunction): void {
  // Authenticate even retries so an unsigned request cannot probe known IDs.
  const id = verifyWebhook(req.headers, req.body, config.webhookSecret);
  if (!id) {
    res.sendStatus(401);
    return;
  }
  if (handledIds.has(id)) {
    res.sendStatus(200);
    return;
  }

  // Only the original bytes reproduce the signature. Parse once it has matched.
  try {
    req.body = JSON.parse(req.body.toString("utf8"));
  } catch {
    res.sendStatus(400);
    return;
  }
  res.locals.deliveryId = id;
  next();
}
