import Link from "next/link";
import { ArrowRight, Check, FileSpreadsheet, FileUp, Mail, ScanText, Sparkles } from "lucide-react";
import { SearchBox } from "@/components/layout/search-box";
import { ToolGrid } from "@/components/tool-card";
import { categories, tools, toolsIn } from "@/lib/tools";

const popular = tools.filter((tool) => tool.popular).slice(0, 9);

const workflow = [
  { icon: FileUp, title: "Upload an invoice", detail: "A photo or a PDF" },
  { icon: ScanText, title: "Details are read", detail: "You check and correct them" },
  { icon: FileSpreadsheet, title: "Excel is built", detail: "Line items and totals" },
  { icon: Mail, title: "Email is drafted", detail: "A polite payment reminder" },
];

const steps = ["Choose a tool or describe your task.", "Add your files.", "Process or automate.", "Check and download your results."];

const reasons = [
  "Essential tools are free and need no account.",
  "Nothing to install.",
  "File tools run in your browser, so files stay on your device.",
  "AI steps are shown to you before they run.",
  "One workspace instead of a dozen websites.",
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="py-6 text-center sm:py-10">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Everything you need. One workspace.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
          Convert files, edit PDFs, extract information and automate everyday tasks with online tools and AI.
        </p>
        <SearchBox className="mx-auto mt-8 max-w-xl" placeholder="Search for a tool or describe what you want to do" />
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/tools" className="btn-primary">Explore all tools</Link>
          <Link href="/ai-workspace" className="btn-secondary"><Sparkles className="size-4" /> Try AI Workspace</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Popular tools</h2>
        <ToolGrid tools={popular} />
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Browse by category</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((category) => (
            <Link key={category.id} href={`/tools/${category.id}`} className="card p-4 hover:border-primary/40 hover:shadow-md">
              <category.icon className="size-6 text-primary" />
              <p className="mt-3 font-medium">{category.title}</p>
              <p className="mt-1 text-sm text-muted">{category.description}</p>
              <p className="mt-2 text-xs text-muted">{toolsIn(category.id).length} tools</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="card p-6 sm:p-8">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><Sparkles className="size-5 text-primary" /> AI Workspace</h2>
        <p className="mt-2 max-w-2xl text-muted">
          Describe the whole job in one sentence. OmniDesk plans the steps, shows them to you, then produces real files.
        </p>
        <p className="mt-4 rounded-lg bg-canvas p-3 text-sm italic">
          “Read this invoice, put the items into Excel and draft an email asking for payment.”
        </p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {workflow.map((step, i) => (
            <li key={step.title} className="rounded-lg border border-line p-3">
              <step.icon className="size-5 text-primary" />
              <p className="mt-2 text-sm font-medium">{i + 1}. {step.title}</p>
              <p className="text-sm text-muted">{step.detail}</p>
            </li>
          ))}
        </ol>
        <Link href="/ai-workspace" className="btn-primary mt-5">Open AI Workspace <ArrowRight className="size-4" /></Link>
      </section>

      <section className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-4 text-xl font-semibold">How it works</h2>
          <ol className="space-y-3">
            {steps.map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h2 className="mb-4 text-xl font-semibold">Why OmniDesk</h2>
          <ul className="space-y-3">
            {reasons.map((reason) => (
              <li key={reason} className="flex gap-3">
                <Check className="mt-0.5 size-5 shrink-0 text-success" /> {reason}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
