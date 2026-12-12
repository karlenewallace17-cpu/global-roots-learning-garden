import { describe, expect, it } from "vitest";
import {
  allowedContentTransitions,
  duplicateKey,
  findDuplicate,
  kindDef,
  parseBody,
  serializeBody,
  validateFields,
} from "@/lib/content";
import { toExportRows, validateImport } from "@/lib/transfer";
import { parseImportFile } from "@/lib/import-file";
import { brightstep, BRIGHTSTEP_LEVELS } from "@/lib/brightsteps";
import { competency, contentItem as item, envelope as env, investigations, levels } from "./fixtures";

describe("content envelope", () => {
  it("round-trips language, day, fields, competencies and translation link", () => {
    const original = env({ lang: "es", day: 3, fields: { objective: " Contar conchas " }, competencies: ["EXP-001", "EXP-001", " "], translation_of: "abc" });
    const back = parseBody(serializeBody(original));
    expect(back).toEqual({ lang: "es", day: 3, fields: { objective: "Contar conchas" }, competencies: ["EXP-001"], translation_of: "abc" });
  });

  it("keeps legacy plain-text bodies readable as English content", () => {
    expect(parseBody("Plain lesson text")).toEqual(env({ fields: { body: "Plain lesson text" } }));
    expect(parseBody('{"not":"ours"}').fields["body"]).toBe('{"not":"ours"}');
    expect(parseBody(null)).toEqual(env());
  });

  it("drops an out-of-range day", () => {
    expect(parseBody(JSON.stringify({ gr: 1, lang: "en", day: 9, fields: {} })).day).toBeNull();
  });
});

describe("duplicate prevention", () => {
  const base = { level_id: "lvl-1", week_number: 4, title: "Anything", lang: "en" as const, day: null };

  it("allows one weekly plan per level, week and language", () => {
    expect(duplicateKey({ ...base, content_type: "weekly_plan" })).toBe(duplicateKey({ ...base, content_type: "weekly_plan", title: "Other title" }));
    expect(duplicateKey({ ...base, content_type: "weekly_plan" })).not.toBe(duplicateKey({ ...base, content_type: "weekly_plan", lang: "es" }));
  });

  it("allows one daily plan per day", () => {
    expect(duplicateKey({ ...base, content_type: "daily_plan", day: 1 })).not.toBe(duplicateKey({ ...base, content_type: "daily_plan", day: 2 }));
  });

  it("matches activities and resources by normalised title", () => {
    expect(duplicateKey({ ...base, content_type: "stem_activity", title: "Float  or Sink" })).toBe(duplicateKey({ ...base, content_type: "stem_activity", title: " float or sink" }));
  });

  it("ignores the item itself and archived items", () => {
    const existing = item({ id: "x" });
    const candidate = { id: "x", content_type: "weekly_plan", level_id: "lvl-1", week_number: 1, title: "t", lang: "en" as const, day: null };
    expect(findDuplicate(candidate, [existing])).toBeUndefined();
    expect(findDuplicate({ ...candidate, id: "y" }, [existing])?.id).toBe("x");
    expect(findDuplicate({ ...candidate, id: "y" }, [item({ id: "x", status: "archived" })])).toBeUndefined();
  });
});

describe("field validation", () => {
  it("requires a day for daily plans and the kind's required fields", () => {
    const errors = validateFields(kindDef("daily_plan"), env());
    expect(errors).toContain("Choose a day (Monday–Friday)");
    expect(errors).toContain("Objective is required");
  });

  it("requires a web link for resources", () => {
    expect(validateFields(kindDef("resource"), env({ fields: { url: "javascript:alert(1)" } }))[0]).toMatch(/web address/);
    expect(validateFields(kindDef("resource"), env({ fields: { url: "https://example.org/a.pdf" } }))).toEqual([]);
  });
});

describe("content workflow permissions", () => {
  it("lets editors only submit or withdraw, reviewers only decide, admins do anything", () => {
    expect(allowedContentTransitions("draft", ["editor"])).toEqual(["in_review"]);
    expect(allowedContentTransitions("in_review", ["editor"])).toEqual(["draft"]);
    expect(allowedContentTransitions("draft", ["reviewer"])).toEqual([]);
    expect(allowedContentTransitions("in_review", ["reviewer"])).toEqual(["approved", "changes_requested"]);
    expect(allowedContentTransitions("approved", ["admin"])).toContain("archived");
  });
});

