import { useMemo, useState } from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ExternalLink, History, Languages, Plus, Search } from "lucide-react";
import { contentQuery, myAccessQuery, structureQuery, STATUSES, type ContentItem } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import {
  DAY_LABELS,
  KIND_GROUPS,
  LANGUAGES,
  canEditContent,
  kindDef,
  kindsInGroup,
  languageLabel,
  parseBody,
  type KindGroup,
} from "@/lib/content";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { ContentForm, type ContentDefaults } from "@/components/studio/ContentForm";
import { ContentHistoryDialog, ContentStatusControl, StatusBadge } from "@/components/studio/ContentWorkflow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const GROUPS: KindGroup[] = ["plans", "activities", "stories", "library", "other"];

export const Route = createFileRoute("/_authenticated/content")({
  validateSearch: (search: Record<string, unknown>): { group: KindGroup } => {
    const g = GROUPS.find((x) => x === search["group"]);
    return { group: g ?? "plans" };
  },
  head: () => ({ meta: [{ title: "Curriculum content — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(contentQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: ContentPage,
  errorComponent: () => <p className="p-8">The content library didn't load.</p>,
});

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent><SelectItem value="all">All {label.toLowerCase()}</SelectItem>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

interface Editing {
  item: ContentItem | null;
  defaults: ContentDefaults;
}

function ContentPage() {
  const search = useSearch({ strict: false });
  const group: KindGroup = GROUPS.find((g) => g === search.group) ?? "plans";
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [level, setLevel] = useState("all");
  const [week, setWeek] = useState("all");
  const [lang, setLang] = useState("all");
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [historyItem, setHistoryItem] = useState<ContentItem | null>(null);
  const canEdit = canEditContent(me.roles);
  const kinds = kindsInGroup(group);
  const groupLabel = KIND_GROUPS.find((g) => g.value === group)?.label ?? "Content";
  const firstLevel = s.levels[0]?.id ?? "";

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => kindDef(i.content_type).group === group)
      .map((i) => ({ item: i, env: parseBody(i.body) }))
      .filter(({ item, env }) =>
        (kind === "all" || item.content_type === kind)
        && (level === "all" || item.level_id === level)
        && (week === "all" || item.week_number === Number(week))
        && (lang === "all" || env.lang === lang)
        && (status === "all" || item.status === status)
        && (!q || `${item.title} ${item.summary ?? ""} ${Object.values(env.fields).join(" ")} ${env.competencies.join(" ")}`.toLowerCase().includes(q)));
  }, [items, group, kind, level, week, lang, status, query]);

  function translate(item: ContentItem) {
    const env = parseBody(item.body);
    setEditing({
      item: null,
      defaults: {
        content_type: item.content_type,
        level_id: item.level_id,
        week_number: item.week_number,
        domain_number: item.domain_number,
        lang: env.lang === "en" ? "es" : "en",
        day: env.day,
        translation_of: item.id,
        competencies: env.competencies,
      },
    });
  }

  return (
    <StudioLayout title={groupLabel}>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-secondary">Curriculum Publishing Studio</p>
          <h1 className="mt-1 text-3xl font-bold">{groupLabel}</h1>
          <p className="mt-2 text-muted-foreground">{kinds.map((k) => k.label).join(" · ")} in English and Spanish.</p>
        </div>
        {canEdit && kinds[0] && firstLevel && (
          <Button onClick={() => setEditing({ item: null, defaults: { content_type: kinds[0]?.value ?? "lesson", level_id: firstLevel, week_number: 1 } })}><Plus />Add {kinds.length === 1 ? kinds[0]?.label : "item"}</Button>
        )}
      </section>
      <section className="space-y-4 rounded-2xl border bg-card p-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-7">
          <div className="relative md:col-span-2"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search content" placeholder="Search titles, text or competencies" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <Filter label="Types" value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k.value, label: k.label }))} />
          <Filter label="Levels" value={level} onChange={setLevel} options={s.levels.map((l) => ({ value: l.id, label: l.name }))} />
          <Filter label="Weeks" value={week} onChange={setWeek} options={Array.from({ length: 36 }, (_, k) => ({ value: String(k + 1), label: `Week ${k + 1}` }))} />
          <Filter label="Languages" value={lang} onChange={setLang} options={LANGUAGES} />
          <Filter label="Statuses" value={status} onChange={setStatus} options={STATUSES} />
        </div>
        <p className="text-sm text-muted-foreground">{rows.length} matching items</p>
        <Table>
          <TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Placement</TableHead><TableHead>Language</TableHead><TableHead>Workflow</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map(({ item, env }) => {
              const lvl = s.levels.find((l) => l.id === item.level_id);
              const url = env.fields["url"];
              const hasTwin = items.some((o) => o.id !== item.id && parseBody(o.body).translation_of === item.id) || Boolean(env.translation_of);
              return (
                <TableRow key={item.id}>
                  <TableCell className="max-w-md">
                    <button className="text-left font-bold text-secondary hover:underline" onClick={() => setEditing({ item, defaults: { content_type: item.content_type, level_id: item.level_id, week_number: item.week_number } })}>{item.title}</button>
                    <p className="text-xs text-muted-foreground">{kindDef(item.content_type).label}{env.day ? ` · ${DAY_LABELS[env.day - 1]}` : ""}{env.competencies.length ? ` · ${env.competencies.length} competencies` : ""}</p>
                    {item.summary && <p className="mt-1 line-clamp-2 text-xs">{item.summary}</p>}
                    {url && <a href={url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex items-center gap-1 text-xs text-secondary hover:underline"><ExternalLink className="h-3 w-3" />Open resource</a>}
                    {item.status === "changes_requested" && item.review_note && <p className="mt-1 text-xs text-destructive">Reviewer: {item.review_note}</p>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{lvl?.name}<br />Week {item.week_number}{item.investigation_number ? ` · Inv. ${item.investigation_number}` : ""}{item.domain_number ? <><br />Domain {item.domain_number}</> : null}</TableCell>
                  <TableCell className="text-xs">{languageLabel(env.lang)}</TableCell>
                  <TableCell><StatusBadge status={item.status} /><ContentStatusControl item={item} roles={me.roles} /></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {canEdit && !hasTwin && <Button variant="ghost" size="sm" onClick={() => translate(item)}><Languages />{env.lang === "en" ? "Spanish version" : "English version"}</Button>}
                      <Button variant="ghost" size="icon" aria-label={`History for ${item.title}`} onClick={() => setHistoryItem(item)}><History /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!rows.length && <div className="py-12 text-center"><h2 className="text-xl font-semibold">Nothing here yet</h2><p className="mt-2 text-sm text-muted-foreground">{canEdit ? "Add an item or use Import / export to bring in authored content." : "Editors haven't added content of this kind yet."}</p></div>}
      </section>
      {editing && (
        <ContentForm
          key={editing.item?.id ?? `new-${editing.defaults.translation_of ?? ""}`}
          open
          onOpenChange={(o) => { if (!o) setEditing(null); }}
          item={editing.item}
          defaults={editing.defaults}
          group={group}
          levels={s.levels}
          investigations={s.investigations}
          domains={s.domains}
          competencies={competencies}
          items={items}
          roles={me.roles}
        />
      )}
      {historyItem && <ContentHistoryDialog item={historyItem} onClose={() => setHistoryItem(null)} />}
    </StudioLayout>
  );
}
