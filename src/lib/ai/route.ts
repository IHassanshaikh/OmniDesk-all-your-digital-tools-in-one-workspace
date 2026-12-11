// Shared checks and error handling for the AI route handlers.
import "server-only";
import { z } from "zod";
import { AiError } from "./gemini";
import { allowRequest } from "./rate-limit";

const MAX_BODY_BYTES = 4.5 * 1024 * 1024;

const reply = (message: string, status: number) => Response.json({ error: message }, { status });

export function aiRoute(handle: (request: Request) => Promise<unknown>) {
  return async (request: Request) => {
    // Only pages served by this site may spend its quota from a browser.
    const origin = request.headers.get("origin");
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (origin && URL.parse(origin)?.host !== host) return reply("Request not allowed.", 403);

    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
      return reply("That upload is too large for AI processing.", 413);
    }
    const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    if (!allowRequest(address)) return reply("Too many AI requests. Wait a minute and try again.", 429);

    try {
      return Response.json(await handle(request));
    } catch (error) {
      if (error instanceof AiError) return reply(error.message, error.status);
      if (error instanceof z.ZodError || error instanceof SyntaxError || error instanceof TypeError) {
        console.error("Bad AI request:", error.message);
        return reply("The request was not valid.", 400);
      }
      console.error(error);
      return reply("Something went wrong on the server.", 500);
    }
  };
}
