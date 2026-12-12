import { useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole, ContentItem, Domain, Investigation, Level } from "@/lib/curriculum";
import type { Competency } from "@/lib/competencies";
import {
  DAYS,
  DAY_LABELS,
  KINDS,
  LANGUAGES,
  canEditContent,
  findDuplicate,
  kindDef,
  parseBody,
  serializeBody,
  validateFields,
  type Envelope,
  type KindGroup,
  type Lang,
} from "@/lib/content";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export interface ContentDefaults {
  content_type: string;
  level_id: string;
  week_number: number;
  domain_number?: number | null;
  lang?: Lang;
  day?: number | null;
  translation_of?: string | null;
  competencies?: string[];
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ContentItem | null;
  defaults: ContentDefaults;
  group?: KindGroup;
  levels: Level[];
  investigations: Investigation[];
  domains: Domain[];
  competencies: Competency[];
  items: ContentItem[];
  roles: AppRole[];
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1.5 text-sm font-semibold"><span>{label}</span>{children}</label>;
}

interface FormState {
  content_type: string;
  level_id: string;
  week_number: number;
  domain_number: number | null;
  title: string;
  summary: string;
  env: Envelope;
}

function initial(item: ContentItem | null, d: ContentDefaults): FormState {
  if (item) {
    return {
      content_type: item.content_type,
      level_id: item.level_id,
      week_number: item.week_number,
      domain_number: item.domain_number,
      title: item.title,
      summary: item.summary ?? "",
      env: parseBody(item.body),
    };
  }
  return {
    content_type: d.content_type,
    level_id: d.level_id,
    week_number: d.week_number,
    domain_number: d.domain_number ?? null,
    title: "",
    summary: "",
    env: { lang: d.lang ?? "en", day: d.day ?? null, fields: {}, competencies: d.competencies ?? [], translation_of: d.translation_of ?? null },
  };
}

export function investigationForWeek(investigations: Investigation[], week: number): Investigation | undefined {
  return investigations.find((i) => week >= i.start_week && week <= i.end_week);
}

