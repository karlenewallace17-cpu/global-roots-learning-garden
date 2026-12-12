import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileUp } from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import { downloadFile } from "@/lib/download";
import { parseImportFile } from "@/lib/import-file";
import type { Investigation, Level } from "@/lib/curriculum";
import { importCompetencies, type Competency } from "@/lib/competencies";
import { COMPETENCY_EXPORT_FIELDS, importReportRows, validateCompetencyImport, type ImportValidation } from "@/lib/competency-transfer";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  levels: Level[];
  investigations: Investigation[];
  existing: Competency[];
}

export function CompetencyImport({ open, onOpenChange, levels, investigations, existing }: Props) {
  const queryClient = useQueryClient();
  const [validation, setValidation] = useState<ImportValidation | null>(null);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);

  async function readFile(file: File) {
    setBusy(true);
    setFileName(file.name);
    try {
      const source = await file.text();
      const raw = parseImportFile(file.name, source, "competencies", "competency");
      setValidation(validateCompetencyImport(raw, levels, investigations, existing));
    } catch (error) {
      setValidation(null);
      toast.error(error instanceof Error ? error.message : "Could not read this file");
    } finally {
      setBusy(false);
    }
  }

  async function runImport() {
    if (!validation?.rows.length) return;
    setBusy(true);
    try {
      const count = await importCompetencies(validation.rows);
      await queryClient.invalidateQueries({ queryKey: ["competencies"] });
      toast.success(`${count} ${count === 1 ? "competency" : "competencies"} imported as drafts`);
      setValidation(null);
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed; no rows were added");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import competencies</DialogTitle>
          <DialogDescription>Upload authoritative CSV or JSON. Every imported competency starts as a draft; existing identifiers are never overwritten.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadFile(Papa.unparse({ fields: [...COMPETENCY_EXPORT_FIELDS], data: [] }), "global-roots-competency-template.csv", "text/csv")}><Download />CSV template</Button>
          <Button variant="outline" size="sm" onClick={() => downloadFile(JSON.stringify({ competencies: [] }, null, 2), "global-roots-competency-template.json", "application/json")}><Download />JSON template</Button>
        </div>
        <Input type="file" accept=".csv,.json,text/csv,application/json" disabled={busy} onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void readFile(file);
          event.target.value = "";
        }} />
        {busy && !validation && <p className="text-sm text-muted-foreground">Reading and validating {fileName}…</p>}
        {validation && (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted p-4 text-sm">
              <strong>{fileName}</strong>: {validation.rows.length} valid, {validation.errorCount} with errors{validation.warningCount ? `, ${validation.warningCount} with warnings to check` : ""}. Only valid rows can be imported; warnings don't block them.
            </div>
            <div className="max-h-80 overflow-auto rounded-xl border">
              <Table>
                <TableHeader><TableRow><TableHead>Row</TableHead><TableHead>Identifier</TableHead><TableHead>Validation</TableHead></TableRow></TableHeader>
                <TableBody>{validation.entries.map((entry) => (
                  <TableRow key={entry.rowNumber}>
                    <TableCell>{entry.rowNumber}</TableCell>
                    <TableCell className="font-semibold">{entry.identifier}</TableCell>
                    <TableCell>
                      {entry.errors.length
                        ? <span className="text-destructive">{entry.errors.join("; ")}</span>
                        : <span className="text-primary">Ready to import</span>}
                      {entry.warnings.map((warning) => <p key={warning} className="text-xs text-amber-700">Check: {warning}</p>)}
                    </TableCell>
                  </TableRow>
                ))}</TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => downloadFile(Papa.unparse(importReportRows(validation)), `${fileName.replace(/\.[^.]+$/, "")}-validation-report.csv`, "text/csv")}><Download />Download report</Button>
              <Button disabled={busy || !validation.rows.length} onClick={runImport}><FileUp />{busy ? "Importing…" : `Import ${validation.rows.length} valid ${validation.rows.length === 1 ? "row" : "rows"}`}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
