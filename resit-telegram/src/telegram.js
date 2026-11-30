import crypto from "node:crypto";
import { config } from "./config.js";

const API = "https://api.telegram.org";

/** Call a Telegram Bot API method. Throws on failure. */
export async function call(method, params = {}) {
  const res = await fetch(`${API}/bot${config.telegram.token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    // Long polling (getUpdates) waits up to params.timeout seconds on purpose.
    signal: AbortSignal.timeout(((params.timeout ?? 0) + 30) * 1000),
  });
  const body = await res.json().catch(() => ({}));
  if (!body.ok) {
    throw new Error(`Telegram ${method} failed: ${res.status} ${body.description ?? ""}`);
  }
  return body.result;
}

/** Send a text reply. Never throws: a failed reply is only logged. */
export async function sendText(chatId, text, replyToMessageId) {
  try {
    await call("sendMessage", {
      chat_id: chatId,
      text,
      ...(replyToMessageId
        ? { reply_parameters: { message_id: replyToMessageId, allow_sending_without_reply: true } }
        : {}),
    });
  } catch (err) {
    console.error("Telegram send failed:", err.message);
  }
}

/** Show "typing…" while we work. */
export async function sendTyping(chatId) {
  try {
    await call("sendChatAction", { chat_id: chatId, action: "typing" });
  } catch {
    // not important
  }
}

/** Download a file the user sent. Returns a Buffer. */
export async function downloadFile(fileId) {
  const file = await call("getFile", { file_id: fileId });
  const res = await fetch(`${API}/file/bot${config.telegram.token()}/${file.file_path}`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Telegram file download failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Secret Telegram sends back in a header so we know webhook calls are real. */
export function webhookSecret() {
  return crypto.createHash("sha256").update(config.telegram.token()).digest("hex").slice(0, 32);
}

/**
 * Turn a Telegram update into something simple.
 * Returns null for updates we ignore, else
 * { updateId, chatId, userId, messageId, caption, kind: "photo"|"document"|"text"|"other", fileId?, mimeType?, text? }
 */
export function parseUpdate(update) {
  const msg = update?.message;
  if (!msg) return null;
  const base = {
    updateId: update.update_id,
    chatId: msg.chat.id,
    userId: String(msg.from?.id ?? ""),
    messageId: msg.message_id,
    caption: msg.caption ?? "",
  };
  if (msg.photo?.length) {
    // Telegram sends several sizes; the last one is the largest. Photos are always JPEG.
    const largest = msg.photo[msg.photo.length - 1];
    return { ...base, kind: "photo", fileId: largest.file_id, mimeType: "image/jpeg" };
  }
  if (msg.document) {
    return { ...base, kind: "document", fileId: msg.document.file_id, mimeType: msg.document.mime_type };
  }
  if (typeof msg.text === "string") {
    return { ...base, kind: "text", text: msg.text };
  }
  return { ...base, kind: "other" };
}
