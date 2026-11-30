import { config } from "./config.js";

/**
 * Send the receipt to the Google Apps Script web app (apps-script/Code.gs),
 * which saves the file in Drive and appends a row to the Sheet.
 * Returns the Drive link of the saved file.
 */
export async function saveReceipt(receipt, data, mimeType, filename) {
  const res = await fetch(config.appsScript.url(), {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      secret: config.appsScript.secret(),
      file: { name: filename, mimeType, data: data.toString("base64") },
      row: {
        date: receipt.date ?? "",
        vendor_name: receipt.vendor_name ?? "",
        vendor_tax_id: receipt.vendor_tax_id ?? "",
        total_amount: receipt.total_amount ?? "",
        gst_amount: receipt.gst_amount ?? "",
        payment_method: receipt.payment_method ?? "",
        expense_category: receipt.expense_category ?? "",
        is_deductible: Boolean(receipt.is_deductible),
      },
    }),
    redirect: "follow",
    signal: AbortSignal.timeout(90_000),
  });

  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`Apps Script gave an unexpected reply (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!body.ok) throw new Error(`Apps Script error: ${body.error}`);
  return body.fileUrl;
}
