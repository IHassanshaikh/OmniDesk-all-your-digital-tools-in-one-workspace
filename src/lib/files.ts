// Shared file handling: limits, type detection by content, naming and downloads.

export const LIMITS = {
  fileBytes: 50 * 1024 * 1024,
  totalBytes: 200 * 1024 * 1024,
  files: 30,
  imagePixels: 50_000_000,
  renderPages: 100,
  ocrPages: 20,
};

export type Format =
  | "png" | "jpg" | "webp" | "gif" | "bmp" | "avif" | "svg"
  | "pdf" | "xlsx" | "csv" | "json" | "txt" | "docx" | "zip";

export const IMAGE_FORMATS: Format[] = ["png", "jpg", "webp", "gif", "bmp", "avif", "svg"];

export const MIME: Record<Format, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  bmp: "image/bmp",
  avif: "image/avif",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  json: "application/json",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  zip: "application/zip",
};

/** An error whose message is safe and useful to show to the user as it is. */
export class UserError extends Error {}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function baseName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  // Strip path separators and characters that are invalid in file names.
  return base.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 120) || "file";
}

export function makeFile(data: BlobPart, name: string, format: Format): File {
  return new File([data], name, { type: MIME[format] });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((value, index) => bytes[offset + index] === value);
}

function ascii(bytes: Uint8Array, from: number, to: number): string {
  return String.fromCharCode(...bytes.subarray(from, to));
}

/** Decides a file's type from its content. The extension only settles ZIP and text subtypes. */
export function sniffFormat(head: Uint8Array, name: string): Format | null {
  const ext = extensionOf(name);
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47])) return "png";
  if (startsWith(head, [0xff, 0xd8, 0xff])) return "jpg";
  if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 12) === "WEBP") return "webp";
  if (ascii(head, 0, 4) === "GIF8") return "gif";
  if (ascii(head, 0, 2) === "BM" && ext === "bmp") return "bmp";
  if (ascii(head, 4, 8) === "ftyp" && /^avi[fs]/.test(ascii(head, 8, 12))) return "avif";
  if (ascii(head, 0, Math.min(head.length, 1024)).includes("%PDF-")) return "pdf";
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04])) {
    if (ext === "xlsx" || ext === "docx") return ext;
    return "zip";
  }
  if (head.includes(0)) return null; // binary data of a type we do not read
  const text = new TextDecoder().decode(head).trimStart().toLowerCase();
  if (ext === "svg" || text.startsWith("<svg")) return text.includes("<svg") ? "svg" : null;
  if (ext === "csv" || ext === "json" || ext === "txt") return ext;
  return null;
}

export async function detectFormat(file: File): Promise<Format | null> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  return sniffFormat(head, file.name);
}

/** Returns a message explaining why the file cannot be used, or null if it can. */
export async function checkFile(file: File, accepts: Format[]): Promise<string | null> {
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > LIMITS.fileBytes) {
    return `${file.name} is ${formatBytes(file.size)}. The limit is ${formatBytes(LIMITS.fileBytes)} per file.`;
  }
  const format = await detectFormat(file);
  const wanted = accepts.map((f) => f.toUpperCase()).join(", ");
  if (!format) {
    const old = ["xls", "doc", "ppt", "xlsx", "docx"].includes(extensionOf(file.name));
    return old
      ? `${file.name} is password-protected or in an older Office format that is not supported.`
      : `${file.name} is not a supported file. Expected ${wanted}.`;
  }
  if (!accepts.includes(format)) {
    return `${file.name} is a ${format.toUpperCase()} file. This step accepts ${wanted}.`;
  }
  return null;
}

export function acceptAttribute(accepts: Format[]): string {
  const extensions = accepts.flatMap((f) => (f === "jpg" ? [".jpg", ".jpeg"] : [`.${f}`]));
  return extensions.join(",");
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Gives repeated names a numeric suffix so nothing is overwritten inside a ZIP or workbook. */
export function uniqueName(name: string, taken: Set<string>): string {
  const ext = extensionOf(name);
  const stem = ext ? name.slice(0, -(ext.length + 1)) : name;
  let candidate = name;
  for (let n = 2; taken.has(candidate.toLowerCase()); n++) {
    candidate = ext ? `${stem} (${n}).${ext}` : `${stem} (${n})`;
  }
  taken.add(candidate.toLowerCase());
  return candidate;
}
