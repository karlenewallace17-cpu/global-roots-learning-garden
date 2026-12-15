import { useEffect, useState } from "react";
import { Download, FileUp, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { Card, PageTitle, Btn, StatusBadge, Area } from "@/components/ui-kit";

const TEMPLATE = {
  weeks: [
    {
      grade: 4, week: 4, subject: "math", title: "Vertically & Crosswise: 31 × 12", theme: "Vertically & Crosswise",
      vedic: {
        sutra: "Urdhva-Tiryagbhyam", sutra_name: "Vertically & Crosswise", context: "31 rows of 12 seats at the netball court.",
        expression: "31 × 12", operation: "mul", operands: [31, 12], answer: 372,
        method_steps: ["Ones: 1 × 2 = 2", "Cross: 3×2 + 1×1 = 7", "Tens: 3 × 1 = 3 → 372"],
        proof_type: "area", proof_prompt: "Fill the area model (30 + 1)(10 + 2).", proof_example: "(30 + 1)(10 + 2) = 300 + 60 + 10 + 2 = 372.",
      },
      rdw: { problem: "A shop sells 12 patties an hour for 31 hours. How many patties?", answer: 372, unit: "patties" },
    },
    {
      grade: 4, week: 4, subject: "ela", title: "Storm Trackers: How Hurricanes Form", theme: "Storm Trackers",
      reading_focus: "Text structures: cause/effect & chronology", vocabulary: ["forecast", "antibiotic", "midday"],
      passage_title: "How Hurricanes Form", passage: "Warm ocean water rises…",
      seminar_question: "How should our parish prepare for hurricane season?",
      sentence_frames: ["Based on the text, I think ___."],
      framing_questions: { wonder: "…", organize: "…", reveal: "…", distill: "…", know: "…" },
      book_ticket: [
        { question: "What does a hurricane need to form?", options: ["Warm water", "Snow", "Sand"], answer_index: 0, kind: "literal" },
        { question: "Which comes first?", options: ["Warm air rises", "Landfall", "Clean-up"], answer_index: 0, kind: "literal" },
        { question: "Why do forecasters track storms?", options: ["To warn people early", "For fun", "To stop them"], answer_index: 0, kind: "inferential" },
      ],
    },
  ],
};

function Coverage({ rows }) {
  const has = (g, s, w) => rows.find((r) => r.grade === g && r.subject === s)?.weeks.includes(w);
  return (
    <Card className="overflow-x-auto" data-testid="coverage-grid">
      <h2 className="font-bold mb-3">Curriculum coverage (36 weeks)</h2>
      <table className="text-[10px] tnum">
        <tbody>
          {[1, 2, 3, 4, 5, 6].flatMap((g) => ["math", "ela"].map((s) => (
            <tr key={`${g}${s}`}>
              <td className="pr-2 font-bold whitespace-nowrap">G{g} {s === "math" ? "Math" : "ELA"}</td>
              {Array.from({ length: 36 }, (_, i) => i + 1).map((w) => (
                <td key={w} className="p-[1px]"><div title={`Week ${w}`} className={`h-4 w-4 rounded-sm ${has(g, s, w) ? (s === "math" ? "bg-[#007F4E]" : "bg-[#0072A3]") : "bg-[#F5EEDC]"} ${w % 12 === 0 ? "mr-1" : ""}`} /></td>
              ))}
            </tr>
          )))}
        </tbody>
      </table>
    </Card>
  );
}

export default function TeacherImport() {
  const api = useApi();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(null);
  const [coverage, setCoverage] = useState([]);
  const loadCoverage = () => api("get", "/curriculum/coverage").then(setCoverage);
  useEffect(() => {
    loadCoverage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parse = () => {
    try {
      const j = JSON.parse(text);
      return Array.isArray(j) ? { weeks: j } : j;
    } catch (e) {
      toast.error(`Invalid JSON: ${e.message}`);
      return null;
    }
  };
  const run = async (dry) => {
    const body = parse();
    if (!body) return;
    const r = await api("post", "/curriculum/import", { ...body, dry_run: dry });
    setPreview(r);
    if (!dry) {
      toast.success(`Imported: ${r.inserted} new, ${r.updated} updated`);
      loadCoverage();
    }
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (f) setText(await f.text());
    setPreview(null);
  };
  const download = (obj, name) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" }));
    a.download = name;
    a.click();
  };
  const exportAll = async () => download(await api("get", "/curriculum/export"), "global-roots-curriculum.json");

  return (
    <div className="space-y-4">
      <PageTitle kicker="Teacher" title="Curriculum JSON Bulk Import">
        <Btn variant="ghost" onClick={() => download(TEMPLATE, "global-roots-template.json")} data-testid="download-template-btn"><Download size={15} className="inline -mt-0.5" /> Template</Btn>
        <Btn variant="ghost" onClick={exportAll} data-testid="export-curriculum-btn"><Download size={15} className="inline -mt-0.5" /> Export all</Btn>
      </PageTitle>
      <Card className="space-y-3">
        <p className="text-sm text-[#4B5563]">Upload a <code>.json</code> file or paste JSON: <code>{"{ \"weeks\": [ … ] }"}</code>. Each entry is one Grade × Week × Subject (<code>math</code> or <code>ela</code>). Existing weeks with the same grade/week/subject are replaced.</p>
        <label className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-dashed border-[#007F4E] text-[#004D2E] text-sm font-semibold cursor-pointer hover:bg-[#E6F5EE]">
          <FileUp size={16} /> Choose JSON file
          <input type="file" accept=".json,application/json" className="hidden" onChange={onFile} data-testid="import-file-input" />
        </label>
        <Area className="min-h-[260px] font-mono text-xs" value={text} onChange={(e) => { setText(e.target.value); setPreview(null); }} placeholder={JSON.stringify(TEMPLATE, null, 2).slice(0, 600) + "…"} data-testid="import-json-textarea" />
        <div className="flex flex-wrap gap-2">
          <Btn variant="ocean" onClick={() => run(true)} disabled={!text.trim()} data-testid="import-validate-btn">Validate</Btn>
          <Btn onClick={() => run(false)} disabled={!preview || preview.valid === 0} data-testid="import-submit-btn">Import {preview?.valid ? `${preview.valid} weeks` : ""}</Btn>
        </div>
        {preview && (
          <div className="space-y-2" data-testid="import-preview">
            <StatusBadge tone={preview.errors.length ? "warn" : "ok"}><CheckCircle2 size={12} /> {preview.valid} valid · {preview.errors.length} with errors{preview.dry_run ? " (validation only)" : ` · ${preview.inserted} new, ${preview.updated} updated`}</StatusBadge>
            {preview.errors.map((e) => <p key={e.index} className="text-xs text-[#8C281B]">Entry #{e.index}: {e.error}</p>)}
          </div>
        )}
      </Card>
      <Coverage rows={coverage} />
    </div>
  );
}
