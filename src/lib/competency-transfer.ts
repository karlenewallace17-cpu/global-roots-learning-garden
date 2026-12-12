import { toMappingType, weekMappingProblems, type Competency, type CompetencyInput, type KeloInput, type StandardInput, type VerificationStatus, type WeekMappingInput } from "./competencies";
import { BRIGHTSTEP_COLUMNS, BRIGHTSTEP_LEVELS } from "./brightsteps";
import type { Investigation, Level } from "./curriculum";
import { nearDuplicates } from "./near-duplicates";

export const COMPETENCY_EXPORT_FIELDS = [
  "identifier", "level_code", "domain_number", "investigation_number", "week_number", "observable_objective",
  "vocabulary_primary_label", "vocabulary_primary", "vocabulary_secondary_label", "vocabulary_secondary",
  "suggested_activities", "differentiation", "brightstep_0", "brightstep_1", "brightstep_2", "brightstep_3",
  "brightstep_4", "standards_json", "kelo_mappings_json", "week_mappings_json",
] as const;

export interface ImportEntry {
  rowNumber: number;
  identifier: string;
  data: CompetencyInput | null;
  errors: string[];
  /** Problems that don't block the import, such as a near-duplicate objective. */
  warnings: string[];
}

export interface ImportValidation {
  entries: ImportEntry[];
  rows: CompetencyInput[];
  errorCount: number;
  warningCount: number;
}

function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value).trim();
  return JSON.stringify(value);
}

function integer(value: unknown): number | null {
  const raw = text(value);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) ? parsed : null;
}

function validUrl(value: string): boolean {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function verification(value: unknown): VerificationStatus {
  return text(value).toLowerCase() === "verified" ? "verified" : "unverified";
}

function arrayValue(record: Map<string, unknown>, key: "standards" | "kelo_mappings" | "week_mappings"): unknown[] {
  const direct = record.get(key);
  if (Array.isArray(direct)) return direct;
  const serialised = record.get(`${key}_json`);
  if (typeof serialised === "string" && serialised.trim()) {
    const parsed: unknown = JSON.parse(serialised);
    if (!Array.isArray(parsed)) throw new Error(`${key}_json must contain an array`);
    return parsed;
  }
  return [];
}

function objectValue(value: unknown): Map<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? new Map(Object.entries(value))
    : new Map();
}

function parseStandards(value: unknown[]): { items: StandardInput[]; errors: string[] } {
  const items: StandardInput[] = [];
  const errors: string[] = [];
  value.forEach((entry, index) => {
    const item = objectValue(entry);
    const standard: StandardInput = {
      framework: text(item.get("framework")),
      reference_code: text(item.get("reference_code")),
      description: text(item.get("description")) || null,
      source_url: text(item.get("source_url")) || null,
      verification_status: verification(item.get("verification_status")),
      verification_note: text(item.get("verification_note")) || null,
    };
    const id = text(item.get("id"));
    if (id) standard.id = id;
    if (!standard.framework || !standard.reference_code) errors.push(`standard ${index + 1} needs a framework and reference code`);
    if (standard.source_url && !validUrl(standard.source_url)) errors.push(`standard ${index + 1} has an invalid source URL`);
    if (standard.verification_status === "verified" && !standard.source_url) errors.push(`standard ${index + 1} needs a source URL before verification`);
    items.push(standard);
  });
  return { items, errors };
}

function parseKelo(value: unknown[]): { items: KeloInput[]; errors: string[] } {
  const items: KeloInput[] = [];
  const errors: string[] = [];
  value.forEach((entry, index) => {
    const item = objectValue(entry);
    const mapping: KeloInput = {
      activity_reference: text(item.get("activity_reference")),
      activity_title: text(item.get("activity_title")) || null,
      activity_url: text(item.get("activity_url")) || null,
      verification_status: verification(item.get("verification_status")),
      notes: text(item.get("notes")) || null,
    };
    const id = text(item.get("id"));
    if (id) mapping.id = id;
    if (!mapping.activity_reference) errors.push(`KELO mapping ${index + 1} needs an activity reference`);
    if (mapping.activity_url && !validUrl(mapping.activity_url)) errors.push(`KELO mapping ${index + 1} has an invalid activity URL`);
    if (mapping.verification_status === "verified" && !mapping.activity_url) errors.push(`KELO mapping ${index + 1} needs an activity URL before verification`);
    items.push(mapping);
  });
  return { items, errors };
}

