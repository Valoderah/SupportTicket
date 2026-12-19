/**
 * npm test exercises ticket validation and rendering with synthetic data.
 * An in-memory response replaces the SDK's network transport.
 */
import assert from "node:assert/strict";
import test from "node:test";
import OpenAI from "openai";
import { createGenerator, InvalidTicket, parseTicket, renderMarkdown } from "../src/outputs/ticket.js";

const ticket = {
  title: "CSV export fails",
  summary: "Reports cannot export payroll.",
  stepsToReproduce: ["Open Reports", "Choose Export"],
  expected: "Download a CSV",
  actual: "Export fails",
  alreadyTried: ["Restarted twice"],
  errorCodes: ["E412"],
  customerImpact: "Payroll blocked",
  nextActions: ["Check export logs"],
};

/**
 * Check valid JSON and explicitly empty details during the validator test.
 * @returns Nothing.
 * @throws AssertionError if the validator alters or invents details.
 */
test("accepts complete tickets with empty fields", () => {
  const sparse = { ...ticket, actual: "", alreadyTried: [], nextActions: [] };
  assert.deepEqual(parseTicket(JSON.stringify(sparse)), sparse);
});

/**
 * Exercise incorrect shapes during validation, including a bad array item.
 * @returns Nothing.
 * @throws AssertionError if any invalid result becomes a ticket.
 */
test("rejects bad JSON, missing fields, wrong types and extra fields", () => {
  for (const data of [
    "{", JSON.stringify({ ...ticket, title: undefined }),
    JSON.stringify({ ...ticket, summary: 42 }),
    JSON.stringify({ ...ticket, errorCodes: [412] }),
    JSON.stringify({ ...ticket, alreadyTried: undefined }),
    JSON.stringify({ ...ticket, alreadyTried: "Restarted" }),
    JSON.stringify({ ...ticket, extra: "unrequested" }),
  ]) {
    assert.throws(parseTicket.bind(null, data), InvalidTicket);
  }
});

/**
 * Pin the clipboard layout when testing the Markdown renderer.
 * @returns Nothing.
 * @throws AssertionError for missing headings or reordered steps.
 */
test("renders Markdown with numbered steps and action bullets", () => {
  assert.equal(renderMarkdown(ticket), [
    "# CSV export fails", "## Summary", "Reports cannot export payroll.",
    "## Steps to reproduce", "1. Open Reports\n2. Choose Export",
    "## Expected", "Download a CSV", "## Actual", "Export fails",
    "## Already tried", "- Restarted twice",
    "## Error codes mentioned", "E412", "## Customer impact", "Payroll blocked",
    "## Next actions", "- Check export logs",
  ].join("\n\n"));
});

/**
 * Return a synthetic message when the SDK asks for a response in the test.
 * @returns A local HTTP response, without opening a socket.
 * @throws No expected errors.
 */
async function stubModel(): Promise<Response> {
  const content = [{ type: "output_text", text: JSON.stringify(ticket) }];
  return Response.json({ object: "response", output: [{ type: "message", role: "assistant", content }] });
}

/**
 * Check the output contract with a stubbed model during the generator test.
 * @returns Resolves after both representations have been compared.
 * @throws AssertionError if the generator returns inconsistent representations.
 */
test("returns validated data and the matching Markdown without a live model", async () => {
  const client = new OpenAI({ apiKey: "offline", fetch: stubModel });
  const generator = createGenerator(client, "stub");
  const output = await generator.generate([{ seconds: 0, speaker: "Test", text: "Export failed." }]);
  assert.deepEqual(output.result, ticket);
  assert.equal(output.markdown, renderMarkdown(ticket));
});
