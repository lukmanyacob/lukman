import { downloadMedia, sendText } from "./whatsapp.js";
import { extractReceipt } from "./extract.js";
import { uploadToDrive, appendReceiptRow } from "./google.js";

const EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

/** Full pipeline for one WhatsApp image/document message. */
export async function processReceiptMessage(msg) {
  const { data, mimeType } = await downloadMedia(msg.mediaId);
  const type = (mimeType || msg.mimeType || "").split(";")[0].trim();

  if (!EXT[type]) {
    await sendText(msg.from, "❌ Jenis fail ini tak disokong. Hantar gambar (JPG/PNG) atau PDF resit.");
    return;
  }

  // Read the receipt first so we can name the Drive file nicely.
  const receipt = await extractReceipt(data, type);
  if (!receipt.is_receipt) {
    await sendText(msg.from, "🤔 Gambar ni nampak macam bukan resit. Cuba ambil gambar resit yang lebih jelas.");
    return;
  }

  const stamp = receipt.date || new Date().toISOString().slice(0, 10);
  const vendor = (receipt.vendor_name || "resit").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 40);
  const filename = `${stamp} ${vendor} ${msg.id.slice(-6)}.${EXT[type]}`;

  const fileUrl = await uploadToDrive(data, type, filename);
  await appendReceiptRow(receipt, fileUrl);

  const amount =
    receipt.total_amount != null
      ? `${receipt.currency ? receipt.currency + " " : ""}${receipt.total_amount.toFixed(2)}`
      : "jumlah tak jelas";
  await sendText(
    msg.from,
    [
      "✅ Resit direkod",
      `🏪 ${receipt.vendor_name ?? "Kedai tak dikenal pasti"}`,
      `📅 ${receipt.date ?? "tarikh tak jelas"}`,
      `💰 ${amount}`,
      `🏷️ ${receipt.expense_category}${receipt.is_deductible ? " (boleh tolak cukai)" : ""}`,
    ].join("\n"),
  );
}
