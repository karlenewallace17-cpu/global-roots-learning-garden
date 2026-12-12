import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole, Domain, Investigation, Level } from "@/lib/curriculum";
import {
  canEditCompetencies,
  canVerifySources,
  importCompetencies,
  MAPPING_TYPES,
  toMappingType,
  weekMappingProblems,
  type Competency,
  type CompetencyInput,
  type KeloInput,
  type StandardInput,
  type WeekMappingInput,
} from "@/lib/competencies";
import { BRIGHTSTEP_COLUMNS, BRIGHTSTEP_LEVELS, brightstepLabel } from "@/lib/brightsteps";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Competency | null;
  levels: Level[];
  investigations: Investigation[];
  domains: Domain[];
  roles: AppRole[];
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`block space-y-1.5 text-sm font-semibold ${className}`}><span>{label}</span>{children}</label>;
}

function toInput(item: Competency): CompetencyInput {
  return {
    identifier: item.identifier,
    level_id: item.level_id,
    domain_number: item.domain_number,
    investigation_number: item.investigation_number,
    week_number: item.week_number,
    observable_objective: item.observable_objective,
    vocabulary_primary_label: item.vocabulary_primary_label,
    vocabulary_primary: item.vocabulary_primary,
    vocabulary_secondary_label: item.vocabulary_secondary_label,
    vocabulary_secondary: item.vocabulary_secondary,
    suggested_activities: item.suggested_activities,
    differentiation: item.differentiation,
    brightstep_1: item.brightstep_1,
    brightstep_2: item.brightstep_2,
    brightstep_3: item.brightstep_3,
    brightstep_4: item.brightstep_4,
    brightstep_5: item.brightstep_5,
    standards: item.competency_standards.map((standard) => ({
      id: standard.id,
      framework: standard.framework,
      reference_code: standard.reference_code,
      description: standard.description,
      source_url: standard.source_url,
      verification_status: standard.verification_status,
      verification_note: standard.verification_note,
    })),
    kelo_mappings: item.competency_kelo_mappings.map((mapping) => ({
      id: mapping.id,
      activity_reference: mapping.activity_reference,
      activity_title: mapping.activity_title,
      activity_url: mapping.activity_url,
      verification_status: mapping.verification_status,
      notes: mapping.notes,
    })),
    week_mappings: item.competency_week_mappings.map((mapping) => ({
      id: mapping.id,
      week_number: mapping.week_number,
      mapping_type: toMappingType(mapping.mapping_type),
      note: mapping.note,
    })),
  };
}

function emptyInput(levels: Level[]): CompetencyInput {
  return {
    identifier: "", level_id: levels[0]?.id ?? "", domain_number: 1, investigation_number: 1, week_number: 1,
    observable_objective: "", vocabulary_primary_label: "Language 1", vocabulary_primary: "",
    vocabulary_secondary_label: "Language 2", vocabulary_secondary: "", suggested_activities: "", differentiation: "",
    brightstep_1: "", brightstep_2: "", brightstep_3: "", brightstep_4: "", brightstep_5: "",
    standards: [], kelo_mappings: [], week_mappings: [],
  };
}

