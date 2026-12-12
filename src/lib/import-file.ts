import Papa from "papaparse";

/**
 * Reads the rows out of an uploaded CSV or JSON file.
 * JSON may be a bare array or an object holding the array under `jsonKey`.
 * Throws an Error with a user-readable message when the file cannot be used.
 */
export function parseImportFile(fileName: string, source: string, jsonKey: string, noun: string): unknown[] {
  let raw: unknown[];
  if (fileName.toLowerCase().endsWith(".json")) {
    const parsed: unknown = JSON.parse(source);
    if (Array.isArray(parsed)) raw = parsed;
    else if (typeof parsed === "object" && parsed !== null && jsonKey in parsed) {
      const rows: unknown = Reflect.get(parsed, jsonKey);
      if (!Array.isArray(rows)) throw new Error(`The ${jsonKey} property must be an array`);
      raw = rows;
    } else throw new Error(`JSON must be an array or an object with a ${jsonKey} array`);
  } else {
    const parsed = Papa.parse<Record<string, unknown>>(source, { header: true, skipEmptyLines: true });
    // "UndetectableDelimiter" is only a warning: it fires for empty files and one-column files.
    const fatal = parsed.errors.filter((error) => error.code !== "UndetectableDelimiter");
    if (fatal.length) throw new Error(fatal.map((error) => error.message).join("; "));
    raw = parsed.data;
  }
  if (!raw.length) throw new Error(`The file contains no ${noun} rows`);
  return raw;
}
