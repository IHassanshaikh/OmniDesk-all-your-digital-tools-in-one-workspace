// Runs validated steps in order, passing files from one to the next.
import { extensionOf, UserError, type Format } from "@/lib/files";
import { getOperation } from "@/lib/ops/catalog";
import type { OpResult, RunContext } from "@/lib/ops/types";
import type { Step } from "./validate";

const formatOf = (file: File) => extensionOf(file.name).replace("jpeg", "jpg") as Format;

export function resolveInputs(
  step: Step,
  uploads: { file: File; format: Format }[],
  results: ReadonlyMap<string, OpResult>,
): File[] {
  const { accepts } = getOperation(step.op);
  const files = step.inputs.flatMap((ref) => {
    if (ref === "upload") return uploads.filter((u) => accepts.includes(u.format)).map((u) => u.file);
    const single = /^upload:(\d+)$/.exec(ref);
    if (single) return [uploads[Number(single[1]) - 1].file];
    return (results.get(ref)?.files ?? []).filter((file) => accepts.includes(formatOf(file)));
  });
  return [...new Set(files)];
}

export interface WorkflowEvents {
  onStart: (step: Step) => void;
  onDone: (step: Step, result: OpResult) => void;
  /** Waits for the user to check a result, and returns the files they approved. */
  review: (step: Step, result: OpResult) => Promise<File[]>;
}

/** Steps already present in `results` are skipped, which is how a retry resumes. */
export async function runWorkflow(
  steps: Step[],
  uploads: { file: File; format: Format }[],
  results: Map<string, OpResult>,
  context: RunContext,
  events: WorkflowEvents,
): Promise<void> {
  for (const [index, step] of steps.entries()) {
    if (results.has(step.id)) continue;
    context.signal.throwIfAborted();
    const operation = getOperation(step.op);
    events.onStart(step);
    const files = resolveInputs(step, uploads, results);
    if (files.length < operation.minFiles) {
      throw new UserError(`${operation.title} needs ${operation.minFiles} file(s) but received ${files.length}.`);
    }
    let result = await operation.run(files, step.options, {
      signal: context.signal,
      progress: (fraction, label) => context.progress((index + fraction) / steps.length, label ?? operation.title),
    });
    context.signal.throwIfAborted();
    if (operation.review) result = { ...result, files: await events.review(step, result) };
    context.signal.throwIfAborted();
    results.set(step.id, result);
    events.onDone(step, result);
  }
  context.progress(1, "Finished");
}
