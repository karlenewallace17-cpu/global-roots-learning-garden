import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import {
  allowedCompetencyTransitions,
  canEditCompetencies,
  canVerifySources,
  competencyStatusLabel,
} from "@/lib/competencies";
import {
  COMPETENCY_EXPORT_FIELDS,
  toCompetencyCsvRows,
  toCompetencyExportData,
  validateCompetencyImport,
} from "@/lib/competency-transfer";
import { termOfWeek } from "@/lib/curriculum";
import { competency, importRow, investigations, levels } from "./fixtures";

describe("role permissions", () => {
  it("lets only admins and editors edit; only admins and reviewers verify sources", () => {
    expect(canEditCompetencies(["admin"])).toBe(true);
    expect(canEditCompetencies(["editor"])).toBe(true);
    expect(canEditCompetencies(["reviewer"])).toBe(false);
    expect(canEditCompetencies([])).toBe(false);
    expect(canVerifySources(["reviewer"])).toBe(true);
    expect(canVerifySources(["admin"])).toBe(true);
    expect(canVerifySources(["editor"])).toBe(false);
  });
});

describe("approval workflow transitions", () => {
  it("lets editors send drafts and revisions for review, and nothing else", () => {
    expect(allowedCompetencyTransitions("draft", ["editor"])).toEqual(["in_review"]);
    expect(allowedCompetencyTransitions("changes_requested", ["editor"])).toEqual(["in_review"]);
    expect(allowedCompetencyTransitions("in_review", ["editor"])).toEqual([]);
    expect(allowedCompetencyTransitions("approved", ["editor"])).toEqual([]);
  });

  it("lets reviewers approve or request changes only while in review", () => {
    expect(allowedCompetencyTransitions("in_review", ["reviewer"])).toEqual(["approved", "changes_requested"]);
    expect(allowedCompetencyTransitions("draft", ["reviewer"])).toEqual([]);
  });

  it("only lets admins publish, and only from approved", () => {
    expect(allowedCompetencyTransitions("approved", ["admin"])).toContain("published");
    expect(allowedCompetencyTransitions("draft", ["admin"])).not.toContain("published");
    expect(allowedCompetencyTransitions("in_review", ["admin"])).not.toContain("published");
    expect(allowedCompetencyTransitions("approved", ["admin"])).not.toContain("approved");
  });

  it("gives users with no role no transitions", () => {
    expect(allowedCompetencyTransitions("draft", [])).toEqual([]);
  });

  it("labels statuses for display", () => {
    expect(competencyStatusLabel("changes_requested")).toBe("Revision requested");
    expect(competencyStatusLabel("in_review")).toBe("In review");
  });
});

describe("curriculum structure helpers", () => {
  it("maps 36 weeks onto 3 terms of 12", () => {
    expect([1, 12, 13, 24, 25, 36].map(termOfWeek)).toEqual([1, 1, 2, 2, 3, 3]);
  });
});

