import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { contentQuery, myAccessQuery, structureQuery, type AppRole, type ContentItem } from "@/lib/curriculum";
import {
  allowedCompetencyTransitions,
  competenciesQuery,
  competencyStatusLabel,
  type Competency,
  type CompetencyStatus,
} from "@/lib/competencies";
import { canReview, kindDef, languageLabel, parseBody } from "@/lib/content";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { ContentStatusControl, StatusBadge } from "@/components/studio/ContentWorkflow";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [{ title: "Editorial review — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(contentQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: ReviewPage,
  errorComponent: () => <p className="p-8">The review queue didn't load.</p>,
});

function CompetencyStatusControl({ item, roles }: { item: Competency; roles: AppRole[] }) {
  const qc = useQueryClient();
  const transitions = allowedCompetencyTransitions(item.status, roles);
  async function change(target: CompetencyStatus) {
    const note = target === "changes_requested" ? window.prompt("Revision note for the editor:") : null;
    if (target === "changes_requested" && !note?.trim()) return;
    const { error } = await supabase.from("competencies").update({ status: target, review_note: note }).eq("id", item.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${item.identifier} moved to ${competencyStatusLabel(target)}`);
    await qc.invalidateQueries({ queryKey: ["competencies"] });
  }
  if (!transitions.length) return null;
  return (
    <Select value={item.status} onValueChange={(v: CompetencyStatus) => void change(v)}>
      <SelectTrigger className="mt-2 w-44" aria-label={`Change status for ${item.identifier}`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={item.status} disabled>{competencyStatusLabel(item.status)}</SelectItem>
        {transitions.map((t) => <SelectItem key={t} value={t}>{competencyStatusLabel(t)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function ContentRow({ item, roles, levelName }: { item: ContentItem; roles: AppRole[]; levelName: string }) {
  const env = parseBody(item.body);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3">
      <div>
        <p className="font-semibold">{item.title}</p>
        <p className="text-xs text-muted-foreground">{kindDef(item.content_type).label} · {levelName} · Week {item.week_number} · {languageLabel(env.lang)}</p>
        {item.review_note && item.status === "changes_requested" && <p className="mt-1 text-xs text-destructive">Reviewer: {item.review_note}</p>}
      </div>
      <div className="text-right"><StatusBadge status={item.status} /><ContentStatusControl item={item} roles={roles} /></div>
    </div>
  );
}

function ReviewPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const levelName = (id: string) => s.levels.find((l) => l.id === id)?.name ?? "";
  const reviewer = canReview(me.roles);
  const contentQueue = items.filter((i) => i.status === "in_review");
  const contentChanges = items.filter((i) => i.status === "changes_requested");
  const compQueue = competencies.filter((c) => c.status === "in_review");
  const compChanges = competencies.filter((c) => c.status === "changes_requested");

  return (
    <StudioLayout title="Editorial review">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">Approval workflow</p>
        <h1 className="mt-1 text-3xl font-bold">Review queue</h1>
        <p className="mt-2 text-muted-foreground">
          Editors send drafts for review; reviewers approve or request changes; administrators publish and archive.
          {reviewer ? "" : " You can see the queue; only reviewers and administrators can approve."}
        </p>
      </section>
      <div className="grid gap-4 md:grid-cols-4">
        {[["Content awaiting review", contentQueue.length], ["Content needing changes", contentChanges.length], ["Competencies awaiting review", compQueue.length], ["Competencies needing changes", compChanges.length]].map(([label, n]) => (
          <div key={String(label)} className="rounded-2xl border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="font-display text-3xl font-bold text-primary">{n}</p></div>
        ))}
      </div>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 className="text-xl font-semibold">Lesson plans, activities and resources</h2>
        {[...contentQueue, ...contentChanges].map((i) => <ContentRow key={i.id} item={i} roles={me.roles} levelName={levelName(i.level_id)} />)}
        {contentQueue.length + contentChanges.length === 0 && <p className="text-sm text-muted-foreground">Nothing is waiting for review.</p>}
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Competencies</h2><Link to="/competencies" className="text-sm text-secondary hover:underline">Open competency management</Link></div>
        {[...compQueue, ...compChanges].map((c) => (
          <div key={c.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3">
            <div><p className="font-semibold">{c.identifier}</p><p className="line-clamp-2 text-xs text-muted-foreground">{c.observable_objective}</p><p className="text-xs">{levelName(c.level_id)} · Week {c.week_number}</p>{c.review_note && c.status === "changes_requested" && <p className="mt-1 text-xs text-destructive">Reviewer: {c.review_note}</p>}</div>
            <div className="text-right"><Badge variant="outline">{competencyStatusLabel(c.status)}</Badge><CompetencyStatusControl item={c} roles={me.roles} /></div>
          </div>
        ))}
        {compQueue.length + compChanges.length === 0 && <p className="text-sm text-muted-foreground">No competencies are waiting for review.</p>}
      </section>
    </StudioLayout>
  );
}
