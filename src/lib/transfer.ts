import type { ContentItem, Level } from "./curriculum";
import { CONTENT_TYPES } from "./curriculum";

export const EXPORT_FIELDS = [
  "id",
  "level_code",
  "week_number",
  "investigation_number",
  "domain_number",
  "content_type",
  "title",
  "summary",
  "body",
  "status",
] as const;

export type ExportRow = Record<(typeof EXPORT_FIELDS)[number], string | number | null>;

export function toExportRows(items: ContentItem[], levels: Level[]): ExportRow[] {
  return items.map((i) => ({
    id: i.id,
    level_code: levels.find((l) => l.id === i.level_id)?.code ?? "",
    week_number: i.week_number,
    investigation_number: i.investigation_number,
    domain_number: i.domain_number,
    content_type: i.content_type,
    title: i.title,
    summary: i.summary,
    body: i.body,
    status: i.status,
  }));
}

export interface ImportRow {
  id?: string;
  level_id: string;
  week_number: number;
  investigation_number: number | null;
  domain_number: number | null;
  content_type: string;
  title: string;
  summary: string | null;
  body: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v).trim();
  return JSON.stringify(v).trim();
}
function optInt(v: unknown): number | null | "bad" {
  const s = str(v);
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) ? n : "bad";
}
function inRange(n: number | null | "bad", min: number, max: number): boolean {
  return n === null || (n !== "bad" && n >= min && n <= max);
}

/** Validates raw rows from CSV or JSON. Imported items always start as drafts. */
export function validateImport(
  raw: unknown[],
  levels: Level[],
): { rows: ImportRow[]; errors: string[] } {
  const rows: ImportRow[] = [];
  const errors: string[] = [];
  raw.forEach((r, idx) => {
    const line = idx + 1;
    if (typeof r !== "object" || r === null) {
      errors.push(`Row ${line}: not an object`);
      return;
    }
    const rec = new Map(Object.entries(r));
    const level = levels.find((l) => l.code === str(rec.get("level_code")).toLowerCase());
    const week = optInt(rec.get("week_number"));
    const inv = optInt(rec.get("investigation_number"));
    const dom = optInt(rec.get("domain_number"));
    const title = str(rec.get("title"));
    const type = str(rec.get("content_type")) || "lesson";
    const id = str(rec.get("id"));
    const problems: string[] = [];
    if (!level) problems.push(`level_code must be one of ${levels.map((l) => l.code).join(", ")}`);
    if (week === null || !inRange(week, 1, 36)) problems.push("week_number must be 1–36");
    if (!inRange(inv, 1, 12)) problems.push("investigation_number must be 1–12");
    if (!inRange(dom, 1, 20)) problems.push("domain_number must be 1–20");
    if (!title) problems.push("title is required");
    if (!CONTENT_TYPES.includes(type)) problems.push(`content_type must be one of ${CONTENT_TYPES.join(", ")}`);
    if (id && !UUID.test(id)) problems.push("id must be a valid UUID or empty");
    if (problems.length > 0 || !level || typeof week !== "number" || inv === "bad" || dom === "bad") {
      errors.push(`Row ${line}: ${problems.join("; ")}`);
      return;
    }
    const row: ImportRow = {
      level_id: level.id,
      week_number: week,
      investigation_number: inv,
      domain_number: dom,
      content_type: type,
      title,
      summary: str(rec.get("summary")) || null,
      body: str(rec.get("body")) || null,
    };
    if (id) row.id = id;
    rows.push(row);
  });
  return { rows, errors };
}
