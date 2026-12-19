/**
 * npm test checks how the status mapper handles familiar, new and absent
 * sub-codes without sending a meeting bot or contacting Recall.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { explainSubCode } from "../src/recall/subCodes.js";

/**
 * Check a failed join and a normal departure in the known-code test.
 * @returns Nothing.
 * @throws AssertionError if either code lacks a reason or relevant next step.
 */
test("explains a failed join and a normal departure", () => {
  // Check the guidance for a bad link and the departure observed in the live call.
  const missing = explainSubCode("meeting_not_found");
  assert.match(missing?.reason ?? "", /could not find/);
  assert.match(missing?.nextStep ?? "", /invite link/);
  const left = explainSubCode("timeout_exceeded_everyone_left");
  assert.match(left?.reason ?? "", /everyone else/);
  assert.match(left?.nextStep ?? "", /Review the transcript/);
});

/**
 * Leave new codes for the timeline's documentation fallback during testing.
 * @returns Nothing.
 * @throws AssertionError if the mapper invents guidance.
 */
test("unknown sub-codes have no invented hint", () => {
  assert.equal(explainSubCode("future_platform_code"), null);
  assert.equal(explainSubCode("constructor"), null);
});

/**
 * Check ordinary statuses with no sub-code in the absence test.
 * @returns Nothing.
 * @throws AssertionError if an empty status receives a hint.
 */
test("no sub-code produces no hint", () => {
  assert.equal(explainSubCode(null), null);
});
