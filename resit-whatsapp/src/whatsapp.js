import crypto from "node:crypto";
import { config } from "./config.js";

const graph = () => `https://graph.facebook.com/${config.whatsapp.graphVersion}`;
const authHeader = () => ({ Authorization: `Bearer ${config.whatsapp.token()}` });

/** Download a media file sent to the WhatsApp number. Returns { data: Buffer, mimeType }. */
export async function downloadMedia(mediaId) {
  const metaRes = await fetch(`${graph()}/${mediaId}`, { headers: authHeader() });
  if (!metaRes.ok) {
    throw new Error(`WhatsApp media lookup failed: ${metaRes.status} ${await metaRes.text()}`);
  }
  const meta = await metaRes.json();

  const fileRes = await fetch(meta.url, { headers: authHeader() });
  if (!fileRes.ok) {
    throw new Error(`WhatsApp media download failed: ${fileRes.status}`);
  }
  const data = Buffer.from(await fileRes.arrayBuffer());
  return { data, mimeType: meta.mime_type };
}

/** Send a plain text reply. Never throws: a failed reply is only logged. */
export async function sendText(to, body) {
  try {
    const res = await fetch(`${graph()}/${config.whatsapp.phoneNumberId()}/messages`, {
      method: "POST",
      headers: { ...authHeader(), "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body },
      }),
    });
    if (!res.ok) {
      console.error("WhatsApp send failed:", res.status, await res.text());
    }
  } catch (err) {
    console.error("WhatsApp send failed:", err.message);
  }
}

/** Verify Meta's X-Hub-Signature-256 header against the raw request body. */
export function isValidSignature(rawBody, signatureHeader) {
  if (!config.whatsapp.appSecret) return true; // signature check disabled
  if (!rawBody || !signatureHeader?.startsWith("sha256=")) return false;
  const expected = crypto
    .createHmac("sha256", config.whatsapp.appSecret)
    .update(rawBody)
    .digest("hex");
  const given = signatureHeader.slice("sha256=".length);
  return (
    given.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"))
  );
}

/**
 * Pull the messages we care about out of a webhook payload.
 * Returns [{ id, from, kind: "image"|"document"|"text"|"other", mediaId?, mimeType?, filename?, text? }]
 */
export function parseIncoming(body) {
  const out = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const msg of change.value?.messages ?? []) {
        const base = { id: msg.id, from: msg.from };
        if (msg.type === "image") {
          out.push({ ...base, kind: "image", mediaId: msg.image.id, mimeType: msg.image.mime_type });
        } else if (msg.type === "document") {
          out.push({
            ...base,
            kind: "document",
            mediaId: msg.document.id,
            mimeType: msg.document.mime_type,
            filename: msg.document.filename,
          });
        } else if (msg.type === "text") {
          out.push({ ...base, kind: "text", text: msg.text?.body ?? "" });
        } else {
          out.push({ ...base, kind: "other" });
        }
      }
    }
  }
  return out;
}
