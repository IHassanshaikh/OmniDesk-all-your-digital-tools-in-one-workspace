import type { LineItem } from "./calc";

export const DOCUMENT_TYPES = {
  invoice: { title: "Invoice", party: "Bill to", dateTwo: "Due date" },
  quotation: { title: "Quotation", party: "Prepared for", dateTwo: "Valid until" },
  estimate: { title: "Estimate", party: "Prepared for", dateTwo: "Valid until" },
  proforma: { title: "Proforma Invoice", party: "Bill to", dateTwo: "Valid until" },
  "purchase-order": { title: "Purchase Order", party: "Supplier", dateTwo: "Deliver by" },
  receipt: { title: "Receipt", party: "Received from", dateTwo: "" },
} as const;

export type DocumentType = keyof typeof DOCUMENT_TYPES;

export interface InvoiceDraft {
  type: DocumentType;
  template: "classic" | "modern";
  currency: string;
  number: string;
  date: string;
  dateTwo: string;
  business: string;
  customer: string;
  /** PNG data URL, or empty. */
  logo: string;
  items: LineItem[];
  discount: number;
  tax: number;
  notes: string;
}

export const CURRENCIES = ["USD", "EUR", "GBP", "PKR", "INR", "AED", "SAR", "CAD", "AUD", "JPY", "CNY", "CHF", "BDT", "NGN"];

export const emptyDraft: InvoiceDraft = {
  type: "invoice",
  template: "modern",
  currency: "USD",
  number: "INV-001",
  date: "",
  dateTwo: "",
  business: "",
  customer: "",
  logo: "",
  items: [{ description: "", quantity: 1, unitPrice: 0 }],
  discount: 0,
  tax: 0,
  notes: "",
};
