import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { importReportRows, validateCompetencyImport } from "@/lib/competency-transfer";
import { nearDuplicates, normalizeText, similarity } from "@/lib/near-duplicates";
import { competency, importRow, investigations, levels } from "./fixtures";

describe("objective similarity", () => {
  it("ignores case, accents, punctuation and short words", () => {
    expect(normalizeText("Él  Nombra, los COLORES!")).toBe("el nombra los colores");
    expect(similarity("Names the colours of the sea", "names the COLOURS of the sea.")).toBe(1);
    expect(similarity("Counts shells to ten", "Sorts leaves by size")).toBe(0);
    expect(similarity("", "anything")).toBe(0);
  });

  it("compares only within the same group and against earlier items", () => {
    const text = "Describes how plants grow from seeds";
    const result = nearDuplicates(
      [{ label: "A", group: "g1", text }, { label: "B", group: "g2", text }, { label: "C", group: "g1", text }],
      [{ label: "Saved", group: "g1", text }],
    );
    expect(result).toEqual([["Saved"], [], ["Saved", "A"]]);
  });
});

describe("competency import near-duplicate warnings", () => {
  const objective = "Describes how plants grow from seeds in the garden";

  it("warns, without blocking, when two rows in the same level and domain nearly match", () => {
    const result = validateCompetencyImport(
      [importRow({ identifier: "EXP-101", observable_objective: objective }), importRow({ identifier: "EXP-102", observable_objective: `${objective}.` })],
      levels, investigations, [],
    );
    expect(result.errorCount).toBe(0);
    expect(result.rows).toHaveLength(2);
    expect(result.warningCount).toBe(1);
    expect(result.entries[1]?.warnings[0]).toContain("EXP-101 (row 1)");
  });

  it("warns against saved competencies, but not across domains", () => {
    const saved = [competency({ identifier: "DIS-090", level_id: "lvl-2", observable_objective: objective, domain_number: 1 })];
    const sameDomain = validateCompetencyImport([importRow({ identifier: "EXP-103", observable_objective: objective, domain_number: 1 })], levels, investigations, saved);
    expect(sameDomain.entries[0]?.warnings[0]).toContain("DIS-090 (already saved)");
    const otherDomain = validateCompetencyImport([importRow({ identifier: "EXP-104", observable_objective: objective, domain_number: 2 })], levels, investigations, saved);
    expect(otherDomain.warningCount).toBe(0);
  });

  it("builds a downloadable report with errors, warnings and ready rows", () => {
    const result = validateCompetencyImport(
      [importRow({ identifier: "EXP-201", observable_objective: objective }), importRow({ identifier: "EXP-202", observable_objective: objective }), importRow({ identifier: "", week_number: 99 })],
      levels, investigations, [],
    );
    const report = importReportRows(result);
    expect(report[0]).toEqual({ row: 1, identifier: "EXP-201", result: "ready", message: "" });
    expect(report[1]).toMatchObject({ row: 2, result: "warning" });
    expect(report.filter((r) => r.result === "error").map((r) => r.message)).toContain("identifier is required");
    expect(Papa.unparse(report).split(/\r?\n/)[0]).toBe("row,identifier,result,message");
  });
});
