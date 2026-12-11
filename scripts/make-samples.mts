// Makes the made-up sample files in samples/ that the demo and manual tests use.
// Run with: npx tsx scripts/make-samples.mts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { emptyDraft } from "../src/lib/invoice/model";
import { invoicePdf } from "../src/lib/invoice/pdf";

mkdirSync("samples", { recursive: true });
const font = (name: string) => readFileSync(`node_modules/pdfjs-dist/standard_fonts/LiberationSans-${name}.ttf`);

const invoice = await invoicePdf(
  {
    ...emptyDraft,
    number: "INV-2026-014",
    date: "2026-12-01",
    dateTwo: "2026-12-15",
    business: "Brightwater Design Studio\n21 Harbour Road, Springfield\naccounts@brightwater.example",
    customer: "Fernhill Cafe Ltd\n8 Orchard Lane, Springfield",
    items: [
      { description: "Brand identity: logo and colour palette", quantity: 1, unitPrice: 1200 },
      { description: "Menu design, A4, two pages", quantity: 2, unitPrice: 275 },
      { description: "Printing, 200 copies", quantity: 1, unitPrice: 180.5 },
    ],
    tax: 8,
    notes: "Please pay by bank transfer within 14 days.\nAccount: 00-11-22 / 12345678",
  },
  { regular: font("Regular"), bold: font("Bold") },
);
writeFileSync("samples/sample-invoice.pdf", invoice.bytes);

const report = await PDFDocument.create();
const text = await report.embedFont(StandardFonts.Helvetica);
const pages = [
  ["Project Harbour: status report", "", "Prepared by Mina Rao for the steering group.", "The project is on track. The prototype was approved on 3 November 2026.", "User testing with 12 customers begins on 20 November 2026 and ends on 4 December 2026."],
  ["Next steps", "", "Mina Rao will send the testing summary to Omar Haddad by 7 December 2026.", "Omar Haddad will confirm the launch budget before the 16 December 2026 review.", "The public launch is planned for 12 January 2027."],
];
for (const lines of pages) {
  const page = report.addPage([595, 842]);
  lines.forEach((line, i) => page.drawText(line, { x: 56, y: 780 - i * 22, size: i === 0 ? 18 : 11, font: text }));
}
writeFileSync("samples/sample-report.pdf", await report.save());

writeFileSync("samples/sample-sales.csv", "region,product,units,revenue\nNorth,Widget,120,2400.50\nSouth,Widget,80,1600\nNorth,Gadget,45,1350.75\nEast,Gadget,60,1800\n");
console.log("Wrote samples/sample-invoice.pdf, sample-report.pdf, sample-sales.csv");
