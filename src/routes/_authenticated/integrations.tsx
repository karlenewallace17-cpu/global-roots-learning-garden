import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { integrationsQuery, myAccessQuery } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import { isAdmin } from "@/lib/content";
import type { Tables } from "@/integrations/supabase/types";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Target = Tables<"integration_targets">;

const INTEGRATION_STATUSES = [
  { value: "not_connected", label: "Not connected" },
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In progress" },
  { value: "connected", label: "Connected" },
  { value: "paused", label: "Paused" },
];

/** Integrations the studio manages first; other targets follow. */
const PRIORITY = ["kelo skill racer", "learnjamaica"];
function rank(t: Target): number {
  const i = PRIORITY.indexOf(t.name.toLowerCase());
  return i === -1 ? PRIORITY.length : i;
}

export const Route = createFileRoute("/_authenticated/integrations")({
  head: () => ({ meta: [{ title: "Integrations — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(integrationsQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: IntegrationsPage,
  errorComponent: () => <p className="p-8">Integrations didn't load.</p>,
});

function validWebsite(v: string): boolean {
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function TargetCard({ target, editable, extra }: { target: Target; editable: boolean; extra?: string }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState(target.status);
  const [website, setWebsite] = useState(target.website ?? "");
  const [notes, setNotes] = useState(target.notes ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = status !== target.status || website !== (target.website ?? "") || notes !== (target.notes ?? "");
  const label = INTEGRATION_STATUSES.find((s) => s.value === target.status)?.label ?? target.status;

  async function save() {
    if (!validWebsite(website.trim())) {
      toast.error("Website must start with http:// or https://");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("integration_targets").update({ status, website: website.trim() || null, notes: notes.trim() || null }).eq("id", target.id);
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`${target.name} saved`);
      await qc.invalidateQueries({ queryKey: ["integrations"] });
    }
  }

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">{target.name}</h2>
          {target.website && <a href={target.website} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-xs text-secondary hover:underline"><ExternalLink className="h-3 w-3" />{target.website}</a>}
          {extra && <p className="mt-1 text-sm text-muted-foreground">{extra}</p>}
        </div>
        <Badge variant={target.status === "connected" ? "default" : "outline"}>{label}</Badge>
      </div>
      {editable && (
        <div className="space-y-2">
          <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label={`${target.name} status`}><SelectValue /></SelectTrigger><SelectContent>{INTEGRATION_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent></Select>
          <Input aria-label={`${target.name} website`} type="url" placeholder="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <Textarea aria-label={`${target.name} notes`} rows={3} placeholder="Integration notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end"><Button size="sm" disabled={!dirty || busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</Button></div>
        </div>
      )}
      {!editable && target.notes && <p className="whitespace-pre-wrap text-sm">{target.notes}</p>}
    </div>
  );
}

function IntegrationsPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: targets } = useSuspenseQuery(integrationsQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const admin = isAdmin(me.roles);
  const ordered = targets.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const mappings = competencies.flatMap((c) => c.competency_kelo_mappings);
  const verified = mappings.filter((m) => m.verification_status === "verified").length;
  const mapped = competencies.filter((c) => c.competency_kelo_mappings.length > 0).length;

  return (
    <StudioLayout title="Integration management">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">Partners</p>
        <h1 className="mt-1 text-3xl font-bold">KELO SkillRacer, LearnJamaica and other integrations</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">Track the status of each partner connection. No live data is exchanged from here; KELO activity links are recorded on each competency and verified by reviewers.{admin ? "" : " Only administrators can change integration settings."}</p>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        {ordered.map((t) => (
          <TargetCard
            key={t.id}
            target={t}
            editable={admin}
            {...(t.name.toLowerCase() === "kelo skill racer" ? { extra: `${mapped} competencies mapped · ${mappings.length} activity links · ${verified} verified` } : {})}
          />
        ))}
      </div>
    </StudioLayout>
  );
}
