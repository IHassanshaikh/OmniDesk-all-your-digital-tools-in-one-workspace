// Pure text helpers behind the utility tools.
import { UserError } from "@/lib/files";

export function formatJson(input: string, indent: number): string {
  try {
    return JSON.stringify(JSON.parse(input), null, indent);
  } catch (error) {
    throw new UserError(`Not valid JSON: ${(error as Error).message}`);
  }
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}

export function fromBase64(encoded: string): string {
  try {
    const binary = atob(encoded.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new UserError("This is not Base64-encoded text.");
  }
}

export function textStats(text: string) {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return {
    words,
    characters: [...text].length,
    charactersNoSpaces: [...text.replace(/\s/g, "")].length,
    sentences: text.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim()).length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    readingMinutes: Math.ceil(words / 220),
  };
}

const wordsOf = (text: string) =>
  text.replace(/(\p{L})['’](\p{L})/gu, "$1$2").replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => w.toLowerCase());
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export const caseStyles = {
  "UPPER CASE": (t: string) => t.toUpperCase(),
  "lower case": (t: string) => t.toLowerCase(),
  "Title Case": (t: string) => t.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, space, letter) => space + letter.toUpperCase()),
  "Sentence case": (t: string) => t.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, start, letter) => start + letter.toUpperCase()),
  camelCase: (t: string) => wordsOf(t).map((w, i) => (i ? capital(w) : w)).join(""),
  snake_case: (t: string) => wordsOf(t).join("_"),
  "kebab-case": (t: string) => wordsOf(t).join("-"),
};
