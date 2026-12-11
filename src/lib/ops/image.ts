// Image engine. Runs in the browser on Canvas; nothing is uploaded.
import { baseName, detectFormat, formatBytes, LIMITS, makeFile, MIME, UserError } from "@/lib/files";
import type { OpResult, RunContext } from "./types";

export type OutputImageFormat = "png" | "jpg" | "webp";

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function decodeSvg(file: File): Promise<DecodedImage> {
  const text = await file.text();
  const url = URL.createObjectURL(new Blob([text], { type: MIME.svg }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    let { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height) {
      // An SVG with no size of its own takes it from the viewBox.
      const box = /viewBox\s*=\s*["']([^"']+)["']/i.exec(text)?.[1].trim().split(/[\s,]+/).map(Number);
      width = box?.[2] || 1024;
      height = box?.[3] || 1024;
    }
    return { source: image, width, height, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new UserError(`${file.name} could not be read as an SVG image.`);
  }
}

export async function decodeImage(file: File): Promise<DecodedImage> {
  let decoded: DecodedImage;
  if ((await detectFormat(file)) === "svg") {
    decoded = await decodeSvg(file);
  } else {
    try {
      const bitmap = await createImageBitmap(file);
      decoded = { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      throw new UserError(`${file.name} could not be read. It may be damaged, or this browser cannot open it.`);
    }
  }
  if (decoded.width * decoded.height > LIMITS.imagePixels) {
    decoded.close();
    throw new UserError(`${file.name} is too large (${decoded.width} × ${decoded.height} pixels).`);
  }
  return decoded;
}

export function createCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new UserError("This browser could not create a drawing surface.");
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function encodeCanvas(
  canvas: HTMLCanvasElement,
  format: OutputImageFormat,
  quality = 90,
): Promise<Blob> {
  const type = MIME[format];
  const blob = await toBlob(canvas, type, quality / 100);
  if (blob?.type === type) return blob;
  if (format === "webp") {
    // Some browsers (Safari) cannot write WEBP from a canvas, so encode it ourselves.
    const { default: encode } = await import("@jsquash/webp/encode");
    const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
    return new Blob([await encode(pixels, { quality })], { type });
  }
  throw new UserError(`This image is too large to save as ${format.toUpperCase()} in this browser.`);
}

async function render(
  file: File,
  format: OutputImageFormat,
  quality: number,
  size?: (width: number, height: number) => { width: number; height: number },
  angle = 0,
  flipHorizontal = false,
  flipVertical = false,
) {
  const image = await decodeImage(file);
  try {
    const target = size?.(image.width, image.height) ?? image;
    const turned = angle === 90 || angle === 270;
    const { canvas, context } = createCanvas(
      turned ? target.height : target.width,
      turned ? target.width : target.height,
    );
    if (format === "jpg") {
      context.fillStyle = "#ffffff"; // JPG has no transparency
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((angle * Math.PI) / 180);
    context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
    context.drawImage(image.source, -target.width / 2, -target.height / 2, target.width, target.height);
    return { blob: await encodeCanvas(canvas, format, quality), width: canvas.width, height: canvas.height };
  } finally {
    image.close();
  }
}

async function eachFile(files: File[], context: RunContext, work: (file: File) => Promise<File>): Promise<File[]> {
  const out: File[] = [];
  for (const [index, file] of files.entries()) {
    context.signal.throwIfAborted();
    context.progress(index / files.length, `Processing ${file.name}`);
    out.push(await work(file));
  }
  context.progress(1);
  return out;
}

/** Keeps the input's format where we can write it, and uses PNG otherwise. */
async function sameFormat(file: File): Promise<OutputImageFormat> {
  const format = await detectFormat(file);
  return format === "jpg" || format === "webp" ? format : "png";
}

export async function convertImages(
  files: File[],
  options: { format: OutputImageFormat; quality: number },
  context: RunContext,
): Promise<OpResult> {
  const out = await eachFile(files, context, async (file) => {
    const { blob } = await render(file, options.format, options.quality);
    return makeFile(blob, `${baseName(file.name)}.${options.format}`, options.format);
  });
  return { files: out };
}

export async function compressImages(
  files: File[],
  options: { format: "auto" | "jpg" | "webp"; quality: number },
  context: RunContext,
): Promise<OpResult> {
  const notes: string[] = [];
  const out = await eachFile(files, context, async (file) => {
    const input = await detectFormat(file);
    const format: OutputImageFormat =
      options.format !== "auto" ? options.format : input === "jpg" ? "jpg" : "webp";
    const { blob } = await render(file, format, options.quality);
    if (blob.size >= file.size && input === format) {
      notes.push(`${file.name} is already small; the original was kept.`);
      return file;
    }
    notes.push(
      `${file.name}: ${formatBytes(file.size)} → ${formatBytes(blob.size)}` +
        (blob.size < file.size ? ` (${Math.round((1 - blob.size / file.size) * 100)}% smaller)` : " (larger)"),
    );
    return makeFile(blob, `${baseName(file.name)}-compressed.${format}`, format);
  });
  return { files: out, notes };
}

export function targetSize(
  width: number,
  height: number,
  options: { mode: "percent" | "pixels"; percent: number; width?: number; height?: number; keepAspect: boolean },
) {
  if (options.mode === "percent") {
    return { width: (width * options.percent) / 100, height: (height * options.percent) / 100 };
  }
  if (!options.width && !options.height) throw new UserError("Enter a width, a height, or both.");
  if (options.keepAspect) {
    // Fit inside the requested box without stretching.
    const scale = Math.min(
      options.width ? options.width / width : Infinity,
      options.height ? options.height / height : Infinity,
    );
    return { width: width * scale, height: height * scale };
  }
  return { width: options.width ?? width, height: options.height ?? height };
}

export async function resizeImages(
  files: File[],
  options: Parameters<typeof targetSize>[2],
  context: RunContext,
): Promise<OpResult> {
  const notes: string[] = [];
  const out = await eachFile(files, context, async (file) => {
    const format = await sameFormat(file);
    const result = await render(file, format, 92, (w, h) => {
      const size = targetSize(w, h, options);
      if (size.width * size.height > LIMITS.imagePixels) throw new UserError("That size is too large.");
      return size;
    });
    notes.push(`${file.name}: now ${result.width} × ${result.height} pixels.`);
    return makeFile(result.blob, `${baseName(file.name)}-${result.width}x${result.height}.${format}`, format);
  });
  return { files: out, notes };
}

export async function rotateImages(
  files: File[],
  options: { angle: number; flipHorizontal: boolean; flipVertical: boolean },
  context: RunContext,
): Promise<OpResult> {
  const out = await eachFile(files, context, async (file) => {
    const format = await sameFormat(file);
    const { blob } = await render(
      file, format, 92, undefined, options.angle, options.flipHorizontal, options.flipVertical,
    );
    return makeFile(blob, `${baseName(file.name)}-rotated.${format}`, format);
  });
  return { files: out };
}
