// PDF editing with pdf-lib. Runs in the browser (and in tests under Node).
import { degrees, PDFDocument } from "pdf-lib";
import { baseName, makeFile, UserError } from "@/lib/files";
import type { OpResult, RunContext } from "./types";

export async function loadPdf(file: File): Promise<PDFDocument> {
  try {
    const document = await PDFDocument.load(await file.arrayBuffer());
    document.getPageCount(); // pdf-lib accepts some broken files and only fails here
    return document;
  } catch (error) {
    if (error instanceof Error && /encrypted/i.test(error.message)) {
      throw new UserError(`${file.name} is password-protected. Remove the password and try again.`);
    }
    throw new UserError(`${file.name} could not be read. The PDF may be damaged.`);
  }
}

async function savePdf(document: PDFDocument, name: string): Promise<File> {
  return makeFile((await document.save()) as Uint8Array<ArrayBuffer>, name, "pdf");
}

/** Turns "1-3, 5" into zero-based page groups [[0,1,2],[4]]. */
export function parseRanges(input: string, pageCount: number): number[][] {
  const parts = input.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) throw new UserError('Enter the pages you want, for example "1-3, 5".');
  return parts.map((part) => {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) throw new UserError(`"${part}" is not a page or a page range.`);
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (from < 1 || to < from || to > pageCount) {
      throw new UserError(`"${part}" is outside this ${pageCount}-page document.`);
    }
    return Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
  });
}

async function pickPages(source: PDFDocument, pages: { index: number; rotate?: number }[], name: string) {
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, pages.map((page) => page.index));
  copied.forEach((page, i) => {
    const extra = pages[i].rotate ?? 0;
    if (extra) page.setRotation(degrees((page.getRotation().angle + extra) % 360));
    output.addPage(page);
  });
  return savePdf(output, name);
}

export async function mergePdfs(files: File[], context: RunContext): Promise<OpResult> {
  const output = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    context.signal.throwIfAborted();
    context.progress(index / files.length, `Adding ${file.name}`);
    const source = await loadPdf(file);
    const pages = await output.copyPages(source, source.getPageIndices());
    pages.forEach((page) => output.addPage(page));
  }
  context.progress(1);
  return { files: [await savePdf(output, "merged.pdf")] };
}

export async function splitPdf(
  files: File[],
  options: { mode: "every" | "ranges" | "extract"; ranges: string },
  context: RunContext,
): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    const source = await loadPdf(file);
    const count = source.getPageCount();
    const groups =
      options.mode === "every"
        ? source.getPageIndices().map((i) => [i])
        : options.mode === "extract"
          ? [parseRanges(options.ranges, count).flat()]
          : parseRanges(options.ranges, count);
    for (const [index, group] of groups.entries()) {
      context.signal.throwIfAborted();
      context.progress(index / groups.length, `Writing part ${index + 1} of ${groups.length}`);
      const label =
        options.mode === "extract"
          ? "extract"
          : group.length === 1
            ? `page-${group[0] + 1}`
            : `pages-${group[0] + 1}-${group.at(-1)! + 1}`;
      out.push(await pickPages(source, group.map((i) => ({ index: i })), `${baseName(file.name)}-${label}.pdf`));
    }
  }
  context.progress(1);
  return { files: out };
}

export async function rotatePdf(
  files: File[],
  options: { angle: number; pages: string },
  context: RunContext,
): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const document = await loadPdf(file);
    const selected = options.pages.trim()
      ? parseRanges(options.pages, document.getPageCount()).flat()
      : document.getPageIndices();
    for (const index of selected) {
      const page = document.getPage(index);
      page.setRotation(degrees((page.getRotation().angle + options.angle) % 360));
    }
    out.push(await savePdf(document, `${baseName(file.name)}-rotated.pdf`));
  }
  return { files: out };
}

/** Rebuilds a PDF from the chosen pages, in the given order. */
export async function organizePdf(file: File, pages: { index: number; rotate: number }[]): Promise<File> {
  if (pages.length === 0) throw new UserError("Keep at least one page.");
  return pickPages(await loadPdf(file), pages, `${baseName(file.name)}-organized.pdf`);
}

const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;

export async function imagesToPdf(
  files: File[],
  options: { pageSize: "fit" | "a4" | "letter"; margin: number },
  context: RunContext,
): Promise<OpResult> {
  const { createCanvas, decodeImage, encodeCanvas } = await import("./image");
  const output = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    context.signal.throwIfAborted();
    context.progress(index / files.length, `Adding ${file.name}`);
    // Redrawing applies camera rotation and handles every input format.
    const image = await decodeImage(file);
    const format = /\.jpe?g$/i.test(file.name) ? "jpg" : "png";
    const { canvas, context: draw } = createCanvas(image.width, image.height);
    if (format === "jpg") {
      draw.fillStyle = "#ffffff";
      draw.fillRect(0, 0, canvas.width, canvas.height);
    }
    draw.drawImage(image.source, 0, 0);
    image.close();
    const bytes = await (await encodeCanvas(canvas, format, 92)).arrayBuffer();
    const embedded = format === "jpg" ? await output.embedJpg(bytes) : await output.embedPng(bytes);

    const margin = options.margin;
    let width: number;
    let height: number;
    if (options.pageSize === "fit") {
      width = embedded.width + margin * 2;
      height = embedded.height + margin * 2;
    } else {
      const [short, long] = PAGE_SIZES[options.pageSize];
      [width, height] = embedded.width > embedded.height ? [long, short] : [short, long];
    }
    const scale = Math.min((width - margin * 2) / embedded.width, (height - margin * 2) / embedded.height);
    const page = output.addPage([width, height]);
    page.drawImage(embedded, {
      x: (width - embedded.width * scale) / 2,
      y: (height - embedded.height * scale) / 2,
      width: embedded.width * scale,
      height: embedded.height * scale,
    });
  }
  context.progress(1);
  return { files: [await savePdf(output, "images.pdf")] };
}
