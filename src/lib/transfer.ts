import type { ContentItem, Investigation, Level } from "./curriculum";
import { CONTENT_TYPES } from "./curriculum";
import {
  duplicateKey,
  emptyEnvelope,
  keyOfItem,
  kindDef,
  parseBody,
  serializeBody,
  validateFields,
  type Envelope,
} from "./content";

/** Columns of a studio content export. `fields_json` holds the kind-specific fields. */
export const EXPORT_FIELDS = [
  "id",
  "level_code",
  "week_number",
  "investigation_number",
  "domain_number",
  "content_type",
  "language",
  "day",
  "title",
  "summary",
  "competency_identifiers",
  "fields_json",
  "status",
] as const;

export type ExportRow = Record<(typeof EXPORT_FIELDS)[number], string | number | null>;

export function toExportRows(items: ContentItem[], levels: Level[]): ExportRow[] {
  return items.map((i) => {
    const env = parseBody(i.body);
    return {
      id: i.id,
      level_code: levels.find((l) => l.id === i.level_id)?.code ?? "",
      week_number: i.week_number,
      investigation_number: i.investigation_number,
      domain_number: i.domain_number,
      content_type: i.content_type,
      language: env.lang,
      day: env.day,
      title: i.title,
      summary: i.summary,
      competency_identifiers: env.competencies.join("; "),
      fields_json: JSON.stringify(env.fields),
      status: i.status,
    };
  });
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

export interface ImportOptions {
  /** Content already in the database; rows that would duplicate it are skipped. */
  existing?: ContentItem[];
  /** When given, investigation numbers are checked against (or derived from) the week. */
  investigations?: Investigation[];
  /** Known competency identifiers (lower-case); unknown references are rejected. */
  competencyIdentifiers?: Set<string>;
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

function readFields(rec: Map<string, unknown>, problems: string[]): Record<string, string> {
  const fields: Record<string, string> = {};
  const raw = rec.get("fields") ?? rec.get("fields_json");
  let obj: unknown = raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      obj = JSON.parse(raw);
    } catch {
      problems.push("fields_json is not valid JSON");
      obj = null;
    }
  }
  if (typeof obj === "object" && obj !== null && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) if (str(v)) fields[k] = str(v);
  } else if (obj !== undefined && obj !== null && str(obj) !== "") {
    problems.push("fields_json must be an object of field names to text");
  }
  const body = str(rec.get("body"));
  if (body && !fields["body"]) fields["body"] = body;
  return fields;
}

function readCompetencies(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(str).filter(Boolean);
  return str(v).split(/[;,]/).map((s) => s.trim()).filter(Boolean);
}

/**
 * Validates raw rows from CSV or JSON. Imported items always start as drafts.
 * Rows that repeat an earlier row in the file, or match existing content, are skipped.
 */
export function validateImport(
  raw: unknown[],
  levels: Level[],
  options: ImportOptions = {},
): { rows: ImportRow[]; errors: string[]; skipped: string[] } {
  const rows: ImportRow[] = [];
  const errors: string[] = [];
  const skipped: string[] = [];
  const existingIds = new Set((options.existing ?? []).map((i) => i.id));
  const seen = new Map<string, string>();
  for (const i of options.existing ?? []) if (i.status !== "archived") seen.set(keyOfItem(i), "existing content");

  raw.forEach((r, idx) => {
    const line = idx + 1;
    if (typeof r !== "object" || r === null) {
      errors.push(`Row ${line}: not an object`);
      return;
    }
    const rec = new Map(Object.entries(r));
    const level = levels.find((l) => l.code === str(rec.get("level_code")).toLowerCase());
    const week = optInt(rec.get("week_number"));
    let inv = optInt(rec.get("investigation_number"));
    const dom = optInt(rec.get("domain_number"));
    const day = optInt(rec.get("day"));
    const title = str(rec.get("title"));
    const type = str(rec.get("content_type")) || "lesson";
    const langRaw = str(rec.get("language")).toLowerCase() || "en";
    const id = str(rec.get("id"));
    const problems: string[] = [];
    if (!level) problems.push(`level_code must be one of ${levels.map((l) => l.code).join(", ")}`);
    if (week === null || !inRange(week, 1, 36)) problems.push("week_number must be 1–36");
    if (!inRange(inv, 1, 12)) problems.push("investigation_number must be 1–12");
    if (!inRange(dom, 1, 20)) problems.push("domain_number must be 1–20");
    if (!inRange(day, 1, 5)) problems.push("day must be 1–5 (Monday–Friday)");
    if (!title) problems.push("title is required");
    if (!CONTENT_TYPES.includes(type)) problems.push(`content_type must be one of ${CONTENT_TYPES.join(", ")}`);
    if (langRaw !== "en" && langRaw !== "es") problems.push("language must be en or es");
    if (id && !UUID.test(id)) problems.push("id must be a valid UUID or empty");

    if (options.investigations && typeof week === "number") {
      const span = options.investigations.find((x) => week >= x.start_week && week <= x.end_week);
      if (inv === null) inv = span?.number ?? null;
      else if (typeof inv === "number" && span && span.number !== inv) problems.push(`week ${week} is in investigation ${span.number}, not ${inv}`);
    }

    const env: Envelope = { ...emptyEnvelope(langRaw === "es" ? "es" : "en"), day: typeof day === "number" ? day : null };
    env.fields = readFields(rec, problems);
    env.competencies = readCompetencies(rec.get("competencies") ?? rec.get("competency_identifiers"));
    if (options.competencyIdentifiers) {
      const unknown = env.competencies.filter((c) => !options.competencyIdentifiers?.has(c.toLowerCase()));
      if (unknown.length) problems.push(`unknown competency identifiers: ${unknown.join(", ")}`);
    }
    if (CONTENT_TYPES.includes(type)) problems.push(...validateFields(kindDef(type), env));

    if (problems.length > 0 || !level || typeof week !== "number" || inv === "bad" || dom === "bad") {
      errors.push(`Row ${line}: ${problems.join("; ")}`);
      return;
    }
    if (id && existingIds.has(id)) {
      skipped.push(`Row ${line}: id ${id} already exists (imports never overwrite)`);
      return;
    }
    const key = duplicateKey({ content_type: type, level_id: level.id, week_number: week, title, lang: env.lang, day: env.day });
    const clash = seen.get(key);
    if (clash) {
      skipped.push(`Row ${line}: duplicate of ${clash}`);
      return;
    }
    seen.set(key, `row ${line}`);

    const row: ImportRow = {
      level_id: level.id,
      week_number: week,
      investigation_number: inv,
      domain_number: dom,
      content_type: type,
      title,
      summary: str(rec.get("summary")) || null,
      body: serializeBody(env),
    };
    if (id) row.id = id;
    rows.push(row);
  });
  return { rows, errors, skipped };
}


/** Accepts a JSON array, or an object with an `items` (or `content`) array. */
export function rowsFromJson(source: string): unknown[] {
  const parsed: unknown = JSON.parse(source);
  if (Array.isArray(parsed)) return parsed;
  if (typeof parsed === "object" && parsed !== null) {
    const list = "items" in parsed ? parsed.items : "content" in parsed ? parsed.content : undefined;
    if (Array.isArray(list)) return list;
  }
  throw new Error("JSON must be an array or an object with an items array");
}
