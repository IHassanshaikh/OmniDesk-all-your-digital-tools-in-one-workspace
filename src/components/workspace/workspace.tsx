"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Check, Circle, LoaderCircle, Play, RotateCcw, Sparkles, TriangleAlert, Wand2 } from "lucide-react";
import { AiNotice, useAiConsent } from "@/components/tool/ai-notice";
import { Results } from "@/components/tool/results";
import { Uploader } from "@/components/tool/uploader";
import { ProgressBar, useTask } from "@/components/tool/use-task";
import { callAi } from "@/lib/ai/client";
import { planSchema, type RawPlan } from "@/lib/ai/schemas";
import { detectFormat, IMAGE_FORMATS, type Format } from "@/lib/files";
import { getOperation } from "@/lib/ops/catalog";
import type { OpResult } from "@/lib/ops/types";
import { PRESETS } from "@/lib/workflow/presets";
import { runWorkflow } from "@/lib/workflow/run";
import { validatePlan, type Step } from "@/lib/workflow/validate";

const ACCEPTS: Format[] = [...IMAGE_FORMATS, "pdf", "xlsx", "csv", "json", "txt"];

type Upload = { file: File; format: Format };
type Review = { step: Step; result: OpResult; approve: (files: File[]) => void };

function describeInputs(step: Step, steps: Step[]): string {
  return step.inputs
    .map((ref) => {
      if (ref === "upload") return "your files";
      if (ref.startsWith("upload:")) return `file ${ref.slice(7)}`;
      return `step ${steps.findIndex((s) => s.id === ref) + 1}`;
    })
    .join(", ");
}

