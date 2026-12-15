import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { useMe } from "@/context/MeContext";
import { useWeekDoc } from "@/hooks/useWeekDoc";
import { GradeWeekBar, useWeekParams } from "@/components/WeekBar";
import { Card, PageTitle, PrintLink, Btn, Empty, Loading, StatusBadge, Area } from "@/components/ui-kit";
import AreaModel from "@/components/AreaModel";
import BeejankChecker from "@/components/BeejankChecker";
import LessonFiles from "@/components/LessonFiles";

const Step = ({ n, title, color, children }) => (
  <Card className="fade-up">
    <div className="flex items-center gap-3 mb-4">
      <span className="h-8 w-8 rounded-full grid place-items-center text-white font-bold" style={{ background: color }}>{n}</span>
      <h2 className="font-bold text-base md:text-lg">{title}</h2>
    </div>
    {children}
  </Card>
);

function VedicCard({ doc, grade, week, saved, onSaved }) {
  const api = useApi();
  const { me } = useMe();
  const v = doc.vedic;
  const [answer, setAnswer] = useState(saved?.mental_answer?.toString() ?? "");
  const [proof, setProof] = useState(saved?.proof || {});
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState(saved?.correct);
  const [reveal, setReveal] = useState(null);
  const steps = v.method_steps || reveal?.method_steps;
  const example = v.proof_example || reveal?.proof_example;
  const submit = async () => {
    const r = await api("post", "/work/vedic", { grade, week, mental_answer: Number(answer), proof });
    setResult(r.correct);
    if (r.reveal) setReveal(r.reveal);
    onSaved(r);
    toast[r.correct ? "success" : "message"](r.correct ? "Correct — and you proved it!" : "Not yet — check your Beejank and try again. No rush.");
  };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Step n="a" title="Untimed mental math" color="#007F4E">
        <div className="text-xs font-bold uppercase tracking-wider text-[#0072A3]">{v.sutra} · {v.sutra_name}</div>
        <p className="text-sm text-[#4B5563] mt-1">{v.context}</p>
        <div className="font-display text-5xl font-bold tnum my-5" data-testid="vedic-expression">{v.expression} = ?</div>
        <input value={answer} onChange={(e) => setAnswer(e.target.value.replace(/[^0-9-]/g, ""))} inputMode="numeric" placeholder="Your mental answer"
          data-testid="vedic-answer-input" className="h-12 w-full rounded-lg border-2 border-[#E5E1D5] px-4 text-xl font-bold tnum focus:outline-none focus:border-[#007F4E]" />
        {steps?.length > 0 && (
          <button onClick={() => setHint(!hint)} className="mt-3 text-sm font-semibold text-[#0072A3] flex items-center gap-1" data-testid="vedic-hint-toggle">
            <Lightbulb size={15} /> {hint ? "Hide" : "Show"} the sutra steps
          </button>
        )}
        {hint && steps && <ol className="mt-2 list-decimal list-inside text-sm space-y-1" data-testid="vedic-steps">{steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        {!steps && <p className="mt-3 text-xs text-[#4B5563]">The sutra steps unlock once you've found the answer yourself.</p>}
        {me?.role === "teacher" && <p className="mt-3 text-xs text-[#7A5800]">Teacher key: {v.answer}</p>}
      </Step>
      <Step n="c" title="Beejank (digit-sum) self-check" color="#0072A3">
        <BeejankChecker vedic={v} answer={answer} />
      </Step>
      <div className="lg:col-span-2">
        <Step n="b" title="Show your Singapore Area Model / Proof" color="#ED7665">
          <p className="text-sm text-[#4B5563] mb-4">{v.proof_prompt}</p>
          {v.proof_type === "area" ? (
            <AreaModel a={v.operands[0]} b={v.operands[1]} onChange={(p) => setProof({ ...proof, area: p })} />
          ) : (
            <Area value={proof.text || ""} onChange={(e) => setProof({ ...proof, text: e.target.value })} placeholder="Write or sketch your number bonds / compensation proof here…" data-testid="vedic-proof-text" />
          )}
          <Area className="mt-3" value={proof.explain || ""} onChange={(e) => setProof({ ...proof, explain: e.target.value })} placeholder="Explain in a sentence why the shortcut works." data-testid="vedic-proof-explain" />
          {result && example && <p className="mt-3 text-sm bg-[#E6F5EE] rounded-lg p-3" data-testid="vedic-proof-example"><b>Why it works:</b> {example}</p>}
          <div className="flex items-center gap-3 mt-4">
            <Btn onClick={submit} disabled={answer === ""} data-testid="vedic-submit-btn">Check my answer</Btn>
            {result === true && <StatusBadge tone="ok" data-testid="vedic-result">Correct</StatusBadge>}
            {result === false && <StatusBadge tone="warn" data-testid="vedic-result">Not yet — try again</StatusBadge>}
          </div>
        </Step>
      </div>
    </div>
  );
}

export default function VedicLab() {
  const { grade, week, set } = useWeekParams();
  const { doc, work, setWork } = useWeekDoc(grade, week, "math");
  return (
    <div className="space-y-4">
      <PageTitle kicker={`Grade ${grade} · Week ${week}`} title="Vedic Math · Speed + Proof Lab">
        <PrintLink kind="vedic" grade={grade} week={week} />
      </PageTitle>
      <GradeWeekBar grade={grade} week={week} onChange={set} />
      <LessonFiles grade={grade} week={week} subject="math" />
      {doc === undefined ? <Loading /> : !doc?.vedic ? <Empty>No Vedic card for this week yet.</Empty> : (
        <VedicCard key={`${grade}-${week}`} doc={doc} grade={grade} week={week} saved={work.vedic} onSaved={(r) => setWork({ ...work, vedic: r })} />
      )}
    </div>
  );
}
