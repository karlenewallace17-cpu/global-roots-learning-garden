import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { myAccessQuery, structureQuery, type Domain, type Investigation } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import { isAdmin } from "@/lib/content";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/structure")({
  head: () => ({ meta: [{ title: "Curriculum structure — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: StructurePage,
  errorComponent: () => <p className="p-8">The curriculum structure didn't load.</p>,
});

type Row = { key: number; label: string; name: string | null; description: string | null; detail: string };

function EditableRow({ row, editable, onSave }: { row: Row; editable: boolean; onSave: (name: string | null, description: string | null) => Promise<boolean> }) {
  const [name, setName] = useState(row.name ?? "");
  const [description, setDescription] = useState(row.description ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = name !== (row.name ?? "") || description !== (row.description ?? "");
  return (
    <div className="grid gap-2 rounded-xl border p-3 md:grid-cols-[10rem_1fr_2fr_auto] md:items-start">
      <div><p className="font-semibold">{row.label}</p><p className="text-xs text-muted-foreground">{row.detail}</p></div>
      <Input aria-label={`${row.label} name`} disabled={!editable} placeholder="Name not set" value={name} onChange={(e) => setName(e.target.value)} />
      <Textarea aria-label={`${row.label} description`} disabled={!editable} rows={2} placeholder="Description not set" value={description} onChange={(e) => setDescription(e.target.value)} />
      {editable && (
        <Button size="sm" disabled={!dirty || busy} onClick={async () => { setBusy(true); await onSave(name.trim() || null, description.trim() || null); setBusy(false); }}>
          {busy ? "Saving…" : "Save"}
        </Button>
      )}
    </div>
  );
}

function StructurePage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const qc = useQueryClient();
  const admin = isAdmin(me.roles);

  async function done(error: { message: string } | null): Promise<boolean> {
    if (error) {
      toast.error(error.message);
      return false;
    }
    toast.success("Saved");
    await qc.invalidateQueries({ queryKey: ["structure"] });
    return true;
  }
  const saveDomain = async (d: Domain, name: string | null, description: string | null) =>
    done((await supabase.from("learning_domains").update({ name, description }).eq("number", d.number)).error);
  const saveInvestigation = async (i: Investigation, title: string | null, description: string | null) =>
    done((await supabase.from("investigations").update({ title, description }).eq("number", i.number)).error);

  return (
    <StudioLayout title="Curriculum structure">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">Ages 3–6</p>
        <h1 className="mt-1 text-3xl font-bold">Levels, domains and investigations</h1>
        <p className="mt-2 text-muted-foreground">{admin ? "Administrators can name and describe domains and investigations." : "Only administrators can change the curriculum structure."}</p>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {s.levels.map((l) => {
          const n = competencies.filter((c) => c.level_id === l.id).length;
          return (
            <div key={l.id} className="rounded-2xl border bg-card p-5">
              <h2 className="text-xl font-semibold">{l.name}</h2>
              <p className="text-sm text-muted-foreground">Ages {l.age_range} · code {l.code}</p>
              <p className="mt-2 text-sm">{n} of {l.expected_competency_count} learning objectives recorded</p>
            </div>
          );
        })}
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="text-xl font-semibold">20 learning domains</h2>
        {s.domains.map((d) => (
          <EditableRow
            key={d.number}
            row={{ key: d.number, label: `Domain ${d.number}`, name: d.name, description: d.description, detail: `${competencies.filter((c) => c.domain_number === d.number).length} competencies` }}
            editable={admin}
            onSave={(name, description) => saveDomain(d, name, description)}
          />
        ))}
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="text-xl font-semibold">12 investigations</h2>
        {s.investigations.map((i) => (
          <EditableRow
            key={i.number}
            row={{ key: i.number, label: `Investigation ${i.number}`, name: i.title, description: i.description, detail: `Term ${i.term_number} · weeks ${i.start_week}–${i.end_week}` }}
            editable={admin}
            onSave={(title, description) => saveInvestigation(i, title, description)}
          />
        ))}
      </section>
    </StudioLayout>
  );
}