function describeOptions(step: Step): string {
  return Object.entries(step.options)
    .filter(([, value]) => value !== "" && value !== false && value !== undefined)
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)}: ${value}`)
    .join(" · ");
}

export function Workspace() {
  const [files, setFiles] = useState<File[]>([]);
  const [request, setRequest] = useState(useSearchParams().get("task") ?? "");
  const [plan, setPlan] = useState<{ steps: Step[]; uploads: Upload[] } | null>(null);
  const [planError, setPlanError] = useState("");
  const [done, setDone] = useState<Map<string, OpResult>>(new Map());
  const [active, setActive] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [agreed, setAgreed] = useAiConsent();
  const results = useRef(new Map<string, OpResult>());
  const planning = useTask();
  const running = useTask();

  const usesAI = plan?.steps.some((step) => getOperation(step.op).usesAI) ?? false;
  const finished = plan !== null && plan.steps.every((step) => done.has(step.id));

  /** Any change to the inputs makes the current plan and its outputs stale. */
  function clearPlan() {
    running.reset();
    planning.reset();
    results.current = new Map();
    setPlan(null);
    setDone(new Map());
    setActive("");
    setReview(null);
    setPlanError("");
  }

  async function readUploads(): Promise<Upload[]> {
    return Promise.all(files.map(async (file) => ({ file, format: (await detectFormat(file))! })));
  }

  async function applyPlan(raw: RawPlan) {
    const uploads = await readUploads();
    const checked = validatePlan(raw, uploads.map((u) => u.format));
    if (checked.ok) setPlan({ steps: checked.steps, uploads });
    else setPlanError(checked.error);
  }

  async function makePlan() {
    clearPlan();
    const raw = await planning.start(async ({ signal }) => {
      const uploads = await readUploads();
      return callAi(
        "plan",
        { request, files: uploads.map((u) => ({ name: u.file.name, format: u.format, size: u.file.size })) },
        planSchema,
        signal,
      );
    });
    if (raw) await applyPlan(raw);
  }

  async function run() {
    if (!plan) return;
    await running.start(async (context) => {
      await runWorkflow(plan.steps, plan.uploads, results.current, context, {
        onStart: (step) => setActive(step.id),
        onDone: () => {
          setActive("");
          setDone(new Map(results.current));
        },
        review: (step, result) =>
          new Promise<File[]>((resolve, reject) => {
            const abort = () => reject(context.signal.reason);
            context.signal.addEventListener("abort", abort, { once: true });
            setReview({
              step,
              result,
              approve: (approved) => {
                context.signal.removeEventListener("abort", abort);
                setReview(null);
                resolve(approved);
              },
            });
          }),
      });
    });
  }

  function cancel() {
    running.cancel();
    setReview(null);
    setActive("");
  }

  function restart() {
    results.current = new Map();
    setDone(new Map());
    void run();
  }

  // Final outputs are those no later step consumes.
  const consumed = new Set(plan?.steps.flatMap((step) => step.inputs));
  const finalSteps = plan?.steps.filter((step) => done.has(step.id) && !consumed.has(step.id)) ?? [];
  const earlierSteps = plan?.steps.filter((step) => done.has(step.id) && consumed.has(step.id)) ?? [];
  const outputsOf = (steps: Step[]) => steps.flatMap((step) => done.get(step.id)!.files);
  const notes = plan?.steps.flatMap((step) => done.get(step.id)?.notes ?? []) ?? [];

  return (
    <div className="space-y-6">
      <section className="card space-y-4 p-4">
        <Uploader accepts={ACCEPTS} files={files} orderable disabled={running.busy} onChange={(next) => { setFiles(next); clearPlan(); }} />
        <label className="block">
          <span className="label">What should happen to these files?</span>
          <textarea
            className="input min-h-24"
            maxLength={2000}
            value={request}
            disabled={running.busy}
            placeholder="e.g. Merge these PDFs and turn every page into a JPG"
            onChange={(e) => setRequest(e.target.value)}
          />
        </label>
        <AiNotice agreed={agreed} onChange={setAgreed} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" disabled={!request.trim() || !agreed || planning.busy || running.busy} onClick={() => void makePlan()}>
            <Sparkles className="size-4" /> {planning.busy ? "Planning" : "Plan the steps"}
          </button>
          <span className="text-sm text-muted">Planning sends your request and file names, not file contents.</span>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Or use a ready-made workflow</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              className="card p-3 text-left hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={files.length === 0 || running.busy}
              onClick={() => {
                clearPlan();
                setRequest(preset.prompt);
                void applyPlan(preset.plan);
              }}
            >
              <Wand2 className="size-4 text-primary" />
              <span className="mt-1 block text-sm font-medium">{preset.title}</span>
              <span className="block text-xs text-muted">Add {preset.needs}</span>
            </button>
          ))}
        </div>
      </section>

      {(planError || planning.error) && (
        <p role="alert" className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm">{planError || planning.error}</p>
      )}

      {plan && (
        <section className="card space-y-4 p-4">
          <h2 className="font-semibold">Plan</h2>
          <ol className="space-y-2">
            {plan.steps.map((step, index) => {
              const operation = getOperation(step.op);
              const state = done.has(step.id) ? "done" : active !== step.id ? "waiting" : running.error ? "error" : running.busy ? "running" : "waiting";
              return (
                <li key={step.id} className="flex gap-3 rounded-lg border border-line p-3">
                  <span className="mt-0.5" aria-label={state}>
                    {state === "done" && <Check className="size-4 text-success" />}
                    {state === "running" && <LoaderCircle className="size-4 animate-spin text-primary" />}
                    {state === "error" && <TriangleAlert className="size-4 text-danger" />}
                    {state === "waiting" && <Circle className="size-4 text-line" />}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{index + 1}. {operation.title}</span>
                    {operation.usesAI && <span className="ml-2 rounded bg-primary-soft px-1.5 py-0.5 text-xs text-primary">Sends content to Gemini</span>}
                    {operation.review && <span className="ml-2 rounded bg-warning/10 px-1.5 py-0.5 text-xs text-warning">You check this</span>}
                    <span className="block text-muted">
                      Uses {describeInputs(step, plan.steps)}
                      {describeOptions(step) && ` · ${describeOptions(step)}`}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="flex flex-wrap items-center gap-3">
            {running.busy ? (
              <button type="button" className="btn-secondary" onClick={cancel}>Cancel</button>
            ) : finished ? (
              <button type="button" className="btn-secondary" onClick={restart}><RotateCcw className="size-4" /> Run again</button>
            ) : (
              <button type="button" className="btn-primary" disabled={usesAI && !agreed} onClick={() => void run()}>
                <Play className="size-4" /> {running.error ? "Retry from the failed step" : done.size ? "Continue" : "Run these steps"}
              </button>
            )}
            {!running.busy && usesAI && !agreed && <span className="text-sm text-muted">Tick the consent box to run the AI steps.</span>}
          </div>
          {running.busy && !review && <ProgressBar {...running.progress} />}
          {running.error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{running.error}</p>}
        </section>
      )}

      {review && (
        <section className="space-y-3 rounded-xl border-2 border-warning/40 p-4">
          <h2 className="font-semibold">Check these details before continuing</h2>
          <Results
            key={review.step.id}
            files={review.result.files}
            notes={review.result.notes}
            onChange={(next) => setReview((current) => current && { ...current, result: { ...current.result, files: next } })}
          />
          <button type="button" className="btn-primary" onClick={() => review.approve(review.result.files)}>
            <Check className="size-4" /> Looks right, continue
          </button>
        </section>
      )}

      {finalSteps.length > 0 && (
        // Keyed by the set of finished steps, so editors reload when new results arrive.
        <Results
          key={finalSteps.map((s) => s.id).join()}
          files={outputsOf(finalSteps)}
          notes={notes}
          onChange={(next) => {
            let used = 0;
            for (const step of finalSteps) {
              const result = results.current.get(step.id)!;
              results.current.set(step.id, { ...result, files: next.slice(used, used + result.files.length) });
              used += result.files.length;
            }
            setDone(new Map(results.current));
          }}
        />
      )}
      {earlierSteps.length > 0 && (
        <details className="card p-3">
          <summary className="text-sm font-medium">Files from earlier steps ({outputsOf(earlierSteps).length})</summary>
          <div className="mt-3">
            <Results key={earlierSteps.map((s) => s.id).join()} files={outputsOf(earlierSteps)} onChange={() => {}} />
          </div>
        </details>
      )}
    </div>
  );
}
