import { describe, expect, it } from "vitest";
import { caseStyles, formatJson, fromBase64, textStats, toBase64 } from "@/lib/text";

describe("text helpers", () => {
  it("round-trips Unicode through Base64 and rejects junk", () => {
    expect(fromBase64(toBase64("Zoë ✓ 漢字"))).toBe("Zoë ✓ 漢字");
    expect(() => fromBase64("%%%")).toThrow();
  });
  it("formats and minifies JSON, and explains errors", () => {
    expect(formatJson('{"a":[1,2]}', 0)).toBe('{"a":[1,2]}');
    expect(formatJson('{"a":1}', 2)).toBe('{\n  "a": 1\n}');
    expect(() => formatJson("{a:1}", 2)).toThrow(/Not valid JSON/);
  });
  it("counts text", () => {
    expect(textStats("")).toMatchObject({ words: 0, sentences: 0, readingMinutes: 0 });
    expect(textStats("One two. Three! Four?\n\nNew paragraph")).toMatchObject({ words: 6, sentences: 4, paragraphs: 2 });
  });
  it("converts case", () => {
    expect(caseStyles["Title Case"]("hello wORLD")).toBe("Hello World");
    expect(caseStyles["Sentence case"]("hi there. ok then")).toBe("Hi there. Ok then");
    expect(caseStyles.camelCase("it's a test_value-name")).toBe("itsATestValueName");
    expect(caseStyles.snake_case("Don’t stop helloWorld")).toBe("dont_stop_hello_world");
    expect(caseStyles.camelCase("Hello big_world")).toBe("helloBigWorld");
    expect(caseStyles["kebab-case"]("someVariableName")).toBe("some-variable-name");
  });
});
