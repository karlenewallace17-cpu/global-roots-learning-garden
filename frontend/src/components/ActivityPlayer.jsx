import { useState } from "react";
import { Card, Btn, StatusBadge, Area } from "@/components/ui-kit";
import { useApi } from "@/lib/api";

function ChoiceQ({ q, i, value, onPick, result }) {
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {q.options.map((o, oi) => {
        const chosen = value === oi;
        const tone = result != null && chosen ? (result ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#ED7665] bg-[#FDF0EE]") : chosen ? "border-[#0072A3] bg-[#E6F2F8]" : "border-[#E5E1D5] bg-white";
        return (
          <button key={oi} type="button" onClick={() => onPick(oi)} data-testid={`activity-q${i}-opt${oi}`}
            className={`px-4 py-3 rounded-xl border-2 text-base font-semibold transition-colors ${tone}`}>{o}</button>
        );
      })}
    </div>
  );
}

export default function ActivityPlayer({ rid, quiz }) {
  const api = useApi();
  const [answers, setAnswers] = useState(quiz.questions.map((q) => (q.type === "choice" ? null : "")));
  const [res, setRes] = useState(null);
  const set = (i, v) => {
    setAnswers(answers.map((a, j) => (j === i ? v : a)));
    setRes(null);
  };
  const ready = answers.every((a, i) => (quiz.questions[i].type === "choice" ? a !== null : String(a).trim()));
  const submit = async () => setRes(await api("post", `/resources/${rid}/quiz/submit`, { answers }));

  return (
    <Card className="space-y-5" data-testid="activity-player">
      <div>
        <h2 className="font-display text-2xl font-bold">{quiz.title}</h2>
        {quiz.instructions && <p className="text-sm text-[#4B5563] mt-1">{quiz.instructions}</p>}
      </div>
      <ol className="space-y-5">
        {quiz.questions.map((q, i) => (
          <li key={i} data-testid={`activity-q${i}`}>
            <div className="font-semibold">{i + 1}. {q.question}</div>
            {q.type === "choice" ? (
              <ChoiceQ q={q} i={i} value={answers[i]} onPick={(v) => set(i, v)} result={res?.results?.[i]} />
            ) : (
              <>
                {q.hint && <p className="text-xs text-[#4B5563] mt-1">{q.hint}</p>}
                <Area className="mt-2 min-h-[64px]" value={answers[i]} onChange={(e) => set(i, e.target.value)} data-testid={`activity-q${i}-text`} placeholder="Type your answer…" />
                {res?.sample_answers?.[i] && <p className="text-xs bg-[#E6F2F8] rounded p-2 mt-1">Teacher's example: {res.sample_answers[i]}</p>}
              </>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={submit} disabled={!ready} data-testid="activity-submit-btn">Check my work</Btn>
        {res && (
          <StatusBadge tone={res.met_target ? "ok" : "warn"} data-testid="activity-result">
            {res.score == null ? "Saved — your teacher will read your answers." : `${res.score}% — ${res.met_target ? "Wonderful! Target met." : "Have another look and try again — no rush."}`}
          </StatusBadge>
        )}
      </div>
    </Card>
  );
}
