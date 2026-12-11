import JSZip from "jszip";
import { makeFile, uniqueName } from "@/lib/files";

export async function zipFiles(files: File[], name = "omnidesk-files.zip"): Promise<File> {
  const zip = new JSZip();
  const taken = new Set<string>();
  for (const file of files) zip.file(uniqueName(file.name, taken), await file.arrayBuffer());
  const data = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  return makeFile(data as Uint8Array<ArrayBuffer>, name, "zip");
}
