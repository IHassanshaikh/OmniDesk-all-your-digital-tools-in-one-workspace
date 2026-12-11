import type { Metadata } from "next";
import { Suspense } from "react";
import { Workspace } from "@/components/workspace/workspace";

export const metadata: Metadata = {
  title: "AI Workspace",
  description: "Describe a multi-step file task and get real output files back.",
};

export default function AiWorkspacePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">AI Workspace</h1>
        <p className="mt-1 text-muted">Add files, say what you need, check the plan, then run it.</p>
      </header>
      <Suspense fallback={<p className="text-sm text-muted">Loading the workspace…</p>}>
        <Workspace />
      </Suspense>
    </div>
  );
}
