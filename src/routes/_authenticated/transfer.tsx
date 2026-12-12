import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { contentQuery, myAccessQuery, structureQuery } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import { canEditContent } from "@/lib/content";
import { EXPORT_FIELDS, rowsFromJson, toExportRows, validateImport, type ImportRow } from "@/lib/transfer";
import { StudioLayout, download } from "@/components/studio/StudioLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/transfer")({
  head: () => ({ meta: [{ title: "Import and export — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(myAccessQuery),
      context.queryClient.ensureQueryData(structureQuery),
      context.queryClient.ensureQueryData(contentQuery),
      context.queryClient.ensureQueryData(competenciesQuery),
    ]);
  },
  component: TransferPage,
  errorComponent: () => <p className="p-8">Import and export didn't load.</p>,
});

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

interface Result {
  file: string;
  rows: ImportRow[];
  errors: string[];
  skipped: string[];
}

function TransferPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const qc = useQueryClient();
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const canImport = canEditContent(me.roles);

  async function read(file: File) {
    setBusy(true);
    try {
      const source = await file.text();
      let raw: unknown[];
      if (file.name.toLowerCase().endsWith(".json")) raw = rowsFromJson(source);
      else {
        const parsed = Papa.parse<Record<string, unknown>>(source, { header: true, skipEmptyLines: true });
        if (parsed.errors.length) throw new Error(parsed.errors.map((e) => e.message).join("; "));
        raw = parsed.data;
      }
      if (!raw.length) throw new Error("The file contains no rows");
      const v = validateImport(raw, s.levels, {
        existing: items,
        investigations: s.investigations,
        competencyIdentifiers: new Set(competencies.map((c) => c.identifier.toLowerCase())),
      });
      setResult({ file: file.name, ...v });
    } catch (e) {
      setResult(null);
      toast.error(e instanceof Error ? e.message : "Could not read this file");
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!result?.rows.length) return;
    setBusy(true);
    // One insert statement: either every valid row is added, or none are.
    const { error } = await supabase.from("content_items").insert(result.rows);
    setBusy(false);
    if (error) {
      toast.error(`Import failed; no rows were added. ${error.message}`);
      return;
    }
    toast.success(`${result.rows.length} items imported as drafts`);
    setResult(null);
    await qc.invalidateQueries({ queryKey: ["content"] });
  }

  return (
    <StudioLayout title="Bulk import and export">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">CSV and JSON</p>
        <h1 className="mt-1 text-3xl font-bold">Import and export curriculum content</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Lesson plans, activities and resources. Imports are validated first, never overwrite existing items, skip duplicates, and always start as drafts.
          Competencies have their own import on the <Link to="/competencies" className="text-secondary hover:underline">competency page</Link>.
        </p>
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <h2 className="text-xl font-semibold">Export</h2>
        <p className="text-sm text-muted-foreground">{items.length} content items.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!items.length} onClick={() => download(Papa.unparse({ fields: [...EXPORT_FIELDS], data: toExportRows(items, s.levels) }), `global-roots-content-${today()}.csv`, "text/csv")}><Download />Export CSV</Button>
          <Button variant="outline" disabled={!items.length} onClick={() => download(JSON.stringify({ items: toExportRows(items, s.levels) }, null, 2), `global-roots-content-${today()}.json`, "application/json")}><Download />Export JSON</Button>
        </div>
      </section>
      {canImport && (
        <section className="space-y-4 rounded-2xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Import</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => download(Papa.unparse({ fields: [...EXPORT_FIELDS], data: [] }), "global-roots-content-template.csv", "text/csv")}><Download />CSV template</Button>
            <Button variant="outline" size="sm" onClick={() => download(JSON.stringify({ items: [] }, null, 2), "global-roots-content-template.json", "application/json")}><Download />JSON template</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Columns: level_code ({s.levels.map((l) => l.code).join(", ")}), week_number 1–36, content_type, language en/es, day 1–5 for daily plans, title, summary,
            competency_identifiers (separated by ;) and fields_json with the type's fields. The status and id columns of an export are ignored for new rows.
          </p>
          <Input aria-label="Import file" type="file" accept=".csv,.json,text/csv,application/json" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void read(f); e.target.value = ""; }} />
          {result && (
            <div className="space-y-3">
              <div className="rounded-xl border bg-muted p-4 text-sm"><strong>{result.file}</strong>: {result.rows.length} ready, {result.skipped.length} duplicates skipped, {result.errors.length} with errors.</div>
              {[...result.errors.map((m) => ({ m, bad: true })), ...result.skipped.map((m) => ({ m, bad: false }))].length > 0 && (
                <ul className="max-h-64 space-y-1 overflow-auto rounded-xl border p-3 text-sm">
                  {result.errors.map((m) => <li key={m} className="text-destructive">{m}</li>)}
                  {result.skipped.map((m) => <li key={m} className="text-muted-foreground">{m}</li>)}
                </ul>
              )}
              <div className="flex justify-end"><Button disabled={busy || !result.rows.length} onClick={() => void runImport()}><FileUp />{busy ? "Importing…" : `Import ${result.rows.length} ${result.rows.length === 1 ? "item" : "items"}`}</Button></div>
            </div>
          )}
        </section>
      )}
    </StudioLayout>
  );
}
