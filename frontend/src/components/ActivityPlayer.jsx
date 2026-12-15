import { useEffect, useState } from "react";
import { Card, Btn, StatusBadge, Area, Loading } from "@/components/ui-kit";
import AuthImg from "@/components/AuthImg";
import { useApi } from "@/lib/api";

function ChoiceQ({ q, i, value, onPick, result, disabled }) {
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {q.options.map((o, oi) => {
        const chosen = value === oi;
        const tone = result != null && chosen ? (result ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#ED7665] bg-[#FDF0EE]") : chosen ? "border-[#0072A3] bg-[#E6F2F8]" : "border-[#E5E1D5] bg-white";
        return (
          <button key={oi} type="button" disabled={disabled} onClick={() => onPick(oi)} data-testid={`activity-q${i}-opt${oi}`}
            className={`px-4 py-3 rounded-xl border-2 text-base font-semibold transition-colors ${tone}`}>{o}</button>
        );
      })}
    </div>
  );
}

function Question({ rid, q, i, value, set, res, busy }) {
  return (
    <li data-testid={`activity-q${i}`} className={q.image ? "grid sm:grid-cols-[1fr_220px] gap-4 items-start" : ""}>
      <div>
        <div className="font-semibold">{i + 1}. {q.question}</div>
        {q.type === "choice" ? (
          <ChoiceQ q={q} i={i} value={value} onPick={set} result={res?.results?.[i]} disabled={busy} />
        ) : (
          <>
            {q.hint && <p className="text-xs text-[#4B5563] mt-1">{q.hint}</p>}
            <Area className="mt-2 min-h-[64px]" value={value} disabled={busy} onChange={(e) => set(e.target.value)} data-testid={`activity-q${i}-text`} placeholder="Type your answer…" />
            {res?.sample_answers?.[i] && <p className="text-xs bg-[#E6F2F8] rounded p-2 mt-1">Teacher's example: {res.sample_answers[i]}</p>}
          </>
        )}
      </div>
      {q.image && <AuthImg rid={rid} asset={q.image} alt="Picture for this question" className="w-full max-h-56 object-contain rounded-xl border border-[#E5E1D5] bg-white" data-testid={`activity-q${i}-image`} />}
    </li>
  );
}

export default function ActivityPlayer({ rid, quiz, restore = true }) {
  const api = useApi();
  const blank = () => quiz.questions.map((q) => (q.type === "choice" ? null : ""));
  const [answers, setAnswers] = useState(blank);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!restore);
  useEffect(() => {
    if (!restore) return;
    api("get", `/resources/${rid}/quiz/mine`, null, { quiet: true })
      .then((w) => {
        if (w?.answers?.length === quiz.questions.length) {
          setAnswers(w.answers);
          setRes(w);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [api, rid, quiz.questions.length, restore]);
  const set = (i, v) => {
    setAnswers(answers.map((a, j) => (j === i ? v : a)));
    setRes(null);
  };
  const ready = answers.every((a, i) => (quiz.questions[i].type === "choice" ? a !== null : String(a ?? "").trim()));
  const submit = async () => {
    setBusy(true);
    try {
      setRes(await api("post", `/resources/${rid}/quiz/submit`, { answers }));
    } finally {
      setBusy(false);
    }
  };
  if (!loaded) return <Loading />;

  return (
    <Card className="space-y-5" data-testid="activity-player">
      <div>
        <h2 className="font-display text-2xl font-bold">{quiz.title}</h2>
        {quiz.instructions && <p className="text-sm text-[#4B5563] mt-1">{quiz.instructions}</p>}
      </div>
      <ol className="space-y-6">
        {quiz.questions.map((q, i) => <Question key={i} rid={rid} q={q} i={i} value={answers[i]} set={(v) => set(i, v)} res={res} busy={busy} />)}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={submit} disabled={!ready || busy} data-testid="activity-submit-btn">{busy ? "Checking…" : "Check my work"}</Btn>
        {res && (
          <StatusBadge tone={res.met_target ? "ok" : "warn"} data-testid="activity-result">
            {res.score == null ? "Saved — your teacher will read your answers." : `${res.score}% — ${res.met_target ? "Wonderful! Target met." : "Have another look and try again — no rush."}`}
          </StatusBadge>
        )}
      </div>
    </Card>
  );
}
