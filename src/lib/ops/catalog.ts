// Every operation, in one place. Engines are imported only when an operation runs,
// so this file is also safe to import on the server (the AI planner reads it).
import { z } from "zod";
import { IMAGE_FORMATS, type Format } from "@/lib/files";
import { defineOp, type Field, type Operation } from "./types";

const quality = (fallback: number) => z.coerce.number().int().min(1).max(100).default(fallback);
const optionalSize = z.coerce.number().int().min(1).max(20000).optional();
const choices = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));
const angleOf = (allowed: number[]) =>
  z.coerce.number().refine((value) => allowed.includes(value), `Use ${allowed.join(", ")}.`).default(90);

const qualityField: Field = { key: "quality", label: "Quality", type: "range", min: 10, max: 100 };
const imageEngine = () => import("./image");
const pdfEngine = () => import("./pdf");
const renderEngine = () => import("./pdf-render");
const sheetEngine = () => import("./sheet");
const aiEngine = () => import("./ai");

const EVERY_FORMAT: Format[] = [...IMAGE_FORMATS, "pdf", "xlsx", "csv", "json", "txt", "docx", "zip"];
const SCANNABLE: Format[] = ["png", "jpg", "webp", "gif", "bmp", "avif", "pdf"];
const TONES = choices(["professional", "Professional"], ["friendly", "Friendly"], ["formal", "Formal"], ["firm", "Firm but polite"]);

