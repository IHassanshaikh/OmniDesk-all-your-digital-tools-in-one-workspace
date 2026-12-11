// Ready-made plans. They skip the AI planner, so they work even when the AI quota is used up
// (steps marked as AI still need it).
import type { RawPlan } from "@/lib/ai/schemas";

const step = (id: string, op: string, input: string, options: object = {}) => ({
  id,
  op,
  inputs: [input],
  options: JSON.stringify(options),
});

export const PRESETS: { title: string; needs: string; prompt: string; plan: RawPlan }[] = [
  {
    title: "Images to WEBP, compressed, in a ZIP",
    needs: "one or more images",
    prompt: "Convert these images into WEBP, compress them and create a ZIP file.",
    plan: {
      clarification: "",
      steps: [
        step("s1", "image-convert", "upload", { format: "webp", quality: 90 }),
        step("s2", "image-compress", "s1", { quality: 75 }),
        step("s3", "zip", "s2"),
      ],
    },
  },
  {
    title: "Invoice to Excel with a payment reminder",
    needs: "an invoice (PDF or image)",
    prompt: "Extract the details from this invoice, put the items into Excel, and draft an email requesting payment.",
    plan: {
      clarification: "",
      steps: [
        step("s1", "invoice-extract", "upload"),
        step("s2", "invoice-to-xlsx", "s1"),
        step("s3", "write-email", "s1", { purpose: "Politely request payment of this invoice", recipient: "the customer named on the invoice" }),
      ],
    },
  },
  {
    title: "Summarise a document into Word",
    needs: "a PDF or text file",
    prompt: "Read this PDF, summarise it, extract all important dates and create a Word document.",
    plan: {
      clarification: "",
      steps: [step("s1", "summarize", "upload"), step("s2", "summary-to-docx", "s1")],
    },
  },
];
