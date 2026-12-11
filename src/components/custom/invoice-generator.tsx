"use client";

import { useEffect, useState } from "react";
import { Download, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/components/tool/use-task";
import { baseName, checkFile, downloadFile, makeFile } from "@/lib/files";
import { money, totals, type LineItem } from "@/lib/invoice/calc";
import { CURRENCIES, DOCUMENT_TYPES, emptyDraft, type DocumentType, type InvoiceDraft } from "@/lib/invoice/model";

const STORAGE_KEY = "omnidesk-invoice";

function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Shrinks a logo to a small PNG so it fits in the PDF and in browser storage. */
async function logoDataUrl(file: File): Promise<string> {
  const { createCanvas, decodeImage } = await import("@/lib/ops/image");
  const image = await decodeImage(file);
  const scale = Math.min(1, 500 / Math.max(image.width, image.height));
  const { canvas, context } = createCanvas(image.width * scale, image.height * scale);
  context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/png");
}

const number = (text: string, max = Infinity) => Math.min(max, Math.max(0, Number(text) || 0));

export function InvoiceGenerator() {
  const [draft, setDraft] = useState<InvoiceDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<InvoiceDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setItem = (index: number, patch: Partial<LineItem>) =>
    set({ items: draft.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });

  // Browser storage and today's date exist only on the client, so they are read after mounting.
  useEffect(() => {
    let saved: Partial<InvoiceDraft> = {};
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    // Deferred one tick: this reads browser-only state, so it cannot be part of the first render.
    void Promise.resolve().then(() => setDraft({ ...emptyDraft, ...saved, date: saved.date || today() }));
  }, []);

  const kind = DOCUMENT_TYPES[draft.type];
  const sums = totals(draft.items, draft.discount, draft.tax, draft.currency);
  const show = (amount: number) => money(amount, draft.currency);

  async function download() {
    setBusy(true);
    try {
      const { invoicePdf } = await import("@/lib/invoice/pdf");
      const load = async (name: string) => {
        const response = await fetch(`/pdfjs/standard_fonts/LiberationSans-${name}.ttf`);
        if (!response.ok) throw new Error("Font missing");
        return response.arrayBuffer();
      };
      const { bytes, replaced } = await invoicePdf(draft, { regular: await load("Regular"), bold: await load("Bold") });
      downloadFile(makeFile(bytes as Uint8Array<ArrayBuffer>, `${baseName(`${kind.title}-${draft.number || "draft"}`)}.pdf`, "pdf"));
      if (replaced) toast.warning("Some characters are not available in the PDF font and appear as “?”.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function chooseLogo(file: File | undefined) {
    if (!file) return;
    const problem = await checkFile(file, ["png", "jpg", "webp", "svg"]);
    if (problem) return void toast.error(problem);
    try {
      set({ logo: await logoDataUrl(file) });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      toast.success("Saved in this browser");
    } catch {
      toast.error("This browser would not save it. Try a smaller logo.");
    }
  }

  const text = (label: string, key: "number" | "date" | "dateTwo", type = "text") => (
    <label className="block">
      <span className="label">{label}</span>
      <input type={type} className="input" value={draft[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
      <form className="card space-y-5 p-4" onSubmit={(e) => e.preventDefault()}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="label">Document</span>
            <select className="input" value={draft.type} onChange={(e) => set({ type: e.target.value as DocumentType })}>
              {Object.entries(DOCUMENT_TYPES).map(([id, type]) => <option key={id} value={id}>{type.title}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Currency</span>
            <select className="input" value={draft.currency} onChange={(e) => set({ currency: e.target.value })}>
              {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Template</span>
            <select className="input" value={draft.template} onChange={(e) => set({ template: e.target.value as InvoiceDraft["template"] })}>
              <option value="modern">Modern</option>
              <option value="classic">Classic</option>
            </select>
          </label>
          {text("Number", "number")}
          {text("Date", "date", "date")}
          {kind.dateTwo && text(kind.dateTwo, "dateTwo", "date")}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Your business</span>
            <textarea className="input min-h-24" placeholder={"Business name\nAddress\nEmail, phone"} value={draft.business} onChange={(e) => set({ business: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">{kind.party}</span>
            <textarea className="input min-h-24" placeholder={"Customer name\nAddress\nEmail"} value={draft.customer} onChange={(e) => set({ customer: e.target.value })} />
          </label>
        </div>

        <div>
          <span className="label">Logo</span>
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {draft.logo && <img src={draft.logo} alt="Your logo" className="h-10 max-w-32 object-contain" />}
            <input type="file" accept=".png,.jpg,.jpeg,.webp,.svg" aria-label="Choose a logo" className="block w-full min-w-0 max-w-full text-sm" onChange={(e) => { void chooseLogo(e.target.files?.[0]); e.target.value = ""; }} />
            {draft.logo && <button type="button" className="btn-secondary" onClick={() => set({ logo: "" })}>Remove</button>}
          </div>
        </div>

        <fieldset className="space-y-2">
          <legend className="label">Items</legend>
          {draft.items.map((item, index) => (
            <div key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem] gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_2rem]">
              <input className="input col-span-3 sm:col-span-1" placeholder="Description" aria-label={`Item ${index + 1} description`} value={item.description} onChange={(e) => setItem(index, { description: e.target.value })} />
              <input className="input" type="number" min={0} step="any" aria-label={`Item ${index + 1} quantity`} value={item.quantity || ""} placeholder="Qty" onChange={(e) => setItem(index, { quantity: number(e.target.value) })} />
              <input className="input" type="number" min={0} step="any" aria-label={`Item ${index + 1} unit price`} value={item.unitPrice || ""} placeholder="Price" onChange={(e) => setItem(index, { unitPrice: number(e.target.value) })} />
              <button type="button" className="btn-icon self-center" aria-label={`Remove item ${index + 1}`} disabled={draft.items.length === 1} onClick={() => set({ items: draft.items.filter((_, i) => i !== index) })}><Trash2 className="size-4" /></button>
            </div>
          ))}
          <button type="button" className="btn-secondary" onClick={() => set({ items: [...draft.items, { description: "", quantity: 1, unitPrice: 0 }] })}><Plus className="size-4" /> Add item</button>
        </fieldset>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Discount %</span>
            <input className="input" type="number" min={0} max={100} step="any" value={draft.discount || ""} placeholder="0" onChange={(e) => set({ discount: number(e.target.value, 100) })} />
          </label>
          <label className="block">
            <span className="label">Tax %</span>
            <input className="input" type="number" min={0} max={100} step="any" value={draft.tax || ""} placeholder="0" onChange={(e) => set({ tax: number(e.target.value, 100) })} />
          </label>
        </div>
        <label className="block">
          <span className="label">Notes and payment instructions</span>
          <textarea className="input min-h-20" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
        </label>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void download()}><Download className="size-4" /> {busy ? "Preparing" : "Download PDF"}</button>
          <button type="button" className="btn-secondary" onClick={save}><Save className="size-4" /> Save for next time</button>
          <button type="button" className="btn-secondary" onClick={() => { localStorage.removeItem(STORAGE_KEY); setDraft({ ...emptyDraft, date: today() }); }}><RotateCcw className="size-4" /> Reset</button>
        </div>
      </form>

      <section aria-label="Preview" className="card overflow-hidden xl:sticky xl:top-20">
        {draft.template === "modern" && <div className="h-2 bg-primary" />}
        <div className="space-y-5 p-6 text-sm">
          <div className="flex items-start justify-between gap-4">
            <h2 className={`text-2xl font-bold uppercase ${draft.template === "modern" ? "text-primary" : ""}`}>{kind.title}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {draft.logo && <img src={draft.logo} alt="" className="max-h-14 max-w-36 object-contain" />}
          </div>
          <div className="flex flex-wrap justify-between gap-4">
            <div className="space-y-3">
              {([["From", draft.business], [kind.party, draft.customer]] as const).map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs font-semibold text-muted uppercase">{label}</p>
                  <p className="break-words whitespace-pre-line">{value || "-"}</p>
                </div>
              ))}
            </div>
            <dl className="grid h-fit grid-cols-[auto_auto] gap-x-4 gap-y-1 text-right">
              <dt className="text-muted">{kind.title} no.</dt><dd className="font-medium">{draft.number || "-"}</dd>
              <dt className="text-muted">Date</dt><dd className="font-medium">{draft.date || "-"}</dd>
              {kind.dateTwo && (<><dt className="text-muted">{kind.dateTwo}</dt><dd className="font-medium">{draft.dateTwo || "-"}</dd></>)}
            </dl>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-line text-left text-xs text-muted uppercase">
                <tr><th className="py-1">Description</th><th className="py-1 text-right">Qty</th><th className="py-1 text-right">Price</th><th className="py-1 text-right">Amount</th></tr>
              </thead>
              <tbody>
                {draft.items.map((item, index) => (
                  <tr key={index} className="border-b border-line align-top">
                    <td className="py-2 pr-2 break-words">{item.description || "-"}</td>
                    <td className="py-2 pr-2 text-right">{item.quantity}</td>
                    <td className="py-2 pr-2 text-right whitespace-nowrap">{show(item.unitPrice)}</td>
                    <td className="py-2 text-right whitespace-nowrap">{show(sums.lines[index])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ml-auto grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1 text-right">
            <dt className="text-muted">Subtotal</dt><dd>{show(sums.subtotal)}</dd>
            {draft.discount > 0 && (<><dt className="text-muted">Discount ({draft.discount}%)</dt><dd>{show(-sums.discount)}</dd></>)}
            {draft.tax > 0 && (<><dt className="text-muted">Tax ({draft.tax}%)</dt><dd>{show(sums.tax)}</dd></>)}
            <dt className="text-base font-semibold">{draft.type === "receipt" ? "Total paid" : "Total"}</dt>
            <dd className="text-base font-semibold">{show(sums.total)}</dd>
          </dl>
          {draft.notes && (
            <div>
              <p className="text-xs font-semibold text-muted uppercase">Notes and payment instructions</p>
              <p className="break-words whitespace-pre-line">{draft.notes}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
