import { ApiError, GoogleGenAI, createPartFromBase64, createUserContent } from "@google/genai";
import { z } from "zod";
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
  currency: z.string().nullable().describe("ISO currency code if it can be inferred, e.g. MYR, AUD"),
  payment_method: z
    .string()
    .nullable()
    .describe("e.g. Cash, Mastercard, Visa, Debit Card, E-Wallet, DuitNow"),
  expense_category: z.enum(EXPENSE_CATEGORIES),
  is_deductible: z
    .boolean()
    .describe("Best guess whether this is likely a tax-deductible business expense"),
  is_receipt: z.boolean().describe("False if the image is not a receipt or invoice at all"),
});

// Gemini accepts a subset of JSON Schema; drop the "$schema" marker zod adds.
const { $schema, ...RESPONSE_JSON_SCHEMA } = z.toJSONSchema(ReceiptSchema);

const SYSTEM_PROMPT = `You read photos and PDFs of receipts and invoices and extract bookkeeping fields.

Rules:
- Copy numbers exactly as printed. total_amount is the final amount paid (after discounts, including tax).
- If the receipt states tax "included" (e.g. "GST included in total", "SST 6%"), put that tax figure in gst_amount.
- Use null for any field that is not visible or cannot be read with confidence. Do not guess dates or amounts.
- Convert dates to YYYY-MM-DD. Receipts from Malaysia, Australia and the UK use day/month order.
- is_deductible: true for typical business costs (office supplies, software, business travel, fuel, equipment); false for personal groceries, personal items and household shopping. Meals and food are personal (false) unless the user's note says they were for work or business.
- The user may add a short note with the photo (for example a date, or "kerja" meaning work). Use it to fill in or correct fields that are unclear or missing on the receipt.
- If the image is not a receipt or invoice, set is_receipt to false and the other fields to null / "Other" / false.`;

const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-3.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash"];

export class GeminiBusyError extends Error {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Free-tier Gemini models are sometimes overloaded (503), out of quota (429) or
 * retired (404). Retry briefly, then move on to the next model.
 */
async function generateWithFallback(request) {
  const models = [...new Set([config.gemini.model, ...FALLBACK_MODELS])];
  let busy = false;
  for (const model of models) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await client().models.generateContent({ model, ...request });
      } catch (err) {
        const status = err instanceof ApiError ? err.status : undefined;
        if (status === 503 || status === 500) {
          busy = true;
          console.warn(`Gemini ${model} busy (${status}), attempt ${attempt}`);
          if (attempt === 1) {
            await sleep(3000);
            continue;
          }
        } else if (status === 429) {
          busy = true;
          console.warn(`Gemini ${model} quota reached (429)`);
        } else if (status === 404) {
          console.warn(`Gemini model ${model} not found`);
        } else {
          throw err;
        }
        break; // try the next model
      }
    }
  }
  if (busy) throw new GeminiBusyError("All Gemini models are busy or out of quota");
  throw new Error(`None of these Gemini models are available: ${models.join(", ")}`);
}

let ai;
function client() {
  // v1beta carries the newest models and the "-latest" aliases; v1 (the SDK default) does not.
  if (!ai) {
    ai = new GoogleGenAI({
      apiKey: config.gemini.apiKey(),
      apiVersion: "v1beta",
      httpOptions: { timeout: 60_000 },
    });
  }
  return ai;
}

/**
 * Extract receipt fields from an image or PDF.
 * @param {Buffer} data  file bytes
 * @param {string} mimeType  e.g. image/jpeg, image/png, image/webp, application/pdf
 * @param {string} [note]  optional caption the user typed with the photo
 */
export async function extractReceipt(data, mimeType, note) {
  const request = {
    contents: createUserContent([
      createPartFromBase64(data.toString("base64"), mimeType),
      note?.trim()
        ? `Extract the fields from this receipt.\n\nNote from the user who sent it: ${note.trim()}`
        : "Extract the fields from this receipt.",
    ]),
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: RESPONSE_JSON_SCHEMA,
      temperature: 0,
    },
  };

  const response = await generateWithFallback(request);

  const text = response.text;
  if (!text) {
    const reason = response.candidates?.[0]?.finishReason ?? response.promptFeedback?.blockReason;
    throw new Error(`Gemini tidak memberi jawapan (${reason ?? "sebab tidak diketahui"})`);
  }
  return ReceiptSchema.parse(JSON.parse(text));
}
