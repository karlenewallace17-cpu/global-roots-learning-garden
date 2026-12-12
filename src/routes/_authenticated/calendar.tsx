import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { contentQuery, myAccessQuery, structureQuery, type ContentItem, type Investigation } from "@/lib/curriculum";
import { competenciesQuery, mappingTypeLabel } from "@/lib/competencies";
import { DAYS, DAY_LABELS, LANGUAGES, canEditContent, itemsAt, kindDef, parseBody, type Lang } from "@/lib/content";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { ContentForm, type ContentDefaults } from "@/components/studio/ContentForm";
import { StatusBadge } from "@/components/studio/ContentWorkflow";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({ meta: [{ title: "36-week calendar — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(contentQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: CalendarPage,
  errorComponent: () => <p className="p-8">The calendar didn't load.</p>,
});

interface Editing {
  item: ContentItem | null;
  defaults: ContentDefaults;
}

function dailyOf(week: ContentItem[], day: number): ContentItem | undefined {
  return week.find((i) => i.content_type === "daily_plan" && parseBody(i.body).day === day);
}

function WeekCell({ week, items, competencyCount, revisitCount, onOpen }: { week: number; items: ContentItem[]; competencyCount: number; revisitCount: number; onOpen: () => void }) {
  const weekly = items.find((i) => i.content_type === "weekly_plan");
  const days = DAYS.filter((d) => dailyOf(items, d)).length;
  const others = items.filter((i) => i.content_type !== "weekly_plan" && i.content_type !== "daily_plan").length;
  const done = weekly?.status === "approved";
  return (
    <button onClick={onOpen} aria-label={`Open week ${week}`} className={`rounded-xl border p-2 text-left text-xs transition hover:border-primary ${done ? "bg-primary/10" : "bg-card"}`}>
      <p className="font-display text-base font-bold">Week {week}</p>
      <p>{weekly ? `Weekly plan: ${weekly.status.replace("_", " ")}` : "No weekly plan"}</p>
      <p>{days}/5 daily plans</p>
      <p className="text-muted-foreground">{competencyCount} competencies{revisitCount ? ` + ${revisitCount} revisited` : ""} · {others} activities & resources</p>
    </button>
  );
}

function CalendarPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const [levelId, setLevelId] = useState(s.levels[0]?.id ?? "");
  const [lang, setLang] = useState<Lang>("en");
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const canEdit = canEditContent(me.roles);
  const level = s.levels.find((l) => l.id === levelId);
  const terms = [1, 2, 3];
  const weekItems = (w: number) => itemsAt(items, { level_id: levelId, week_number: w, lang });
  const weekComps = (w: number) => competencies.filter((c) => c.level_id === levelId && c.week_number === w);
  const weekRevisits = (w: number) => competencies.flatMap((c) =>
    c.level_id === levelId ? c.competency_week_mappings.filter((m) => m.week_number === w).map((m) => ({ c, m })) : []);
  const open = openWeek === null ? [] : weekItems(openWeek);

  function edit(item: ContentItem | null, content_type: string, day: number | null = null) {
    if (openWeek === null) return;
    setEditing({ item, defaults: { content_type, level_id: levelId, week_number: openWeek, lang, day } });
  }

  return (
    <StudioLayout title="36-week curriculum calendar">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-secondary">3 terms · 36 weeks · 12 investigations</p>
          <h1 className="mt-1 text-3xl font-bold">{level?.name ?? "Calendar"} {level ? `(ages ${level.age_range})` : ""}</h1>
        </div>
        <div className="flex gap-2">
          <Select value={levelId} onValueChange={setLevelId}><SelectTrigger className="w-56" aria-label="Level"><SelectValue /></SelectTrigger><SelectContent>{s.levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name} ({l.age_range})</SelectItem>)}</SelectContent></Select>
          <Select value={lang} onValueChange={(v) => setLang(v === "es" ? "es" : "en")}><SelectTrigger className="w-36" aria-label="Language"><SelectValue /></SelectTrigger><SelectContent>{LANGUAGES.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent></Select>
        </div>
      </section>
      {terms.map((t) => (
        <section key={t} className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 className="text-xl font-semibold">Term {t}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {s.investigations.filter((inv) => inv.term_number === t).map((inv: Investigation) => (
              <div key={inv.number} className="space-y-2 rounded-xl bg-muted/50 p-3">
                <p className="text-sm font-semibold">Investigation {inv.number}{inv.title ? `: ${inv.title}` : ""}</p>
                <div className="grid gap-2">
                  {Array.from({ length: inv.end_week - inv.start_week + 1 }, (_, k) => inv.start_week + k).map((w) => (
                    <WeekCell key={w} week={w} items={weekItems(w)} competencyCount={weekComps(w).length} revisitCount={weekRevisits(w).length} onOpen={() => setOpenWeek(w)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <Sheet open={openWeek !== null} onOpenChange={(o) => { if (!o) setOpenWeek(null); }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Week {openWeek} · {level?.name}</SheetTitle>
            <SheetDescription>{LANGUAGES.find((l) => l.value === lang)?.label} lesson plans, activities and resources.</SheetDescription>
          </SheetHeader>
          {openWeek !== null && (
            <div className="mt-4 space-y-5 text-sm">
              <PlanSlot label="Weekly lesson plan" item={open.find((i) => i.content_type === "weekly_plan")} canEdit={canEdit} onEdit={(item) => edit(item, "weekly_plan")} />
              <div className="space-y-2">
                <h3 className="font-semibold">Daily lesson plans</h3>
                {DAYS.map((d) => <PlanSlot key={d} label={DAY_LABELS[d - 1] ?? `Day ${d}`} item={dailyOf(open, d)} canEdit={canEdit} onEdit={(item) => edit(item, "daily_plan", d)} />)}
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold">Activities and resources</h3>
                {open.filter((i) => i.content_type !== "weekly_plan" && i.content_type !== "daily_plan").map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-2 rounded-lg border p-2">
                    <span>{i.title} <span className="text-xs text-muted-foreground">({kindDef(i.content_type).label})</span></span>
                    <span className="flex items-center gap-1"><StatusBadge status={i.status} /><Button variant="ghost" size="icon" aria-label={`Edit ${i.title}`} onClick={() => edit(i, i.content_type)}><Pencil /></Button></span>
                  </div>
                ))}
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    {["stem_activity", "robotics_activity", "ai_activity", "resource"].map((k) => <Button key={k} size="sm" variant="outline" onClick={() => edit(null, k)}><Plus />{kindDef(k).label}</Button>)}
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold">Competencies this week ({weekComps(openWeek).length})</h3>
                {weekComps(openWeek).map((c) => <p key={c.id} className="text-xs"><strong>{c.identifier}</strong> — {c.observable_objective}</p>)}
                {weekRevisits(openWeek).map(({ c, m }) => <p key={m.id} className="text-xs"><strong>{c.identifier}</strong> <span className="text-muted-foreground">({mappingTypeLabel(m.mapping_type)} from week {c.week_number}{m.note ? `: ${m.note}` : ""})</span> — {c.observable_objective}</p>)}
                <Link to="/competencies" className="text-xs text-secondary hover:underline">Open competency management</Link>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
      {editing && (
        <ContentForm
          key={editing.item?.id ?? `new-${editing.defaults.content_type}-${editing.defaults.day ?? ""}`}
          open
          onOpenChange={(o) => { if (!o) setEditing(null); }}
          item={editing.item}
          defaults={editing.defaults}
          levels={s.levels}
          investigations={s.investigations}
          domains={s.domains}
          competencies={competencies}
          items={items}
          roles={me.roles}
        />
      )}
    </StudioLayout>
  );
}

function PlanSlot({ label, item, canEdit, onEdit }: { label: string; item: ContentItem | undefined; canEdit: boolean; onEdit: (item: ContentItem | null) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border p-2">
      <span><span className="font-semibold">{label}</span>{item ? <> · {item.title}</> : <span className="text-muted-foreground"> · not written</span>}</span>
      <span className="flex items-center gap-1">
        {item && <StatusBadge status={item.status} />}
        {item
          ? <Button size="sm" variant="ghost" onClick={() => onEdit(item)}>{canEdit ? "Edit" : "View"}</Button>
          : canEdit && <Button size="sm" variant="outline" onClick={() => onEdit(null)}><Plus />Write</Button>}
      </span>
    </div>
  );
}
