import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import Papa from "papaparse";
import { Download } from "lucide-react";
import { myAccessQuery, structureQuery } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import { BRIGHTSTEP_LABELS, BRIGHTSTEP_LEVELS, brightstep, brightstepLabel } from "@/lib/brightsteps";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { downloadFile } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/rubric")({
  head: () => ({ meta: [{ title: "BrightSteps rubric — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: RubricPage,
  errorComponent: () => <p className="p-8">The rubric didn't load.</p>,
});

function RubricPage() {
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const [level, setLevel] = useState(s.levels[0]?.id ?? "");
  const [domain, setDomain] = useState("all");
  const [week, setWeek] = useState("all");
  const rows = useMemo(
    () => competencies.filter((c) => c.level_id === level && (domain === "all" || c.domain_number === Number(domain)) && (week === "all" || c.week_number === Number(week))),
    [competencies, level, domain, week],
  );
  const levelName = s.levels.find((l) => l.id === level)?.name ?? "";

  function exportCsv() {
    const data = rows.map((c) => ({
      identifier: c.identifier,
      domain_number: c.domain_number,
      week_number: c.week_number,
      observable_objective: c.observable_objective,
      ...Object.fromEntries(BRIGHTSTEP_LEVELS.map((n) => [`level_${n}_${BRIGHTSTEP_LABELS[n].toLowerCase().replace(/\s+/g, "_")}`, brightstep(c, n)])),
    }));
    downloadFile(Papa.unparse(data), `brightsteps-${levelName.toLowerCase().replace(/\s+/g, "-")}.csv`, "text/csv");
  }

  return (
    <StudioLayout title="BrightSteps assessment rubric">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-secondary">Levels 0–4</p>
          <h1 className="mt-1 text-3xl font-bold">BrightSteps rubric · {levelName}</h1>
          <p className="mt-2 max-w-3xl text-muted-foreground">Each competency carries five observable descriptors: {BRIGHTSTEP_LEVELS.map((n) => `${n} ${BRIGHTSTEP_LABELS[n]}`).join(", ")}. Descriptors are written in the competency editor and follow its review workflow.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={level} onValueChange={setLevel}><SelectTrigger className="w-52" aria-label="Level"><SelectValue /></SelectTrigger><SelectContent>{s.levels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent></Select>
          <Select value={domain} onValueChange={setDomain}><SelectTrigger className="w-52" aria-label="Domain"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All domains</SelectItem>{s.domains.map((d) => <SelectItem key={d.number} value={String(d.number)}>Domain {d.number}{d.name ? `: ${d.name}` : ""}</SelectItem>)}</SelectContent></Select>
          <Select value={week} onValueChange={setWeek}><SelectTrigger className="w-36" aria-label="Week"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All weeks</SelectItem>{Array.from({ length: 36 }, (_, k) => <SelectItem key={k} value={String(k + 1)}>Week {k + 1}</SelectItem>)}</SelectContent></Select>
          <Button variant="outline" disabled={!rows.length} onClick={exportCsv}><Download />Export CSV</Button>
        </div>
      </section>
      <section className="rounded-2xl border bg-card p-4">
        <p className="mb-3 text-sm text-muted-foreground">{rows.length} competencies</p>
        <Table>
          <TableHeader><TableRow><TableHead>Competency</TableHead>{BRIGHTSTEP_LEVELS.map((n) => <TableHead key={n}>{brightstepLabel(n)}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="max-w-xs align-top"><p className="font-bold text-secondary">{c.identifier}</p><p className="text-xs">{c.observable_objective}</p><p className="text-xs text-muted-foreground">Domain {c.domain_number} · Week {c.week_number}</p></TableCell>
                {BRIGHTSTEP_LEVELS.map((n) => <TableCell key={n} className="align-top text-xs">{brightstep(c, n)}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!rows.length && <p className="py-10 text-center text-sm text-muted-foreground">No competencies recorded for this selection. Add them in <Link to="/competencies" className="text-secondary hover:underline">competency management</Link>.</p>}
      </section>
    </StudioLayout>
  );
}
