"use client";

import { useEffect, useRef, useState } from "react";
import { UserError } from "@/lib/files";
import type { RunContext } from "@/lib/ops/types";

export function errorMessage(error: unknown): string {
  if (error instanceof UserError) return error.message;
  console.error(error);
  return "Something went wrong while processing. The file may be damaged or unusual.";
}

/** Runs one cancellable job at a time and tracks its progress. */
export function useTask() {
  const controller = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ fraction: 0, label: "" });
  const [error, setError] = useState("");

  useEffect(() => () => controller.current?.abort(), []);

  async function start<T>(work: (context: RunContext) => Promise<T>): Promise<T | undefined> {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError("");
    setProgress({ fraction: 0, label: "Starting" });
    try {
      const result = await work({
        signal: current.signal,
        progress: (fraction, label) => {
          if (!current.signal.aborted) setProgress((old) => ({ fraction, label: label ?? old.label }));
        },
      });
      return current.signal.aborted ? undefined : result;
    } catch (caught) {
      if (!current.signal.aborted) setError(errorMessage(caught));
    } finally {
      if (controller.current === current) setBusy(false);
    }
  }

  function cancel() {
    controller.current?.abort();
    setBusy(false);
  }

  function reset() {
    cancel();
    setError("");
  }

  return { busy, progress, error, start, cancel, reset };
}

export function ProgressBar({ fraction, label }: { fraction: number; label: string }) {
  return (
    <div role="status">
      <p className="mb-1 text-sm text-muted">{label || "Working"}</p>
      <div className="h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(4, fraction * 100)}%` }} />
      </div>
    </div>
  );
}
