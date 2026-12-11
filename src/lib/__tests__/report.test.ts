import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { invoiceToXlsx, summaryToDocx } from "@/lib/ops/report";
import { xlsxToJson } from "@/lib/ops/sheet";

const context = { signal: new AbortController().signal, progress: () => {} };
const json = (name: string, value: unknown) => new File([JSON.stringify(value)], name);

describe("invoiceToXlsx", () => {
  it("writes a summary sheet and a line-items sheet from corrected data", async () => {
    const invoice = {
      vendorName: "Acme", customerName: null, invoiceNumber: "A-1", invoiceDate: "2026-12-01", dueDate: null,
      currency: "USD", paymentMethod: null, subtotal: 30, tax: 3, total: 33,
      items: [{ description: "Thing", quantity: 3, unitPrice: 10, amount: 30 }],
    };
    const { files } = await invoiceToXlsx([json("a-data.json", invoice)], context);
    expect(files[0].name).toBe("a.xlsx");
    const sheets = JSON.parse(await (await xlsxToJson([files[0]], context)).files[0].text());
    expect(sheets.Invoices[0]).toMatchObject({ Vendor: "Acme", "Invoice number": "A-1", Total: 33 });
    expect(sheets["Line items"]).toEqual([{ "Invoice number": "A-1", Description: "Thing", Quantity: 3, "Unit price": 10, Amount: 30 }]);
  });
  it("explains data that is not an invoice", async () => {
    await expect(invoiceToXlsx([json("x.json", { hello: 1 })], context)).rejects.toThrow(/x\.json/);
  });
});

describe("summaryToDocx", () => {
  it("makes a Word file containing the summary", async () => {
    const summary = { title: "Board notes", summary: "All good.", keyPoints: ["Budget approved"], dates: [{ date: "2026-12-16", what: "Review" }], names: [], actionItems: ["Send report"] };
    const { files } = await summaryToDocx([json("notes-summary.json", summary)], context);
    expect(files[0].name).toBe("notes-summary.docx");
    const xml = await (await JSZip.loadAsync(await files[0].arrayBuffer())).file("word/document.xml")!.async("string");
    for (const text of ["Board notes", "Budget approved", "2026-12-16: Review", "Send report"]) expect(xml).toContain(text);
    expect(xml).not.toContain("People and organisations");
  });
});
