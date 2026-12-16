import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type School = Tables<"schools">;

export interface MySchool {
  schoolId: string;
  name: string;
  isSchoolAdmin: boolean;
  current: boolean;
}

export interface RosterEntry {
  user_id: string;
  email: string | null;
  display_name: string | null;
  is_school_admin: boolean;
  joined_at: string;
}

/** True when the licence is switched on and its end date (YYYY-MM-DD) is today or later. */
export function licenceIsCurrent(active: boolean, expiresOn: string, today: string): boolean {
  return active && expiresOn >= today;
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Turns a school name into a readable invite code such as MANDEVILLE-PREP-4821. */
export function makeInviteCode(name: string, randomDigits: number): string {
  const words = name.toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const stem = words.join("-").slice(0, 24) || "SCHOOL";
  return `${stem}-${String(randomDigits).padStart(4, "0").slice(-4)}`;
}

export function normaliseCode(code: string): string {
  return code.trim().toUpperCase();
}

/** The signed-in person's schools. Returns [] if schools aren't set up yet or the lookup fails. */
export async function loadMySchools(userId: string): Promise<MySchool[]> {
  try {
    const { data, error } = await supabase
      .from("school_members")
      .select("school_id, is_school_admin, schools(name, active, expires_on)")
      .eq("user_id", userId);
    if (error || !Array.isArray(data)) return [];
    const today = todayISO();
    return data.flatMap((m) => {
      const s = m.schools;
      if (!s) return [];
      return [{ schoolId: m.school_id, name: s.name, isSchoolAdmin: m.is_school_admin, current: licenceIsCurrent(s.active, s.expires_on, today) }];
    });
  } catch {
    return [];
  }
}

export const schoolsQuery = queryOptions({
  queryKey: ["schools"],
  queryFn: async () => {
    const [{ data: schools, error }, { data: members, error: e2 }] = await Promise.all([
      supabase.from("schools").select("*").order("name"),
      supabase.from("school_members").select("school_id"),
    ]);
    if (error) throw new Error(error.message);
    if (e2) throw new Error(e2.message);
    return (schools ?? []).map((s) => ({ ...s, used: (members ?? []).filter((m) => m.school_id === s.id).length }));
  },
});

export const rosterQuery = (schoolId: string) =>
  queryOptions({
    queryKey: ["school-roster", schoolId],
    queryFn: async (): Promise<RosterEntry[]> => {
      const { data, error } = await supabase.rpc("school_roster", { _school_id: schoolId });
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