export function CompetencyForm({ open, onOpenChange, item, levels, investigations, domains, roles }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CompetencyInput>(() => item ? toInput(item) : emptyInput(levels));
  const [busy, setBusy] = useState(false);
  const canEdit = canEditCompetencies(roles);
  const canVerify = canVerifySources(roles);
  const selectedInvestigation = investigations.find((investigation) => investigation.number === form.investigation_number);

  function set<K extends keyof CompetencyInput>(key: K, value: CompetencyInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateStandard(index: number, patch: Partial<StandardInput>) {
    set("standards", form.standards.map((standard, position) => position === index ? { ...standard, ...patch } : standard));
  }

  function updateWeekMapping(index: number, patch: Partial<WeekMappingInput>) {
    set("week_mappings", form.week_mappings.map((mapping, position) => position === index ? { ...mapping, ...patch } : mapping));
  }

  function investigationOf(week: number): number {
    return investigations.find((investigation) => week >= investigation.start_week && week <= investigation.end_week)?.number ?? 1;
  }

  function updateKelo(index: number, patch: Partial<KeloInput>) {
    set("kelo_mappings", form.kelo_mappings.map((mapping, position) => position === index ? { ...mapping, ...patch } : mapping));
  }

  async function syncReferences(competencyId: string) {
    if (!item) return;
    const standardIds = form.standards.flatMap((standard) => standard.id ? [standard.id] : []);
    const removedStandards = item.competency_standards.filter((standard) => !standardIds.includes(standard.id)).map((standard) => standard.id);
    if (removedStandards.length) {
      const { error } = await supabase.from("competency_standards").delete().in("id", removedStandards);
      if (error) throw new Error(error.message);
    }
    for (const standard of form.standards) {
      const values = {
        competency_id: competencyId,
        framework: standard.framework.trim(), reference_code: standard.reference_code.trim(),
        description: standard.description, source_url: standard.source_url,
        verification_status: canVerify ? standard.verification_status : "unverified" as const,
        verification_note: standard.verification_note,
      };
      const query = standard.id
        ? supabase.from("competency_standards").update(values).eq("id", standard.id)
        : supabase.from("competency_standards").insert(values);
      const { error } = await query;
      if (error) throw new Error(error.message);
    }
    const keloIds = form.kelo_mappings.flatMap((mapping) => mapping.id ? [mapping.id] : []);
    const removedMappings = item.competency_kelo_mappings.filter((mapping) => !keloIds.includes(mapping.id)).map((mapping) => mapping.id);
    if (removedMappings.length) {
      const { error } = await supabase.from("competency_kelo_mappings").delete().in("id", removedMappings);
      if (error) throw new Error(error.message);
    }
    for (const mapping of form.kelo_mappings) {
      const values = {
        competency_id: competencyId,
        activity_reference: mapping.activity_reference.trim(), activity_title: mapping.activity_title,
        activity_url: mapping.activity_url, verification_status: canVerify ? mapping.verification_status : "unverified" as const,
        notes: mapping.notes,
      };
      const query = mapping.id
        ? supabase.from("competency_kelo_mappings").update(values).eq("id", mapping.id)
        : supabase.from("competency_kelo_mappings").insert(values);
      const { error } = await query;
      if (error) throw new Error(error.message);
    }
    const weekIds = form.week_mappings.flatMap((mapping) => mapping.id ? [mapping.id] : []);
    const removedWeeks = item.competency_week_mappings.filter((mapping) => !weekIds.includes(mapping.id)).map((mapping) => mapping.id);
    if (removedWeeks.length) {
      const { error } = await supabase.from("competency_week_mappings").delete().in("id", removedWeeks);
      if (error) throw new Error(error.message);
    }
    for (const mapping of form.week_mappings) {
      const values = {
        competency_id: competencyId,
        week_number: mapping.week_number,
        investigation_number: investigationOf(mapping.week_number),
        mapping_type: mapping.mapping_type,
        note: mapping.note?.trim() || null,
      };
      const query = mapping.id
        ? supabase.from("competency_week_mappings").update(values).eq("id", mapping.id)
        : supabase.from("competency_week_mappings").insert(values);
      const { error } = await query;
      if (error) throw new Error(error.message);
    }
  }

  async function save() {
    const weekProblems = weekMappingProblems(form.week_number, form.week_mappings);
    if (weekProblems.length) {
      toast.error(`Revisit weeks: ${weekProblems.join("; ")}`);
      return;
    }
    setBusy(true);
    try {
      if (!item) {
        await importCompetencies([{ ...form, identifier: form.identifier.trim() }]);
      } else {
        const { standards: _standards, kelo_mappings: _mappings, week_mappings: _weeks, ...core } = form;
        const { error } = await supabase.from("competencies").update({ ...core, identifier: core.identifier.trim() }).eq("id", item.id);
        if (error) throw new Error(error.message);
        await syncReferences(item.id);
      }
      await queryClient.invalidateQueries({ queryKey: ["competencies"] });
      if (item) await queryClient.invalidateQueries({ queryKey: ["competency-history", item.id] });
      toast.success(item ? "Competency updated" : "Competency added as a draft");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the competency");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? item.identifier : "Add competency"}</DialogTitle>
          <DialogDescription>All content remains subject to role-based review and source verification.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="core">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="core">Competency</TabsTrigger>
            <TabsTrigger value="brightsteps">BrightSteps 0–4</TabsTrigger>
            <TabsTrigger value="standards">Standards ({form.standards.length})</TabsTrigger>
            <TabsTrigger value="kelo">KELO ({form.kelo_mappings.length})</TabsTrigger>
            <TabsTrigger value="weeks">Revisit weeks ({form.week_mappings.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="core" className="space-y-5 pt-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Unique identifier"><Input disabled={!canEdit} required value={form.identifier} onChange={(event) => set("identifier", event.target.value)} /></Field>
              <Field label="Developmental level"><Select disabled={!canEdit} value={form.level_id} onValueChange={(value) => set("level_id", value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{levels.map((level) => <SelectItem key={level.id} value={level.id}>{level.name}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Learning domain"><Select disabled={!canEdit} value={String(form.domain_number)} onValueChange={(value) => set("domain_number", Number(value))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{domains.map((domain) => <SelectItem key={domain.number} value={String(domain.number)}>Domain {domain.number}{domain.name ? `: ${domain.name}` : ""}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Investigation"><Select disabled={!canEdit} value={String(form.investigation_number)} onValueChange={(value) => { const number = Number(value); const next = investigations.find((investigation) => investigation.number === number); setForm((current) => ({ ...current, investigation_number: number, week_number: next?.start_week ?? 1 })); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{investigations.map((investigation) => <SelectItem key={investigation.number} value={String(investigation.number)}>Investigation {investigation.number}{investigation.title ? `: ${investigation.title}` : ""}</SelectItem>)}</SelectContent></Select></Field>
              <Field label="Curriculum week"><Select disabled={!canEdit} value={String(form.week_number)} onValueChange={(value) => set("week_number", Number(value))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: (selectedInvestigation?.end_week ?? 3) - (selectedInvestigation?.start_week ?? 1) + 1 }, (_, index) => (selectedInvestigation?.start_week ?? 1) + index).map((week) => <SelectItem key={week} value={String(week)}>Week {week}</SelectItem>)}</SelectContent></Select></Field>
            </div>
            <Field label="Observable objective"><Textarea disabled={!canEdit} required rows={3} value={form.observable_objective} onChange={(event) => set("observable_objective", event.target.value)} /></Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="First vocabulary language"><Input disabled={!canEdit} required value={form.vocabulary_primary_label} onChange={(event) => set("vocabulary_primary_label", event.target.value)} /></Field>
              <Field label="First-language vocabulary"><Textarea disabled={!canEdit} required value={form.vocabulary_primary} onChange={(event) => set("vocabulary_primary", event.target.value)} /></Field>
              <Field label="Second vocabulary language"><Input disabled={!canEdit} required value={form.vocabulary_secondary_label} onChange={(event) => set("vocabulary_secondary_label", event.target.value)} /></Field>
              <Field label="Second-language vocabulary"><Textarea disabled={!canEdit} required value={form.vocabulary_secondary} onChange={(event) => set("vocabulary_secondary", event.target.value)} /></Field>
            </div>
            <Field label="Suggested activities"><Textarea disabled={!canEdit} required rows={4} value={form.suggested_activities} onChange={(event) => set("suggested_activities", event.target.value)} /></Field>
            <Field label="Differentiation"><Textarea disabled={!canEdit} required rows={4} value={form.differentiation} onChange={(event) => set("differentiation", event.target.value)} /></Field>
          </TabsContent>
          <TabsContent value="brightsteps" className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">Enter all five observable BrightSteps descriptors, from level 0 to level 4.</p>
            {BRIGHTSTEP_LEVELS.map((level) => {
              const key = BRIGHTSTEP_COLUMNS[level];
              return <Field key={key} label={brightstepLabel(level)}><Textarea disabled={!canEdit} required rows={3} value={form[key]} onChange={(event) => set(key, event.target.value)} /></Field>;
            })}
          </TabsContent>
          <TabsContent value="standards" className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">Add only authentic standards references. Verification requires a source URL and a reviewer or administrator.</p>
            {form.standards.map((standard, index) => (
              <div key={standard.id ?? index} className="space-y-3 rounded-xl border p-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Framework"><Input disabled={!canEdit} required value={standard.framework} onChange={(event) => updateStandard(index, { framework: event.target.value })} /></Field>
                  <Field label="Reference code"><Input disabled={!canEdit} required value={standard.reference_code} onChange={(event) => updateStandard(index, { reference_code: event.target.value })} /></Field>
                  <Field label="Source URL"><Input disabled={!canEdit} type="url" value={standard.source_url ?? ""} onChange={(event) => updateStandard(index, { source_url: event.target.value || null })} /></Field>
                  <Field label="Source verification"><Select disabled={!canVerify} value={standard.verification_status} onValueChange={(value: "unverified" | "verified") => updateStandard(index, { verification_status: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unverified">Unverified</SelectItem><SelectItem value="verified">Verified</SelectItem></SelectContent></Select></Field>
                </div>
                <Field label="Reference description"><Textarea disabled={!canEdit} value={standard.description ?? ""} onChange={(event) => updateStandard(index, { description: event.target.value || null })} /></Field>
                <Field label="Verification note"><Textarea disabled={!canEdit && !canVerify} value={standard.verification_note ?? ""} onChange={(event) => updateStandard(index, { verification_note: event.target.value || null })} /></Field>
                {canEdit && <Button type="button" variant="outline" size="sm" onClick={() => set("standards", form.standards.filter((_, position) => position !== index))}><Trash2 />Remove reference</Button>}
              </div>
            ))}
            {canEdit && <Button type="button" variant="outline" onClick={() => set("standards", [...form.standards, { framework: "", reference_code: "", description: null, source_url: null, verification_status: "unverified", verification_note: null }])}><Plus />Add standards reference</Button>}
          </TabsContent>
          <TabsContent value="kelo" className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">Mappings are records only; no KELO SkillRacer connection is active. Verified mappings require an authentic activity URL.</p>
            {form.kelo_mappings.map((mapping, index) => (
              <div key={mapping.id ?? index} className="space-y-3 rounded-xl border p-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Activity reference"><Input disabled={!canEdit} required value={mapping.activity_reference} onChange={(event) => updateKelo(index, { activity_reference: event.target.value })} /></Field>
                  <Field label="Activity title"><Input disabled={!canEdit} value={mapping.activity_title ?? ""} onChange={(event) => updateKelo(index, { activity_title: event.target.value || null })} /></Field>
                  <Field label="Activity URL"><Input disabled={!canEdit} type="url" value={mapping.activity_url ?? ""} onChange={(event) => updateKelo(index, { activity_url: event.target.value || null })} /></Field>
                  <Field label="Mapping verification"><Select disabled={!canVerify} value={mapping.verification_status} onValueChange={(value: "unverified" | "verified") => updateKelo(index, { verification_status: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="unverified">Unverified</SelectItem><SelectItem value="verified">Verified</SelectItem></SelectContent></Select></Field>
                </div>
                <Field label="Mapping notes"><Textarea disabled={!canEdit && !canVerify} value={mapping.notes ?? ""} onChange={(event) => updateKelo(index, { notes: event.target.value || null })} /></Field>
                {canEdit && <Button type="button" variant="outline" size="sm" onClick={() => set("kelo_mappings", form.kelo_mappings.filter((_, position) => position !== index))}><Trash2 />Remove mapping</Button>}
              </div>
            ))}
            {canEdit && <Button type="button" variant="outline" onClick={() => set("kelo_mappings", [...form.kelo_mappings, { activity_reference: "", activity_title: null, activity_url: null, verification_status: "unverified", notes: null }])}><Plus />Add KELO mapping</Button>}
          </TabsContent>
          <TabsContent value="weeks" className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">Week {form.week_number} is this competency's main week. Add other weeks where it is revisited, reinforced or assessed; the competency is not copied.</p>
            {form.week_mappings.map((mapping, index) => (
              <div key={mapping.id ?? `new-${index}`} className="grid gap-3 rounded-xl border p-4 md:grid-cols-[8rem_10rem_1fr_auto] md:items-end">
                <Field label="Week"><Select disabled={!canEdit} value={String(mapping.week_number)} onValueChange={(value) => updateWeekMapping(index, { week_number: Number(value) })}><SelectTrigger aria-label={`Revisit week ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: 36 }, (_, k) => k + 1).filter((week) => week !== form.week_number).map((week) => <SelectItem key={week} value={String(week)}>Week {week}</SelectItem>)}</SelectContent></Select></Field>
                <Field label="Purpose"><Select disabled={!canEdit} value={mapping.mapping_type} onValueChange={(value) => updateWeekMapping(index, { mapping_type: toMappingType(value) })}><SelectTrigger aria-label={`Purpose ${index + 1}`}><SelectValue /></SelectTrigger><SelectContent>{MAPPING_TYPES.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}</SelectContent></Select></Field>
                <Field label="Note"><Input disabled={!canEdit} value={mapping.note ?? ""} onChange={(event) => updateWeekMapping(index, { note: event.target.value || null })} /></Field>
                {canEdit && <Button type="button" variant="outline" size="sm" aria-label={`Remove revisit week ${mapping.week_number}`} onClick={() => set("week_mappings", form.week_mappings.filter((_, position) => position !== index))}><Trash2 /></Button>}
                <p className="text-xs text-muted-foreground md:col-span-4">Investigation {investigationOf(mapping.week_number)}</p>
              </div>
            ))}
            {canEdit && <Button type="button" variant="outline" onClick={() => { const used = new Set([form.week_number, ...form.week_mappings.map((m) => m.week_number)]); const next = Array.from({ length: 36 }, (_, k) => k + 1).find((week) => !used.has(week)) ?? 1; set("week_mappings", [...form.week_mappings, { week_number: next, mapping_type: "revisit", note: null }]); }}><Plus />Add revisit week</Button>}
          </TabsContent>
        </Tabs>
        {(canEdit || (item && canVerify)) && <div className="flex justify-end border-t pt-4"><Button disabled={busy} onClick={save}>{busy ? "Saving…" : item ? "Save changes" : "Add as draft"}</Button></div>}
      </DialogContent>
    </Dialog>
  );
}
