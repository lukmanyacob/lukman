import express from "express";
import { config } from "./config.js";
import { parseIncoming, isValidSignature, sendText } from "./whatsapp.js";
import { processReceiptMessage } from "./process.js";
import { ensureHeader } from "./google.js";

const app = express();
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.get("/", (_req, res) => res.send("Resit WhatsApp bot is running"));

// Meta calls this once when you register the webhook URL.
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === config.whatsapp.verifyToken()) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// WhatsApp may deliver the same message more than once; remember recent ids.
const seen = new Map();
function alreadySeen(id) {
  const now = Date.now();
  for (const [key, t] of seen) if (now - t > 60 * 60 * 1000) seen.delete(key);
  if (seen.has(id)) return true;
  seen.set(id, now);
  return false;
}

app.post("/webhook", (req, res) => {
  if (!isValidSignature(req.rawBody, req.get("x-hub-signature-256"))) {
    return res.sendStatus(401);
  }
  // Acknowledge right away; Meta retries if we take too long.
  res.sendStatus(200);

  for (const msg of parseIncoming(req.body)) {
    if (alreadySeen(msg.id)) continue;
    const allowed = config.whatsapp.allowedNumbers;
    if (allowed.length && !allowed.includes(msg.from)) {
      console.log(`Ignoring message from unlisted number ${msg.from}`);
      continue;
    }
    handle(msg).catch((err) => console.error(`Unexpected error for ${msg.id}:`, err));
  }
});

async function handle(msg) {
  try {
    if (msg.kind === "image" || msg.kind === "document") {
      await processReceiptMessage(msg);
    } else {
      await sendText(msg.from, "👋 Hantar gambar resit (atau PDF) dan saya akan rekodkan dalam Google Sheets.");
    }
  } catch (err) {
    console.error(`Failed to process message ${msg.id}:`, err);
    await sendText(msg.from, "⚠️ Maaf, ada masalah semasa memproses resit ni. Cuba hantar sekali lagi.");
  }
}

app.listen(config.port, async () => {
  console.log(`Listening on port ${config.port}`);
  try {
    await ensureHeader();
  } catch (err) {
    console.error("Could not prepare the Google Sheet header:", err.message);
  }
});
