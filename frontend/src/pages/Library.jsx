import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/react";
import { UploadCloud, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApi, SUBJECTS, weeksOf, errMsg } from "@/lib/api";
import { useMe } from "@/context/MeContext";
import { Pill, useWeekParams } from "@/components/WeekBar";
import { Card, PageTitle, Btn, Empty, Loading, StatusBadge, Field } from "@/components/ui-kit";
import { FileChip, KIND_LABELS, useOpenFile } from "@/components/LessonFiles";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const Sel = ({ value, onChange, children, ...rest }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className="h-10 rounded-lg border border-[#E5E1D5] px-2 text-sm bg-white" {...rest}>{children}</select>
);
const guessKind = (name) => (/answer|key/i.test(name) ? "answer_key" : /\.(pptx?|key)$/i.test(name) ? "slides" : /\.(pdf|docx?)$/i.test(name) ? "worksheet" : "other");

function Uploader({ grade, week, onDone }) {
  const { getToken } = useAuth();
  const [meta, setMeta] = useState({ grade, week, subject: "ela", audience: "all" });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => setMeta((m) => ({ ...m, grade, week })), [grade, week]);
  const up = (k) => (v) => setMeta({ ...meta, [k]: v });

  const upload = async () => {
    setBusy(true);
    let ok = 0;
    for (const f of files) {
      const fd = new FormData();
      fd.append("file", f);
      Object.entries({ ...meta, kind: guessKind(f.name), title: f.name.replace(/\.[^.]+$/, "") }).forEach(([k, v]) => fd.append(k, v));
      const res = await fetch(`${API}/resources`, { method: "POST", headers: { Authorization: `Bearer ${await getToken()}` }, body: fd });
      if (res.ok) ok += 1;
      else toast.error(`${f.name}: ${errMsg({ response: { data: await res.json().catch(() => ({})) } })}`);
    }
    if (ok) toast.success(`${ok} file${ok > 1 ? "s" : ""} added to Grade ${meta.grade} · Week ${meta.week}`);
    setFiles([]);
    setBusy(false);
    onDone();
  };

  return (
    <Card className="space-y-3" data-testid="lesson-uploader">
      <h2 className="font-bold text-base md:text-lg">Add lesson files</h2>
      <p className="text-sm text-[#4B5563]">Slides, worksheets and answer keys (PDF, PowerPoint, Word, images · up to 30 MB each). Pick several at once — they all go to the week you choose. Answer keys default to teachers only.</p>
      <div className="flex flex-wrap gap-2">
        <Sel value={meta.grade} onChange={(v) => up("grade")(Number(v))} data-testid="upload-grade">{[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>Grade {g}</option>)}</Sel>
        <Sel value={meta.week} onChange={(v) => up("week")(Number(v))} data-testid="upload-week">{Array.from({ length: 36 }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Week {w} (Term {Math.floor((w - 1) / 12) + 1})</option>)}</Sel>
        <Sel value={meta.subject} onChange={up("subject")} data-testid="upload-subject">{Object.entries(SUBJECTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Sel>
        <Sel value={meta.audience} onChange={up("audience")} data-testid="upload-audience"><option value="all">Students & teachers</option><option value="teachers">Teachers only</option></Sel>
      </div>
      <label className="flex flex-col items-center justify-center gap-1 h-28 rounded-xl border-2 border-dashed border-[#007F4E] bg-[#E6F5EE]/40 cursor-pointer hover:bg-[#E6F5EE] transition-colors">
        <UploadCloud className="text-[#007F4E]" />
        <span className="text-sm font-semibold">{files.length ? `${files.length} file(s) selected` : "Choose files"}</span>
        <input type="file" multiple className="hidden" accept=".pdf,.pptx,.ppt,.docx,.doc,.png,.jpg,.jpeg,.mp3,.mp4" data-testid="upload-file-input"
          onChange={(e) => setFiles(Array.from(e.target.files || []))} />
      </label>
      {files.length > 0 && <ul className="text-xs text-[#4B5563]">{files.map((f) => <li key={f.name}>{f.name} · {KIND_LABELS[guessKind(f.name)]} · {(f.size / 1e6).toFixed(1)} MB</li>)}</ul>}
      <Btn onClick={upload} disabled={!files.length || busy} data-testid="upload-submit-btn">{busy ? "Uploading…" : "Upload"}</Btn>
    </Card>
  );
}

function TeacherRow({ r, reload, onOpen }) {
  const api = useApi();
  const patch = async (body) => {
    await api("patch", `/resources/${r.id}`, body);
    reload();
  };
  const remove = async () => {
    if (!window.confirm(`Remove "${r.title}" from the library?`)) return;
    await api("delete", `/resources/${r.id}`);
    reload();
  };
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid={`library-row-${r.id}`}>
      <FileChip r={r} onOpen={onOpen} />
      <Sel value={r.kind} onChange={(v) => patch({ kind: v })} data-testid={`row-kind-${r.id}`}>{Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Sel>
      <Sel value={r.audience} onChange={(v) => patch({ audience: v })} data-testid={`row-audience-${r.id}`}><option value="all">Students & teachers</option><option value="teachers">Teachers only</option></Sel>
      <Sel value={r.week} onChange={(v) => patch({ week: Number(v) })} data-testid={`row-week-${r.id}`}>{Array.from({ length: 36 }, (_, i) => i + 1).map((w) => <option key={w} value={w}>Week {w}</option>)}</Sel>
      <button onClick={remove} className="h-9 w-9 grid place-items-center rounded-lg text-[#8C281B] hover:bg-[#FDF0EE]" data-testid={`row-delete-${r.id}`}><Trash2 size={15} /></button>
    </div>
  );
}

export default function Library() {
  const api = useApi();
  const { me } = useMe();
  const open = useOpenFile();
  const { grade, params, set } = useWeekParams();
  const term = Number(params.get("term")) || 1;
  const [files, setFiles] = useState(null);
  const [q, setQ] = useState("");
  const teacher = me?.role === "teacher";
  const load = useCallback(() => api("get", `/resources?grade=${grade}&term=${term}`).then(setFiles).catch(() => setFiles([])), [api, grade, term]);
  useEffect(() => {
    load();
  }, [load]);
  const onOpen = (r) => open(r).catch(() => toast.error("Could not open that file"));
  const shown = (files || []).filter((r) => r.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <PageTitle kicker="Slides · Worksheets · Answer keys" title="Lesson Library" />
      <Card className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#4B5563]">Grade</span>
        {[1, 2, 3, 4, 5, 6].map((g) => <Pill key={g} active={g === grade} onClick={() => set({ grade: g })} data-testid={`library-grade-${g}`}>{g}</Pill>)}
        <span className="text-xs font-semibold text-[#4B5563] ml-2">Term</span>
        {[1, 2, 3].map((t) => <Pill key={t} active={t === term} onClick={() => set({ term: t })} data-testid={`library-term-${t}`}>{t}</Pill>)}
        <Field value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles…" className="ml-auto w-52" data-testid="library-search" />
      </Card>
      {teacher && <Uploader grade={grade} week={(term - 1) * 12 + 1} onDone={load} />}
      {files === null ? <Loading /> : shown.length === 0 ? <Empty>No lesson files for Grade {grade}, Term {term} yet.{teacher ? " Add some above." : ""}</Empty> : (
        weeksOf(term).filter((w) => shown.some((r) => r.week === w)).map((w) => (
          <Card key={w} className="space-y-3" data-testid={`library-week-${w}`}>
            <div className="font-bold">Week {w}</div>
            {Object.keys(SUBJECTS).filter((s) => shown.some((r) => r.week === w && r.subject === s)).map((s) => (
              <div key={s} className="space-y-2">
                <StatusBadge tone={s === "math" ? "ok" : "info"}>{SUBJECTS[s]}</StatusBadge>
                <div className="flex flex-col gap-2">
                  {shown.filter((r) => r.week === w && r.subject === s).map((r) => (teacher
                    ? <TeacherRow key={r.id} r={r} reload={load} onOpen={onOpen} />
                    : <div key={r.id}><FileChip r={r} onOpen={onOpen} /></div>))}
                </div>
              </div>
            ))}
          </Card>
        ))
      )}
    </div>
  );
}
