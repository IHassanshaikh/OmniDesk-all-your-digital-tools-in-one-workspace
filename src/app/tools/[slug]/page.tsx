import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck, Sparkles } from "lucide-react";
import { ToolGrid } from "@/components/tool-card";
import { ToolScreen } from "@/components/tool/tool-screen";
import { getOperation } from "@/lib/ops/catalog";
import { categories, getCategory, getTool, tools, toolsIn } from "@/lib/tools";

export const dynamicParams = false;

export function generateStaticParams() {
  return [...tools.map((tool) => ({ slug: tool.slug })), ...categories.map((category) => ({ slug: category.id }))];
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = getTool(slug) ?? getCategory(slug);
  return page ? { title: page.title, description: page.description } : {};
}

export default async function ToolPage({ params }: PageProps<"/tools/[slug]">) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (category) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold">{category.title}</h1>
          <p className="mt-1 text-muted">{category.description}</p>
        </header>
        <ToolGrid tools={toolsIn(category.id)} />
      </div>
    );
  }

  const tool = getTool(slug);
  if (!tool) notFound();
  const usesAI = tool.op ? getOperation(tool.op).usesAI : false;
  const parent = getCategory(tool.category)!;
  const related = toolsIn(tool.category).filter((other) => other.slug !== slug).slice(0, 3);

  return (
    <div className="space-y-8">
      <header>
        <Link href={`/tools/${parent.id}`} className="inline-block py-1.5 text-sm text-primary hover:underline">{parent.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold">{tool.title}</h1>
        <p className="mt-1 text-muted">{tool.description}</p>
        <p className="mt-3 flex items-start gap-2 text-sm text-muted">
          {usesAI ? (
            <><Sparkles className="mt-0.5 size-4 shrink-0 text-primary" /> Uses Google Gemini. Your content leaves this device only after you agree.</>
          ) : (
            <><ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" /> Runs in your browser. Your files and text are not uploaded.</>
          )}
        </p>
      </header>

      <ToolScreen slug={slug} />

      {related.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">Related tools</h2>
          <ToolGrid tools={related} />
        </section>
      )}
    </div>
  );
}
