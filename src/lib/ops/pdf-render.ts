// Reading and drawing PDF pages with PDF.js.
import { baseName, LIMITS, makeFile, UserError } from "@/lib/files";
import { createCanvas, encodeCanvas } from "./image";
import type { OpResult, RunContext } from "./types";

type PdfJs = typeof import("pdfjs-dist");
let library: Promise<PdfJs> | undefined;

function pdfjs(): Promise<PdfJs> {
  library ??= (import("pdfjs-dist/legacy/build/pdf.mjs") as Promise<PdfJs>).then((lib) => {
    lib.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    return lib;
  });
  return library;
}

export async function openPdf(file: File) {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    cMapUrl: "/pdfjs/cmaps/",
    wasmUrl: "/pdfjs/wasm/",
    iccUrl: "/pdfjs/iccs/",
  });
  try {
    return await task.promise;
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") {
      throw new UserError(`${file.name} is password-protected. Remove the password and try again.`);
    }
    throw new UserError(`${file.name} could not be read. The PDF may be damaged.`);
  }
}

export type OpenPdf = Awaited<ReturnType<typeof openPdf>>;

export async function renderPage(document: OpenPdf, pageNumber: number, scale: number): Promise<HTMLCanvasElement> {
  const page = await document.getPage(pageNumber);
  let viewport = page.getViewport({ scale });
  const pixels = viewport.width * viewport.height;
  if (pixels > LIMITS.imagePixels / 2) {
    viewport = page.getViewport({ scale: scale * Math.sqrt(LIMITS.imagePixels / 2 / pixels) });
  }
  const { canvas, context } = createCanvas(viewport.width, viewport.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas;
}

export async function pdfToImages(
  files: File[],
  options: { format: "png" | "jpg"; scale: number },
  context: RunContext,
): Promise<OpResult> {
  const out: File[] = [];
  const notes: string[] = [];
  for (const file of files) {
    const document = await openPdf(file);
    try {
      const pages = Math.min(document.numPages, LIMITS.renderPages);
      if (pages < document.numPages) notes.push(`${file.name}: only the first ${pages} pages were converted.`);
      for (let n = 1; n <= pages; n++) {
        context.signal.throwIfAborted();
        context.progress((n - 1) / pages, `Drawing page ${n} of ${pages}`);
        const canvas = await renderPage(document, n, options.scale);
        const blob = await encodeCanvas(canvas, options.format, 92);
        out.push(makeFile(blob, `${baseName(file.name)}-page-${n}.${options.format}`, options.format));
      }
    } finally {
      await document.loadingTask.destroy();
    }
  }
  context.progress(1);
  return { files: out, notes };
}

/** The text stored in the PDF, page by page. Scanned pages have none. */
export async function readPdfText(file: File, context?: RunContext): Promise<string[]> {
  const document = await openPdf(file);
  try {
    const pages: string[] = [];
    for (let n = 1; n <= document.numPages; n++) {
      context?.signal.throwIfAborted();
      context?.progress((n - 1) / document.numPages, `Reading page ${n} of ${document.numPages}`);
      const content = await (await document.getPage(n)).getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
        .join("");
      pages.push(text.trim());
    }
    return pages;
  } finally {
    await document.loadingTask.destroy();
  }
}

export async function pdfToText(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  const notes: string[] = [];
  for (const file of files) {
    const pages = await readPdfText(file, context);
    const empty = pages.filter((page) => !page).length;
    if (empty === pages.length) {
      throw new UserError(`${file.name} has no selectable text. It looks scanned, so use "Image and scan to text".`);
    }
    if (empty) notes.push(`${file.name}: ${empty} page(s) have no selectable text and may be scans.`);
    out.push(makeFile(pages.join("\n\n"), `${baseName(file.name)}.txt`, "txt"));
  }
  context.progress(1);
  return { files: out, notes };
}
