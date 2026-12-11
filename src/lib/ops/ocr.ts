// Text recognition with Tesseract.js (English). The engine downloads on first use; files stay local.
import { baseName, detectFormat, LIMITS, makeFile, UserError } from "@/lib/files";
import { createCanvas, decodeImage } from "./image";
import { openPdf, renderPage } from "./pdf-render";
import type { OpResult, RunContext } from "./types";

async function asCanvas(file: File): Promise<HTMLCanvasElement> {
  const image = await decodeImage(file);
  // Small images are enlarged, which helps recognition noticeably.
  const scale = Math.max(1, Math.min(3, 1600 / Math.max(image.width, image.height)));
  const { canvas, context } = createCanvas(image.width * scale, image.height * scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

export async function recognizeText(files: File[], context: RunContext): Promise<OpResult> {
  const { createWorker } = await import("tesseract.js");
  let done = 0; // pages finished across all files
  let total = files.length;
  context.progress(0, "Loading the text recognition engine");
  let worker;
  try {
    worker = await createWorker("eng", 1, {
      logger: (message) => {
        if (message.status === "recognizing text") {
          context.progress((done + message.progress) / total, `Reading page ${done + 1} of ${total}`);
        }
      },
    });
  } catch {
    throw new UserError("The text recognition engine could not be downloaded. Check your connection and try again.");
  }
  const stop = () => void worker.terminate();
  context.signal.addEventListener("abort", stop);
  const out: File[] = [];
  const notes: string[] = [];
  try {
    for (const file of files) {
      const pages: string[] = [];
      const read = async (canvas: HTMLCanvasElement) => {
        context.signal.throwIfAborted();
        const { data } = await worker.recognize(canvas);
        if (data.text.trim() && data.confidence < 60) {
          notes.push(`${file.name}: low confidence (${Math.round(data.confidence)}%). Check the text carefully.`);
        }
        pages.push(data.text.trim());
        done++;
      };
      if ((await detectFormat(file)) === "pdf") {
        const document = await openPdf(file);
        try {
          const count = Math.min(document.numPages, LIMITS.ocrPages);
          if (count < document.numPages) notes.push(`${file.name}: only the first ${count} pages were read.`);
          total += count - 1;
          for (let n = 1; n <= count; n++) await read(await renderPage(document, n, 2));
        } finally {
          await document.loadingTask.destroy();
        }
      } else {
        await read(await asCanvas(file));
      }
      const text = pages.join("\n\n").trim();
      if (!text) notes.push(`${file.name}: no text was found.`);
      out.push(makeFile(text, `${baseName(file.name)}.txt`, "txt"));
    }
  } finally {
    context.signal.removeEventListener("abort", stop);
    await worker.terminate();
  }
  context.progress(1);
  return { files: out, notes: [...new Set(notes)] };
}
