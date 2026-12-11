"use client";

import { useEffect, useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { downloadFile, makeFile } from "@/lib/files";
import { caseStyles, formatJson, fromBase64, textStats, toBase64 } from "@/lib/text";

/** Text is processed on every keystroke, so very large pastes would freeze the page. */
const MAX_CHARS = 500_000;

function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success("Copied"), () => toast.error("Could not copy"));
}

function Input({ label, value, onChange, placeholder, readOnly }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; readOnly?: boolean }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea className="input min-h-40 font-mono text-xs" value={value} placeholder={placeholder} maxLength={MAX_CHARS} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
      {!readOnly && value.length >= MAX_CHARS && <span role="alert" className="mt-1 block text-sm text-danger">Text is limited to {MAX_CHARS.toLocaleString("en")} characters here.</span>}
    </label>
  );
}

/** Output box shared by the converters: shows either the result or what is wrong. */
function Output({ run }: { run: () => string }) {
  let value = "";
  let error = "";
  try {
    value = run();
  } catch (caught) {
    error = (caught as Error).message;
  }
  if (error) return <p role="alert" className="text-sm text-danger">{error}</p>;
  if (!value) return null;
  return (
    <div>
      <Input label="Result" value={value} onChange={() => {}} readOnly />
      <button type="button" className="btn-secondary mt-2" onClick={() => copy(value)}><Copy className="size-4" /> Copy</button>
    </div>
  );
}

export function JsonFormatter() {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(2);
  return (
    <div className="space-y-4">
      <Input label="JSON" value={input} onChange={setInput} placeholder='{"name": "OmniDesk"}' />
      <label className="flex items-center gap-2 text-sm">
        Layout
        <select className="input w-auto" value={indent} onChange={(e) => setIndent(Number(e.target.value))}>
          <option value={2}>2 spaces</option>
          <option value={4}>4 spaces</option>
          <option value={0}>Minified</option>
        </select>
      </label>
      <Output run={() => (input.trim() ? formatJson(input, indent) : "")} />
    </div>
  );
}

export function Base64Tool() {
  const [input, setInput] = useState("");
  const [decode, setDecode] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button type="button" className={decode ? "btn-secondary" : "btn-primary"} onClick={() => setDecode(false)}>Encode</button>
        <button type="button" className={decode ? "btn-primary" : "btn-secondary"} onClick={() => setDecode(true)}>Decode</button>
      </div>
      <Input label={decode ? "Base64" : "Text"} value={input} onChange={setInput} />
      <Output run={() => (input ? (decode ? fromBase64(input) : toBase64(input)) : "")} />
    </div>
  );
}

export function WordCounter() {
  const [input, setInput] = useState("");
  const stats = textStats(input);
  const cells = [
    ["Words", stats.words],
    ["Characters", stats.characters],
    ["Without spaces", stats.charactersNoSpaces],
    ["Sentences", stats.sentences],
    ["Paragraphs", stats.paragraphs],
    ["Minutes to read", stats.readingMinutes],
  ] as const;
  return (
    <div className="space-y-4">
      <Input label="Your text" value={input} onChange={setInput} placeholder="Type or paste here" />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cells.map(([label, value]) => (
          <div key={label} className="card p-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-2xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function CaseConverter() {
  const [input, setInput] = useState("");
  const [style, setStyle] = useState<keyof typeof caseStyles>("Title Case");
  return (
    <div className="space-y-4">
      <Input label="Your text" value={input} onChange={setInput} />
      <div className="flex flex-wrap gap-2">
        {(Object.keys(caseStyles) as (keyof typeof caseStyles)[]).map((name) => (
          <button key={name} type="button" className={style === name ? "btn-primary" : "btn-secondary"} onClick={() => setStyle(name)}>{name}</button>
        ))}
      </div>
      <Output run={() => (input ? caseStyles[style](input) : "")} />
    </div>
  );
}

export function QrCode() {
  const [input, setInput] = useState("");
  const [image, setImage] = useState({ url: "", error: "" });

  const shown = input ? image : { url: "", error: "" };

  useEffect(() => {
    if (!input) return;
    let live = true;
    import("qrcode")
      .then((qr) => qr.toDataURL(input, { width: 640, margin: 2 }))
      .then(
        (url) => live && setImage({ url, error: "" }),
        () => live && setImage({ url: "", error: "That is too much text for one QR code." }),
      );
    return () => {
      live = false;
    };
  }, [input]);

  async function download() {
    const blob = await (await fetch(shown.url)).blob();
    downloadFile(makeFile(blob, "qr-code.png", "png"));
  }

  return (
    <div className="space-y-4">
      <Input label="Link or text" value={input} onChange={setInput} placeholder="https://example.com" />
      {shown.error && <p role="alert" className="text-sm text-danger">{shown.error}</p>}
      {shown.url && (
        <div className="card inline-flex flex-col items-center gap-3 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shown.url} alt="QR code for your text" className="size-56" />
          <button type="button" className="btn-primary" onClick={() => void download()}><Download className="size-4" /> Download PNG</button>
        </div>
      )}
    </div>
  );
}
