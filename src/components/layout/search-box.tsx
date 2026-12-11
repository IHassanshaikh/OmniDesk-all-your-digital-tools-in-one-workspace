"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { searchTools } from "@/lib/tools";

export function SearchBox({
  className = "",
  placeholder = "Search tools",
}: {
  className?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const results = searchTools(query).slice(0, 6);
  const workspaceHref = `/ai-workspace?task=${encodeURIComponent(query.trim())}`;

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  return (
    <form
      role="search"
      className={`relative min-w-0 ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (!query.trim()) return;
        router.push(results[0] ? `/tools/${results[0].slug}` : workspaceHref);
        close();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        className="input pl-9"
        placeholder={placeholder}
        aria-label={placeholder}
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
      />
      {open && query.trim() && (
        <div className="card absolute inset-x-0 top-full z-40 mt-1 min-w-64 p-1 text-left shadow-lg">
          {results.map((tool) => (
            <Link key={tool.slug} href={`/tools/${tool.slug}`} onClick={close} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
              <tool.icon className="size-4 shrink-0 text-primary" />
              <span className="truncate">{tool.title}</span>
            </Link>
          ))}
          <Link href={workspaceHref} onClick={close} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
            <Sparkles className="size-4 shrink-0 text-primary" />
            <span className="truncate">Ask AI Workspace: “{query.trim()}”</span>
          </Link>
        </div>
      )}
    </form>
  );
}
