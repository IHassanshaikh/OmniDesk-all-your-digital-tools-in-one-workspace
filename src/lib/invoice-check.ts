// Arithmetic checks on extracted invoices. Done in code, never by the AI.
import type { InvoiceData } from "@/lib/ai/schemas";

const differs = (a: number, b: number) => Math.abs(a - b) > 0.011;

export function checkInvoice(invoice: InvoiceData): string[] {
  const warnings: string[] = [];
  invoice.items.forEach((item, i) => {
    if (item.quantity !== null && item.unitPrice !== null && item.amount !== null) {
      const expected = item.quantity * item.unitPrice;
      if (differs(expected, item.amount)) {
        warnings.push(`Line ${i + 1}: quantity × price is ${expected.toFixed(2)}, but the amount reads ${item.amount}.`);
      }
    }
  });
  const amounts = invoice.items.map((item) => item.amount);
  if (amounts.length && amounts.every((value) => value !== null) && invoice.subtotal !== null) {
    const sum = amounts.reduce<number>((total, value) => total + value!, 0);
    if (differs(sum, invoice.subtotal)) {
      warnings.push(`The lines add up to ${sum.toFixed(2)}, but the subtotal reads ${invoice.subtotal}.`);
    }
  }
  if (invoice.subtotal !== null && invoice.tax !== null && invoice.total !== null) {
    const expected = invoice.subtotal + invoice.tax;
    if (differs(expected, invoice.total)) {
      warnings.push(`Subtotal plus tax is ${expected.toFixed(2)}, but the total reads ${invoice.total}.`);
    }
  }
  if (invoice.total === null) warnings.push("No total could be read.");
  return warnings;
}
