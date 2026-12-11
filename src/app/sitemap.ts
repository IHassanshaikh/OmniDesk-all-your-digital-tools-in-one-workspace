import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { categories, tools } from "@/lib/tools";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/tools", "/ai-workspace", "/about", "/privacy", "/terms", ...categories.map((c) => `/tools/${c.id}`), ...tools.map((t) => `/tools/${t.slug}`)];
  return paths.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: "monthly", priority: path === "" ? 1 : path === "/ai-workspace" ? 0.9 : 0.6 }));
}
