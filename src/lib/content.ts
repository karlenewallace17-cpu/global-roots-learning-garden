import type { AppRole, ContentItem, ContentStatus } from "./curriculum";

/**
 * Curriculum Publishing Studio content model.
 *
 * Studio content lives in the existing `content_items` table, so it keeps the
 * database's approval workflow, history log and row-level security. The table has
 * no columns for language, lesson day or linked competencies, so those are kept in
 * a small versioned JSON envelope in `body`. Legacy plain-text bodies still load.
 */

export type Lang = "en" | "es";
export const LANGUAGES: { value: Lang; label: string }[] = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
];
export function languageLabel(lang: Lang): string {
  return lang === "es" ? "Español" : "English";
}

export type KindGroup = "plans" | "activities" | "stories" | "library" | "other";
export const KIND_GROUPS: { value: KindGroup; label: string }[] = [
  { value: "plans", label: "Lesson plans" },
  { value: "activities", label: "STEM, robotics & AI" },
  { value: "stories", label: "Storybooks & songs" },
  { value: "library", label: "Resource library" },
  { value: "other", label: "Other content" },
];

export interface FieldDef {
  key: string;
  label: string;
  multiline?: boolean;
  url?: boolean;
  required?: boolean;
}

export interface KindDef {
  value: string;
  label: string;
  group: KindGroup;
  /** One item per level, week and language (plus day, for daily plans). */
  singleton?: boolean;
  daily?: boolean;
  fields: FieldDef[];
}

const ACTIVITY_FIELDS: FieldDef[] = [
  { key: "learning_goal", label: "Learning goal", multiline: true, required: true },
  { key: "science", label: "Science", multiline: true },
  { key: "technology", label: "Technology", multiline: true },
  { key: "engineering", label: "Engineering", multiline: true },
  { key: "mathematics", label: "Mathematics", multiline: true },
  { key: "robotics", label: "Robotics", multiline: true },
  { key: "ai_connection", label: "AI connection", multiline: true },
  { key: "materials", label: "Materials", multiline: true },
  { key: "steps", label: "Steps", multiline: true, required: true },
  { key: "safety", label: "Safety and supervision", multiline: true },
  { key: "duration", label: "Duration" },
  { key: "differentiation", label: "Differentiation", multiline: true },
  { key: "extension", label: "Extension", multiline: true },
  { key: "kelo_activity_reference", label: "KELO SkillRacer activity reference" },
];

export const KINDS: KindDef[] = [
  {
    value: "weekly_plan",
    label: "Weekly lesson plan",
    group: "plans",
    singleton: true,
    fields: [
      { key: "focus_question", label: "Focus question" },
      { key: "overview", label: "Week overview", multiline: true, required: true },
      { key: "learning_goals", label: "Learning goals", multiline: true },
      { key: "vocabulary", label: "Key vocabulary", multiline: true },
      { key: "materials", label: "Materials", multiline: true },
      { key: "environment", label: "Learning environment and centres", multiline: true },
      { key: "assessment", label: "Assessment and observation", multiline: true },
      { key: "family", label: "Family connection", multiline: true },
    ],
  },
  {
    value: "daily_plan",
    label: "Daily lesson plan",
    group: "plans",
    singleton: true,
    daily: true,
    fields: [
      { key: "objective", label: "Objective", multiline: true, required: true },
      { key: "circle_time", label: "Circle time", multiline: true },
      { key: "small_group", label: "Small-group learning", multiline: true },
      { key: "centres", label: "Learning centres", multiline: true },
      { key: "outdoor", label: "Outdoor and movement", multiline: true },
      { key: "story_music", label: "Story, music and rhyme", multiline: true },
      { key: "reflection", label: "Reflection and closing", multiline: true },
      { key: "materials", label: "Materials", multiline: true },
    ],
  },
  { value: "stem_activity", label: "STEM activity", group: "activities", fields: ACTIVITY_FIELDS },
  { value: "robotics_activity", label: "Robotics activity", group: "activities", fields: ACTIVITY_FIELDS },
  { value: "ai_activity", label: "AI literacy activity", group: "activities", fields: ACTIVITY_FIELDS },
  {
    value: "storybook",
    label: "Storybook",
    group: "stories",
    fields: [
      { key: "story_en", label: "Story (English)", multiline: true, required: true },
      { key: "story_es", label: "Story (Español)", multiline: true },
      { key: "illustrations", label: "Illustration notes", multiline: true },
      { key: "characters", label: "Characters", multiline: true },
      { key: "source", label: "Source and status", multiline: true },
    ],
  },
  {
    value: "song",
    label: "Song",
    group: "stories",
    fields: [
      { key: "lyrics", label: "Lyrics with translation, pronunciation and gestures", multiline: true, required: true },
      { key: "vocabulary", label: "Target vocabulary", multiline: true },
      { key: "teacher_tip", label: "Teacher tip", multiline: true },
      { key: "source", label: "Source and status", multiline: true },
    ],
  },
  {
    value: "resource",
    label: "Resource",
    group: "library",
    fields: [
      { key: "url", label: "Link", url: true, required: true },
      { key: "format", label: "Format (e.g. printable, video, audio, book)" },
      { key: "description", label: "Description", multiline: true },
      { key: "source", label: "Source, author and licence", multiline: true },
    ],
  },
  ...["lesson", "activity", "assessment", "family_link"].map(
    (value): KindDef => ({
      value,
      label: value === "family_link" ? "Family link" : value.charAt(0).toUpperCase() + value.slice(1),
      group: "other",
      fields: [{ key: "body", label: "Content", multiline: true }],
    }),
  ),
];

