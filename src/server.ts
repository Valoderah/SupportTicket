/**
 * npm start runs this Express entry point. It serves the meeting form and
 * forwards validated join requests to the server-side Recall client.
 */
import { once } from "node:events";
import express, { type Request, type Response } from "express";
import { config } from "./config.js";
import { createBot, RecallError } from "./recall/client.js";

const app = express();
app.use(express.static("public"));
app.use(express.json({ limit: "8kb" }));

/**
 * Handle one click on Send bot after Express parses the JSON body.
 * @param req The browser request containing a meeting URL.
 * @param res Sends the bot ID or a short error to the form.
 * @returns Resolves once the HTTP response is sent.
 * @throws No expected errors. Invalid links return 400 and upstream failures return 502.
 */
async function sendBot(req: Request, res: Response): Promise<void> {
  // Validate the scheme here and let Recall handle meeting-specific URL formats.
  // Preserve the original link because the query string can contain a passcode.
  const link = req.body?.meetingUrl;
  if (typeof link !== "string" || !URL.canParse(link) || new URL(link).protocol !== "https:") {
    res.status(400).json({ error: "Enter a complete HTTPS meeting link." });
    return;
  }

  // The client supplies safe messages for HTTP errors. Hide unexpected network
  // and parsing details because they may include parts of the request or response.
  try {
    const botId = await createBot(link.trim());
    res.status(201).json({ botId });
  } catch (error) {
    const message = error instanceof RecallError
      ? error.message
      : "Could not confirm bot creation. Check the Recall dashboard before retrying.";
    res.status(502).json({ error: message });
  }
}

// Keep this unauthenticated demo on the local machine.
app.post("/api/bots", sendBot);
const server = app.listen(config.port, "127.0.0.1");
await once(server, "listening");
console.log(`Open http://127.0.0.1:${config.port}`);
