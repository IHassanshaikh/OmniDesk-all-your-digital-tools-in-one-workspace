// Operations that send content to Gemini through our server routes.
import { callAi } from "@/lib/ai/client";
import {
  AI_FILE_BYTES, AI_TEXT_CHARS, emailSchema, invoiceSchema, rewriteSchema, summarySchema,
} from "@/lib/ai/schemas";
import { baseName, detectFormat, formatBytes, makeFile, UserError } from "@/lib/files";
import type { OpResult, RunContext } from "./types";

/** Shrinks large photos so they fit the upload limit; PDFs are sent as they are. */
async function prepareUpload(file: File): Promise<File> {
  if ((await detectFormat(file)) !== "pdf") {
    const { createCanvas, decodeImage, encodeCanvas } = await import("./image");
    const image = await decodeImage(file);
    const scale = Math.min(1, 2200 / Math.max(image.width, image.height));
    const { canvas, context } = createCanvas(image.width * scale, image.height * scale);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
    image.close();
    return makeFile(await encodeCanvas(canvas, "jpg", 88), `${baseName(file.name)}.jpg`, "jpg");
  }
  if (file.size > AI_FILE_BYTES) {
    throw new UserError(`${file.name} is too large for AI reading (limit ${formatBytes(AI_FILE_BYTES)}).`);
  }
  return file;
}

/** Text of a TXT, CSV, JSON or PDF file, for operations that only need the words. */
export async function textOf(file: File, context: RunContext): Promise<string> {
  if ((await detectFormat(file)) !== "pdf") return file.text();
  const { readPdfText } = await import("./pdf-render");
  const text = (await readPdfText(file, context)).join("\n\n").trim();
  if (!text) {
    throw new UserError(`${file.name} has no selectable text. Run "Image and scan to text" on it first.`);
  }
  return text;
}

function limitText(text: string, notes: string[]): string {
  if (text.length <= AI_TEXT_CHARS) return text;
  notes.push("The text was very long, so only the first part was used.");
  return text.slice(0, AI_TEXT_CHARS);
}

export async function extractInvoices(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  for (const [index, file] of files.entries()) {
    context.signal.throwIfAborted();
    context.progress(index / files.length, `Reading ${file.name}`);
    const form = new FormData();
    form.set("file", await prepareUpload(file));
    const data = await callAi("extract", form, invoiceSchema, context.signal);
    out.push(makeFile(JSON.stringify(data, null, 2), `${baseName(file.name)}-data.json`, "json"));
  }
  context.progress(1);
  // Arithmetic checks are shown live next to the editable fields, so they are not repeated here.
  return { files: out };
}

export async function summarize(
  files: File[],
  options: { language: string },
  context: RunContext,
): Promise<OpResult> {
  const out: File[] = [];
  const notes: string[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const text = limitText(await textOf(file, context), notes);
    context.progress(0.5, `Summarising ${file.name}`);
    const data = await callAi(
      "write",
      { task: "summarize", text, language: options.language },
      summarySchema,
      context.signal,
    );
    out.push(makeFile(JSON.stringify(data, null, 2), `${baseName(file.name)}-summary.json`, "json"));
  }
  context.progress(1);
  return { files: out, notes };
}

export interface EmailOptions {
  recipient: string;
  purpose: string;
  keyPoints: string;
  tone: string;
  length: string;
  language: string;
}

export async function writeEmail(files: File[], options: EmailOptions, context: RunContext): Promise<OpResult> {
  const notes: string[] = [];
  const parts: string[] = [];
  for (const file of files) parts.push(`--- ${file.name} ---\n${await textOf(file, context)}`);
  if (!options.purpose.trim() && parts.length === 0) throw new UserError("Describe what the email is for.");
  context.progress(0.4, "Drafting the email");
  const email = await callAi(
    "write",
    { task: "email", ...options, text: limitText(parts.join("\n\n"), notes) },
    emailSchema,
    context.signal,
  );
  context.progress(1);
  return { files: [makeFile(`Subject: ${email.subject}\n\n${email.body}\n`, "email-draft.txt", "txt")], notes };
}

export async function rewriteText(
  files: File[],
  options: { mode: string; tone: string; language: string },
  context: RunContext,
): Promise<OpResult> {
  const out: File[] = [];
  const notes: string[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const text = limitText(await textOf(file, context), notes);
    context.progress(0.5, "Writing");
    const result = await callAi("write", { task: "rewrite", text, ...options }, rewriteSchema, context.signal);
    out.push(makeFile(result.text, `${baseName(file.name)}-${options.mode}.txt`, "txt"));
  }
  context.progress(1);
  return { files: out, notes };
}
