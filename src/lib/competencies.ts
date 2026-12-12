import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "./curriculum";
import type { Database, Tables } from "@/integrations/supabase/types";

export type CompetencyStatus = Database["public"]["Enums"]["competency_status"];
export type VerificationStatus = Database["public"]["Enums"]["verification_status"];
export type CompetencyRecord = Tables<"competencies">;
export type StandardRecord = Tables<"competency_standards">;
export type KeloRecord = Tables<"competency_kelo_mappings">;
export type WeekMappingRecord = Tables<"competency_week_mappings">;
export type Competency = CompetencyRecord & {
  competency_standards: StandardRecord[];
  competency_kelo_mappings: KeloRecord[];
  competency_week_mappings: WeekMappingRecord[];
};

export type MappingType = "revisit" | "reinforce" | "assess";
export const MAPPING_TYPES: { value: MappingType; label: string }[] = [
  { value: "revisit", label: "Revisit" },
  { value: "reinforce", label: "Reinforce" },
  { value: "assess", label: "Assess" },
];
export function toMappingType(value: string): MappingType {
  return MAPPING_TYPES.find((m) => m.value === value)?.value ?? "revisit";
}
export function mappingTypeLabel(value: string): string {
  return MAPPING_TYPES.find((m) => m.value === value)?.label ?? value;
}
export type WeekMappingInput = {
  id?: string;
  week_number: number;
  mapping_type: MappingType;
  note: string | null;
};

export type StandardInput = Pick<
  StandardRecord,
  "framework" | "reference_code" | "description" | "source_url" | "verification_status" | "verification_note"
> & { id?: string };
export type KeloInput = Pick<
  KeloRecord,
  "activity_reference" | "activity_title" | "activity_url" | "verification_status" | "notes"
> & { id?: string };

export type CompetencyInput = Pick<
  CompetencyRecord,
  | "identifier"
  | "level_id"
  | "domain_number"
  | "investigation_number"
  | "week_number"
  | "observable_objective"
  | "vocabulary_primary_label"
  | "vocabulary_primary"
  | "vocabulary_secondary_label"
  | "vocabulary_secondary"
  | "suggested_activities"
  | "differentiation"
  | "brightstep_1"
  | "brightstep_2"
  | "brightstep_3"
  | "brightstep_4"
  | "brightstep_5"
> & { standards: StandardInput[]; kelo_mappings: KeloInput[]; week_mappings: WeekMappingInput[] };

export const COMPETENCY_STATUSES: { value: CompetencyStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "in_review", label: "In review" },
  { value: "changes_requested", label: "Revision requested" },
  { value: "approved", label: "Approved" },
  { value: "published", label: "Published" },
];

export function competencyStatusLabel(status: CompetencyStatus): string {
  return COMPETENCY_STATUSES.find((item) => item.value === status)?.label ?? status;
}

export function canEditCompetencies(roles: AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("editor");
}

export function canVerifySources(roles: AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("reviewer");
}

export function allowedCompetencyTransitions(status: CompetencyStatus, roles: AppRole[]): CompetencyStatus[] {
  if (roles.includes("admin")) {
    return COMPETENCY_STATUSES.map((item) => item.value).filter(
      (target) => target !== status && (target !== "published" || status === "approved"),
    );
  }
  if (roles.includes("editor") && (status === "draft" || status === "changes_requested")) return ["in_review"];
  if (roles.includes("reviewer") && status === "in_review") return ["approved", "changes_requested"];
  return [];
}

async function must<T>(promise: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await promise;
  if (error) throw new Error(error.message);
  if (data === null) throw new Error("No data returned");
  return data;
}

export const competenciesQuery = queryOptions({
  queryKey: ["competencies"],
  queryFn: async () => {
    const rows = await must(
      supabase
        .from("competencies")
        .select("*, competency_standards(*), competency_kelo_mappings(*), competency_week_mappings(*)")
        .order("identifier"),
    );
    return rows.map((row) => ({
      ...row,
      competency_standards: row.competency_standards ?? [],
      competency_kelo_mappings: row.competency_kelo_mappings ?? [],
      competency_week_mappings: (row.competency_week_mappings ?? []).toSorted((a, b) => a.week_number - b.week_number),
    }));
  },
});

export const competencyHistoryQuery = (id: string) =>
  queryOptions({
    queryKey: ["competency-history", id],
    queryFn: () =>
      must(
        supabase
          .from("competency_status_history")
          .select("*")
          .eq("competency_id", id)
          .order("created_at", { ascending: false }),
      ),
  });

/** Problems with a competency's revisit weeks (main week, repeats, range). */
export function weekMappingProblems(mainWeek: number, mappings: WeekMappingInput[]): string[] {
  const problems: string[] = [];
  const seen = new Set<number>();
  for (const m of mappings) {
    if (!Number.isInteger(m.week_number) || m.week_number < 1 || m.week_number > 36) problems.push("revisit weeks must be 1–36");
    else if (m.week_number === mainWeek) problems.push(`week ${m.week_number} is already the main week`);
    else if (seen.has(m.week_number)) problems.push(`week ${m.week_number} is listed twice`);
    seen.add(m.week_number);
    if (!MAPPING_TYPES.some((t) => t.value === m.mapping_type)) problems.push("revisit type must be revisit, reinforce or assess");
  }
  return [...new Set(problems)];
}

export async function importCompetencies(rows: CompetencyInput[]): Promise<number> {
  const { data, error } = await supabase.rpc("import_competencies", { payload: rows });
  if (error) throw new Error(error.message);
  return data;
}