const list: Operation[] = [
  defineOp({
    id: "image-convert",
    title: "Convert images",
    planner: "Change image file format to png, jpg or webp.",
    accepts: IMAGE_FORMATS,
    produces: ["png", "jpg", "webp"],
    options: z.object({ format: z.enum(["png", "jpg", "webp"]).default("webp"), quality: quality(85) }),
    fields: [
      { key: "format", label: "Output format", type: "select", choices: choices(["webp", "WEBP"], ["jpg", "JPG"], ["png", "PNG"]) },
      { ...qualityField, when: (v) => v.format !== "png" },
    ],
    run: async (files, options, context) => (await imageEngine()).convertImages(files, options, context),
  }),
  defineOp({
    id: "image-compress",
    title: "Compress images",
    planner: "Make image files smaller. format auto keeps JPG as JPG and turns others into WEBP.",
    accepts: IMAGE_FORMATS,
    produces: ["jpg", "webp", "png", "gif", "bmp", "avif", "svg"],
    options: z.object({ format: z.enum(["auto", "jpg", "webp"]).default("auto"), quality: quality(70) }),
    fields: [
      { key: "format", label: "Output format", type: "select", choices: choices(["auto", "Automatic"], ["webp", "WEBP"], ["jpg", "JPG"]) },
      qualityField,
    ],
    run: async (files, options, context) => (await imageEngine()).compressImages(files, options, context),
  }),
  defineOp({
    id: "image-resize",
    title: "Resize images",
    planner: "Resize images by percent, or to fit a width and/or height in pixels.",
    accepts: IMAGE_FORMATS,
    produces: ["png", "jpg", "webp"],
    options: z.object({
      mode: z.enum(["percent", "pixels"]).default("percent"),
      percent: z.coerce.number().min(1).max(400).default(50),
      width: optionalSize,
      height: optionalSize,
      keepAspect: z.boolean().default(true),
    }),
    fields: [
      { key: "mode", label: "Resize by", type: "select", choices: choices(["percent", "Percentage"], ["pixels", "Pixels"]) },
      { key: "percent", label: "Percentage", type: "number", min: 1, max: 400, when: (v) => v.mode === "percent" },
      { key: "width", label: "Width (px)", type: "number", min: 1, placeholder: "Auto", when: (v) => v.mode === "pixels" },
      { key: "height", label: "Height (px)", type: "number", min: 1, placeholder: "Auto", when: (v) => v.mode === "pixels" },
      { key: "keepAspect", label: "Keep proportions", type: "checkbox", when: (v) => v.mode === "pixels" },
    ],
    run: async (files, options, context) => (await imageEngine()).resizeImages(files, options, context),
  }),
  defineOp({
    id: "image-rotate",
    title: "Rotate and flip images",
    planner: "Rotate images by 90, 180 or 270 degrees clockwise and/or mirror them.",
    accepts: IMAGE_FORMATS,
    produces: ["png", "jpg", "webp"],
    options: z.object({
      angle: angleOf([0, 90, 180, 270]),
      flipHorizontal: z.boolean().default(false),
      flipVertical: z.boolean().default(false),
    }),
    fields: [
      { key: "angle", label: "Rotate", type: "select", choices: choices(["90", "90° right"], ["180", "180°"], ["270", "90° left"], ["0", "No rotation"]) },
      { key: "flipHorizontal", label: "Mirror left to right", type: "checkbox" },
      { key: "flipVertical", label: "Mirror top to bottom", type: "checkbox" },
    ],
    run: async (files, options, context) => (await imageEngine()).rotateImages(files, options, context),
  }),
  defineOp({
    id: "zip",
    title: "Create ZIP",
    planner: "Bundle any files into one ZIP archive. Usually the last step.",
    accepts: EVERY_FORMAT,
    produces: ["zip"],
    combine: true,
    options: z.object({ name: z.string().max(80).default("omnidesk-files") }),
    fields: [{ key: "name", label: "Archive name", type: "text" }],
    run: async (files, options) => {
      const { zipFiles } = await import("./zip");
      const { baseName } = await import("@/lib/files");
      return { files: [await zipFiles(files, `${baseName(options.name.replace(/\.zip$/i, ""))}.zip`)] };
    },
  }),
  defineOp({
    id: "pdf-merge",
    title: "Merge PDFs",
    planner: "Join several PDFs into one, in order.",
    accepts: ["pdf"],
    produces: ["pdf"],
    combine: true,
    minFiles: 2,
    options: z.object({}),
    run: async (files, _options, context) => (await pdfEngine()).mergePdfs(files, context),
  }),
  defineOp({
    id: "pdf-split",
    title: "Split PDF",
    planner: 'Split a PDF. mode "every" makes one file per page; "ranges" one file per range; "extract" one file with the listed pages. ranges looks like "1-3,5".',
    accepts: ["pdf"],
    produces: ["pdf"],
    options: z.object({ mode: z.enum(["every", "ranges", "extract"]).default("every"), ranges: z.string().max(200).default("") }),
    fields: [
      { key: "mode", label: "How to split", type: "select", choices: choices(["every", "One file per page"], ["extract", "Extract pages into one file"], ["ranges", "One file per range"]) },
      { key: "ranges", label: "Pages", type: "text", placeholder: "1-3, 5", when: (v) => v.mode !== "every" },
    ],
    run: async (files, options, context) => (await pdfEngine()).splitPdf(files, options, context),
  }),
  defineOp({
    id: "pdf-rotate",
    title: "Rotate PDF",
    planner: "Rotate PDF pages clockwise by 90, 180 or 270. Empty pages means all pages.",
    accepts: ["pdf"],
    produces: ["pdf"],
    options: z.object({ angle: angleOf([90, 180, 270]), pages: z.string().max(200).default("") }),
    fields: [
      { key: "angle", label: "Rotate", type: "select", choices: choices(["90", "90° right"], ["180", "180°"], ["270", "90° left"]) },
      { key: "pages", label: "Pages", type: "text", placeholder: "All pages" },
    ],
    run: async (files, options, context) => (await pdfEngine()).rotatePdf(files, options, context),
  }),
  defineOp({
    id: "pdf-to-images",
    title: "PDF to images",
    planner: "Turn every PDF page into a png or jpg image.",
    accepts: ["pdf"],
    produces: ["png", "jpg"],
    options: z.object({ format: z.enum(["png", "jpg"]).default("jpg"), scale: z.coerce.number().min(1).max(3).default(2) }),
    fields: [
      { key: "format", label: "Image format", type: "select", choices: choices(["jpg", "JPG"], ["png", "PNG"]) },
      { key: "scale", label: "Sharpness", type: "select", choices: choices(["1", "Standard"], ["2", "High"], ["3", "Very high"]) },
    ],
    run: async (files, options, context) => (await renderEngine()).pdfToImages(files, options, context),
  }),
  defineOp({
    id: "images-to-pdf",
    title: "Images to PDF",
    planner: "Combine images into one PDF, one image per page.",
    accepts: IMAGE_FORMATS,
    produces: ["pdf"],
    combine: true,
    options: z.object({ pageSize: z.enum(["fit", "a4", "letter"]).default("a4"), margin: z.coerce.number().min(0).max(72).default(24) }),
    fields: [
      { key: "pageSize", label: "Page size", type: "select", choices: choices(["a4", "A4"], ["letter", "US Letter"], ["fit", "Match each image"]) },
      { key: "margin", label: "Margin", type: "select", choices: choices(["0", "None"], ["24", "Small"], ["48", "Large"]) },
    ],
    run: async (files, options, context) => (await pdfEngine()).imagesToPdf(files, options, context),
  }),
  defineOp({
    id: "pdf-text",
    title: "Extract PDF text",
    planner: "Get the selectable text of a PDF as TXT. For scanned PDFs use ocr instead.",
    accepts: ["pdf"],
    produces: ["txt"],
    options: z.object({}),
    run: async (files, _options, context) => (await renderEngine()).pdfToText(files, context),
  }),
  defineOp({
    id: "ocr",
    title: "Image and scan to text",
    planner: "Recognise printed English text in images or scanned PDFs and save it as TXT.",
    accepts: SCANNABLE,
    produces: ["txt"],
    options: z.object({}),
    run: async (files, _options, context) => (await import("./ocr")).recognizeText(files, context),
  }),
  defineOp({
    id: "xlsx-to-csv",
    title: "Excel to CSV",
    planner: "Turn each sheet of an XLSX file into CSV.",
    accepts: ["xlsx"],
    produces: ["csv"],
    options: z.object({}),
    run: async (files, _options, context) => (await sheetEngine()).xlsxToCsv(files, context),
  }),
  defineOp({
    id: "csv-to-xlsx",
    title: "CSV to Excel",
    planner: "Build one XLSX workbook from CSV files, one sheet each.",
    accepts: ["csv"],
    produces: ["xlsx"],
    combine: true,
    options: z.object({}),
    run: async (files, _options, context) => (await sheetEngine()).csvToXlsx(files, context),
  }),
  defineOp({
    id: "xlsx-to-json",
    title: "Excel to JSON",
    planner: "Turn an XLSX file into JSON, using the first row as field names.",
    accepts: ["xlsx"],
    produces: ["json"],
    options: z.object({}),
    run: async (files, _options, context) => (await sheetEngine()).xlsxToJson(files, context),
  }),
  defineOp({
    id: "json-to-xlsx",
    title: "JSON to Excel",
    planner: "Turn a JSON list of records into XLSX. Not for extracted invoices: use invoice-to-xlsx.",
    accepts: ["json"],
    produces: ["xlsx"],
    options: z.object({}),
    run: async (files, _options, context) => (await sheetEngine()).jsonToXlsx(files, context),
  }),
  defineOp({
    id: "invoice-extract",
    title: "Read invoice or receipt",
    planner: "Extract vendor, dates, totals and line items from an invoice or receipt (image or PDF) as JSON.",
    accepts: SCANNABLE,
    produces: ["json"],
    usesAI: true,
    review: true,
    options: z.object({}),
    run: async (files, _options, context) => (await aiEngine()).extractInvoices(files, context),
  }),
  defineOp({
    id: "invoice-to-xlsx",
    title: "Invoice data to Excel",
    planner: "Make an Excel file with the line items from the JSON that invoice-extract produced.",
    accepts: ["json"],
    produces: ["xlsx"],
    combine: true,
    options: z.object({}),
    run: async (files, _options, context) => (await import("./report")).invoiceToXlsx(files, context),
  }),
  defineOp({
    id: "summarize",
    title: "Summarise document",
    planner: "Summarise a PDF or text file and list key points, dates, names and action items, as JSON. Follow with summary-to-docx for a Word file.",
    accepts: ["pdf", "txt"],
    produces: ["json"],
    usesAI: true,
    options: z.object({ language: z.string().max(40).default("English") }),
    fields: [{ key: "language", label: "Summary language", type: "text" }],
    run: async (files, options, context) => (await aiEngine()).summarize(files, options, context),
  }),
  defineOp({
    id: "summary-to-docx",
    title: "Summary to Word",
    planner: "Make a Word document from the JSON that summarize produced.",
    accepts: ["json"],
    produces: ["docx"],
    options: z.object({}),
    run: async (files, _options, context) => (await import("./report")).summaryToDocx(files, context),
  }),
  defineOp({
    id: "write-email",
    title: "Draft email",
    planner: "Draft an email (never sends it). Can use earlier JSON or text outputs as facts. Put what the email is for in purpose.",
    accepts: ["json", "txt", "csv", "pdf"],
    produces: ["txt"],
    minFiles: 0,
    combine: true,
    usesAI: true,
    options: z.object({
      recipient: z.string().max(200).default(""),
      purpose: z.string().max(1000).default(""),
      keyPoints: z.string().max(3000).default(""),
      tone: z.enum(["professional", "friendly", "formal", "firm"]).default("professional"),
      length: z.enum(["short", "medium", "long"]).default("short"),
      language: z.string().max(40).default("English"),
    }),
    fields: [
      { key: "recipient", label: "Who is it to?", type: "text", placeholder: "e.g. a client who has an unpaid invoice" },
      { key: "purpose", label: "What is it for?", type: "text", placeholder: "e.g. ask for payment" },
      { key: "keyPoints", label: "Key points", type: "textarea", placeholder: "One per line" },
      { key: "tone", label: "Tone", type: "select", choices: TONES },
      { key: "length", label: "Length", type: "select", choices: choices(["short", "Short"], ["medium", "Medium"], ["long", "Long"]) },
      { key: "language", label: "Language", type: "text" },
    ],
    run: async (files, options, context) => (await aiEngine()).writeEmail(files, options, context),
  }),
  defineOp({
    id: "rewrite-text",
    title: "Rewrite text",
    planner: "Fix grammar, rewrite, shorten, expand or translate the text of a TXT or PDF file.",
    accepts: ["txt", "pdf"],
    produces: ["txt"],
    usesAI: true,
    options: z.object({
      mode: z.enum(["grammar", "rewrite", "shorten", "expand", "translate"]).default("grammar"),
      tone: z.enum(["professional", "friendly", "formal", "firm"]).default("professional"),
      language: z.string().max(40).default("English"),
    }),
    fields: [
      { key: "mode", label: "What should happen?", type: "select", choices: choices(["grammar", "Fix grammar and spelling"], ["rewrite", "Rewrite"], ["shorten", "Make shorter"], ["expand", "Make longer"], ["translate", "Translate"]) },
      { key: "tone", label: "Tone", type: "select", choices: TONES, when: (v) => v.mode !== "grammar" && v.mode !== "translate" },
      { key: "language", label: "Translate into", type: "text", when: (v) => v.mode === "translate" },
    ],
    run: async (files, options, context) => (await aiEngine()).rewriteText(files, options, context),
  }),
];

export const operations: ReadonlyMap<string, Operation> = new Map(list.map((op) => [op.id, op]));

export function getOperation(id: string): Operation {
  const operation = operations.get(id);
  if (!operation) throw new Error(`Unknown operation: ${id}`);
  return operation;
}
