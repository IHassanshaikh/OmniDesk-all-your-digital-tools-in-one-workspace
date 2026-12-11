// Draws the invoice as a PDF. Pure code: fonts are passed in, so it also runs in tests.
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { money, totals } from "./calc";
import { DOCUMENT_TYPES, type InvoiceDraft } from "./model";

const WIDTH = 595.28;
const HEIGHT = 841.89;
const MARGIN = 48;
const INK = rgb(0.059, 0.09, 0.165);
const MUTED = rgb(0.392, 0.455, 0.545);
const LINE = rgb(0.886, 0.91, 0.941);
const BLUE = rgb(0.145, 0.388, 0.922);

export interface Fonts {
  regular: ArrayBuffer | Uint8Array;
  bold: ArrayBuffer | Uint8Array;
}

export async function invoicePdf(draft: InvoiceDraft, fonts: Fonts) {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const regular = await document.embedFont(fonts.regular, { subset: true });
  const bold = await document.embedFont(fonts.bold, { subset: true });
  const supported = new Set(regular.getCharacterSet());
  let replaced = false;
  const clean = (text: string) =>
    [...text.replace(/\t/g, " ")]
      .map((char) => {
        if (supported.has(char.codePointAt(0)!)) return char;
        replaced = true;
        return "?";
      })
      .join("");

  const kind = DOCUMENT_TYPES[draft.type];
  const sums = totals(draft.items, draft.discount, draft.tax, draft.currency);
  const modern = draft.template === "modern";
  const accent = modern ? BLUE : INK;
  document.setTitle(`${kind.title} ${draft.number}`);

  let page: PDFPage = document.addPage([WIDTH, HEIGHT]);
  let y = HEIGHT - MARGIN;
  if (modern) page.drawRectangle({ x: 0, y: HEIGHT - 8, width: WIDTH, height: 8, color: BLUE });

  const write = (text: string, x: number, atY: number, size = 10, font: PDFFont = regular, color = INK) =>
    page.drawText(clean(text), { x, y: atY, size, font, color });
  const writeRight = (text: string, right: number, atY: number, size = 10, font: PDFFont = regular, color = INK) =>
    write(text, right - font.widthOfTextAtSize(clean(text), size), atY, size, font, color);
  const rule = (atY: number) =>
    page.drawLine({ start: { x: MARGIN, y: atY }, end: { x: WIDTH - MARGIN, y: atY }, thickness: 0.8, color: LINE });

  /** Breaks text into lines that fit a width, splitting very long words. */
  function wrap(text: string, width: number, size = 10, font: PDFFont = regular): string[] {
    const fits = (value: string) => font.widthOfTextAtSize(value, size) <= width;
    return text.split("\n").flatMap((paragraph) => {
      const lines: string[] = [];
      let line = "";
      for (let word of clean(paragraph).split(" ")) {
        const joined = line ? `${line} ${word}` : word;
        if (fits(joined)) {
          line = joined;
          continue;
        }
        if (line) lines.push(line);
        while (!fits(word) && word.length > 1) {
          let cut = word.length - 1;
          while (cut > 1 && !fits(word.slice(0, cut))) cut--;
          lines.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        line = word;
      }
      lines.push(line);
      return lines;
    });
  }

  function ensure(space: number) {
    if (y - space >= MARGIN) return false;
    page = document.addPage([WIDTH, HEIGHT]);
    y = HEIGHT - MARGIN;
    return true;
  }

  // Heading and logo
  write(kind.title.toUpperCase(), MARGIN, y - 22, 22, bold, accent);
  if (draft.logo) {
    const logo = await document.embedPng(draft.logo);
    const scale = Math.min(150 / logo.width, 60 / logo.height, 1);
    page.drawImage(logo, {
      x: WIDTH - MARGIN - logo.width * scale,
      y: y - logo.height * scale,
      width: logo.width * scale,
      height: logo.height * scale,
    });
  }
  y -= 80;

  // Sender on the left, numbers and dates on the right
  const top = y;
  const block = (label: string, text: string) => {
    write(label, MARGIN, y, 8, bold, MUTED);
    y -= 14;
    wrap(text || "-", 260).forEach((line, i) => {
      write(line, MARGIN, y, 10, i === 0 ? bold : regular);
      y -= 13;
    });
    y -= 12;
  };
  block("FROM", draft.business);
  block(kind.party.toUpperCase(), draft.customer);
  const meta: [string, string][] = [[`${kind.title} no.`, draft.number], ["Date", draft.date]];
  if (kind.dateTwo) meta.push([kind.dateTwo, draft.dateTwo]);
  meta.forEach(([label, value], i) => {
    write(label, 360, top - i * 16, 9, regular, MUTED);
    writeRight(value || "-", WIDTH - MARGIN, top - i * 16, 10, bold);
  });

  // Items
  const columns = { qty: 370, price: 462, amount: WIDTH - MARGIN };
  const tableHead = () => {
    write("DESCRIPTION", MARGIN, y, 8, bold, MUTED);
    writeRight("QTY", columns.qty, y, 8, bold, MUTED);
    writeRight("UNIT PRICE", columns.price, y, 8, bold, MUTED);
    writeRight("AMOUNT", columns.amount, y, 8, bold, MUTED);
    y -= 8;
    rule(y);
    y -= 16;
  };
  ensure(60);
  tableHead();
  draft.items.forEach((item, index) => {
    const lines = wrap(item.description || "-", 270);
    lines.forEach((line, i) => {
      if (ensure(14)) tableHead();
      write(line, MARGIN, y);
      if (i === 0) {
        writeRight(String(item.quantity), columns.qty, y);
        writeRight(money(item.unitPrice, draft.currency), columns.price, y);
        writeRight(money(sums.lines[index], draft.currency), columns.amount, y);
      }
      y -= 13;
    });
    y -= 3;
    rule(y + 6);
    y -= 8;
  });

  // Totals
  ensure(100);
  const row = (label: string, value: number, strong = false) => {
    write(label, 340, y, strong ? 12 : 10, strong ? bold : regular, strong ? accent : MUTED);
    writeRight(money(value, draft.currency), columns.amount, y, strong ? 12 : 10, strong ? bold : regular, strong ? accent : INK);
    y -= strong ? 22 : 16;
  };
  y -= 4;
  row("Subtotal", sums.subtotal);
  if (draft.discount) row(`Discount (${draft.discount}%)`, -sums.discount);
  if (draft.tax) row(`Tax (${draft.tax}%)`, sums.tax);
  y -= 6;
  row(draft.type === "receipt" ? "Total paid" : "Total", sums.total, true);

  if (draft.notes.trim()) {
    y -= 16;
    ensure(30);
    write("NOTES AND PAYMENT INSTRUCTIONS", MARGIN, y, 8, bold, MUTED);
    y -= 15;
    for (const line of wrap(draft.notes, WIDTH - MARGIN * 2)) {
      ensure(13);
      write(line, MARGIN, y);
      y -= 13;
    }
  }

  return { bytes: await document.save(), replaced };
}