describe("validateCompetencyImport", () => {
  it("accepts a complete valid row", () => {
    const result = validateCompetencyImport([importRow()], levels, investigations, []);
    expect(result.errorCount).toBe(0);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.level_id).toBe("lvl-2");
    expect(result.rows[0]?.week_number).toBe(5);
  });

  it("rejects duplicate identifiers within a file, case-insensitively", () => {
    const result = validateCompetencyImport([importRow(), importRow({ identifier: "dis-001" })], levels, investigations, []);
    expect(result.errorCount).toBe(1);
    expect(result.entries[1]?.errors).toContain("identifier is duplicated in this file");
  });

  it("rejects identifiers that already exist in the database", () => {
    const result = validateCompetencyImport([importRow({ identifier: "exp-001" })], levels, investigations, [competency()]);
    expect(result.entries[0]?.errors).toContain("identifier already exists in the database");
    expect(result.rows).toHaveLength(0);
  });

  it("rejects a week outside the chosen investigation's window", () => {
    const result = validateCompetencyImport([importRow({ investigation_number: 1, week_number: 5 })], levels, investigations, []);
    expect(result.entries[0]?.errors.join(" ")).toContain("week_number must be 1–3 for investigation 1");
  });

  it("rejects out-of-range numbers and unknown levels", () => {
    const result = validateCompetencyImport(
      [importRow({ domain_number: 21, week_number: 37, level_code: "nope" })],
      levels,
      investigations,
      [],
    );
    const errors = result.entries[0]?.errors.join(" ") ?? "";
    expect(errors).toContain("domain_number must be 1–20");
    expect(errors).toContain("week_number must be 1–36");
    expect(errors).toContain("level_code must be");
  });

  it("requires every authored field and never invents content", () => {
    const result = validateCompetencyImport([importRow({ observable_objective: "", brightstep_3: "  " })], levels, investigations, []);
    const errors = result.entries[0]?.errors ?? [];
    expect(errors).toContain("observable_objective is required");
    expect(errors).toContain("brightstep_3 (BrightSteps level 2) is required");
  });

  it("will not mark a standard or KELO mapping verified without a source URL", () => {
    const result = validateCompetencyImport(
      [
        importRow({
          standards: [{ framework: "CCSS", reference_code: "K.1", verification_status: "verified" }],
          kelo_mappings: [{ activity_reference: "KELO-1", verification_status: "verified" }],
        }),
      ],
      levels,
      investigations,
      [],
    );
    const errors = result.entries[0]?.errors.join(" ") ?? "";
    expect(errors).toContain("needs a source URL before verification");
    expect(errors).toContain("needs an activity URL before verification");
  });

  it("rejects non-http(s) URLs", () => {
    const result = validateCompetencyImport(
      [importRow({ standards: [{ framework: "CCSS", reference_code: "K.1", source_url: "javascript:alert(1)" }] })],
      levels,
      investigations,
      [],
    );
    expect(result.entries[0]?.errors.join(" ")).toContain("invalid source URL");
  });

  it("reads CSV-style *_json columns and reports malformed JSON instead of throwing", () => {
    const good = validateCompetencyImport(
      [importRow({ standards_json: JSON.stringify([{ framework: "CCSS", reference_code: "K.1", source_url: "https://example.org/k1" }]) })],
      levels,
      investigations,
      [],
    );
    expect(good.rows[0]?.standards).toHaveLength(1);
    const bad = validateCompetencyImport([importRow({ standards_json: "{not json" })], levels, investigations, []);
    expect(bad.errorCount).toBe(1);
  });

  it("blocks imports that would exceed a level's capacity", () => {
    const rows = [importRow({ identifier: "EXP-A", level_code: "explorers", investigation_number: 1, week_number: 1 }),
      importRow({ identifier: "EXP-B", level_code: "explorers", investigation_number: 1, week_number: 2 }),
      importRow({ identifier: "EXP-C", level_code: "explorers", investigation_number: 1, week_number: 3 })];
    const result = validateCompetencyImport(rows, levels, investigations, []);
    expect(result.rows).toHaveLength(0);
    expect(result.entries.every((entry) => entry.errors.some((message) => message.includes("capacity")))).toBe(true);
  });

  it("does not crash on non-object rows", () => {
    const result = validateCompetencyImport([null, "text", 5], levels, investigations, []);
    expect(result.errorCount).toBe(3);
  });
});

describe("competency export", () => {
  const item = competency({
    status: "approved",
    competency_standards: [
      {
        id: "s1", competency_id: "c-1", framework: "CCSS", reference_code: "K.1", description: null,
        source_url: "https://example.org/k1", verification_status: "verified", verification_note: null,
        verified_at: null, verified_by: null, created_at: "2026-01-01T00:00:00Z",
      },
    ],
  });

  it("exports level codes and nested standards for JSON", () => {
    const [row] = toCompetencyExportData([item], levels);
    expect(row?.level_code).toBe("explorers");
    expect(row?.standards).toHaveLength(1);
    expect(row?.status).toBe("approved");
  });

  it("produces CSV that re-imports cleanly (round trip)", () => {
    const csv = Papa.unparse({ fields: [...COMPETENCY_EXPORT_FIELDS], data: toCompetencyCsvRows([item], levels) });
    const parsed = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true });
    const result = validateCompetencyImport(parsed.data, levels, investigations, []);
    expect(result.errorCount).toBe(0);
    expect(result.rows[0]?.identifier).toBe("EXP-001");
    expect(result.rows[0]?.standards[0]?.source_url).toBe("https://example.org/k1");
  });
});
