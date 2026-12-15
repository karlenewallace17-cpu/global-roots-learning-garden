import { useEffect, useState } from "react";
import { Check, X, ChevronDown } from "lucide-react";
import { useApi } from "@/lib/api";
import { Card, Loading, Empty, StatusBadge } from "@/components/ui-kit";

const answerText = (q, a) => (q.type === "choice" ? (a == null ? "—" : q.options?.[a] ?? `Option ${a + 1}`) : a || "—");

function StudentRow({ s }) {
  const [open, setOpen] = useState(false);
  const w = s.work;
  return (
    <div className="border-b border-[#E5E1D5] last:border-0" data-testid={`submission-${s.user_id}`}>
      <button className="w-full flex flex-wrap items-center gap-3 py-3 text-left" onClick={() => w && setOpen(!open)} disabled={!w}>
        <span className="font-semibold min-w-[140px]">{s.name}</span>
        <span className="text-xs text-[#4B5563]">{s.class_name} · Grade {s.grade}</span>
        {w ? (
          <>
            <StatusBadge tone={w.met_target ? "ok" : "warn"}>{w.score == null ? "Written only" : `${w.score}%`}</StatusBadge>
            <span className="text-xs text-[#4B5563]">{w.attempts} attempt{w.attempts === 1 ? "" : "s"} · {new Date(w.updated_at).toLocaleDateString()}</span>
            <ChevronDown size={16} className={`ml-auto transition-transform ${open ? "rotate-180" : ""}`} />
          </>
        ) : <StatusBadge tone="muted">Not started</StatusBadge>}
      </button>
      {open && w && (
        <ol className="pb-4 pl-2 space-y-2 text-sm" data-testid={`submission-answers-${s.user_id}`}>
          {(w.questions || []).map((q, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-0.5">{w.results?.[i] === true ? <Check size={15} className="text-[#007F4E]" /> : w.results?.[i] === false ? <X size={15} className="text-[#ED7665]" /> : <span className="inline-block w-[15px]" />}</span>
              <div>
                <div className="text-[#4B5563]">{i + 1}. {q.question}</div>
                <div className="font-semibold whitespace-pre-wrap">{answerText(q, w.answers?.[i])}</div>
                {w.results?.[i] === false && <div className="text-xs text-[#4B5563]">Answer: {q.options?.[q.answer_index]}</div>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function Submissions({ rid }) {
  const api = useApi();
  const [data, setData] = useState(null);
  const [cls, setCls] = useState("all");
  useEffect(() => {
    api("get", `/resources/${rid}/submissions`).then(setData).catch(() => setData(false));
  }, [api, rid]);
  if (data === null) return <Loading />;
  if (!data) return <Empty>Couldn't load student answers.</Empty>;
  if (!data.classes.length) return <Empty>Create a class on the Teacher Board so your students' answers show here.</Empty>;
  const rows = data.students.filter((s) => cls === "all" || s.class_id === cls);
  const done = rows.filter((s) => s.work);
  const avg = done.filter((s) => s.work.score != null);
  return (
    <Card className="space-y-3" data-testid="submissions-panel">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-bold text-base md:text-lg">Student answers</h2>
        <StatusBadge tone="muted" data-testid="submissions-count">{done.length} of {rows.length} done</StatusBadge>
        {avg.length > 0 && <StatusBadge tone="ok">{avg.filter((s) => s.work.met_target).length} met the 85% target</StatusBadge>}
        <select className="ml-auto h-9 rounded-lg border border-[#E5E1D5] px-2 text-sm" value={cls} onChange={(e) => setCls(e.target.value)} data-testid="submissions-class-filter">
          <option value="all">All my classes</option>
          {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {rows.length === 0 ? <p className="text-sm text-[#4B5563]">No students in this class yet.</p> : rows.map((s) => <StudentRow key={s.user_id} s={s} />)}
    </Card>
  );
}
