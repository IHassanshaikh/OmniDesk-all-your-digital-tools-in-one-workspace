// Shapes shared by the browser and the server. Gemini output is always parsed with these.
import { z } from "zod";

const text = z.string().nullable();
const amount = z.number().nullable();

export const invoiceSchema = z.object({
  vendorName: text,
  customerName: text,
  invoiceNumber: text,
  invoiceDate: text,
  dueDate: text,
  currency: text,
  paymentMethod: text,
  subtotal: amount,
  tax: amount,
  total: amount,
  items: z.array(z.object({ description: z.string(), quantity: amount, unitPrice: amount, amount })),
});
export type InvoiceData = z.infer<typeof invoiceSchema>;

export const summarySchema = z.object({
  title: z.string(),
  summary: z.string(),
  keyPoints: z.array(z.string()),
  dates: z.array(z.object({ date: z.string(), what: z.string() })),
  names: z.array(z.string()),
  actionItems: z.array(z.string()),
});
export type SummaryData = z.infer<typeof summarySchema>;

export const emailSchema = z.object({ subject: z.string(), body: z.string() });

export const rewriteSchema = z.object({ text: z.string() });

export const planSchema = z.object({
  steps: z.array(
    z.object({
      id: z.string(),
      op: z.string(),
      inputs: z.array(z.string()),
      /** JSON-encoded object, because each operation has different options. */
      options: z.string(),
    }),
  ),
  clarification: z.string(),
});
export type RawPlan = z.infer<typeof planSchema>;

/** Largest file the AI routes accept. Vercel limits request bodies to 4.5 MB. */
export const AI_FILE_BYTES = 4 * 1024 * 1024;
export const AI_TEXT_CHARS = 120_000;
