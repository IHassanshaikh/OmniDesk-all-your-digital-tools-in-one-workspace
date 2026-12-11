// Browser side of the AI routes.
import type { z } from "zod";
import { UserError } from "@/lib/files";

export async function callAi<T>(
  route: "plan" | "extract" | "write",
  body: FormData | object,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/ai/${route}`, {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new UserError("Could not reach the AI service. Check your connection and try again.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new UserError(payload?.error ?? "The AI request failed. Please try again.");
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new UserError("The AI returned an unexpected answer. Please try again.");
  return parsed.data;
}
