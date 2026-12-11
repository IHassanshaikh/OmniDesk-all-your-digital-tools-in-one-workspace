import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { csvToXlsx, jsonToXlsx, parseCsv, xlsxToCsv, xlsxToJson } from "@/lib/ops/sheet";

const context = { signal: new AbortController().signal, progress: () => {} };

async function workbook(build: (wb: ExcelJS.Workbook) => void, name = "t.xlsx") {
  const wb = new ExcelJS.Workbook();
  build(wb);
  return new File([await wb.xlsx.writeBuffer()], name);
}

describe("reading real-world workbooks", () => {
  it("uses formula results, dates, rich text, hyperlinks and blanks", async () => {
    const file = await workbook((wb) => {
      const ws = wb.addWorksheet("Data");
      ws.addRow(["when", "calc", "rich", "link", "blank", "bool"]);
      ws.addRow([new Date(Date.UTC(2026, 11, 16)), { formula: "1+2", result: 3 }, { richText: [{ text: "Hel" }, { text: "lo" }] }, { text: "site", hyperlink: "https://example.com" }, null, true]);
    });
    const csv = (await (await xlsxToCsv([file], context)).files[0].text()).replace(/^﻿/, "");
    expect(csv.split("\r\n")[1]).toBe("2026-12-16,3,Hello,site,,true");
  });
  it("writes one CSV per sheet, skipping empty sheets", async () => {
    const file = await workbook((wb) => {
      wb.addWorksheet("Q1 Sales").addRow(["x"]);
      wb.addWorksheet("Empty");
      wb.addWorksheet("Second").addRow(["y"]);
    }, "book.xlsx");
    const { files } = await xlsxToCsv([file], context);
    expect(files.map((f) => f.name)).toEqual(["book-Q1 Sales.csv", "book-Second.csv"]);
  });
  it("makes unique, valid sheet names", async () => {
    const files = [new File(["a\n1"], "same.csv"), new File(["a\n2"], "same.csv"), new File(["a\n3"], `${"x".repeat(50)}.csv`)];
    const out = (await csvToXlsx(files, context)).files[0];
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await out.arrayBuffer());
    const names = wb.worksheets.map((s) => s.name);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(3);
    expect(names.every((n) => n.length <= 31)).toBe(true);
  });
  it("handles duplicate and blank headers when making JSON", async () => {
    const file = await workbook((wb) => {
      const ws = wb.addWorksheet("S");
      ws.addRow(["id", "id", null]);
      ws.addRow([1, 2, 3]);
    });
    const json = JSON.parse(await (await xlsxToJson([file], context)).files[0].text());
    expect(Object.keys(json[0])).toEqual(["id", "id (2)", "column 3"]);
  });
});

describe("csv parsing", () => {
  it("copes with a byte order mark, blank lines, semicolons and CRLF", async () => {
    const rows = await parseCsv(new File(["﻿a;b\r\n\r\n1;2\r\n"], "x.csv"));
    expect(rows).toEqual([["a", "b"], [1, 2]]);
  });
  it("rejects empty files and unclosed quotes", async () => {
    await expect(parseCsv(new File(["\n\n"], "e.csv"))).rejects.toThrow(/no rows/);
    await expect(parseCsv(new File(['a,b\n"oops,1\n'], "q.csv"))).rejects.toThrow(/quote/);
  });
  it("converts 50,000 rows in reasonable time", async () => {
    const body = Array.from({ length: 50_000 }, (_, i) => `${i},name ${i},${i * 1.5}`).join("\n");
    const start = Date.now();
    const out = await csvToXlsx([new File([`id,name,v\n${body}`], "big.csv")], context);
    expect(out.files[0].size).toBeGreaterThan(100_000);
    expect(Date.now() - start).toBeLessThan(15_000);
  });
});

describe("json to xlsx", () => {
  it("rejects scalars and mixed arrays with a clear message", async () => {
    await expect(jsonToXlsx([new File(["42"], "n.json")], context)).rejects.toThrow(/list of rows/);
    await expect(jsonToXlsx([new File(['{"a":1}'], "o.json")], context)).rejects.toThrow();
    await expect(jsonToXlsx([new File(["{oops"], "b.json")], context)).rejects.toThrow(/not valid JSON/);
  });
  it("turns an object of lists into sheets", async () => {
    const out = (await jsonToXlsx([new File([JSON.stringify({ Jan: [{ a: 1 }], Feb: [{ a: 2 }] })], "m.json")], context)).files[0];
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await out.arrayBuffer());
    expect(wb.worksheets.map((s) => s.name)).toEqual(["Jan", "Feb"]);
  });
});