function parseWeekMappings(value: unknown[]): { items: WeekMappingInput[]; errors: string[] } {
  const items: WeekMappingInput[] = [];
  const errors: string[] = [];
  value.forEach((entry, index) => {
    const item = objectValue(entry);
    const week = integer(item.get("week_number"));
    const type = text(item.get("mapping_type")).toLowerCase() || "revisit";
    if (week === null) errors.push(`revisit week ${index + 1} needs a week_number`);
    if (type !== toMappingType(type)) errors.push(`revisit week ${index + 1} mapping_type must be revisit, reinforce or assess`);
    items.push({ week_number: week ?? 0, mapping_type: toMappingType(type), note: text(item.get("note")) || null });
  });
  return { items, errors };
}

/**
 * Files use brightstep_0 … brightstep_4 (BrightSteps levels 0–4). Older files used
 * brightstep_1 … brightstep_5 for the same five descriptors; a file is read the new way
 * whenever it has a brightstep_0 column.
 */
function brightstepValues(record: Map<string, unknown>): Pick<CompetencyInput, "brightstep_1" | "brightstep_2" | "brightstep_3" | "brightstep_4" | "brightstep_5"> {
  const offset = record.has("brightstep_0") ? 0 : 1;
  const value = (level: number) => text(record.get(`brightstep_${level + offset}`));
  return { brightstep_1: value(0), brightstep_2: value(1), brightstep_3: value(2), brightstep_4: value(3), brightstep_5: value(4) };
}

export function validateCompetencyImport(
  raw: unknown[],
  levels: Level[],
  investigations: Investigation[],
  existing: Competency[],
): ImportValidation {
  const entries: ImportEntry[] = [];
  const seen = new Set<string>();
  const existingIds = new Set(existing.map((item) => item.identifier.toLowerCase()));

  raw.forEach((value, index) => {
    const rowNumber = index + 1;
    const record = objectValue(value);
    const identifier = text(record.get("identifier"));
    const errors: string[] = [];
    const level = levels.find((item) => item.code === text(record.get("level_code")).toLowerCase());
    const domain = integer(record.get("domain_number"));
    const investigation = integer(record.get("investigation_number"));
    const week = integer(record.get("week_number"));
    if (!identifier) errors.push("identifier is required");
    const folded = identifier.toLowerCase();
    if (identifier && seen.has(folded)) errors.push("identifier is duplicated in this file");
    if (identifier && existingIds.has(folded)) errors.push("identifier already exists in the database");
    if (identifier) seen.add(folded);
    if (!level) errors.push("level_code must be explorers, discoverers or innovators");
    if (domain === null || domain < 1 || domain > 20) errors.push("domain_number must be 1–20");
    const selectedInvestigation = investigations.find((item) => item.number === investigation);
    if (!selectedInvestigation) errors.push("investigation_number must be 1–12");
    if (week === null || week < 1 || week > 36) errors.push("week_number must be 1–36");
    if (selectedInvestigation && week !== null && (week < selectedInvestigation.start_week || week > selectedInvestigation.end_week)) {
      errors.push(`week_number must be ${selectedInvestigation.start_week}–${selectedInvestigation.end_week} for investigation ${selectedInvestigation.number}`);
    }

    let standards: StandardInput[] = [];
    let mappings: KeloInput[] = [];
    try {
      const parsed = parseStandards(arrayValue(record, "standards"));
      standards = parsed.items;
      errors.push(...parsed.errors);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "standards_json is invalid");
    }
    try {
      const parsed = parseKelo(arrayValue(record, "kelo_mappings"));
      mappings = parsed.items;
      errors.push(...parsed.errors);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "kelo_mappings_json is invalid");
    }

    let weekMappings: WeekMappingInput[] = [];
    try {
      const parsed = parseWeekMappings(arrayValue(record, "week_mappings"));
      weekMappings = parsed.items;
      errors.push(...parsed.errors);
      if (!parsed.errors.length && week !== null) errors.push(...weekMappingProblems(week, weekMappings));
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "week_mappings_json is invalid");
    }

    const requiredFields = [
      "observable_objective", "vocabulary_primary_label", "vocabulary_primary", "vocabulary_secondary_label",
      "vocabulary_secondary", "suggested_activities", "differentiation",
    ] as const;
    requiredFields.forEach((field) => {
      if (!text(record.get(field))) errors.push(`${field} is required`);
    });
    const steps = brightstepValues(record);
    const offset = record.has("brightstep_0") ? 0 : 1;
    BRIGHTSTEP_LEVELS.forEach((level) => {
      if (!steps[BRIGHTSTEP_COLUMNS[level]]) errors.push(`brightstep_${level + offset} (BrightSteps level ${level}) is required`);
    });
    const data: CompetencyInput = {
      identifier,
      level_id: level?.id ?? "",
      domain_number: domain ?? 0,
      investigation_number: investigation ?? 0,
      week_number: week ?? 0,
      observable_objective: text(record.get("observable_objective")),
      vocabulary_primary_label: text(record.get("vocabulary_primary_label")),
      vocabulary_primary: text(record.get("vocabulary_primary")),
      vocabulary_secondary_label: text(record.get("vocabulary_secondary_label")),
      vocabulary_secondary: text(record.get("vocabulary_secondary")),
      suggested_activities: text(record.get("suggested_activities")),
      differentiation: text(record.get("differentiation")),
      ...steps,
      standards,
      kelo_mappings: mappings,
      week_mappings: weekMappings,
    };
    entries.push({ rowNumber, identifier: identifier || `Row ${rowNumber}`, data: errors.length ? null : data, errors, warnings: [] });
  });

  levels.forEach((level) => {
    const incoming = entries.filter((entry) => entry.data?.level_id === level.id).length;
    const current = existing.filter((item) => item.level_id === level.id).length;
    if (current + incoming > level.expected_competency_count) {
      entries.filter((entry) => entry.data?.level_id === level.id).forEach((entry) => {
        entry.errors.push(`${level.name} would exceed its ${level.expected_competency_count}-competency capacity`);
        entry.data = null;
      });
    }
  });
  const valid = entries.filter((entry) => entry.data);
  const matches = nearDuplicates(
    valid.map((entry) => ({ label: `${entry.identifier} (row ${entry.rowNumber})`, group: `${entry.data?.level_id}|${entry.data?.domain_number}`, text: entry.data?.observable_objective ?? "" })),
    existing.map((item) => ({ label: `${item.identifier} (already saved)`, group: `${item.level_id}|${item.domain_number}`, text: item.observable_objective })),
  );
  valid.forEach((entry, index) => {
    const similar = matches[index] ?? [];
    if (similar.length) entry.warnings.push(`objective is nearly the same as ${similar.join(", ")} in this level and domain`);
  });
  return {
    entries,
    rows: entries.flatMap((entry) => entry.data ? [entry.data] : []),
    errorCount: entries.filter((entry) => entry.errors.length > 0).length,
    warningCount: entries.filter((entry) => entry.warnings.length > 0).length,
  };
}

