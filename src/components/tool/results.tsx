"use client";

import { useEffect, useState } from "react";
import { Archive, Download } from "lucide-react";
import { downloadFile, extensionOf, formatBytes } from "@/lib/files";
import { InvoiceEditor, SummaryView, TextView } from "./data-views";

function Thumbnail({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let live = true;
    let next = "";
    void Promise.resolve().then(() => {
      if (!live) return;
      next = URL.createObjectURL(file);
      setUrl(next);
    });
    return () => {
      live = false;
      if (next) URL.revokeObjectURL(next);
    };
  }, [file]);
  if (!url) return null;
  // A blob URL cannot go through the Next.js image optimiser.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="size-14 shrink-0 rounded-md border border-line object-contain" />;
}

function View({ file, onChange }: { file: File; onChange: (file: File) => void }) {
  if (file.name.endsWith("-data.json")) return <InvoiceEditor file={file} onChange={onChange} />;
  if (file.name.endsWith("-summary.json")) return <SummaryView file={file} />;
  if (["txt", "csv", "json"].includes(extensionOf(file.name)) && file.size < 200_000) {
    return <TextView file={file} onChange={onChange} />;
  }
  return null;
}

export function Results({
  files,
  onChange,
  notes = [],
}: {
  files: File[];
  onChange: (files: File[]) => void;
  notes?: string[];
}) {
  async function downloadAll() {
    const { zipFiles } = await import("@/lib/ops/zip");
    downloadFile(await zipFiles(files));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{files.length === 1 ? "Your file" : `Your ${files.length} files`}</h2>
        {files.length > 1 && (
          <button type="button" className="btn-secondary" onClick={() => void downloadAll()}>
            <Archive className="size-4" /> Download all as ZIP
          </button>
        )}
      </div>
      {notes.length > 0 && (
        <ul className="space-y-1 text-sm text-muted">
          {notes.map((note, i) => (
            <li key={i}>{note}</li>
          ))}
        </ul>
      )}
      <ul className="space-y-3">
        {files.map((file, index) => (
          <li key={index} className="card space-y-3 p-3">
            <div className="flex items-center gap-3">
              {file.type.startsWith("image/") && <Thumbnail file={file} />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{file.name}</span>
                <span className="text-xs text-muted">{formatBytes(file.size)}</span>
              </span>
              <button type="button" className="btn-primary" onClick={() => downloadFile(file)} aria-label={`Download ${file.name}`}>
                <Download className="size-4" /> <span className="hidden sm:inline">Download</span>
              </button>
            </div>
            <View file={file} onChange={(next) => onChange(files.map((f, i) => (i === index ? next : f)))} />
          </li>
        ))}
      </ul>
    </div>
  );
}
