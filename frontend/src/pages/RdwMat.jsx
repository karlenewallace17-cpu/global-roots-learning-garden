import { useState } from "react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { useMe } from "@/context/MeContext";
import { useWeekDoc } from "@/hooks/useWeekDoc";
import { GradeWeekBar, useWeekParams } from "@/components/WeekBar";
import { Card, PageTitle, PrintLink, Btn, Empty, Loading, StatusBadge, Area, Field } from "@/components/ui-kit";
import SketchPad from "@/components/SketchPad";
import LessonFiles from "@/components/LessonFiles";

const Step = ({ n, title, hint, color, children }) => (
  <Card className="fade-up">
    <div className="flex items-center gap-3">
      <span className="h-9 w-9 rounded-full grid place-items-center text-white font-bold" style={{ background: color }}>{n}</span>
      <h2 className="font-bold text-base md:text-lg">{title}</h2>
    </div>
    {hint && <p className="text-sm text-[#4B5563] mt-2 mb-3">{hint}</p>}
    {children}
  </Card>
);

function Mat({ doc, grade, week, saved, onSaved }) {
  const api = useApi();
  const { me } = useMe();
  const r = doc.rdw;
  const [f, setF] = useState({
    read_notes: saved?.read_notes || "", draw_notes: saved?.draw_notes || "", draw_sketch: saved?.draw_sketch || "",
    equation: saved?.equation || "", answer: saved?.answer ?? "", sentence: saved?.sentence || "", reflection: saved?.reflection || "",
  });
  const [result, setResult] = useState(saved?.correct);
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    const res = await api("post", "/work/rdw", { grade, week, ...f, answer: f.answer === "" ? null : Number(f.answer) });
    setResult(res.correct);
    onSaved(res);
    toast.success("Your mat is saved.");
  };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Step n="1" title="Read" color="#007F4E" hint={r.read_hint}>
        <p className="text-lg font-semibold bg-[#FDF6E8] rounded-lg p-4 leading-relaxed" data-testid="rdw-problem">{r.problem}</p>
        <Area className="mt-3" value={f.read_notes} onChange={up("read_notes")} placeholder="Key quantities, units, and the question being asked…" data-testid="rdw-read-notes" />
      </Step>
      <Step n="2" title="Draw a bar model" color="#0072A3" hint={r.draw_hint}>
        <SketchPad value={f.draw_sketch} onChange={(v) => setF((p) => ({ ...p, draw_sketch: v }))} />
        <Area className="mt-2 min-h-[64px]" value={f.draw_notes} onChange={up("draw_notes")} placeholder="Or describe your bar model in words…" data-testid="rdw-draw-notes" />
      </Step>
      <Step n="3" title="Write equation & sentence" color="#ED7665" hint={r.write_hint}>
        <Field className="w-full" value={f.equation} onChange={up("equation")} placeholder="Equation, e.g. 9 + 6 = ?" data-testid="rdw-equation" />
        <div className="flex items-center gap-2 mt-3">
          <Field className="w-40 tnum font-bold" inputMode="decimal" value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value.replace(/[^0-9.-]/g, "") })} placeholder="Answer" data-testid="rdw-answer" />
          <span className="text-sm text-[#4B5563]">{r.unit}</span>
        </div>
        <Area className="mt-3 min-h-[64px]" value={f.sentence} onChange={up("sentence")} placeholder="Answer sentence, e.g. Keisha has 15 ackees." data-testid="rdw-sentence" />
        {me?.role === "teacher" && r.answer !== undefined && <p className="mt-2 text-xs text-[#7A5800]">Teacher key: {r.answer} {r.unit}</p>}
      </Step>
      <Step n="4" title="Explain your thinking (30–60 seconds)" color="#B8860B" hint="Write what you would say in a 30–60 second explanation: how could someone check your model?">
        <Area className="min-h-[150px]" value={f.reflection} onChange={up("reflection")} placeholder="First I… then I… I know it is right because…" data-testid="rdw-reflection" />
        <p className="text-xs text-[#4B5563] mt-1 tnum">{f.reflection.trim().split(/\s+/).filter(Boolean).length} words · about 75–150 words fills a minute</p>
      </Step>
      <div className="lg:col-span-2 flex items-center gap-3">
        <Btn onClick={save} data-testid="rdw-save-btn">Save my mat</Btn>
        {result === true && <StatusBadge tone="ok" data-testid="rdw-result">Answer correct</StatusBadge>}
        {result === false && <StatusBadge tone="warn" data-testid="rdw-result">Answer not yet — revisit your bar model</StatusBadge>}
      </div>
    </div>
  );
}

export default function RdwMat() {
  const { grade, week, set } = useWeekParams();
  const { doc, work, setWork } = useWeekDoc(grade, week, "math");
  return (
    <div className="space-y-4">
      <PageTitle kicker={`Grade ${grade} · Week ${week}`} title="Read–Draw–Write Mat">
        <PrintLink kind="rdw" grade={grade} week={week} />
      </PageTitle>
      <GradeWeekBar grade={grade} week={week} onChange={set} />
      <LessonFiles grade={grade} week={week} subject="math" />
      {doc === undefined ? <Loading /> : !doc?.rdw ? <Empty>No RDW problem for this week yet.</Empty> : (
        <Mat key={`${grade}-${week}`} doc={doc} grade={grade} week={week} saved={work.rdw} onSaved={(r) => setWork({ ...work, rdw: r })} />
      )}
    </div>
  );
}