export const KIND_VALUES = KINDS.map((k) => k.value);
export const DAYS = [1, 2, 3, 4, 5];
export const DAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

export function kindDef(value: string): KindDef {
  return KINDS.find((k) => k.value === value) ?? { value, label: value, group: "other", fields: [{ key: "body", label: "Content", multiline: true }] };
}
export function kindsInGroup(group: KindGroup): KindDef[] {
  return KINDS.filter((k) => k.group === group);
}

export interface Envelope {
  lang: Lang;
  day: number | null;
  fields: Record<string, string>;
  competencies: string[];
  translation_of: string | null;
}

export function emptyEnvelope(lang: Lang = "en"): Envelope {
  return { lang, day: null, fields: {}, competencies: [], translation_of: null };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Reads a body written by the studio, or wraps a legacy plain-text body. */
export function parseBody(body: string | null): Envelope {
  if (!body) return emptyEnvelope();
  let parsed: unknown = null;
  if (body.trimStart().startsWith("{")) {
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = null;
    }
  }
  if (!isRecord(parsed) || parsed["gr"] !== 1) return { ...emptyEnvelope(), fields: { body } };
  const fields: Record<string, string> = {};
  if (isRecord(parsed["fields"])) {
    for (const [k, v] of Object.entries(parsed["fields"])) if (typeof v === "string") fields[k] = v;
  }
  const day = typeof parsed["day"] === "number" && DAYS.includes(parsed["day"]) ? parsed["day"] : null;
  return {
    lang: parsed["lang"] === "es" ? "es" : "en",
    day,
    fields,
    competencies: Array.isArray(parsed["competencies"]) ? parsed["competencies"].filter((c): c is string => typeof c === "string") : [],
    translation_of: typeof parsed["translation_of"] === "string" ? parsed["translation_of"] : null,
  };
}

export function serializeBody(env: Envelope): string {
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(env.fields)) if (v.trim()) fields[k] = v.trim();
  return JSON.stringify({
    gr: 1,
    lang: env.lang,
    day: env.day,
    fields,
    competencies: [...new Set(env.competencies.map((c) => c.trim()).filter(Boolean))],
    translation_of: env.translation_of,
  });
}

export function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface DuplicateKeyInput {
  content_type: string;
  level_id: string;
  week_number: number;
  title: string;
  lang: Lang;
  day: number | null;
}

/** Two items with the same key are duplicates. Plans are unique per slot; everything else by title. */
export function duplicateKey(i: DuplicateKeyInput): string {
  const def = kindDef(i.content_type);
  const slot = `${i.content_type}|${i.level_id}|${i.week_number}|${i.lang}`;
  if (def.singleton) return def.daily ? `${slot}|day${i.day ?? 0}` : slot;
  return `${slot}|${normalizeTitle(i.title)}`;
}

export function keyOfItem(item: ContentItem): string {
  const env = parseBody(item.body);
  return duplicateKey({ ...item, lang: env.lang, day: env.day });
}

/** Returns the existing item that `candidate` would duplicate, ignoring `candidate.id`. */
export function findDuplicate(candidate: DuplicateKeyInput & { id?: string | undefined }, items: ContentItem[]): ContentItem | undefined {
  const key = duplicateKey(candidate);
  return items.find((i) => i.id !== candidate.id && i.status !== "archived" && keyOfItem(i) === key);
}

export function validateFields(def: KindDef, env: Envelope): string[] {
  const errors: string[] = [];
  if (def.daily && (env.day === null || !DAYS.includes(env.day))) errors.push("Choose a day (Monday–Friday)");
  for (const f of def.fields) {
    const v = (env.fields[f.key] ?? "").trim();
    if (f.required && !v) errors.push(`${f.label} is required`);
    if (f.url && v) {
      let ok = false;
      try {
        const u = new URL(v);
        ok = u.protocol === "https:" || u.protocol === "http:";
      } catch {
        ok = false;
      }
      if (!ok) errors.push(`${f.label} must be a web address starting with http:// or https://`);
    }
  }
  return errors;
}

export function canEditContent(roles: AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("editor");
}
export function canReview(roles: AppRole[]): boolean {
  return roles.includes("admin") || roles.includes("reviewer");
}
export function isAdmin(roles: AppRole[]): boolean {
  return roles.includes("admin");
}

/** Mirrors the database workflow guard; the database remains the authority. */
export function allowedContentTransitions(status: ContentStatus, roles: AppRole[]): ContentStatus[] {
  const all: ContentStatus[] = ["draft", "in_review", "changes_requested", "approved", "archived"];
  if (roles.includes("admin")) return all.filter((s) => s !== status);
  const out: ContentStatus[] = [];
  if (roles.includes("editor") && (status === "draft" || status === "changes_requested")) out.push("in_review");
  if (roles.includes("editor") && status === "in_review") out.push("draft");
  if (roles.includes("reviewer") && status === "in_review") out.push("approved", "changes_requested");
  return out;
}

export interface Placement {
  level_id: string;
  week_number: number;
  investigation_number: number | null;
}

/** Items for one level and week, in one language. */
export function itemsAt(items: ContentItem[], p: { level_id: string; week_number: number; lang: Lang }): ContentItem[] {
  return items.filter((i) => i.level_id === p.level_id && i.week_number === p.week_number && parseBody(i.body).lang === p.lang);
}
