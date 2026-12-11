// Checks a proposed plan before anything runs. The AI can only choose from our operations.
import type { RawPlan } from "@/lib/ai/schemas";
import type { Format } from "@/lib/files";
import { operations } from "@/lib/ops/catalog";

export interface Step {
  id: string;
  op: string;
  inputs: string[];
  options: Record<string, unknown>;
}

export const MAX_STEPS = 8;

export type Validation = { ok: true; steps: Step[] } | { ok: false; error: string };

export function validatePlan(plan: RawPlan, uploads: Format[]): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (plan.steps.length === 0) return fail(plan.clarification || "No steps could be worked out for that request.");
  if (plan.steps.length > MAX_STEPS) return fail(`That needs more than ${MAX_STEPS} steps. Try a smaller task.`);

  const steps: Step[] = [];
  const produced = new Map<string, Format[]>();

  for (const [index, raw] of plan.steps.entries()) {
    const where = `Step ${index + 1}`;
    const operation = operations.get(raw.op);
    if (!operation) return fail(`${where} uses an unknown operation "${raw.op}".`);
    if (!/^[\w-]{1,40}$/.test(raw.id) || raw.id === "upload" || produced.has(raw.id)) {
      return fail(`${where} has an invalid or repeated id.`);
    }

    let options: Record<string, unknown>;
    try {
      options = operation.options.parse(JSON.parse(raw.options || "{}"));
    } catch {
      return fail(`${where} (${operation.title}) has options that are not allowed.`);
    }

    let guaranteed = 0; // files this step is certain to receive
    for (const ref of raw.inputs) {
      const single = /^upload:(\d+)$/.exec(ref);
      if (ref === "upload") {
        const usable = uploads.filter((format) => operation.accepts.includes(format)).length;
        if (usable === 0) return fail(`${where} (${operation.title}) cannot use any of your files.`);
        guaranteed += usable;
      } else if (single) {
        const format = uploads[Number(single[1]) - 1];
        if (!format || !operation.accepts.includes(format)) {
          return fail(`${where} (${operation.title}) cannot use file ${single[1]}.`);
        }
        guaranteed += 1;
      } else {
        const formats = produced.get(ref);
        if (!formats) return fail(`${where} depends on a step that does not come before it.`);
        if (!formats.some((format) => operation.accepts.includes(format))) {
          return fail(`${where} (${operation.title}) cannot read what step "${ref}" produces.`);
        }
        guaranteed += 1;
      }
    }
    if (operation.minFiles > 0 && raw.inputs.length === 0) return fail(`${where} (${operation.title}) has no input.`);
    // Outputs of earlier steps can be many files, so only plain uploads can be counted here.
    const onlyUploads = raw.inputs.every((ref) => ref.startsWith("upload"));
    if (onlyUploads && guaranteed < operation.minFiles) {
      return fail(`${operation.title} needs at least ${operation.minFiles} files.`);
    }

    produced.set(raw.id, operation.produces);
    steps.push({ id: raw.id, op: raw.op, inputs: raw.inputs, options });
  }
  return { ok: true, steps };
}
