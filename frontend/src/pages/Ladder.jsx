import { useEffect, useState } from "react";
import { Lock, Check } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { Card, PageTitle, Btn, Loading, StatusBadge } from "@/components/ui-kit";

const Rail = ({ level }) => (
  <div className="flex gap-1">
    {Array.from({ length: 10 }, (_, i) => i + 1).map((l) => (
      <div key={l} className={`flex-1 h-8 rounded-md grid place-items-center text-xs font-bold tnum ${l < level ? "bg-[#007F4E] text-white" : l === level ? "bg-[#F7CC4B] text-[#1F2937]" : "bg-[#F5EEDC] text-[#9CA3AF]"}`}>
        {l < level ? <Check size={13} /> : l === level ? l : <Lock size={11} />}
      </div>
    ))}
  </div>
);

function CheckPanel({ check, onDone }) {
  const api = useApi();
  const [answers, setAnswers] = useState(check.questions.map(() => ""));
  const [result, setResult] = useState(null);
  const submit = async () => {
    const r = await api("post", `/ladder/checks/${check.id}/submit`, { answers: answers.map((a) => (a === "" ? null : Number(a))) });
    setResult(r);
    if (r.unlocked) toast.success(`Level ${r.level} unlocked! Three perfect checks in a row.`);
    onDone();
  };
  return (
    <div className="mt-4 border-t border-[#E5E1D5] pt-4 space-y-2" data-testid={`ladder-check-${check.domain}`}>
      {check.questions.map((q, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="tnum font-bold w-44">{q}</span>
          <input value={answers[i]} inputMode="numeric" disabled={!!result} data-testid={`ladder-answer-${check.domain}-${i}`}
            onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value.replace(/[^0-9]/g, "") : a)))}
            className={`h-10 w-28 rounded-lg border px-3 tnum font-bold ${result ? (result.results[i] ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#ED7665] bg-[#FDF0EE]") : "border-[#E5E1D5]"}`} />
          {result && !result.results[i] && <span className="text-xs text-[#8C281B]">Answer: {result.correct_answers[i]}</span>}
        </div>
      ))}
      {!result ? (
        <Btn onClick={submit} disabled={answers.some((a) => a === "")} data-testid={`ladder-submit-${check.domain}`}>Submit check</Btn>
      ) : (
        <div className="flex flex-wrap gap-2 items-center" data-testid={`ladder-result-${check.domain}`}>
          <StatusBadge tone={result.score === 100 ? "ok" : result.score >= 60 ? "warn" : "bad"}>{result.score}% this check</StatusBadge>
          {result.needs_checkin && <StatusBadge tone="bad">Let's have a 5-minute check-in with your teacher</StatusBadge>}
        </div>
      )}
    </div>
  );
}

function DomainCard({ d, reload }) {
  const api = useApi();
  const [check, setCheck] = useState(null);
  const start = async () => setCheck(await api("post", `/ladder/${d.domain}/check`));
  return (
    <Card className="fade-up" data-testid={`ladder-domain-${d.domain}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-bold text-base md:text-lg">{d.name}</h2>
        <StatusBadge tone="info">Level {d.level}</StatusBadge>
      </div>
      <Rail level={d.level} />
      <div className="flex items-center gap-2 mt-3 text-sm">
        <span className="font-semibold">Perfect checks in a row:</span>
        {[0, 1, 2].map((i) => <span key={i} className={`h-4 w-4 rounded-full ${i < d.streak ? "bg-[#007F4E]" : "bg-[#E5E1D5]"}`} />)}
        <span className="tnum text-[#4B5563]" data-testid={`ladder-streak-${d.domain}`}>{d.streak}/3</span>
      </div>
      {d.needs_checkin && <p className="text-xs text-[#8C281B] mt-2">Last check was under 60% — a teacher check-in is suggested.</p>}
      {!check && <Btn className="mt-4" variant="ocean" onClick={start} disabled={d.level >= 10 && d.streak >= 3} data-testid={`ladder-start-${d.domain}`}>Start an untimed check</Btn>}
      {check && <CheckPanel check={check} onDone={reload} />}
      {check && <Btn variant="ghost" className="mt-3" onClick={() => setCheck(null)} data-testid={`ladder-close-${d.domain}`}>Close</Btn>}
    </Card>
  );
}

export default function Ladder() {
  const api = useApi();
  const [domains, setDomains] = useState(null);
  const load = () => api("get", "/ladder").then(setDomains);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div>
      <PageTitle kicker="Untimed · Self-paced" title="Mastery Ladder Cards" />
      <p className="text-sm text-[#4B5563] mb-4 max-w-2xl">Take your time — there is no clock. Score 100% on three checks in a row to unlock the next level.</p>
      {!domains ? <Loading /> : (
        <div className="grid lg:grid-cols-2 gap-4">{domains.map((d) => <DomainCard key={d.domain} d={d} reload={load} />)}</div>
      )}
    </div>
  );
}
