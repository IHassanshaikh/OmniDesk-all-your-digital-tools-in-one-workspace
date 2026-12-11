// Spreadsheet engine: ExcelJS for XLSX, PapaParse for CSV.
import type { CellValue, Workbook, Worksheet } from "exceljs";
import Papa from "papaparse";
import { baseName, makeFile, uniqueName, UserError } from "@/lib/files";
import type { OpResult, RunContext } from "./types";

export type Row = (string | number | boolean | null)[];

async function excel() {
  const loaded = await import("exceljs");
  return loaded.default ?? loaded;
}

export async function newWorkbook(): Promise<Workbook> {
  const { Workbook } = await excel();
  return new Workbook();
}

export async function saveWorkbook(workbook: Workbook, name: string): Promise<File> {
  return makeFile(await workbook.xlsx.writeBuffer(), name, "xlsx");
}

export function addSheet(workbook: Workbook, name: string, rows: Row[], taken: Set<string>): Worksheet {
  // Excel sheet names: 31 characters at most, no \ / ? * [ ] :
  const safe = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 28) || "Sheet";
  const sheet = workbook.addWorksheet(uniqueName(safe, taken));
  rows.forEach((row) => sheet.addRow(row));
  sheet.columns.forEach((column) => {
    let width = 10;
    column.eachCell?.((cell) => {
      width = Math.max(width, Math.min(60, String(cell.value ?? "").length + 2));
    });
    column.width = width;
  });
  return sheet;
}

export function cellToValue(value: CellValue): Row[number] {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().replace("T00:00:00.000Z", "");
  if (typeof value !== "object") return value;
  if ("result" in value || "formula" in value || "sharedFormula" in value) {
    return cellToValue((value as { result?: CellValue }).result ?? null);
  }
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("hyperlink" in value) return String(value.text);
  if ("error" in value) return value.error;
  return String(value);
}

async function readWorkbook(file: File): Promise<{ name: string; rows: Row[] }[]> {
  const workbook = await newWorkbook();
  try {
    await workbook.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new UserError(`${file.name} could not be read. It may be damaged or password-protected.`);
  }
  return workbook.worksheets.map((sheet) => {
    const rows: Row[] = [];
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row = sheet.getRow(r);
      rows.push(Array.from({ length: sheet.columnCount }, (_, c) => cellToValue(row.getCell(c + 1).value)));
    }
    return { name: sheet.name, rows };
  });
}

/** Stops a spreadsheet program from running a text cell as a formula when the CSV is opened. */
export function escapeCsvCell(value: Row[number]): Row[number] {
  if (typeof value !== "string" || !/^[=+\-@\t\r]/.test(value)) return value;
  return /^[+-]?\d+(\.\d+)?$/.test(value) ? value : `'${value}`;
}

export function toCsv(rows: Row[]): string {
  return Papa.unparse(rows.map((row) => row.map(escapeCsvCell)));
}

/** Converts plain numbers, but leaves codes such as "00123" or long IDs as text. */
export function parseCell(text: string): Row[number] {
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(text) && text.replace(/\D/g, "").length <= 15) return Number(text);
  return text;
}

export async function parseCsv(file: File): Promise<Row[]> {
  const text = (await file.text()).replace(/^﻿/, "");
  const result = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  if (result.data.length === 0) throw new UserError(`${file.name} has no rows.`);
  const broken = result.errors.find((error) => error.type === "Quotes");
  if (broken) throw new UserError(`${file.name} has an unclosed quote near row ${(broken.row ?? 0) + 1}.`);
  return result.data.map((row) => row.map(parseCell));
}

export function rowsFromJson(data: unknown): Row[] {
  if (!Array.isArray(data) || data.length === 0) throw new UserError("The JSON needs a non-empty list of rows.");
  const flat = (value: unknown): Row[number] =>
    value === null || value === undefined
      ? null
      : typeof value === "object"
        ? JSON.stringify(value)
        : (value as string | number | boolean);
  if (data.every(Array.isArray)) return (data as unknown[][]).map((row) => row.map(flat));
  if (!data.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
    throw new UserError("Every row in the JSON must be an object, or every row must be a list.");
  }
  const records = data as Record<string, unknown>[];
  const keys = [...new Set(records.flatMap((record) => Object.keys(record)))];
  return [keys, ...records.map((record) => keys.map((key) => flat(record[key])))];
}

export async function xlsxToCsv(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const sheets = (await readWorkbook(file)).filter((sheet) => sheet.rows.length);
    if (sheets.length === 0) throw new UserError(`${file.name} has no data.`);
    for (const sheet of sheets) {
      const suffix = sheets.length > 1 ? `-${baseName(sheet.name)}` : "";
      // The byte order mark makes Excel read accented characters correctly.
      out.push(makeFile(`﻿${toCsv(sheet.rows)}`, `${baseName(file.name)}${suffix}.csv`, "csv"));
    }
  }
  return { files: out };
}

export async function csvToXlsx(files: File[], context: RunContext): Promise<OpResult> {
  const workbook = await newWorkbook();
  const taken = new Set<string>();
  for (const file of files) {
    context.signal.throwIfAborted();
    addSheet(workbook, baseName(file.name), await parseCsv(file), taken);
  }
  const name = files.length === 1 ? baseName(files[0].name) : "combined";
  return { files: [await saveWorkbook(workbook, `${name}.xlsx`)] };
}

export async function xlsxToJson(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    const sheets = await readWorkbook(file);
    // The first row of each sheet supplies the field names.
    const converted = sheets.map(({ name, rows }) => {
      const [header = [], ...body] = rows;
      const taken = new Set<string>();
      const keys = header.map((cell, i) => uniqueName(String(cell ?? `column ${i + 1}`), taken));
      return { name, records: body.map((row) => Object.fromEntries(keys.map((key, i) => [key, row[i] ?? null]))) };
    });
    const data =
      converted.length === 1 ? converted[0].records : Object.fromEntries(converted.map((s) => [s.name, s.records]));
    out.push(makeFile(JSON.stringify(data, null, 2), `${baseName(file.name)}.json`, "json"));
  }
  return { files: out };
}

export async function jsonToXlsx(files: File[], context: RunContext): Promise<OpResult> {
  const out: File[] = [];
  for (const file of files) {
    context.signal.throwIfAborted();
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new UserError(`${file.name} is not valid JSON.`);
    }
    const workbook = await newWorkbook();
    const taken = new Set<string>();
    // An object of lists becomes one sheet per list.
    const entries =
      data && typeof data === "object" && !Array.isArray(data) && Object.values(data).every(Array.isArray)
        ? Object.entries(data)
        : [["Data", data] as const];
    for (const [name, rows] of entries) addSheet(workbook, name, rowsFromJson(rows), taken);
    out.push(await saveWorkbook(workbook, `${baseName(file.name)}.xlsx`));
  }
  return { files: out };
}
