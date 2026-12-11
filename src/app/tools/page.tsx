import type { Metadata } from "next";
import { ToolGrid } from "@/components/tool-card";
import { categories, toolsIn } from "@/lib/tools";

export const metadata: Metadata = { title: "All tools" };

export default function AllTools() {
  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-semibold">All tools</h1>
      {categories.map((category) => (
        <section key={category.id} id={category.id}>
          <h2 className="mb-3 flex items-center gap-2 font-semibold">
            <category.icon className="size-4 text-primary" /> {category.title}
          </h2>
          <ToolGrid tools={toolsIn(category.id)} />
        </section>
      ))}
    </div>
  );
}
