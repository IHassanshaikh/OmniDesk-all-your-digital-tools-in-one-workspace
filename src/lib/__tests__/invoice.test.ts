import { readFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { checkInvoice } from "@/lib/invoice-check";
import { currencyDecimals, money, totals } from "@/lib/invoice/calc";
import { emptyDraft } from "@/lib/invoice/model";
import { invoicePdf } from "@/lib/invoice/pdf";

const font = (name: string) => readFileSync(`node_modules/pdfjs-dist/standard_fonts/LiberationSans-${name}.ttf`);
const fonts = { regular: font("Regular"), bold: font("Bold") };

describe("totals", () => {
  it("rounds each line half-up without floating point drift", () => {
    const sums = totals([{ description: "", quantity: 3, unitPrice: 1.005 }], 0, 0, "USD");
    expect(sums.lines[0]).toBe(3.02);
  });
  it("applies discount before tax", () => {
    const sums = totals([{ description: "", quantity: 1, unitPrice: 1203.02 }], 10, 17, "USD");
    expect(sums).toMatchObject({ subtotal: 1203.02, discount: 120.3, tax: 184.06, total: 1266.78 });
  });
  it("respects currencies with no decimals", () => {
    expect(currencyDecimals("JPY")).toBe(0);
    expect(totals([{ description: "", quantity: 3, unitPrice: 33.4 }], 0, 0, "JPY").total).toBe(100);
    expect(money(1234.5, "USD")).toBe("USD 1,234.50");
  });
  it("handles an empty list", () => {
    expect(totals([], 5, 5, "USD").total).toBe(0);
  });
});

describe("invoicePdf", () => {
  it("makes a one-page PDF", async () => {
    const { bytes, replaced } = await invoicePdf({ ...emptyDraft, business: "Acme", customer: "Zoë Müller", date: "2026-12-11" }, fonts);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    expect(replaced).toBe(false);
  });
  it("flows long documents onto more pages and wraps long words", async () => {
    const items = Array.from({ length: 70 }, (_, i) => ({ description: `Item ${i} ${"x".repeat(200)}`, quantity: 1, unitPrice: 10 }));
    const { bytes } = await invoicePdf({ ...emptyDraft, items, notes: "n ".repeat(500) }, fonts);
    expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThan(1);
  });
  it("reports characters the font cannot draw instead of failing", async () => {
    const { replaced } = await invoicePdf({ ...emptyDraft, customer: "漢字" }, fonts);
    expect(replaced).toBe(true);
  });
});

describe("checkInvoice", () => {
  const base = { vendorName: null, customerName: null, invoiceNumber: null, invoiceDate: null, dueDate: null, currency: null, paymentMethod: null };
  it("accepts consistent numbers", () => {
    const items = [{ description: "a", quantity: 2, unitPrice: 5, amount: 10 }];
    expect(checkInvoice({ ...base, items, subtotal: 10, tax: 1, total: 11 })).toEqual([]);
  });
  it("flags numbers that do not add up", () => {
    const items = [{ description: "a", quantity: 2, unitPrice: 5, amount: 12 }];
    expect(checkInvoice({ ...base, items, subtotal: 10, tax: 1, total: 99 })).toHaveLength(3);
  });
  it("flags a missing total", () => {
    expect(checkInvoice({ ...base, items: [], subtotal: null, tax: null, total: null })).toHaveLength(1);
  });
});
