import { downloadFile, sendText, sendTyping } from "./telegram.js";
import { extractReceipt } from "./extract.js";
import { saveReceipt } from "./sheet.js";

const EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Full pipeline for one photo/document message. */
export async function processReceipt(msg) {
  const type = (msg.mimeType || "").split(";")[0].trim().toLowerCase();
  if (!EXT[type]) {
    await sendText(msg.chatId, "❌ Jenis fail ini tak disokong. Hantar gambar (JPG/PNG) atau PDF resit.", msg.messageId);
    return;
  }

  await sendTyping(msg.chatId);
  const data = await downloadFile(msg.fileId);
  console.log(`[${msg.updateId}] downloaded ${data.length} bytes (${type})`);

  // Read the receipt first so we can name the Drive file nicely.
  const receipt = await extractReceipt(data, type, msg.caption);
  console.log(`[${msg.updateId}] read: ${receipt.vendor_name} ${receipt.date} ${receipt.total_amount}`);
  if (!receipt.is_receipt) {
    await sendText(
      msg.chatId,
      "🤔 Gambar ni nampak macam bukan resit. Cuba ambil gambar resit yang lebih jelas.",
      msg.messageId,
    );
    return;
  }

  const stamp = receipt.date || new Date().toISOString().slice(0, 10);
  const vendor = (receipt.vendor_name || "resit").replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 40);
  const filename = `${stamp} ${vendor} ${msg.chatId}-${msg.messageId}.${EXT[type]}`;

  await saveReceipt(receipt, data, type, filename);
  console.log(`[${msg.updateId}] saved to Google Sheets`);

  const amount =
    receipt.total_amount != null
      ? `${receipt.currency ? receipt.currency + " " : ""}${receipt.total_amount.toFixed(2)}`
      : "jumlah tak jelas";
  await sendText(
    msg.chatId,
    [
      "✅ Resit direkod",
      `🏪 ${receipt.vendor_name ?? "Kedai tak dikenal pasti"}`,
      `📅 ${receipt.date ?? "tarikh tak jelas"}`,
      `💰 ${amount}`,
      `🏷️ ${receipt.expense_category}${receipt.is_deductible ? " (boleh tolak cukai)" : ""}`,
    ].join("\n"),
    msg.messageId,
  );
}
