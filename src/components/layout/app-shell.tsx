"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Sparkles, X } from "lucide-react";
import { categories, getTool, toolsIn } from "@/lib/tools";
import { SearchBox } from "./search-box";

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm text-white">O</span>
      OmniDesk
    </Link>
  );
}

function SidebarLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const slug = pathname.startsWith("/tools/") ? pathname.slice("/tools/".length) : "";
  const current = getTool(slug)?.category ?? slug;
  const item = (active: boolean) =>
    `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${
      active ? "bg-primary-soft font-medium text-primary" : "text-ink hover:bg-canvas"
    }`;

  return (
    <nav aria-label="Tools" className="flex flex-col gap-1">
      <Link href="/ai-workspace" onClick={onNavigate} className={item(pathname === "/ai-workspace")}>
        <Sparkles className="size-4" /> AI Workspace
      </Link>
      <Link href="/tools" onClick={onNavigate} className={item(pathname === "/tools")}>
        <LayoutDashboard className="size-4" /> All tools
      </Link>
      <p className="mt-4 px-3 text-xs font-medium tracking-wide text-muted uppercase">Categories</p>
      {categories.map((category) => (
        <details key={`${category.id}-${current === category.id}`} open={current === category.id} className="group">
          <summary className={`${item(false)} list-none [&::-webkit-details-marker]:hidden`}>
            <category.icon className="size-4 text-muted" />
            <span className="flex-1">{category.title}</span>
            <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-1 mb-2 ml-5 flex flex-col border-l border-line pl-2">
            {toolsIn(category.id).map((tool) => (
              <Link key={tool.slug} href={`/tools/${tool.slug}`} onClick={onNavigate} className={item(slug === tool.slug)}>
                {tool.title}
              </Link>
            ))}
          </div>
        </details>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-dvh">
      {!collapsed && (
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
          <div className="flex h-16 items-center border-b border-line px-5">
            <Logo />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <SidebarLinks />
          </div>
        </aside>
      )}

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-ink/30" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] overflow-y-auto bg-surface p-3 shadow-xl">
            <div className="mb-3 flex items-center justify-between px-2">
              <Logo />
              <button className="btn-icon" aria-label="Close menu" onClick={() => setDrawer(false)}>
                <X className="size-5" />
              </button>
            </div>
            <SidebarLinks onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 sm:px-6">
          <button className="btn-icon lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <Menu className="size-5" />
          </button>
          <button
            className="btn-icon hidden lg:inline-flex"
            aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          </button>
          {collapsed && (
            <div className="hidden lg:block">
              <Logo />
            </div>
          )}
          <SearchBox className="max-w-md flex-1" />
          <Link href="/ai-workspace" className="btn-primary ml-auto">
            <Sparkles className="size-4" />
            <span className="hidden sm:inline">AI Workspace</span>
            <span className="sr-only sm:hidden">AI Workspace</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>

        <footer className="border-t border-line bg-surface px-4 py-6 text-sm text-muted sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p>OmniDesk. Convert. Create. Extract. Automate.</p>
            <div className="flex gap-2">
              <Link href="/tools" className="inline-block px-2 py-2.5 hover:text-ink">All tools</Link>
              <Link href="/about" className="inline-block px-2 py-2.5 hover:text-ink">About</Link>
              <Link href="/privacy" className="inline-block px-2 py-2.5 hover:text-ink">Privacy</Link>
              <Link href="/terms" className="inline-block px-2 py-2.5 hover:text-ink">Terms</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
