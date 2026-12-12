import { describe, expect, it } from "vitest";
import { validateImport } from "@/lib/transfer";
import type { Level } from "@/lib/curriculum";

const levels: Level[] = [
  { id: "l1", code: "explorers", name: "Little Explorers", age_range: "3–4", sort_order: 1, expected_competency_count: 173 },
];

describe("validateImport", () => {
  it("accepts a valid row", () => {
    const r = validateImport([{ level_code: "explorers", week_number: "36", title: "A", domain_number: "20" }], levels);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]?.week_number).toBe(36);
    expect(r.rows[0]?.domain_number).toBe(20);
  });
  it("rejects week outside 1–36", () => {
    expect(validateImport([{ level_code: "explorers", week_number: 37, title: "A" }], levels).errors).toHaveLength(1);
  });
  it("rejects investigation outside 1–12 and domain outside 1–20", () => {
    const r = validateImport([{ level_code: "explorers", week_number: 1, title: "A", investigation_number: 13, domain_number: 21 }], levels);
    expect(r.errors[0]).toContain("investigation_number");
    expect(r.errors[0]).toContain("domain_number");
  });
  it("rejects unknown level and missing title", () => {
    const r = validateImport([{ level_code: "x", week_number: 1 }], levels);
    expect(r.rows).toHaveLength(0);
    expect(r.errors[0]).toContain("title is required");
  });
});
