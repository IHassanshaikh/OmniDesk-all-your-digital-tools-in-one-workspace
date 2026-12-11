"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { invoiceSchema, summarySchema, type InvoiceData, type SummaryData } from "@/lib/ai/schemas";
import { baseName, downloadFile, makeFile, type Format } from "@/lib/files";
import { checkInvoice } from "@/lib/invoice-check";

/** Reads a file once. Views are keyed by run, so a new result mounts a new view. */
function useContent(file: File) {
  const [content, setContent] = useState<string | null>(null);
  const [source] = useState(file);
  useEffect(() => {
    let live = true;
    void source.text().then((text) => live && setContent(text));
    return () => {
      live = false;
    };
  }, [source]);
  return [content, setContent] as const;
}

export function TextView({ file, onChange }: { file: File; onChange: (file: File) => void }) {
  const [content, setContent] = useContent(file);
  if (content === null) return null;
  const format = (file.name.split(".").pop() ?? "txt") as Format;
  return (
    <div>
      <textarea
        aria-label={`Contents of ${file.name}`}
        className="input h-56 font-mono text-xs"
        value={content}
        onChange={(event) => {
          setContent(event.target.value);
          onChange(makeFile(event.target.value, file.name, format));
        }}
      />
      <button
        type="button"
        className="btn-secondary mt-2"
        onClick={() => navigator.clipboard.writeText(content).then(() => toast.success("Copied"), () => toast.error("Could not copy"))}
      >
        <Copy className="size-4" /> Copy
      </button>
    </div>
  );
}

const HEADER_FIELDS = [
  ["vendorName", "Vendor or store"],
  ["customerName", "Customer"],
  ["invoiceNumber", "Invoice number"],
  ["invoiceDate", "Date"],
  ["dueDate", "Due date"],
  ["currency", "Currency"],
  ["paymentMethod", "Payment method"],
] as const;
const AMOUNT_FIELDS = [["subtotal", "Subtotal"], ["tax", "Tax"], ["total", "Total"]] as const;

const toAmount = (text: string) => (text.trim() === "" || Number.isNaN(Number(text)) ? null : Number(text));

export function InvoiceEditor({ file, onChange }: { file: File; onChange: (file: File) => void }) {
  const [content, setContent] = useContent(file);
  if (content === null) return null;
  const parsed = invoiceSchema.safeParse(JSON.parse(content));
  if (!parsed.success) return <TextView file={file} onChange={onChange} />;
  const data = parsed.data;

  function update(next: InvoiceData) {
    const json = JSON.stringify(next, null, 2);
    setContent(json);
    onChange(makeFile(json, file.name, "json"));
  }
  const setItem = (index: number, patch: Partial<InvoiceData["items"][number]>) =>
    update({ ...data, items: data.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  const warnings = checkInvoice(data);

  async function exportXlsx() {
    const { invoiceToXlsx } = await import("@/lib/ops/report");
    const current = makeFile(JSON.stringify(data), file.name, "json");
    const result = await invoiceToXlsx([current], { signal: new AbortController().signal, progress: () => {} });
    downloadFile(result.files[0]);
  }

  async function exportCsv() {
    const { toCsv } = await import("@/lib/ops/sheet");
    const rows = [
      ["Description", "Quantity", "Unit price", "Amount"],
      ...data.items.map((i) => [i.description, i.quantity, i.unitPrice, i.amount]),
    ];
    downloadFile(makeFile(`﻿${toCsv(rows)}`, `${baseName(file.name)}-items.csv`, "csv"));
  }

  return (
    <div className="space-y-4">
      {warnings.length > 0 && (
        <ul className="space-y-1 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">
          {warnings.map((warning) => (
            <li key={warning} className="flex gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" /> {warning}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HEADER_FIELDS.map(([key, label]) => (
          <label key={key} className="block text-sm">
            <span className="label">{label}</span>
            <input className="input" defaultValue={data[key] ?? ""} placeholder="Not found" onChange={(e) => update({ ...data, [key]: e.target.value || null })} />
          </label>
        ))}
        {AMOUNT_FIELDS.map(([key, label]) => (
          <label key={key} className="block text-sm">
            <span className="label">{label}</span>
            <input className="input" type="number" step="any" defaultValue={data[key] ?? ""} placeholder="Not found" onChange={(e) => update({ ...data, [key]: toAmount(e.target.value) })} />
          </label>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="text-left text-muted">
              <th className="pb-1 font-medium">Description</th>
              <th className="w-24 pb-1 font-medium">Qty</th>
              <th className="w-28 pb-1 font-medium">Unit price</th>
              <th className="w-28 pb-1 font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, index) => (
              <tr key={index}>
                <td className="py-1 pr-2">
                  <input aria-label={`Line ${index + 1} description`} className="input" defaultValue={item.description} onChange={(e) => setItem(index, { description: e.target.value })} />
                </td>
                {(["quantity", "unitPrice", "amount"] as const).map((key) => (
                  <td key={key} className="py-1 pr-2">
                    <input aria-label={`Line ${index + 1} ${key}`} className="input" type="number" step="any" defaultValue={item[key] ?? ""} onChange={(e) => setItem(index, { [key]: toAmount(e.target.value) })} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && <p className="text-sm text-muted">No line items were found.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => void exportXlsx()}><Download className="size-4" /> Excel</button>
        <button type="button" className="btn-secondary" onClick={() => void exportCsv()}><Download className="size-4" /> CSV</button>
      </div>
    </div>
  );
}

export function SummaryView({ file }: { file: File }) {
  const [content] = useContent(file);
  if (content === null) return null;
  const parsed = summarySchema.safeParse(JSON.parse(content));
  if (!parsed.success) return null;
  const data: SummaryData = parsed.data;

  async function exportDocx() {
    const { summaryToDocx } = await import("@/lib/ops/report");
    const result = await summaryToDocx([file], { signal: new AbortController().signal, progress: () => {} });
    downloadFile(result.files[0]);
  }

  const section = (title: string, list: string[]) =>
    list.length > 0 && (
      <div>
        <h4 className="font-medium">{title}</h4>
        <ul className="list-disc pl-5">
          {list.map((text, i) => (
            <li key={i}>{text}</li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="space-y-3 text-sm">
      <h3 className="text-base font-semibold">{data.title}</h3>
      <p className="whitespace-pre-line">{data.summary}</p>
      {section("Key points", data.keyPoints)}
      {section("Important dates", data.dates.map((d) => `${d.date}: ${d.what}`))}
      {section("People and organisations", data.names)}
      {section("Action items", data.actionItems)}
      <button type="button" className="btn-secondary" onClick={() => void exportDocx()}><Download className="size-4" /> Download as Word</button>
    </div>
  );
}
