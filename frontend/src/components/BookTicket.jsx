import { useState } from "react";
import { useApi } from "@/lib/api";
import { Card, Btn, StatusBadge, Field } from "@/components/ui-kit";

export default function BookTicket({ doc, grade, week, saved, onSaved }) {
  const api = useApi();
  const items = doc.book_ticket || [];
  const [answers, setAnswers] = useState(saved?.answers || items.map(() => null));
  const [result, setResult] = useState(saved || null);
  const [title, setTitle] = useState(saved?.book_title || doc.passage_title || "");
  const submit = async () => {
    const r = await api("post", "/work/book-ticket", { grade, week, answers, book_title: title });
    setResult(r);
    onSaved(r);
  };
  const pick = (i, o) => {
    setAnswers(answers.map((a, j) => (j === i ? o : a)));
    setResult(null);
  };
  return (
    <Card id="ticket" className="fade-up" data-testid="book-ticket">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-base md:text-lg">24-Hour Book Ticket</h2>
        <StatusBadge tone="info">Target ≥ 85% · no points</StatusBadge>
      </div>
      <Field className="w-full mt-3" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book or passage title" data-testid="ticket-book-title" />
      <ol className="mt-4 space-y-4">
        {items.map((q, i) => (
          <li key={i}>
            <div className="text-sm font-semibold">{i + 1}. {q.question} <span className="text-xs text-[#4B5563] font-normal">({q.kind})</span></div>
            <div className="flex flex-wrap gap-2 mt-2">
              {q.options.map((o, oi) => {
                const chosen = answers[i] === oi;
                const mark = result?.results ? (chosen ? (result.results[i] ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#ED7665] bg-[#FDF0EE]") : "border-[#E5E1D5]") : chosen ? "border-[#0072A3] bg-[#E6F2F8]" : "border-[#E5E1D5]";
                return (
                  <button key={oi} type="button" onClick={() => pick(i, oi)} data-testid={`ticket-q${i}-opt${oi}`}
                    className={`px-3 py-2 rounded-lg border-2 text-sm text-left transition-colors ${mark}`}>{o}</button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <Btn onClick={submit} disabled={answers.some((a) => a === null)} data-testid="ticket-submit-btn">Check my ticket</Btn>
        {result?.score !== undefined && (
          <StatusBadge tone={result.met_target ? "ok" : "warn"} data-testid="ticket-result">
            {result.score}% — {result.met_target ? "Comprehension target met. Great reading!" : "Below 85% — reread the passage and try a retell."}
          </StatusBadge>
        )}
      </div>
    </Card>
  );
}
