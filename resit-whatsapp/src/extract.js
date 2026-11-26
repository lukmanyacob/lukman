import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { config } from "./config.js";

export const EXPENSE_CATEGORIES = [
  "Groceries",
  "Meals & Entertainment",
  "Travel",
  "Fuel & Transport",
  "Office Supplies",
  "Utilities",
  "Software & Subscriptions",
  "Equipment",
  "Medical",
  "Other",
];

export const ReceiptSchema = z.object({
  date: z.string().nullable().describe("Transaction date in YYYY-MM-DD format, or null if not visible"),
  vendor_name: z.string().nullable().describe("Store / business name"),
  vendor_tax_id: z
    .string()
    .nullable()
    .describe("Vendor tax registration number exactly as printed (ABN, SST/GST no., TIN, etc.)"),
  total_amount: z.number().nullable().describe("Final total paid, as a number without currency symbol"),
  gst_amount: z
    .number()
    .nullable()
    .describe("GST / SST / VAT amount included in the total, or null if not shown"),
  currency: z.string().nullable().describe("ISO currency code if it can be inferred, e.g. AUD, MYR"),
  payment_method: z
    .string()
    .nullable()
    .describe("e.g. Cash, Mastercard, Visa, EFTPOS, Debit Card, E-Wallet"),
  expense_category: z.enum(EXPENSE_CATEGORIES),
  is_deductible: z
    .boolean()
    .describe("Best guess whether this is likely a tax-deductible business expense"),
  is_receipt: z.boolean().describe("False if the image is not a receipt or invoice at all"),
});

const SYSTEM_PROMPT = `You read photos and PDFs of receipts and invoices and extract bookkeeping fields.

Rules:
- Copy numbers exactly as printed. total_amount is the final amount paid (after discounts, including tax).
- If the receipt states tax "included" (e.g. "GST included in total", "Total includes GST"), put that tax figure in gst_amount.
- Use null for any field that is not visible or cannot be read with confidence. Do not guess dates or amounts.
- Convert dates to YYYY-MM-DD. Receipts from Australia, Malaysia and the UK use day/month order.
- is_deductible: true for typical business costs (office supplies, software, business travel, fuel, equipment, client meals); false for personal groceries, personal items and household shopping.
- If the image is not a receipt or invoice, set is_receipt to false and the other fields to null / "Other" / false.`;

const client = new Anthropic();

/**
 * Extract receipt fields from an image or PDF.
 * @param {Buffer} data  file bytes
 * @param {string} mimeType  e.g. image/jpeg, image/png, image/webp, application/pdf
 */
export async function extractReceipt(data, mimeType) {
  const base64 = data.toString("base64");
  const fileBlock =
    mimeType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }
      : { type: "image", source: { type: "base64", media_type: normaliseImageType(mimeType), data: base64 } };

  const response = await client.beta.messages.parse({
    model: config.claude.model,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    output_config: {
      effort: "low",
      format: betaZodOutputFormat(ReceiptSchema),
    },
    // If the main model declines a request, the API retries it on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [fileBlock, { type: "text", text: "Extract the fields from this receipt." }],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Claude menolak memproses gambar ini");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new Error(`Gagal baca resit (stop_reason=${response.stop_reason})`);
  }
  return response.parsed_output;
}

function normaliseImageType(mimeType) {
  const supported = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  const base = (mimeType || "").split(";")[0].trim().toLowerCase();
  if (supported.includes(base)) return base;
  if (base === "image/jpg") return "image/jpeg";
  throw new Error(`Jenis fail tidak disokong: ${mimeType}`);
}
