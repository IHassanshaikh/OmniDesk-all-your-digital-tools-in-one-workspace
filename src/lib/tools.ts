// The tool registry. A tool appears in the UI only if it is listed here, and only finished tools are.
import {
  Binary, Braces, CaseSensitive, Combine, FileImage, FileJson, FileOutput, FileSpreadsheet, FileText,
  Image as ImageIcon, LayoutGrid, Mail, Minimize2, PenLine, QrCode, Receipt, RotateCw, ScanText, Scaling,
  Scissors, ScrollText, Sheet, Table, Type, Wrench, Briefcase, type LucideIcon,
} from "lucide-react";
import type { Format } from "@/lib/files";

export type CategoryId = "image" | "pdf" | "spreadsheet" | "ocr" | "business" | "writing" | "utility";

export interface Category {
  id: CategoryId;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const categories: Category[] = [
  { id: "image", title: "Image Studio", description: "Convert, compress, resize and rotate images.", icon: ImageIcon },
  { id: "pdf", title: "PDF Studio", description: "Merge, split, reorder and convert PDF files.", icon: FileText },
  { id: "spreadsheet", title: "Spreadsheets", description: "Move data between Excel, CSV and JSON.", icon: Sheet },
  { id: "ocr", title: "OCR and Extraction", description: "Get text and invoice data out of scans.", icon: ScanText },
  { id: "business", title: "Business Documents", description: "Create invoices, quotes and receipts.", icon: Briefcase },
  { id: "writing", title: "AI Writing", description: "Draft emails, summarise and rewrite.", icon: PenLine },
  { id: "utility", title: "Everyday Utilities", description: "Small helpers for text and code.", icon: Wrench },
];

export type CustomTool =
  | "pdf-organize" | "invoice-generator" | "json-formatter" | "base64" | "word-counter" | "case-converter" | "qr-code";

export interface Tool {
  slug: string;
  title: string;
  description: string;
  category: CategoryId;
  icon: LucideIcon;
  /** Operation the page runs. Custom tools have their own screen instead. */
  op?: string;
  custom?: CustomTool;
  /** Option values fixed or pre-filled by this page. */
  preset?: Record<string, unknown>;
  /** Fields that the preset makes pointless on this page. */
  hide?: string[];
  /** Narrows the file types this page takes. */
  accepts?: Format[];
  /** Lets people type or paste text instead of uploading a file. */
  paste?: { label: string; placeholder: string };
  popular?: boolean;
}

function converter(from: Format, to: "png" | "jpg" | "webp", popular = false): Tool {
  return {
    slug: `${from}-to-${to}`,
    title: `${from.toUpperCase()} to ${to.toUpperCase()}`,
    description: `Convert ${from.toUpperCase()} images to ${to.toUpperCase()}, one or many at a time.`,
    category: "image",
    icon: FileImage,
    op: "image-convert",
    preset: { format: to },
    hide: ["format"],
    accepts: [from],
    popular,
  };
}

export const tools: Tool[] = [
  { slug: "image-converter", title: "Image Converter", description: "Convert PNG, JPG, WEBP, AVIF, BMP, GIF and SVG to PNG, JPG or WEBP.", category: "image", icon: FileImage, op: "image-convert" },
  { slug: "image-compress", title: "Image Compressor", description: "Make images smaller and see how much space you saved.", category: "image", icon: Minimize2, op: "image-compress", popular: true },
  { slug: "image-resize", title: "Image Resizer", description: "Resize by percentage or pixels, keeping proportions.", category: "image", icon: Scaling, op: "image-resize" },
  { slug: "image-rotate", title: "Rotate and Flip", description: "Turn or mirror images.", category: "image", icon: RotateCw, op: "image-rotate" },
  converter("jpg", "webp", true),
  converter("png", "webp"),
  converter("png", "jpg"),
  converter("jpg", "png"),
  converter("webp", "png"),
  converter("webp", "jpg"),
  converter("svg", "png"),

  { slug: "pdf-merge", title: "Merge PDF", description: "Join several PDFs into one, in the order you choose.", category: "pdf", icon: Combine, op: "pdf-merge", popular: true },
  { slug: "pdf-split", title: "Split PDF", description: "Split into pages or ranges, or extract the pages you need.", category: "pdf", icon: Scissors, op: "pdf-split", popular: true },
  { slug: "pdf-organize", title: "Organise PDF Pages", description: "Reorder, rotate and delete pages with previews.", category: "pdf", icon: LayoutGrid, custom: "pdf-organize" },
  { slug: "pdf-rotate", title: "Rotate PDF", description: "Rotate all pages or just some of them.", category: "pdf", icon: RotateCw, op: "pdf-rotate" },
  { slug: "pdf-to-images", title: "PDF to Images", description: "Save every page as a JPG or PNG.", category: "pdf", icon: FileOutput, op: "pdf-to-images", popular: true },
  { slug: "jpg-to-pdf", title: "Images to PDF", description: "Combine JPG, PNG and other images into one PDF.", category: "pdf", icon: FileText, op: "images-to-pdf", popular: true },
  { slug: "pdf-to-text", title: "PDF to Text", description: "Pull the selectable text out of a PDF.", category: "pdf", icon: ScrollText, op: "pdf-text" },

  { slug: "xlsx-to-csv", title: "Excel to CSV", description: "Save each sheet of a workbook as CSV.", category: "spreadsheet", icon: Table, op: "xlsx-to-csv", popular: true },
  { slug: "csv-to-xlsx", title: "CSV to Excel", description: "Turn CSV files into an XLSX workbook.", category: "spreadsheet", icon: FileSpreadsheet, op: "csv-to-xlsx" },
  { slug: "xlsx-to-json", title: "Excel to JSON", description: "Convert rows to JSON using the header row.", category: "spreadsheet", icon: FileJson, op: "xlsx-to-json" },
  { slug: "json-to-xlsx", title: "JSON to Excel", description: "Turn a list of records into a spreadsheet.", category: "spreadsheet", icon: FileSpreadsheet, op: "json-to-xlsx" },

  { slug: "ocr-image-to-text", title: "Image and Scan to Text", description: "Read printed English text from photos and scanned PDFs.", category: "ocr", icon: ScanText, op: "ocr", popular: true },
  { slug: "invoice-extractor", title: "Invoice and Receipt Reader", description: "Pull vendor, dates, totals and line items into editable fields.", category: "ocr", icon: Receipt, op: "invoice-extract" },

  { slug: "invoice-generator", title: "Invoice Generator", description: "Create invoices, quotes and receipts with a live preview and PDF download.", category: "business", icon: Receipt, custom: "invoice-generator", popular: true },

  { slug: "email-writer", title: "Email Writer", description: "Draft an email from a few notes. You review and send it yourself.", category: "writing", icon: Mail, op: "write-email", popular: true },
  { slug: "summarizer", title: "Document Summariser", description: "Summary, key points, dates and action items, with a Word download.", category: "writing", icon: ScrollText, op: "summarize", paste: { label: "Or paste text", placeholder: "Paste the text to summarise" } },
  { slug: "text-rewriter", title: "Grammar and Rewrite", description: "Fix grammar, change tone, shorten or translate.", category: "writing", icon: PenLine, op: "rewrite-text", paste: { label: "Or paste text", placeholder: "Paste your text here" } },

  { slug: "json-formatter", title: "JSON Formatter", description: "Format, minify and check JSON.", category: "utility", icon: Braces, custom: "json-formatter" },
  { slug: "base64", title: "Base64 Encode and Decode", description: "Convert text to and from Base64.", category: "utility", icon: Binary, custom: "base64" },
  { slug: "word-counter", title: "Word Counter", description: "Words, characters, sentences and reading time.", category: "utility", icon: Type, custom: "word-counter" },
  { slug: "case-converter", title: "Case Converter", description: "UPPER, lower, Title, camelCase and more.", category: "utility", icon: CaseSensitive, custom: "case-converter" },
  { slug: "qr-code", title: "QR Code Generator", description: "Make a QR code for a link or any text.", category: "utility", icon: QrCode, custom: "qr-code" },
];

export const getTool = (slug: string) => tools.find((tool) => tool.slug === slug);
export const getCategory = (id: string) => categories.find((category) => category.id === id);
export const toolsIn = (id: CategoryId) => tools.filter((tool) => tool.category === id);

/** Every word typed must appear somewhere in the tool's text. */
export function searchTools(query: string): Tool[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const score = (tool: Tool) => (words.every((word) => tool.title.toLowerCase().includes(word)) ? 0 : 1);
  return tools
    .filter((tool) => {
      const haystack = `${tool.title} ${tool.description} ${tool.category} ${tool.slug}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => score(a) - score(b));
}
