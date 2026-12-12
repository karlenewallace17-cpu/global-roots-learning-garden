import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { weekMappingProblems } from "@/lib/competencies";
import { BRIGHTSTEP_LABELS, brightstep, brightstepLabel } from "@/lib/brightsteps";
import { COMPETENCY_EXPORT_FIELDS, toCompetencyCsvRows, validateCompetencyImport } from "@/lib/competency-transfer";
import { competency, importRow, investigations, levels } from "./fixtures";

/** A row in the package's template format: brightstep_0 … brightstep_4. */
function newFormatRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const { brightstep_1: _a, brightstep_2: _b, brightstep_3: _c, brightstep_4: _d, brightstep_5: _e, ...rest } = importRow();
  return { ...rest, brightstep_0: "L0", brightstep_1: "L1", brightstep_2: "L2", brightstep_3: "L3", brightstep_4: "L4", ...overrides };
}

describe("BrightSteps labels", () => {
  it("uses the official 0–4 labels over the stored columns", () => {
    expect(Object.values(BRIGHTSTEP_LABELS)).toEqual(["Not Yet Observed", "Emerging", "Developing", "Independent", "Extending"]);
    expect(brightstepLabel(0)).toBe("Level 0 · Not Yet Observed");
    expect(brightstep(competency(), 0)).toBe("Notices");
    expect(brightstep(competency(), 4)).toBe("Teaches");
  });
});

describe("revisit week rules", () => {
  it("rejects the main week, repeats, out-of-range weeks and unknown purposes", () => {
    expect(weekMappingProblems(5, [{ week_number: 8, mapping_type: "revisit", note: null }])).toEqual([]);
    expect(weekMappingProblems(5, [{ week_number: 5, mapping_type: "revisit", note: null }])).toEqual(["week 5 is already the main week"]);
    expect(weekMappingProblems(5, [{ week_number: 8, mapping_type: "assess", note: null }, { week_number: 8, mapping_type: "revisit", note: null }])).toEqual(["week 8 is listed twice"]);
    expect(weekMappingProblems(5, [{ week_number: 40, mapping_type: "revisit", note: null }])).toEqual(["revisit weeks must be 1–36"]);
  });
});

describe("competency import with the 0–4 template", () => {
  it("maps brightstep_0 … brightstep_4 onto the five stored descriptors", () => {
    const result = validateCompetencyImport([newFormatRow()], levels, investigations, []);
    expect(result.errorCount).toBe(0);
    expect(result.rows[0]).toMatchObject({ brightstep_1: "L0", brightstep_2: "L1", brightstep_5: "L4" });
  });

  it("names the 0–4 column that is missing", () => {
    const result = validateCompetencyImport([newFormatRow({ brightstep_0: "" })], levels, investigations, []);
    expect(result.entries[0]?.errors).toContain("brightstep_0 (BrightSteps level 0) is required");
  });

  it("still reads older files with brightstep_1 … brightstep_5", () => {
    const result = validateCompetencyImport([importRow()], levels, investigations, []);
    expect(result.rows[0]).toMatchObject({ brightstep_1: "a", brightstep_5: "e" });
  });

  it("imports revisit weeks and rejects bad ones", () => {
    const ok = validateCompetencyImport([newFormatRow({ week_mappings_json: JSON.stringify([{ week_number: 20, mapping_type: "Reinforce", note: "Term 2" }]) })], levels, investigations, []);
    expect(ok.errorCount).toBe(0);
    expect(ok.rows[0]?.week_mappings).toEqual([{ week_number: 20, mapping_type: "reinforce", note: "Term 2" }]);
    const bad = validateCompetencyImport([
      newFormatRow({ week_mappings: [{ week_number: 5 }] }),
      newFormatRow({ identifier: "DIS-002", week_mappings: [{ week_number: 9, mapping_type: "teach" }] }),
      newFormatRow({ identifier: "DIS-003", week_mappings_json: "{not json" }),
    ], levels, investigations, []);
    expect(bad.entries[0]?.errors).toContain("week 5 is already the main week");
    expect(bad.entries[1]?.errors).toContain("revisit week 1 mapping_type must be revisit, reinforce or assess");
    expect(bad.entries[2]?.errors.length).toBeGreaterThan(0);
  });
});

describe("competency export", () => {
  it("writes brightstep_0 … brightstep_4 and revisit weeks, and re-imports cleanly", () => {
    const item = competency({ level_id: "lvl-2", week_number: 5, investigation_number: 2, competency_week_mappings: [
      { id: "m", competency_id: "c-1", investigation_number: 7, week_number: 20, mapping_type: "assess", note: null, created_by: null, created_at: "" },
    ] });
    expect(COMPETENCY_EXPORT_FIELDS).toContain("brightstep_0");
    expect(COMPETENCY_EXPORT_FIELDS).not.toContain("brightstep_5");
    const csv = Papa.unparse({ fields: [...COMPETENCY_EXPORT_FIELDS], data: toCompetencyCsvRows([item], levels) });
    const parsed = Papa.parse<Record<string, unknown>>(csv, { header: true, skipEmptyLines: true }).data;
    expect(parsed[0]).toMatchObject({ brightstep_0: "Notices", brightstep_4: "Teaches", week_mappings_json: '[{"week_number":20,"mapping_type":"assess","note":null}]' });
    const back = validateCompetencyImport(parsed.map((r) => ({ ...r, identifier: "NEW-1" })), levels, investigations, []);
    expect(back.entries[0]?.errors).toEqual([]);
    expect(back.rows[0]).toMatchObject({ brightstep_1: "Notices", week_mappings: [{ week_number: 20, mapping_type: "assess", note: null }] });
  });
});