const opts = { investigations, competencyIdentifiers: new Set(["exp-001"]) };
function row(patch: Record<string, unknown> = {}) {
  return {
    level_code: "explorers", week_number: 2, content_type: "weekly_plan", language: "es", title: "Semana 2",
    fields_json: JSON.stringify({ overview: "Resumen" }), competency_identifiers: "EXP-001", ...patch,
  };
}

describe("content import", () => {
  it("accepts a Spanish weekly plan and derives the investigation from the week", () => {
    const r = validateImport([row()], levels, opts);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]?.investigation_number).toBe(1);
    expect(parseBody(r.rows[0]?.body ?? null)).toMatchObject({ lang: "es", fields: { overview: "Resumen" }, competencies: ["EXP-001"] });
  });

  it("rejects a week outside the stated investigation, unknown competencies and bad JSON", () => {
    const r = validateImport([row({ investigation_number: 2 }), row({ competency_identifiers: "NOPE-9", week_number: 3 }), row({ fields_json: "{oops", week_number: 1 })], levels, opts);
    expect(r.rows).toHaveLength(0);
    expect(r.errors[0]).toContain("is in investigation 1, not 2");
    expect(r.errors[1]).toContain("unknown competency identifiers: NOPE-9");
    expect(r.errors[2]).toContain("fields_json is not valid JSON");
  });

  it("skips duplicates within the file and against existing content", () => {
    const existing = [item({ week_number: 5, env: { lang: "es" } })];
    const r = validateImport([row(), row({ title: "Otra" }), row({ week_number: 5 })], levels, { ...opts, existing });
    expect(r.rows).toHaveLength(1);
    expect(r.skipped).toEqual(["Row 2: duplicate of row 1", "Row 3: duplicate of existing content"]);
  });

  it("never overwrites an existing id", () => {
    const existing = [item({ id: "11111111-1111-1111-1111-111111111111", week_number: 9 })];
    const r = validateImport([row({ id: "11111111-1111-1111-1111-111111111111" })], levels, { ...opts, existing });
    expect(r.rows).toHaveLength(0);
    expect(r.skipped[0]).toContain("imports never overwrite");
  });

  it("requires a day for daily plans", () => {
    const r = validateImport([row({ content_type: "daily_plan", fields_json: JSON.stringify({ objective: "x" }) })], levels, opts);
    expect(r.errors[0]).toContain("Choose a day");
  });

  it("re-imports its own export as duplicates (round trip)", () => {
    const items = [item({ id: "a", env: { fields: { overview: "Hello" } } })];
    const exported = toExportRows(items, levels);
    expect(exported[0]).toMatchObject({ level_code: "explorers", language: "en", fields_json: '{"overview":"Hello"}' });
    const r = validateImport(exported.map(({ id: _id, ...rest }) => rest), levels, { existing: items, investigations });
    expect(r.errors).toEqual([]);
    expect(r.skipped).toEqual(["Row 1: duplicate of existing content"]);
  });

  it("reads studio files: JSON items, one-column CSV, and explains empty files", () => {
    expect(parseImportFile("x.json", '{"items":[{"a":1}]}', "items", "content")).toEqual([{ a: 1 }]);
    expect(parseImportFile("x.csv", "title\nA\n", "items", "content")).toEqual([{ title: "A" }]);
    expect(() => parseImportFile("x.csv", "", "items", "content")).toThrow("The file contains no content rows");
    expect(() => parseImportFile("x.json", '{"x":1}', "items", "content")).toThrow("JSON must be an array or an object with a items array");
  });
});

describe("BrightSteps", () => {
  it("maps levels 0–4 onto the five stored descriptors", () => {
    const c = competency();
    expect(BRIGHTSTEP_LEVELS.map((n) => brightstep(c, n))).toEqual(["Notices", "Names", "Describes", "Explains", "Teaches"]);
  });
});
