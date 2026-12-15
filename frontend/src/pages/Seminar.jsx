import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { useWeekDoc } from "@/hooks/useWeekDoc";
import { GradeWeekBar, useWeekParams } from "@/components/WeekBar";
import { Card, PageTitle, PrintLink, Btn, Empty, Loading, Area } from "@/components/ui-kit";
import BookTicket from "@/components/BookTicket";
import LessonFiles from "@/components/LessonFiles";

const QUESTIONS = [
  ["wonder", "Wonder", "#007F4E"],
  ["organize", "Organize", "#0072A3"],
  ["reveal", "Reveal", "#ED7665"],
  ["distill", "Distill", "#B8860B"],
  ["know", "Know", "#004D2E"],
];
const CHECKS = [["evidence", "I cited text evidence"], ["built_on_peer", "I built on a peer's idea"], ["sje", "I used SJE / a clear register"]];

function Framing({ doc, grade, week, saved, onSaved }) {
  const api = useApi();
  const [tab, setTab] = useState("wonder");
  const [responses, setResponses] = useState(saved?.responses || {});
  const [selfCheck, setSelfCheck] = useState(saved?.self_check || {});
  const [goal, setGoal] = useState(saved?.goal || "");
  const addFrame = (f) => setResponses({ ...responses, [tab]: `${responses[tab] ? responses[tab] + " " : ""}${f}` });
  const save = async () => {
    onSaved(await api("post", "/work/seminar", { grade, week, responses, self_check: selfCheck, goal }));
    toast.success("Seminar notes saved.");
  };
  return (
    <Card className="fade-up" data-testid="framing-card">
      <h2 className="font-bold text-base md:text-lg">5 Content Framing Questions</h2>
      <div className="flex gap-1.5 mt-3 overflow-x-auto">
        {QUESTIONS.map(([k, l, c]) => (
          <button key={k} onClick={() => setTab(k)} data-testid={`framing-tab-${k}`}
            className="shrink-0 px-3 h-9 rounded-lg text-sm font-bold border-2 transition-colors"
            style={tab === k ? { background: c, color: "#fff", borderColor: c } : { borderColor: "#E5E1D5" }}>
            {l}{responses[k] ? " ✓" : ""}
          </button>
        ))}
      </div>
      <p className="mt-3 font-semibold" data-testid="framing-question">{doc.framing_questions?.[tab]}</p>
      <Area className="mt-2" value={responses[tab] || ""} onChange={(e) => setResponses({ ...responses, [tab]: e.target.value })} data-testid={`framing-response-${tab}`} placeholder="Write your thinking…" />
      <div className="mt-3">
        <div className="text-xs font-semibold text-[#4B5563] mb-1.5">Seminar sentence frames (tap to use)</div>
        <div className="flex flex-wrap gap-1.5">
          {(doc.sentence_frames || []).map((f, i) => (
            <button key={f} onClick={() => addFrame(f)} data-testid={`frame-chip-${i}`} className="px-3 py-1.5 rounded-full bg-[#FEF7DF] text-[#7A5800] text-xs font-semibold hover:bg-[#F7CC4B] transition-colors">{f}</button>
          ))}
        </div>
      </div>
      <div className="mt-5 border-t border-[#E5E1D5] pt-4">
        <div className="text-sm font-bold">Seminar self-check</div>
        <div className="flex flex-wrap gap-4 mt-2">
          {CHECKS.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#007F4E]" checked={!!selfCheck[k]} onChange={(e) => setSelfCheck({ ...selfCheck, [k]: e.target.checked })} data-testid={`selfcheck-${k}`} /> {l}
            </label>
          ))}
        </div>
        <Area className="mt-3 min-h-[56px]" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="My next seminar goal…" data-testid="seminar-goal" />
        <Btn className="mt-3" onClick={save} data-testid="seminar-save-btn">Save seminar notes</Btn>
      </div>
    </Card>
  );
}

function Content({ doc, grade, week, work, setWork }) {
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#ticket") document.getElementById("ticket")?.scrollIntoView({ behavior: "smooth" });
  }, [hash]);
  return (
    <div className="grid lg:grid-cols-[1.1fr_1fr] gap-4">
      <div className="space-y-4">
        <Card className="fade-up" data-testid="seminar-passage">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0072A3]">{doc.theme} · {doc.reading_focus}</div>
          <h2 className="font-display text-2xl font-bold mt-1">{doc.passage_title}</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line">{doc.passage}</p>
          {doc.vocabulary?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4">{doc.vocabulary.map((v) => <span key={v} className="px-2 py-0.5 rounded bg-[#F5EEDC] text-xs font-semibold">{v}</span>)}</div>
          )}
          <p className="text-[11px] text-[#7A5800] mt-3">{doc.source}</p>
        </Card>
        <Card className="bg-[#E6F2F8] border-[#B9D9EA]">
          <div className="text-xs font-bold uppercase tracking-wider text-[#003D59]">Socratic Seminar question</div>
          <p className="font-display text-xl font-bold mt-1" data-testid="seminar-question">{doc.seminar_question}</p>
        </Card>
        <Framing doc={doc} grade={grade} week={week} saved={work.seminar} onSaved={(r) => setWork({ ...work, seminar: r })} />
      </div>
      <div><BookTicket doc={doc} grade={grade} week={week} saved={work.book_ticket} onSaved={(r) => setWork({ ...work, book_ticket: r })} /></div>
    </div>
  );
}

export default function Seminar() {
  const { grade, week, set } = useWeekParams();
  const { doc, work, setWork } = useWeekDoc(grade, week, "ela");
  return (
    <div className="space-y-4">
      <PageTitle kicker={`Grade ${grade} · Week ${week}`} title="Socratic Seminar & Book Ticket">
        <PrintLink kind="ticket" grade={grade} week={week} />
      </PageTitle>
      <GradeWeekBar grade={grade} week={week} onChange={set} />
      <LessonFiles grade={grade} week={week} subject="ela" />
      {doc === undefined ? <Loading /> : !doc ? <Empty>No ELA extension card for this week yet{" "}— check the lesson files above.</Empty> : (
        <Content key={`${grade}-${week}`} doc={doc} grade={grade} week={week} work={work} setWork={setWork} />
      )}
    </div>
  );
}
