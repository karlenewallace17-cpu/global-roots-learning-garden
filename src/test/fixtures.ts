import type { Competency } from "@/lib/competencies";
import type { Investigation, Level } from "@/lib/curriculum";

export const levels: Level[] = [
  { id: "lvl-1", code: "explorers", name: "Little Explorers", age_range: "3–4", sort_order: 1, expected_competency_count: 2 },
  { id: "lvl-2", code: "discoverers", name: "Little Discoverers", age_range: "4–5", sort_order: 2, expected_competency_count: 5 },
  { id: "lvl-3", code: "innovators", name: "Little Innovators", age_range: "5–6", sort_order: 3, expected_competency_count: 5 },
];

export const investigations: Investigation[] = [
  { number: 1, title: "Our Island", description: null, term_number: 1, start_week: 1, end_week: 3 },
  { number: 2, title: "Growing Things", description: null, term_number: 1, start_week: 4, end_week: 6 },
];

export function competency(overrides: Partial<Competency> = {}): Competency {
  return {
    id: "c-1",
    identifier: "EXP-001",
    level_id: "lvl-1",
    domain_number: 1,
    investigation_number: 1,
    week_number: 1,
    observable_objective: "Child can describe the sea waves",
    vocabulary_primary_label: "Noun",
    vocabulary_primary: "wave",
    vocabulary_secondary_label: "Verb",
    vocabulary_secondary: "splash",
    suggested_activities: "Beach walk",
    differentiation: "Support with pictures",
    brightstep_1: "Notices",
    brightstep_2: "Names",
    brightstep_3: "Describes",
    brightstep_4: "Explains",
    brightstep_5: "Teaches",
    status: "draft",
    review_note: null,
    created_at: "2026-01-01T00:00:00Z",
    created_by: null,
    updated_at: "2026-01-01T00:00:00Z",
    updated_by: null,
    competency_standards: [],
    competency_kelo_mappings: [],
    ...overrides,
  };
}

/** A raw import row that passes validation against the fixtures above. */
export function importRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    identifier: "DIS-001",
    level_code: "discoverers",
    domain_number: 2,
    investigation_number: 2,
    week_number: 5,
    observable_objective: "Child can plant a seed",
    vocabulary_primary_label: "Noun",
    vocabulary_primary: "seed",
    vocabulary_secondary_label: "Verb",
    vocabulary_secondary: "plant",
    suggested_activities: "Garden visit",
    differentiation: "Pair work",
    brightstep_1: "a",
    brightstep_2: "b",
    brightstep_3: "c",
    brightstep_4: "d",
    brightstep_5: "e",
    ...overrides,
  };
}
