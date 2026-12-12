import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Download, FileUp, History, Plus, Search } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { myAccessQuery, structureQuery } from "@/lib/curriculum";
import {
  COMPETENCY_STATUSES,
  allowedCompetencyTransitions,
  canEditCompetencies,
  competenciesQuery,
  competencyHistoryQuery,
  competencyStatusLabel,
  type Competency,
  type CompetencyStatus,
} from "@/lib/competencies";
import { COMPETENCY_EXPORT_FIELDS, toCompetencyCsvRows, toCompetencyExportData } from "@/lib/competency-transfer";
import { Logo } from "@/components/Logo";
import { CompetencyForm } from "@/components/competencies/CompetencyForm";
import { CompetencyImport } from "@/components/competencies/CompetencyImport";
import { StudioNav } from "@/components/studio/StudioLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/competencies")({
  head: () => ({
    meta: [
      { title: "Competency management — Global Roots Curriculum" },
      { name: "description", content: "Search, review, import and export Global Roots competencies and BrightSteps." },
      { property: "og:title", content: "Competency management — Global Roots Curriculum" },
      { property: "og:description", content: "Authoritative competency and assessment management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
    ]);
  },
  component: CompetenciesPage,
  errorComponent: () => <p className="p-8">The competency dashboard didn't load.</p>,
});

function download(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function HistoryDialog({ item, onClose }: { item: Competency; onClose: () => void }) {
  const { data: history = [], isLoading } = useQuery(competencyHistoryQuery(item.id));
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Workflow history</DialogTitle><DialogDescription>{item.identifier}</DialogDescription></DialogHeader>
        {isLoading ? <p className="text-sm text-muted-foreground">Loading history…</p> : (
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {history.map((entry) => (
              <div key={entry.id} className="rounded-xl border p-3 text-sm">
                <p className="font-semibold">{entry.from_status ? `${competencyStatusLabel(entry.from_status)} → ` : ""}{competencyStatusLabel(entry.to_status)}</p>
                <p className="text-xs text-muted-foreground">{new Date(entry.created_at).toLocaleString()}</p>
                {entry.note && <p className="mt-2">{entry.note}</p>}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent><SelectItem value="all">All {label.toLowerCase()}</SelectItem>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function CompetenciesPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: structure } = useSuspenseQuery(structureQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("all");
  const [domain, setDomain] = useState("all");
  const [investigation, setInvestigation] = useState("all");
  const [week, setWeek] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selected, setSelected] = useState<Competency | null>(null);
  const [historyItem, setHistoryItem] = useState<Competency | null>(null);
  const roles = me.roles;
  const canEdit = canEditCompetencies(roles);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return competencies.filter((item) => {
      const haystack = `${item.identifier} ${item.observable_objective} ${item.vocabulary_primary} ${item.vocabulary_secondary} ${item.suggested_activities}`.toLowerCase();
      return (!query || haystack.includes(query))
        && (level === "all" || item.level_id === level)
        && (domain === "all" || item.domain_number === Number(domain))
        && (investigation === "all" || item.investigation_number === Number(investigation))
        && (week === "all" || item.week_number === Number(week))
        && (status === "all" || item.status === status);
    });
  }, [competencies, search, level, domain, investigation, week, status]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 50));
  const visiblePage = Math.min(page, pageCount);
  const visible = filtered.slice((visiblePage - 1) * 50, visiblePage * 50);

  function changeFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
  }

  function openForm(item: Competency | null) {
    setSelected(item);
    setFormOpen(true);
  }

  async function changeStatus(item: Competency, target: CompetencyStatus) {
    const note = target === "changes_requested" ? window.prompt("Revision note for the editor:") : null;
    if (target === "changes_requested" && note === null) return;
    const { error } = await supabase.from("competencies").update({ status: target, review_note: note }).eq("id", item.id);
    if (error) toast.error(error.message);
    else {
      toast.success(`${item.identifier} moved to ${competencyStatusLabel(target)}`);
      await queryClient.invalidateQueries({ queryKey: ["competencies"] });
      await queryClient.invalidateQueries({ queryKey: ["competency-history", item.id] });
    }
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (!roles.length) return <div className="min-h-screen bg-background p-8"><p>Your account is waiting for an administrator to grant access.</p><Button asChild className="mt-4"><Link to="/dashboard">Back to dashboard</Link></Button></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-5 py-4">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><Logo /><span className="font-display text-lg font-semibold">Competency management</span></div>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/dashboard">Production dashboard</Link></Button>
            <span className="hidden text-sm text-muted-foreground md:inline">{me.profile?.display_name ?? me.email}</span>
            <Button variant="outline" size="sm" onClick={signOut}>Sign out</Button>
          </div>
        </div>
      </header>
      <StudioNav roles={roles} />
      <main className="mx-auto max-w-[1400px] space-y-6 p-5 md:p-8">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-bold uppercase tracking-wider text-secondary">One authoritative database</p><h1 className="mt-1 text-3xl font-bold">Global Roots competencies</h1><p className="mt-2 text-muted-foreground">550 original competency slots across three levels. No records are preloaded or invented.</p></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={!filtered.length} onClick={() => download(Papa.unparse({ fields: [...COMPETENCY_EXPORT_FIELDS], data: toCompetencyCsvRows(filtered, structure.levels) }), "global-roots-competencies.csv", "text/csv")}><Download />Export CSV</Button>
            <Button variant="outline" disabled={!filtered.length} onClick={() => download(JSON.stringify({ competencies: toCompetencyExportData(filtered, structure.levels) }, null, 2), "global-roots-competencies.json", "application/json")}><Download />Export JSON</Button>
            {canEdit && <Button variant="outline" onClick={() => setImportOpen(true)}><FileUp />Import</Button>}
            {canEdit && <Button onClick={() => openForm(null)}><Plus />Add competency</Button>}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {structure.levels.map((item) => {
            const count = competencies.filter((competency) => competency.level_id === item.id).length;
            return <div key={item.id} className="rounded-2xl border bg-card p-5"><div className="flex items-baseline justify-between"><h2 className="text-xl font-semibold">{item.name}</h2><span className="font-display text-2xl font-bold text-primary">{count}/{item.expected_competency_count}</span></div><Progress className="mt-3" value={count / item.expected_competency_count * 100} /><p className="mt-2 text-sm text-muted-foreground">Ages {item.age_range} · {item.expected_competency_count - count} remaining</p></div>;
          })}
        </section>

        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
            <div className="relative md:col-span-2"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search competencies" placeholder="Search identifier, objective or vocabulary" value={search} onChange={(event) => changeFilter(setSearch, event.target.value)} /></div>
            <FilterSelect label="Levels" value={level} onChange={(value) => changeFilter(setLevel, value)} options={structure.levels.map((item) => ({ value: item.id, label: item.name }))} />
            <FilterSelect label="Domains" value={domain} onChange={(value) => changeFilter(setDomain, value)} options={structure.domains.map((item) => ({ value: String(item.number), label: `Domain ${item.number}${item.name ? `: ${item.name}` : ""}` }))} />
            <FilterSelect label="Investigations" value={investigation} onChange={(value) => changeFilter(setInvestigation, value)} options={structure.investigations.map((item) => ({ value: String(item.number), label: `Investigation ${item.number}` }))} />
            <FilterSelect label="Weeks" value={week} onChange={(value) => changeFilter(setWeek, value)} options={Array.from({ length: 36 }, (_, index) => ({ value: String(index + 1), label: `Week ${index + 1}` }))} />
            <FilterSelect label="Approval statuses" value={status} onChange={(value) => changeFilter(setStatus, value)} options={COMPETENCY_STATUSES.map((item) => ({ value: item.value, label: item.label }))} />
          </div>
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{filtered.length} matching competencies</span><span>Page {visiblePage} of {pageCount}</span></div>
          <Table>
            <TableHeader><TableRow><TableHead>Competency</TableHead><TableHead>Placement</TableHead><TableHead>References</TableHead><TableHead>Workflow</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {visible.map((item) => {
                const itemLevel = structure.levels.find((candidate) => candidate.id === item.level_id);
                const transitions = allowedCompetencyTransitions(item.status, roles);
                return (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-md"><button className="text-left font-bold text-secondary hover:underline" onClick={() => openForm(item)}>{item.identifier}</button><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.observable_objective}</p><p className="mt-1 text-xs">{itemLevel?.name}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-xs">Domain {item.domain_number}<br />Investigation {item.investigation_number}<br />Week {item.week_number}</TableCell>
                    <TableCell className="text-xs">{item.competency_standards.length} standards · {item.competency_standards.filter((standard) => standard.verification_status === "verified").length} verified<br />{item.competency_kelo_mappings.length} KELO mappings</TableCell>
                    <TableCell><Badge variant={item.status === "published" || item.status === "approved" ? "default" : "outline"}>{competencyStatusLabel(item.status)}</Badge>{transitions.length > 0 && <Select value={item.status} onValueChange={(value: CompetencyStatus) => void changeStatus(item, value)}><SelectTrigger className="mt-2 w-44" aria-label={`Change status for ${item.identifier}`}><SelectValue /></SelectTrigger><SelectContent><SelectItem value={item.status} disabled>{competencyStatusLabel(item.status)}</SelectItem>{transitions.map((target) => <SelectItem key={target} value={target}>{competencyStatusLabel(target)}</SelectItem>)}</SelectContent></Select>}</TableCell>
                    <TableCell><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" onClick={() => openForm(item)}>{canEdit ? "Edit" : "View"}</Button><Button variant="ghost" size="icon" aria-label={`History for ${item.identifier}`} onClick={() => setHistoryItem(item)}><History /></Button></div></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {!visible.length && <div className="py-12 text-center"><h2 className="text-xl font-semibold">No competencies found</h2><p className="mt-2 text-sm text-muted-foreground">{competencies.length ? "Adjust the filters or search." : "Import or add authoritative competency records to begin."}</p></div>}
          {pageCount > 1 && <div className="flex justify-end gap-2"><Button variant="outline" size="sm" disabled={visiblePage === 1} onClick={() => setPage(visiblePage - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={visiblePage === pageCount} onClick={() => setPage(visiblePage + 1)}>Next</Button></div>}
        </section>
      </main>
      {formOpen && <CompetencyForm key={selected?.id ?? "new"} open={formOpen} onOpenChange={setFormOpen} item={selected} levels={structure.levels} investigations={structure.investigations} domains={structure.domains} roles={roles} />}
      <CompetencyImport open={importOpen} onOpenChange={setImportOpen} levels={structure.levels} investigations={structure.investigations} existing={competencies} />
      {historyItem && <HistoryDialog item={historyItem} onClose={() => setHistoryItem(null)} />}
    </div>
  );
}
