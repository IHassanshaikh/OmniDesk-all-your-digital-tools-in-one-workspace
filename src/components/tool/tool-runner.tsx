"use client";

import { useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { makeFile, type Format } from "@/lib/files";
import { getOperation } from "@/lib/ops/catalog";
import type { OpResult } from "@/lib/ops/types";
import { getTool } from "@/lib/tools";
import { AiNotice, useAiConsent } from "./ai-notice";
import { cleanValues, OptionFields, type Values } from "./option-fields";
import { Results } from "./results";
import { Uploader } from "./uploader";
import { ProgressBar, useTask } from "./use-task";

function defaults(slug: string): Values {
  const tool = getTool(slug)!;
  const parsed = getOperation(tool.op!).options.safeParse({});
  return { ...(parsed.success ? parsed.data : {}), ...tool.preset };
}

export function ToolRunner({ slug }: { slug: string }) {
  const tool = getTool(slug)!;
  const operation = getOperation(tool.op!);
  const accepts: Format[] = tool.accepts ?? operation.accepts;

  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState("");
  const [values, setValues] = useState<Values>(() => defaults(slug));
  const [result, setResult] = useState<(OpResult & { run: number }) | null>(null);
  const [agreed, setAgreed] = useAiConsent();
  const task = useTask();
  const runCount = useRef(0);

  const inputs = files.length ? files : tool.paste && text.trim() ? [makeFile(text, "pasted-text.txt", "txt")] : [];
  const missing =
    inputs.length < operation.minFiles
      ? operation.minFiles > 1
        ? `Add at least ${operation.minFiles} files.`
        : tool.paste ? "Add a file or paste some text." : "Add a file to continue."
      : operation.usesAI && !agreed
        ? "Tick the consent box to use AI."
        : "";

  async function run() {
    setResult(null);
    const output = await task.start((context) => operation.run(inputs, cleanValues(values), context));
    if (output) setResult({ ...output, run: ++runCount.current });
  }

  function reset() {
    task.reset();
    setFiles([]);
    setText("");
    setValues(defaults(slug));
    setResult(null);
  }

  const fields = operation.fields.filter((field) => !tool.hide?.includes(field.key));
  const optionalUpload = operation.minFiles === 0;

  return (
    <div className="space-y-5">
      {optionalUpload && fields.length > 0 && <OptionFields fields={fields} values={values} onChange={setValues} />}

      <div>
        {optionalUpload && <p className="label">Attach reference files (optional)</p>}
        <Uploader accepts={accepts} files={files} onChange={setFiles} orderable={operation.combine} disabled={task.busy} />
      </div>

      {tool.paste && files.length === 0 && (
        <label className="block">
          <span className="label">{tool.paste.label}</span>
          <textarea className="input min-h-40" placeholder={tool.paste.placeholder} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      )}

      {!optionalUpload && <OptionFields fields={fields} values={values} onChange={setValues} />}

      {operation.usesAI && <AiNotice agreed={agreed} onChange={setAgreed} />}

      <div className="flex flex-wrap items-center gap-3">
        {task.busy ? (
          <button type="button" className="btn-secondary" onClick={task.cancel}>Cancel</button>
        ) : (
          <button type="button" className="btn-primary" disabled={Boolean(missing)} onClick={() => void run()}>
            <Play className="size-4" /> {result ? "Run again" : operation.title}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={reset}>
          <RotateCcw className="size-4" /> Reset
        </button>
        {missing && !task.busy && <span className="text-sm text-muted">{missing}</span>}
      </div>

      {task.busy && <ProgressBar {...task.progress} />}
      {task.error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{task.error}</p>
      )}
      {result && (
        <Results
          key={result.run}
          files={result.files}
          notes={result.notes}
          onChange={(next) => setResult({ ...result, files: next })}
        />
      )}
    </div>
  );
}