export function ContentForm({ open, onOpenChange, item, defaults, group, levels, investigations, domains, competencies, items, roles }: Props) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(() => initial(item, defaults));
  const [busy, setBusy] = useState(false);
  const canEdit = canEditContent(roles);
  const def = kindDef(form.content_type);
  const kinds = KINDS.filter((k) => !group || k.group === group || k.value === form.content_type);
  const inv = investigationForWeek(investigations, form.week_number);
  const weekCompetencies = useMemo(
    () => competencies.filter((c) => c.level_id === form.level_id
      && (c.week_number === form.week_number || c.competency_week_mappings.some((m) => m.week_number === form.week_number))),
    [competencies, form.level_id, form.week_number],
  );
  const source = form.env.translation_of ? items.find((i) => i.id === form.env.translation_of) : undefined;

  function setEnv(patch: Partial<Envelope>) {
    setForm((f) => ({ ...f, env: { ...f.env, ...patch } }));
  }
  function setField(key: string, value: string) {
    setForm((f) => ({ ...f, env: { ...f.env, fields: { ...f.env.fields, [key]: value } } }));
  }
  function toggleCompetency(identifier: string, on: boolean) {
    const rest = form.env.competencies.filter((c) => c !== identifier);
    setEnv({ competencies: on ? [...rest, identifier] : rest });
  }

  async function save() {
    const problems = validateFields(def, form.env);
    if (!form.title.trim()) problems.unshift("Title is required");
    if (problems.length) {
      toast.error(problems.join(". "));
      return;
    }
    const env: Envelope = { ...form.env, day: def.daily ? form.env.day : null };
    const dup = findDuplicate(
      { id: item?.id, content_type: form.content_type, level_id: form.level_id, week_number: form.week_number, title: form.title, lang: env.lang, day: env.day },
      items,
    );
    if (dup) {
      toast.error(`This would duplicate "${dup.title}". Edit that item instead.`);
      return;
    }
    const payload = {
      content_type: form.content_type,
      level_id: form.level_id,
      week_number: form.week_number,
      investigation_number: inv?.number ?? null,
      domain_number: form.domain_number,
      title: form.title.trim(),
      summary: form.summary.trim() || null,
      body: serializeBody(env),
    };
    setBusy(true);
    const { error } = item
      ? await supabase.from("content_items").update(payload).eq("id", item.id)
      : await supabase.from("content_items").insert(payload);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(item ? "Saved" : "Added as draft");
    await qc.invalidateQueries({ queryKey: ["content"] });
    if (item) await qc.invalidateQueries({ queryKey: ["history", item.id] });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? item.title : `New ${def.label}`}</DialogTitle>
          <DialogDescription>
            {item?.status === "approved" ? "Approved content returns to draft when its text changes. " : ""}
            {source ? `Translation of "${source.title}".` : "New items start as drafts and go through editorial review."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Type">
            <Select disabled={!canEdit || Boolean(item)} value={form.content_type} onValueChange={(v) => setForm((f) => ({ ...f, content_type: v }))}>
              <SelectTrigger aria-label="Type"><SelectValue /></SelectTrigger>
              <SelectContent>{kinds.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Level">
            <Select disabled={!canEdit} value={form.level_id} onValueChange={(v) => setForm((f) => ({ ...f, level_id: v }))}>
              <SelectTrigger aria-label="Level"><SelectValue /></SelectTrigger>
              <SelectContent>{levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name} ({l.age_range})</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Language">
            <Select disabled={!canEdit} value={form.env.lang} onValueChange={(v) => setEnv({ lang: v === "es" ? "es" : "en" })}>
              <SelectTrigger aria-label="Language"><SelectValue /></SelectTrigger>
              <SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Week">
            <Select disabled={!canEdit} value={String(form.week_number)} onValueChange={(v) => setForm((f) => ({ ...f, week_number: Number(v) }))}>
              <SelectTrigger aria-label="Week"><SelectValue /></SelectTrigger>
              <SelectContent>{Array.from({ length: 36 }, (_, k) => k + 1).map((w) => <SelectItem key={w} value={String(w)}>Week {w}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          {def.daily && (
            <Field label="Day">
              <Select disabled={!canEdit} value={form.env.day ? String(form.env.day) : ""} onValueChange={(v) => setEnv({ day: Number(v) })}>
                <SelectTrigger aria-label="Day"><SelectValue placeholder="Choose a day" /></SelectTrigger>
                <SelectContent>{DAYS.map((d) => <SelectItem key={d} value={String(d)}>{DAY_LABELS[d - 1]}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
          )}
          <Field label="Learning domain">
            <Select disabled={!canEdit} value={form.domain_number ? String(form.domain_number) : "none"} onValueChange={(v) => setForm((f) => ({ ...f, domain_number: v === "none" ? null : Number(v) }))}>
              <SelectTrigger aria-label="Learning domain"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No single domain</SelectItem>
                {domains.map((d) => <SelectItem key={d.number} value={String(d.number)}>Domain {d.number}{d.name ? `: ${d.name}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">Week {form.week_number} · Term {Math.floor((form.week_number - 1) / 12) + 1} · {inv ? `Investigation ${inv.number}${inv.title ? `: ${inv.title}` : ""}` : "No investigation"}</p>
        <Field label="Title"><Input disabled={!canEdit} required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
        <Field label="Summary"><Textarea disabled={!canEdit} rows={2} value={form.summary} onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))} /></Field>
        {def.fields.map((f) => (
          <Field key={f.key} label={`${f.label}${f.required ? " *" : ""}`}>
            {f.multiline
              ? <Textarea disabled={!canEdit} rows={3} value={form.env.fields[f.key] ?? ""} onChange={(e) => setField(f.key, e.target.value)} />
              : <Input disabled={!canEdit} type={f.url ? "url" : "text"} value={form.env.fields[f.key] ?? ""} onChange={(e) => setField(f.key, e.target.value)} />}
          </Field>
        ))}
        <fieldset className="space-y-2 rounded-xl border p-3">
          <legend className="px-1 text-sm font-semibold">Linked competencies (this level and week, including revisits)</legend>
          {weekCompetencies.length === 0
            ? <p className="text-sm text-muted-foreground">No competencies are recorded for this level and week yet.</p>
            : weekCompetencies.map((c) => (
              <label key={c.id} className="flex items-start gap-2 text-sm">
                <Checkbox disabled={!canEdit} checked={form.env.competencies.includes(c.identifier)} onCheckedChange={(v) => toggleCompetency(c.identifier, v === true)} aria-label={c.identifier} />
                <span><strong>{c.identifier}</strong> — {c.observable_objective}</span>
              </label>
            ))}
          {form.env.competencies.filter((id) => !weekCompetencies.some((c) => c.identifier === id)).map((id) => (
            <p key={id} className="text-xs text-muted-foreground">Also linked: {id}</p>
          ))}
        </fieldset>
        {canEdit && <div className="flex justify-end border-t pt-4"><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : item ? "Save changes" : "Add as draft"}</Button></div>}
      </DialogContent>
    </Dialog>
  );
}
