import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { mergePdfs, organizePdf, parseRanges, rotatePdf, splitPdf } from "@/lib/ops/pdf";
import { csvToXlsx, escapeCsvCell, jsonToXlsx, parseCell, rowsFromJson, toCsv, xlsxToCsv, xlsxToJson } from "@/lib/ops/sheet";

const context = { signal: new AbortController().signal, progress: () => {} };

async function makePdf(pages: number, name = "t.pdf") {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200 + i * 10, 300]);
  return new File([(await doc.save()) as Uint8Array<ArrayBuffer>], name, { type: "application/pdf" });
}
const pageCount = async (file: File) => (await PDFDocument.load(await file.arrayBuffer())).getPageCount();

describe("page ranges", () => {
  it("parses lists and ranges", () => {
    expect(parseRanges("1-3, 5", 6)).toEqual([[0, 1, 2], [4]]);
  });
  it.each(["", "0", "7", "3-2", "a", "1-"])("rejects %j", (input) => {
    expect(() => parseRanges(input, 6)).toThrow();
  });
});

describe("pdf operations", () => {
  it("merges in the given order", async () => {
    const out = await mergePdfs([await makePdf(2), await makePdf(3)], context);
    expect(await pageCount(out.files[0])).toBe(5);
  });
  it("splits every page, by range, and extracts", async () => {
    const file = await makePdf(5);
    expect((await splitPdf([file], { mode: "every", ranges: "" }, context)).files).toHaveLength(5);
    const ranges = await splitPdf([file], { mode: "ranges", ranges: "1-2,5" }, context);
    expect(ranges.files.map((f) => f.name)).toEqual(["t-pages-1-2.pdf", "t-page-5.pdf"]);
    const extract = await splitPdf([file], { mode: "extract", ranges: "2,4" }, context);
    expect(await pageCount(extract.files[0])).toBe(2);
  });
  it("rotates chosen pages", async () => {
    const out = await rotatePdf([await makePdf(3)], { angle: 90, pages: "2" }, context);
    const doc = await PDFDocument.load(await out.files[0].arrayBuffer());
    expect(doc.getPages().map((p) => p.getRotation().angle)).toEqual([0, 90, 0]);
  });
  it("reorders, rotates and drops pages", async () => {
    const file = await makePdf(3); // widths 200, 210, 220
    const out = await organizePdf(file, [{ index: 2, rotate: 0 }, { index: 0, rotate: 90 }]);
    const doc = await PDFDocument.load(await out.arrayBuffer());
    expect(doc.getPages().map((p) => [p.getWidth(), p.getRotation().angle])).toEqual([[220, 0], [200, 90]]);
    await expect(organizePdf(file, [])).rejects.toThrow();
  });
  it("explains a damaged file", async () => {
    await expect(mergePdfs([new File(["%PDF-1.4 broken"], "bad.pdf")], context)).rejects.toThrow(/bad\.pdf/);
  });
});

describe("spreadsheets", () => {
  it("neutralises formula injection but keeps negative numbers", () => {
    expect(escapeCsvCell("=1+1")).toBe("'=1+1");
    expect(escapeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(escapeCsvCell("-5")).toBe("-5");
    expect(escapeCsvCell("hello")).toBe("hello");
    expect(toCsv([["a", "=cmd|' /C calc'!A0"]])).toContain("'=cmd");
  });
  it("keeps codes as text and numbers as numbers", () => {
    expect(parseCell("00123")).toBe("00123");
    expect(parseCell("42.5")).toBe(42.5);
    expect(parseCell("1234567890123456789")).toBe("1234567890123456789");
  });
  it("builds rows from JSON in both shapes", () => {
    expect(rowsFromJson([{ a: 1, b: { c: 2 } }, { a: 3 }])).toEqual([["a", "b"], [1, '{"c":2}'], [3, null]]);
    expect(rowsFromJson([[1, 2], [3, 4]])).toEqual([[1, 2], [3, 4]]);
    expect(() => rowsFromJson([])).toThrow();
    expect(() => rowsFromJson([1, 2])).toThrow();
  });
  it("round-trips CSV through Excel and JSON", async () => {
    const csv = new File(["name,code,amount\nAli,00123,42.5\n\"Sara, Jr\",7,-3\n"], "data.csv");
    const xlsx = (await csvToXlsx([csv], context)).files[0];
    const back = await (await xlsxToCsv([xlsx], context)).files[0].text();
    expect(back.replace(/^﻿/, "")).toBe('name,code,amount\r\nAli,00123,42.5\r\n"Sara, Jr",7,-3');
    const json = (await xlsxToJson([xlsx], context)).files[0];
    expect(JSON.parse(await json.text())[0]).toEqual({ name: "Ali", code: "00123", amount: 42.5 });
    const again = (await jsonToXlsx([json], context)).files[0];
    expect(again.name).toBe("data.xlsx");
  });
  it("rejects a file that is not a workbook", async () => {
    await expect(xlsxToCsv([new File(["nope"], "x.xlsx")], context)).rejects.toThrow(/x\.xlsx/);
  });
});
