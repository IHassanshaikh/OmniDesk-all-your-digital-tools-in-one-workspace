"use client";

import dynamic from "next/dynamic";
import { getTool, type CustomTool } from "@/lib/tools";
import { ToolRunner } from "./tool-runner";

const loading = () => <p className="text-sm text-muted">Loading the tool…</p>;
const utilities = () => import("@/components/custom/utilities");

const CUSTOM: Record<CustomTool, React.ComponentType> = {
  "pdf-organize": dynamic(() => import("@/components/custom/pdf-organize").then((m) => m.PdfOrganize), { loading }),
  "invoice-generator": dynamic(() => import("@/components/custom/invoice-generator").then((m) => m.InvoiceGenerator), { loading }),
  "json-formatter": dynamic(() => utilities().then((m) => m.JsonFormatter), { loading }),
  base64: dynamic(() => utilities().then((m) => m.Base64Tool), { loading }),
  "word-counter": dynamic(() => utilities().then((m) => m.WordCounter), { loading }),
  "case-converter": dynamic(() => utilities().then((m) => m.CaseConverter), { loading }),
  "qr-code": dynamic(() => utilities().then((m) => m.QrCode), { loading }),
};

export function ToolScreen({ slug }: { slug: string }) {
  const tool = getTool(slug)!;
  if (!tool.custom) return <ToolRunner key={slug} slug={slug} />;
  const Custom = CUSTOM[tool.custom];
  return <Custom />;
}
