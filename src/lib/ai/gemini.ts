// The only place that talks to Gemini. Server only: the key never reaches the browser.
import "server-only";
import { ApiError, GoogleGenAI, ThinkingLevel, type Part } from "@google/genai";
import { z } from "zod";

const FAST = process.env.GEMINI_MODEL_FAST || "gemini-3.5-flash-lite";
/** How long one model gets before the other is tried. */
const ATTEMPT_MS = 45_000;
const SMART = process.env.GEMINI_MODEL_SMART || "gemini-3.8-flash";

/** An error with a message that is safe to show in the browser. */
export class AiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

let client: GoogleGenAI | undefined;

function getClient(): GoogleGenAI {
  // Created on first use, so a missing key breaks only AI requests and not the build.
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiError("AI features are not set up yet: the server has no GEMINI_API_KEY.", 503);
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export async function generateJson<T>({
  schema,
  system,
  parts,
  tier = "fast",
  signal,
}: {
  schema: z.ZodType<T>;
  system: string;
  parts: Part[];
  tier?: "fast" | "smart";
  signal?: AbortSignal;
}): Promise<T> {
  const ai = getClient();
  const models = [...new Set(tier === "smart" ? [SMART, FAST] : [FAST, SMART])];
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  delete jsonSchema.$schema;
  let failure: unknown;

  for (const model of models) {
    // Response times vary a lot, so a slow model is abandoned and the other one is tried.
    const attempt = AbortSignal.timeout(ATTEMPT_MS);
    const attemptSignal = signal ? AbortSignal.any([signal, attempt]) : attempt;
    // These jobs are reading and formatting, not reasoning, and long "thinking" takes tens of seconds.
    // Flash-Lite accepts MINIMAL; the larger model does not, so it gets LOW.
    const levels = [model.includes("lite") ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW, undefined];
    try {
      let response;
      for (const thinkingLevel of levels) {
        try {
          response = await ai.models.generateContent({
            model,
            contents: [{ role: "user", parts }],
            config: {
              systemInstruction: system,
              responseMimeType: "application/json",
              responseJsonSchema: jsonSchema,
              abortSignal: attemptSignal,
              ...(thinkingLevel && { thinkingConfig: { thinkingLevel } }),
            },
          });
          break;
        } catch (error) {
          // A model that rejects the thinking setting is tried once more without it.
          const rejected = error instanceof ApiError && error.status === 400 && /thinking/i.test(error.message);
          if (!rejected || !thinkingLevel) throw error;
        }
      }
      const parsed = schema.safeParse(JSON.parse(response?.text ?? ""));
      if (parsed.success) return parsed.data;
      failure = new Error("The model's answer did not match the expected shape.");
    } catch (error) {
      failure = error;
      // Over quota, overloaded or unknown model: the other model may still work.
      const timedOut = attempt.aborted && !signal?.aborted;
      const retry = timedOut || error instanceof SyntaxError || (error instanceof ApiError && [404, 429, 500, 503].includes(error.status));
      if (!retry) break;
    }
  }

  // Log the cause for the operator, never the user's content.
  console.error("Gemini request failed:", failure instanceof Error ? failure.message : failure);
  if (failure instanceof ApiError && failure.status === 429) {
    throw new AiError("The free AI limit has been reached. Try again later. All other tools still work.", 429);
  }
  if (failure instanceof ApiError && [400, 401, 403].includes(failure.status) && /api.?key/i.test(failure.message)) {
    throw new AiError("The server's Gemini API key was rejected.", 503);
  }
  throw new AiError("The AI service could not complete this request. Please try again.", 502);
}