/** One line per problem (or one "ready" line per clean row), for a downloadable validation report. */
export function importReportRows(validation: ImportValidation): { row: number; identifier: string; result: string; message: string }[] {
  return validation.entries.flatMap((entry) => {
    const lines = [
      ...entry.errors.map((message) => ({ row: entry.rowNumber, identifier: entry.identifier, result: "error", message })),
      ...entry.warnings.map((message) => ({ row: entry.rowNumber, identifier: entry.identifier, result: "warning", message })),
    ];
    return lines.length ? lines : [{ row: entry.rowNumber, identifier: entry.identifier, result: "ready", message: "" }];
  });
}

export function toCompetencyExportData(items: Competency[], levels: Level[]) {
  return items.map((item) => ({
    identifier: item.identifier,
    level_code: levels.find((level) => level.id === item.level_id)?.code ?? "",
    domain_number: item.domain_number,
    investigation_number: item.investigation_number,
    week_number: item.week_number,
    observable_objective: item.observable_objective,
    vocabulary_primary_label: item.vocabulary_primary_label,
    vocabulary_primary: item.vocabulary_primary,
    vocabulary_secondary_label: item.vocabulary_secondary_label,
    vocabulary_secondary: item.vocabulary_secondary,
    suggested_activities: item.suggested_activities,
    differentiation: item.differentiation,
    brightstep_0: item.brightstep_1,
    brightstep_1: item.brightstep_2,
    brightstep_2: item.brightstep_3,
    brightstep_3: item.brightstep_4,
    brightstep_4: item.brightstep_5,
    status: item.status,
    standards: item.competency_standards.map((standard) => ({
      framework: standard.framework,
      reference_code: standard.reference_code,
      description: standard.description,
      source_url: standard.source_url,
      verification_status: standard.verification_status,
      verification_note: standard.verification_note,
    })),
    kelo_mappings: item.competency_kelo_mappings.map((mapping) => ({
      activity_reference: mapping.activity_reference,
      activity_title: mapping.activity_title,
      activity_url: mapping.activity_url,
      verification_status: mapping.verification_status,
      notes: mapping.notes,
    })),
    week_mappings: item.competency_week_mappings.map((mapping) => ({
      week_number: mapping.week_number,
      mapping_type: mapping.mapping_type,
      note: mapping.note,
    })),
  }));
}

export function toCompetencyCsvRows(items: Competency[], levels: Level[]) {
  return toCompetencyExportData(items, levels).map((item) => ({
    ...item,
    standards_json: JSON.stringify(item.standards),
    kelo_mappings_json: JSON.stringify(item.kelo_mappings),
    week_mappings_json: JSON.stringify(item.week_mappings),
    standards: undefined,
    kelo_mappings: undefined,
    week_mappings: undefined,
    status: undefined,
  }));
}
