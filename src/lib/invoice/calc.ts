// Invoice arithmetic in whole minor units (cents), so totals never drift.

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export function currencyDecimals(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

// toPrecision removes binary noise such as 1.005 * 100 = 100.49999999999999 before rounding.
const round = (value: number) => Math.round(Number(value.toPrecision(15)));

export function totals(items: LineItem[], discountPercent: number, taxPercent: number, currency: string) {
  const factor = 10 ** currencyDecimals(currency);
  const lines = items.map((item) => round(item.quantity * item.unitPrice * factor));
  const subtotal = lines.reduce((sum, line) => sum + line, 0);
  const discount = round((subtotal * discountPercent) / 100);
  const tax = round(((subtotal - discount) * taxPercent) / 100);
  const total = subtotal - discount + tax;
  return {
    lines: lines.map((line) => line / factor),
    subtotal: subtotal / factor,
    discount: discount / factor,
    tax: tax / factor,
    total: total / factor,
  };
}

export function money(amount: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code" })
    .format(amount)
    .replace(/ /g, " ");
}
