import { describe, expect, it } from "vitest";
import { baseName, checkFile, sniffFormat, uniqueName } from "@/lib/files";

const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(32).fill(0x20)]);
const text = (value: string) => new TextEncoder().encode(value);

describe("sniffFormat", () => {
  it("trusts content over the extension", () => {
    expect(sniffFormat(bytes(0x89, 0x50, 0x4e, 0x47), "picture.jpg")).toBe("png");
    expect(sniffFormat(bytes(0xff, 0xd8, 0xff, 0xe0), "x.png")).toBe("jpg");
    expect(sniffFormat(text("%PDF-1.7\n"), "x.txt")).toBe("pdf");
  });
  it("tells zip-based formats apart by extension", () => {
    const zip = bytes(0x50, 0x4b, 0x03, 0x04);
    expect(sniffFormat(zip, "sheet.xlsx")).toBe("xlsx");
    expect(sniffFormat(zip, "doc.docx")).toBe("docx");
    expect(sniffFormat(zip, "files.zip")).toBe("zip");
  });
  it("recognises text types and rejects unknown binary", () => {
    expect(sniffFormat(text("a,b\n1,2"), "d.csv")).toBe("csv");
    expect(sniffFormat(text("<svg xmlns='x'></svg>"), "d.svg")).toBe("svg");
    expect(sniffFormat(text("hello"), "noextension")).toBeNull();
    expect(sniffFormat(new Uint8Array([1, 2, 0, 3]), "x.csv")).toBeNull();
  });
  it("does not accept a script renamed to an image", () => {
    expect(sniffFormat(text("<script>alert(1)</script>"), "x.svg")).toBeNull();
  });
});

describe("checkFile", () => {
  it("accepts a matching file and explains a mismatch", async () => {
    const pdf = new File(["%PDF-1.4 test"], "a.pdf");
    expect(await checkFile(pdf, ["pdf"])).toBeNull();
    expect(await checkFile(pdf, ["png"])).toMatch(/PDF file/);
    expect(await checkFile(new File([], "e.pdf"), ["pdf"])).toMatch(/empty/);
    expect(await checkFile(new File(["junk"], "x.docx"), ["pdf"])).toMatch(/not a supported file|older Office/);
  });
});

describe("names", () => {
  it("removes path and special characters", () => {
    expect(baseName("../../etc/pass:wd?.png")).not.toMatch(/[\\/:?]/);
    expect(baseName("report.final.pdf")).toBe("report.final");
  });
  it("avoids duplicate names", () => {
    const taken = new Set<string>();
    expect(uniqueName("a.png", taken)).toBe("a.png");
    expect(uniqueName("A.png", taken)).toBe("A (2).png");
    expect(uniqueName("a.png", taken)).toBe("a (3).png");
  });
});
