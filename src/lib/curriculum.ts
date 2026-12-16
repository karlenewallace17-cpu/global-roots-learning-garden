import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Tables } from "@/integrations/supabase/types";
import { KIND_VALUES } from "./content";
import { loadMySchools, type MySchool } from "./schools";

export type ContentItem = Tables<"content_items">;
export type Level = Tables<"levels">;
export type Investigation = Tables<"investigations">;
export type Domain = Tables<"learning_domains">;
export type ContentStatus = Database["public"]["Enums"]["content_status"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export const STATUSES: { value: ContentStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "in_review", label: "In review" },
  { value: "changes_requested", label: "Changes requested" },
  { value: "approved", label: "Approved" },
  { value: "archived", label: "Archived" },
];
export const CONTENT_TYPES = KIND_VALUES;

export function statusLabel(s: ContentStatus): string {
  return STATUSES.find((x) => x.value === s)?.label ?? s;
}

async function must<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  if (data === null) throw new Error("No data returned");
  return data;
}

export const myAccessQuery = queryOptions({
  queryKey: ["my-access"],
  queryFn: async () => {
    const { data: u } = await supabase.auth.getUser();
    const user = u.user;
    if (!user) return { userId: null, email: null, roles: [] as AppRole[], profile: null, schools: [] as MySchool[], licenceEnded: false };
    const roleRows = await must(supabase.from("user_roles").select("role").eq("user_id", user.id));
    const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
    const schools = await loadMySchools(user.id);
    const all = roleRows.map((r) => r.role);
    // A teacher who only belongs to schools whose licence has ended loses access (the database enforces the same rule).
    const licenceEnded = all.length > 0 && all.every((r) => r === "teacher") && schools.length > 0 && !schools.some((x) => x.current);
    return { userId: user.id, email: user.email ?? null, roles: licenceEnded ? [] : all, profile, schools, licenceEnded };
  },
});

export const structureQuery = queryOptions({
  queryKey: ["structure"],
  queryFn: async () => {
    const [levels, investigations, domains] = await Promise.all([
      must(supabase.from("levels").select("*").order("sort_order")),
      must(supabase.from("investigations").select("*").order("number")),
      must(supabase.from("learning_domains").select("*").order("number")),
    ]);
    return { levels, investigations, domains };
  },
});

const PAGE = 1000;

/** Loads every content item, page by page (the API returns at most 1,000 rows per request). */
export const contentQuery = queryOptions({
  queryKey: ["content"],
  queryFn: async () => {
    const all: ContentItem[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = await must(
        supabase.from("content_items").select("*").order("week_number").order("created_at").order("id").range(from, from + PAGE - 1),
      );
      all.push(...page);
      if (page.length < PAGE) return all;
    }
  },
});

export const historyQuery = (id: string) =>
  queryOptions({
    queryKey: ["history", id],
    queryFn: () =>
      must(
        supabase
          .from("content_status_history")
          .select("*")
          .eq("content_item_id", id)
          .order("created_at", { ascending: false }),
      ),
  });

export const teamQuery = queryOptions({
  queryKey: ["team"],
  queryFn: async () => {
    const [profiles, roles] = await Promise.all([
      must(supabase.from("profiles").select("*").order("created_at")),
      must(supabase.from("user_roles").select("*")),
    ]);
    return profiles.map((p) => ({ ...p, roles: roles.filter((r) => r.user_id === p.id).map((r) => r.role) }));
  },
});

export const integrationsQuery = queryOptions({
  queryKey: ["integrations"],
  queryFn: () => must(supabase.from("integration_targets").select("*").order("name")),
});

export function termOfWeek(week: number): number {
  return Math.floor((week - 1) / 12) + 1;
}

export function investigationLabel(inv: Investigation): string {
  return `Investigation ${inv.number}${inv.title ? `: ${inv.title}` : ""}`;
}
export function domainLabel(d: Domain): string {
  return `Domain ${d.number}${d.name ? `: ${d.name}` : ""}`;
}
