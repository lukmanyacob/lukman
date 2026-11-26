import { Readable } from "node:stream";
import { google } from "googleapis";
import { config } from "./config.js";

export const SHEET_COLUMNS = [
  "date",
  "vendor_name",
  "vendor_tax_id",
  "total_amount",
  "gst_amount",
  "payment_method",
  "expense_category",
  "is_deductible",
  "file_url",
];

let auth;
function getAuth() {
  if (!auth) {
    auth = new google.auth.OAuth2(config.google.clientId(), config.google.clientSecret());
    auth.setCredentials({ refresh_token: config.google.refreshToken() });
  }
  return auth;
}

/** Upload a file into the receipts folder. Returns its web link. */
export async function uploadToDrive(data, mimeType, filename) {
  const drive = google.drive({ version: "v3", auth: getAuth() });
  const res = await drive.files.create({
    requestBody: { name: filename, parents: [config.google.driveFolderId()] },
    media: { mimeType, body: Readable.from(data) },
    fields: "id, webViewLink",
    supportsAllDrives: true,
  });
  return res.data.webViewLink;
}

/** Make sure row 1 holds the column headers. */
export async function ensureHeader() {
  const sheets = google.sheets({ version: "v4", auth: getAuth() });
  const range = `${config.google.sheetName}!A1:I1`;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: config.google.spreadsheetId(),
    range,
  });
  if (!res.data.values?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: config.google.spreadsheetId(),
      range,
      valueInputOption: "RAW",
      requestBody: { values: [SHEET_COLUMNS] },
    });
  }
}

/** Append one receipt as a new row. */
export async function appendReceiptRow(receipt, fileUrl) {
  const sheets = google.sheets({ version: "v4", auth: getAuth() });
  const row = [
    receipt.date ?? "",
    receipt.vendor_name ?? "",
    receipt.vendor_tax_id ?? "",
    receipt.total_amount ?? "",
    receipt.gst_amount ?? "",
    receipt.payment_method ?? "",
    receipt.expense_category ?? "",
    receipt.is_deductible ? "TRUE" : "FALSE",
    fileUrl,
  ];
  await sheets.spreadsheets.values.append({
    spreadsheetId: config.google.spreadsheetId(),
    range: `${config.google.sheetName}!A:I`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [row] },
  });
}
