import express from "express";
import { config } from "./config.js";
import { call, parseUpdate, sendText, webhookSecret } from "./telegram.js";
import { processReceipt } from "./process.js";
import { GeminiBusyError } from "./extract.js";

// Telegram may deliver the same update more than once; remember recent ids.
const seen = new Map();
function alreadySeen(id) {
  const now = Date.now();
  for (const [key, t] of seen) if (now - t > 60 * 60 * 1000) seen.delete(key);
  if (seen.has(id)) return true;
  seen.set(id, now);
  return false;
}

function dispatch(update) {
  const msg = parseUpdate(update);
  if (!msg || alreadySeen(msg.updateId)) return;
  handle(msg).catch((err) => console.error(`Unexpected error for update ${msg.updateId}:`, err));
}

async function handle(msg) {
  if (msg.kind === "text" && msg.text.startsWith("/start")) {
    await sendText(
      msg.chatId,
      `👋 Hai! Hantar gambar resit (atau PDF) dan saya akan rekodkan dalam Google Sheets.\n\nID Telegram awak: ${msg.userId}`,
    );
    return;
  }

  const allowed = config.telegram.allowedUserIds;
  if (allowed.length && !allowed.includes(msg.userId)) {
    await sendText(msg.chatId, `⛔ Bot ini peribadi. (ID awak: ${msg.userId})`);
    return;
  }

  try {
    if (msg.kind === "photo" || msg.kind === "document") {
      await processReceipt(msg);
    } else {
      await sendText(msg.chatId, "📸 Hantar gambar resit, saya akan rekodkan dalam Google Sheets.");
    }
  } catch (err) {
    console.error(`Failed to process update ${msg.updateId}:`, err);
    const text =
      err instanceof GeminiBusyError
        ? "⏳ AI Google tengah sibuk sekarang. Cuba hantar resit ni sekali lagi dalam beberapa minit."
        : "⚠️ Maaf, ada masalah semasa memproses resit ni. Cuba hantar sekali lagi.";
    await sendText(msg.chatId, text, msg.messageId);
  }
}

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.send("Resit Telegram bot is running"));

app.post("/telegram", (req, res) => {
  if (req.get("x-telegram-bot-api-secret-token") !== webhookSecret()) {
    return res.sendStatus(401);
  }
  // Acknowledge right away; Telegram retries if we take too long.
  res.sendStatus(200);
  dispatch(req.body);
});

app.listen(config.port, async () => {
  console.log(`Listening on port ${config.port}`);

  if (config.publicUrl) {
    const url = `${config.publicUrl}/telegram`;
    try {
      await call("setWebhook", { url, secret_token: webhookSecret(), allowed_updates: ["message"] });
      console.log(`Telegram webhook set to ${url}`);
    } catch (err) {
      console.error("Could not set the Telegram webhook:", err.message);
    }
  } else {
    console.log("No PUBLIC_URL set: using polling (good for testing on your own computer).");
    poll();
  }
});

async function poll() {
  try {
    await call("deleteWebhook");
  } catch (err) {
    console.error("Could not remove old webhook:", err.message);
  }
  let offset = 0;
  for (;;) {
    try {
      const updates = await call("getUpdates", { offset, timeout: 50, allowed_updates: ["message"] });
      for (const update of updates) {
        offset = update.update_id + 1;
        dispatch(update);
      }
    } catch (err) {
      console.error("Polling error:", err.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}
