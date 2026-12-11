import Link from "next/link";
import type { Tool } from "@/lib/tools";

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link href={`/tools/${tool.slug}`} className="card flex gap-3 p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <tool.icon className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block font-medium">{tool.title}</span>
        <span className="mt-0.5 block text-sm text-muted">{tool.description}</span>
      </span>
    </Link>
  );
}

export function ToolGrid({ tools }: { tools: Tool[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map((tool) => (
        <ToolCard key={tool.slug} tool={tool} />
      ))}
    </div>
  );
}
