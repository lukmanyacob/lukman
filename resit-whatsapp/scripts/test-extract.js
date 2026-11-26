// Try the receipt reader on a local file, without WhatsApp or Google.
// Usage: node scripts/test-extract.js path/to/receipt.jpg
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { extractReceipt } from "../src/extract.js";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/test-extract.js <receipt image or pdf>");
  process.exit(1);
}

const types = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" };
const mimeType = types[path.extname(file).toLowerCase()];
if (!mimeType) {
  console.error("Supported: .jpg .jpeg .png .webp .pdf");
  process.exit(1);
}

const result = await extractReceipt(fs.readFileSync(file), mimeType);
console.log(JSON.stringify(result, null, 2));
