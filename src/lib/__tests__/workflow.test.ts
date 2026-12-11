import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { invoiceSchema, planSchema, summarySchema, type RawPlan } from "@/lib/ai/schemas";
import { allowRequest } from "@/lib/ai/rate-limit";
import type { Format } from "@/lib/files";
import { operations } from "@/lib/ops/catalog";
import { PRESETS } from "@/lib/workflow/presets";
import { runWorkflow } from "@/lib/workflow/run";
import { validatePlan } from "@/lib/workflow/validate";

const step = (id: string, op: string, inputs: string[], options: object = {}) => ({ id, op, inputs, options: JSON.stringify(options) });
const plan = (...steps: RawPlan["steps"]): RawPlan => ({ steps, clarification: "" });

describe("validatePlan", () => {
  it("accepts the ready-made workflows for suitable files", () => {
    const files = { "Images to WEBP, compressed, in a ZIP": ["png", "jpg"], "Invoice to Excel with a payment reminder": ["pdf"], "Summarise a document into Word": ["pdf"] };
    for (const preset of PRESETS) {
      const result = validatePlan(preset.plan, files[preset.title as keyof typeof files] as never);
      expect(result.ok, preset.title).toBe(true);
    }
  });
  it("fills in option defaults and coerces text numbers", () => {
    const result = validatePlan(plan(step("s1", "image-convert", ["upload"], { format: "png", quality: "80" })), ["jpg"]);
    expect(result).toMatchObject({ ok: true, steps: [{ options: { format: "png", quality: 80 } }] });
  });
  it.each<[string, RawPlan, Format[]]>([
    ["unknown operation", plan(step("s1", "rm-rf", ["upload"])), ["png"]],
    ["bad option value", plan(step("s1", "image-convert", ["upload"], { format: "exe" })), ["png"]],
    ["options that are not JSON", plan({ id: "s1", op: "zip", inputs: ["upload"], options: "{oops" }), ["png"]],
    ["no usable upload", plan(step("s1", "pdf-merge", ["upload"])), ["png"]],
    ["too few files", plan(step("s1", "pdf-merge", ["upload"])), ["pdf"]],
    ["reference to a later step", plan(step("s1", "zip", ["s2"]), step("s2", "image-convert", ["upload"])), ["png"]],
    ["unreadable output", plan(step("s1", "image-convert", ["upload"]), step("s2", "pdf-merge", ["s1"])), ["png"]],
    ["repeated id", plan(step("s1", "zip", ["upload"]), step("s1", "zip", ["upload"])), ["png"]],
    ["file number out of range", plan(step("s1", "zip", ["upload:3"])), ["png"]],
    ["no steps", { steps: [], clarification: "Cannot do that." }, ["png"]],
    ["too many steps", plan(...Array.from({ length: 9 }, (_, i) => step(`s${i}`, "zip", ["upload"]))), ["png"]],
  ])("rejects %s", (_name, raw, uploads) => {
    expect(validatePlan(raw, uploads).ok).toBe(false);
  });
});

describe("catalog", () => {
  it("has option schemas the planner can describe to Gemini", () => {
    for (const op of operations.values()) {
      expect(() => z.toJSONSchema(op.options, { io: "input", unrepresentable: "any" }), op.id).not.toThrow();
      expect(op.accepts.length, op.id).toBeGreaterThan(0);
      expect(op.produces.length, op.id).toBeGreaterThan(0);
    }
  });
  it("has response schemas Gemini accepts", () => {
    for (const schema of [planSchema, invoiceSchema, summarySchema]) {
      const json = JSON.stringify(z.toJSONSchema(schema));
      expect(json).not.toMatch(/"\$ref"|"pattern"|"format"/);
    }
  });
});

describe("runWorkflow", () => {
  it("passes files between steps, and skips finished steps when resumed", async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    const file = new File([(await doc.save()) as Uint8Array<ArrayBuffer>], "in.pdf", { type: "application/pdf" });
    const valid = validatePlan(plan(step("s1", "pdf-split", ["upload"]), step("s2", "zip", ["s1"], { name: "pages" })), ["pdf"]);
    if (!valid.ok) throw new Error(valid.error);

    const results = new Map();
    const started: string[] = [];
    const events = { onStart: (s: { id: string }) => started.push(s.id), onDone: () => {}, review: async (_s: unknown, r: { files: File[] }) => r.files };
    const context = { signal: new AbortController().signal, progress: () => {} };
    await runWorkflow(valid.steps, [{ file, format: "pdf" }], results, context, events);
    expect(results.get("s1").files).toHaveLength(2);
    expect(results.get("s2").files.map((f: File) => f.name)).toEqual(["pages.zip"]);

    results.delete("s2");
    started.length = 0;
    await runWorkflow(valid.steps, [{ file, format: "pdf" }], results, context, events);
    expect(started).toEqual(["s2"]);
  });
  it("stops when cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    const valid = validatePlan(plan(step("s1", "zip", ["upload"])), ["pdf"]);
    if (!valid.ok) throw new Error(valid.error);
    const file = new File(["%PDF-1.4"], "a.pdf");
    const events = { onStart: () => {}, onDone: () => {}, review: async (_s: unknown, r: { files: File[] }) => r.files };
    await expect(runWorkflow(valid.steps, [{ file, format: "pdf" }], new Map(), { signal: controller.signal, progress: () => {} }, events)).rejects.toThrow();
  });
});

describe("rate limit", () => {
  it("allows a burst up to the per-minute limit, then recovers", () => {
    const t = 1_000_000;
    const results = Array.from({ length: 12 }, () => allowRequest("ip-a", t));
    expect(results.filter(Boolean)).toHaveLength(10);
    expect(allowRequest("ip-b", t)).toBe(true);
    expect(allowRequest("ip-a", t + 61_000)).toBe(true);
  });
});
