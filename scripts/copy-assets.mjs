// Copies the PDF.js fonts and decoders into public/ so the browser can load them from this site.
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("public/pdfjs", { recursive: true });
for (const dir of ["standard_fonts", "cmaps", "wasm", "iccs"]) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
}
