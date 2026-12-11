// A tool is an Operation. Tool pages and the AI Workspace both run these.
import type { z } from "zod";
import type { Format } from "@/lib/files";

export interface RunContext {
  signal: AbortSignal;
  progress: (fraction: number, label?: string) => void;
}

export interface OpResult {
  files: File[];
  /** Things the user should know about the output, such as pages that were skipped. */
  notes?: string[];
}

export interface Field {
  key: string;
  label: string;
  type: "select" | "range" | "number" | "text" | "textarea" | "checkbox";
  choices?: { value: string; label: string }[];
  min?: number;
  max?: number;
  placeholder?: string;
  help?: string;
  when?: (values: Record<string, unknown>) => boolean;
}

export interface Operation {
  id: string;
  title: string;
  /** One line the AI planner reads to choose this operation and its options. */
  planner: string;
  accepts: Format[];
  /** Formats this operation can output, used to check that planned steps connect. */
  produces: Format[];
  /** True when all inputs are combined into one result, so their order matters. */
  combine: boolean;
  minFiles: number;
  /** True when file or text content is sent to Google's Gemini API. */
  usesAI: boolean;
  /** True when the user should check the output before later steps use it. */
  review: boolean;
  options: z.ZodType<Record<string, unknown>>;
  fields: Field[];
  run: (files: File[], options: unknown, context: RunContext) => Promise<OpResult>;
}

export function defineOp<S extends z.ZodType<Record<string, unknown>>>(
  definition: Omit<Operation, "options" | "run" | "combine" | "minFiles" | "usesAI" | "review" | "fields"> &
    Partial<Pick<Operation, "combine" | "minFiles" | "usesAI" | "review" | "fields">> & {
      options: S;
      run: (files: File[], options: z.infer<S>, context: RunContext) => Promise<OpResult>;
    },
): Operation {
  return {
    combine: false,
    minFiles: 1,
    usesAI: false,
    review: false,
    fields: [],
    ...definition,
    run: (files, options, context) => definition.run(files, definition.options.parse(options ?? {}), context),
  };
}
