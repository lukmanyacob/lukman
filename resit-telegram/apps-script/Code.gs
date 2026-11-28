// Paste this into your Google Sheet: Extensions > Apps Script.
// Then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).

const SECRET = 'TUKAR-KATA-RAHSIA-INI';   // must match APPS_SCRIPT_SECRET in Render
const FOLDER_NAME = 'Receipts';           // Drive folder for receipt photos

const HEADERS = ['date', 'vendor_name', 'vendor_tax_id', 'total_amount', 'gst_amount',
  'payment_method', 'expense_category', 'is_deductible', 'file_url'];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return reply({ ok: false, error: 'wrong secret' });

    const folders = DriveApp.getFoldersByName(FOLDER_NAME);
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
    const blob = Utilities.newBlob(Utilities.base64Decode(body.file.data), body.file.mimeType, body.file.name);
    const fileUrl = folder.createFile(blob).getUrl();

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    const r = body.row;
    sheet.appendRow([r.date, r.vendor_name, r.vendor_tax_id, r.total_amount, r.gst_amount,
      r.payment_method, r.expense_category, r.is_deductible, fileUrl]);

    return reply({ ok: true, fileUrl: fileUrl });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function doGet() {
  return reply({ ok: true, message: 'Resit bot script is running' });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
