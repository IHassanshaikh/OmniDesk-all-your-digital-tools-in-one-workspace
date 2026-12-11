"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, RotateCw, Trash2 } from "lucide-react";
import { Results } from "@/components/tool/results";
import { Uploader } from "@/components/tool/uploader";
import { ProgressBar, useTask } from "@/components/tool/use-task";
import { LIMITS, UserError } from "@/lib/files";

interface PageItem {
  index: number;
  rotate: number;
  preview: string;
}

export function PdfOrganize() {
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [original, setOriginal] = useState<PageItem[]>([]);
  const [result, setResult] = useState<{ files: File[]; run: number } | null>(null);
  const loading = useTask();
  const saving = useTask();
  const file = files[0];

  async function choose(next: File[]) {
    const chosen = next.at(-1); // one document at a time
    setFiles(chosen ? [chosen] : []);
    setPages([]);
    setResult(null);
    saving.reset();
    if (!chosen) return loading.reset();
    const loaded = await loading.start(async (context) => {
      const { openPdf, renderPage } = await import("@/lib/ops/pdf-render");
      const document = await openPdf(chosen);
      try {
        if (document.numPages > LIMITS.renderPages) {
          throw new UserError(`This tool handles up to ${LIMITS.renderPages} pages. Split the PDF first.`);
        }
        const items: PageItem[] = [];
        for (let n = 1; n <= document.numPages; n++) {
          context.signal.throwIfAborted();
          context.progress((n - 1) / document.numPages, `Drawing page ${n} of ${document.numPages}`);
          const canvas = await renderPage(document, n, 0.35);
          items.push({ index: n - 1, rotate: 0, preview: canvas.toDataURL("image/jpeg", 0.7) });
        }
        return items;
      } finally {
        await document.loadingTask.destroy();
      }
    });
    if (loaded) {
      setPages(loaded);
      setOriginal(loaded);
    }
  }

  // Any edit makes an earlier download out of date.
  const edit = (next: PageItem[]) => {
    setPages(next);
    setResult(null);
  };
  const move = (at: number, by: number) => {
    const next = [...pages];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    edit(next);
  };
  const turn = (at: number) => edit(pages.map((p, i) => (i === at ? { ...p, rotate: (p.rotate + 90) % 360 } : p)));

  async function save() {
    const output = await saving.start(async () => {
      const { organizePdf } = await import("@/lib/ops/pdf");
      return organizePdf(file, pages.map(({ index, rotate }) => ({ index, rotate })));
    });
    if (output) setResult({ files: [output], run: Date.now() });
  }

  return (
    <div className="space-y-5">
      <Uploader accepts={["pdf"]} files={files} onChange={(next) => void choose(next)} />
      {loading.busy && <ProgressBar {...loading.progress} />}
      {(loading.error || saving.error) && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
          {loading.error || saving.error}
        </p>
      )}

      {pages.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {pages.map((page, at) => (
            <li key={page.index} className="card p-2">
              <div className="flex h-40 items-center justify-center overflow-hidden rounded-md bg-canvas">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={page.preview}
                  alt={`Page ${page.index + 1}`}
                  className="max-h-32 max-w-32 border border-line transition-transform"
                  style={{ transform: `rotate(${page.rotate}deg)` }}
                />
              </div>
              <p className="py-1 text-center text-xs text-muted">Page {page.index + 1}</p>
              <div className="flex justify-center">
                <button type="button" className="btn-icon" aria-label={`Move page ${page.index + 1} earlier`} disabled={at === 0} onClick={() => move(at, -1)}><ArrowLeft className="size-4" /></button>
                <button type="button" className="btn-icon" aria-label={`Rotate page ${page.index + 1}`} onClick={() => turn(at)}><RotateCw className="size-4" /></button>
                <button type="button" className="btn-icon" aria-label={`Delete page ${page.index + 1}`} disabled={pages.length === 1} onClick={() => edit(pages.filter((_, i) => i !== at))}><Trash2 className="size-4" /></button>
                <button type="button" className="btn-icon" aria-label={`Move page ${page.index + 1} later`} disabled={at === pages.length - 1} onClick={() => move(at, 1)}><ArrowRight className="size-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-primary" disabled={saving.busy} onClick={() => void save()}>Save PDF</button>
          <button type="button" className="btn-secondary" onClick={() => edit(original)}><RotateCcw className="size-4" /> Undo changes</button>
        </div>
      )}
      {result && <Results key={result.run} files={result.files} onChange={(next) => setResult({ ...result, files: next })} />}
    </div>
  );
}
