"use client";

import { useId, useState } from "react";
import { ArrowDown, ArrowUp, Upload, X } from "lucide-react";
import { acceptAttribute, checkFile, formatBytes, LIMITS, type Format } from "@/lib/files";

interface UploaderProps {
  accepts: Format[];
  files: File[];
  onChange: (files: File[]) => void;
  /** Show buttons to change the order, for tools that combine files. */
  orderable?: boolean;
  disabled?: boolean;
}

export function Uploader({ accepts, files, onChange, orderable = false, disabled = false }: UploaderProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function add(incoming: File[]) {
    if (disabled) return;
    const next = [...files];
    const problems: string[] = [];
    for (const file of incoming) {
      const problem = await checkFile(file, accepts);
      const total = next.reduce((sum, f) => sum + f.size, 0) + file.size;
      if (problem) problems.push(problem);
      else if (next.length >= LIMITS.files) problems.push(`Only ${LIMITS.files} files can be processed at once.`);
      else if (total > LIMITS.totalBytes) problems.push(`The files together exceed ${formatBytes(LIMITS.totalBytes)}.`);
      else next.push(file);
    }
    setErrors([...new Set(problems)]);
    onChange(next);
  }

  function move(index: number, by: number) {
    const next = [...files];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void add([...event.dataTransfer.files]);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:border-primary ${
          dragging ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-primary/50"
        }`}
      >
        <Upload className="size-6 text-primary" />
        <span className="text-sm font-medium">Drop files here, or click to choose</span>
        <span className="text-xs text-muted">
          {accepts.map((f) => f.toUpperCase()).join(", ")} · up to {formatBytes(LIMITS.fileBytes)} each
        </span>
        <input
          id={inputId}
          type="file"
          multiple
          accept={acceptAttribute(accepts)}
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            void add([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </label>

      {errors.length > 0 && (
        <ul role="alert" className="mt-2 space-y-1 text-sm text-danger">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`} className="card flex items-center gap-2 py-2 pr-2 pl-3">
              <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
              <span className="shrink-0 text-xs text-muted">{formatBytes(file.size)}</span>
              {orderable && files.length > 1 && (
                <>
                  <button type="button" className="btn-icon" aria-label={`Move ${file.name} up`} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" className="btn-icon" aria-label={`Move ${file.name} down`} disabled={disabled || index === files.length - 1} onClick={() => move(index, 1)}>
                    <ArrowDown className="size-4" />
                  </button>
                </>
              )}
              <button type="button" className="btn-icon" aria-label={`Remove ${file.name}`} disabled={disabled} onClick={() => onChange(files.filter((_, i) => i !== index))}>
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
