// Turns extracted data into spreadsheet and Word files. Plain code, no AI.
import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import { invoiceSchema, summarySchema } from "@/lib/ai/schemas";
import { baseName, makeFile, UserError } from "@/lib/files";
import { addSheet, newWorkbook, saveWorkbook, type Row } from "./sheet";
import type { OpResult, RunContext } from "./types";

async function readJson<T>(file: File, parse: (data: unknown) => T, expected: string): Promise<T> {
  try {
    return parse(JSON.parse(await file.text()));
  } catch {
    throw new UserError(`${file.name} does not contain ${expected}.`);
  }
}

export async function invoiceToXlsx(files: File[], context: RunContext): Promise<OpResult> {
  const workbook = await newWorkbook();
  const taken = new Set<string>();
  const summary: Row[] = [
    ["File", "Vendor", "Customer", "Invoice number", "Invoice date", "Due date", "Currency", "Subtotal", "Tax", "Total"],
  ];
  const items: Row[] = [["Invoice number", "Description", "Quantity", "Unit price", "Amount"]];
  for (const file of files) {
    context.signal.throwIfAborted();
    const data = await readJson(file, (value) => invoiceSchema.parse(value), "invoice data");
    summary.push([
      file.name, data.vendorName, data.customerName, data.invoiceNumber, data.invoiceDate,
      data.dueDate, data.currency, data.subtotal, data.tax, data.total,
    ]);
    data.items.forEach((item) =>
      items.push([data.invoiceNumber, item.description, item.quantity, item.unitPrice, item.amount]),
    );
  }
  addSheet(workbook, "Invoices", summary, taken);
  addSheet(workbook, "Line items", items, taken);
  const name = files.length === 1 ? baseName(files[0].name).replace(/-data$/, "") : "invoices";
  return { files: [await saveWorkbook(workbook, `${name}.xlsx`)] };
}

export async function summaryToDocx(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const data = await readJson(file, (value) => summarySchema.parse(value), "a document summary");
    const heading = (text: string) => new Paragraph({ text, heading: HeadingLevel.HEADING_1 });
    const bullets = (list: string[]) => list.map((text) => new Paragraph({ text, bullet: { level: 0 } }));
    const section = (title: string, list: string[]) => (list.length ? [heading(title), ...bullets(list)] : []);
    const document = new Document({
      sections: [
        {
          children: [
            new Paragraph({ text: data.title, heading: HeadingLevel.TITLE }),
            heading("Summary"),
            ...data.summary.split(/\n+/).map((text) => new Paragraph(text)),
            ...section("Key points", data.keyPoints),
            ...section("Important dates", data.dates.map((d) => `${d.date}: ${d.what}`)),
            ...section("People and organisations", data.names),
            ...section("Action items", data.actionItems),
          ],
        },
      ],
    });
    out.push(makeFile(await Packer.toBlob(document), `${baseName(file.name)}.docx`, "docx"));
  }
  return { files: out };
}
