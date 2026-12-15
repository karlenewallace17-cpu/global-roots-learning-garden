import { useSearchParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Printer, ArrowLeft } from "lucide-react";
import { useMe } from "@/context/MeContext";
import { useWeekDoc } from "@/hooks/useWeekDoc";
import { Btn, Empty, Loading } from "@/components/ui-kit";

const Box = ({ title, h = 120, children }) => (
  <div className="print-box border-2 border-[#1F2937] rounded-lg p-3 mb-3 break-inside-avoid">
    <div className="text-xs font-bold uppercase tracking-wide">{title}</div>
    {children}
    {h > 0 && <div style={{ height: h }} />}
  </div>
);

const Header = ({ title, doc }) => (
  <div className="border-b-2 border-black pb-2 mb-4">
    <div className="flex justify-between text-xs"><span>Global Roots: Gifted & Talented Studio</span><span>Grade {doc.grade} · Term {doc.term} · Week {doc.week}</span></div>
    <h1 className="text-2xl font-bold mt-1">{title}</h1>
    <div className="flex gap-6 text-sm mt-2"><span>Name: ______________________</span><span>Date: ____________</span></div>
  </div>
);

function VedicSheet({ doc, keyOn }) {
  const v = doc.vedic;
  return (
    <>
      <Header title={`Vedic "Speed + Proof" Card — ${v.sutra_name}`} doc={doc} />
      <p className="text-sm mb-3">{v.context}</p>
      <Box title={`(a) Problem & Vedic Sutra: ${v.sutra}`} h={40}><div className="text-3xl font-bold mt-2">{v.expression} = ______</div></Box>
      <Box title="(b) Singapore Bar Model / Area-Model Proof" h={200}><p className="text-sm">{v.proof_prompt}</p></Box>
      <Box title="(c) Beejank Check (Pass / Caution)" h={70}><p className="text-sm">Digit sum of each number → combine → compare with the digit sum of your answer.</p></Box>
      {keyOn && <Box title="Teacher answer key" h={0}><p className="text-sm">Answer: {v.answer}. Steps: {v.method_steps.join("; ")}. Proof: {v.proof_example}</p></Box>}
    </>
  );
}

function RdwSheet({ doc, keyOn }) {
  const r = doc.rdw;
  return (
    <>
      <Header title="Read–Draw–Write + Explain Your Thinking Mat" doc={doc} />
      <Box title="1. Read" h={30}><p className="text-base mt-1">{r.problem}</p><p className="text-xs mt-1">{r.read_hint}</p></Box>
      <Box title="2. Draw" h={190}><p className="text-xs">{r.draw_hint}</p></Box>
      <Box title="3. Write" h={90}><p className="text-xs">{r.write_hint}</p></Box>
      <Box title="4. Critique / Explain" h={90}><p className="text-xs">Share one way your model could be checked — or explain your thinking in 30–60 seconds.</p></Box>
      {keyOn && <Box title="Teacher answer key" h={0}><p className="text-sm">{r.answer} {r.unit}</p></Box>}
    </>
  );
}

function TicketSheet({ doc, keyOn }) {
  return (
    <>
      <Header title={`Book Ticket & Seminar — ${doc.passage_title}`} doc={doc} />
      <Box title="Passage" h={0}><p className="text-sm mt-1 leading-relaxed">{doc.passage}</p></Box>
      <Box title="Book Ticket (target ≥ 85%)" h={0}>
        <ol className="text-sm mt-2 space-y-2">
          {doc.book_ticket?.map((q, i) => (
            <li key={i}>{i + 1}. {q.question}<div className="flex flex-wrap gap-4 ml-4 mt-1">{q.options.map((o, oi) => <span key={oi}>○ {o}{keyOn && q.answer_index === oi ? " ✓" : ""}</span>)}</div></li>
          ))}
        </ol>
      </Box>
      <Box title={`Seminar question: ${doc.seminar_question}`} h={80}>
        <p className="text-xs mt-1">Frames: {(doc.sentence_frames || []).slice(0, 3).join(" | ")}</p>
      </Box>
      <Box title="Self-check" h={0}><p className="text-sm mt-1">☐ Cited text evidence ☐ Built on a peer's idea ☐ Used SJE / clear register &nbsp; Next goal: ____________</p></Box>
    </>
  );
}

const KINDS = { vedic: ["math", VedicSheet, "vedic"], rdw: ["math", RdwSheet, "rdw"], ticket: ["ela", TicketSheet, "book_ticket"] };

export default function PrintView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { me } = useMe();
  const kind = KINDS[params.get("kind")] ? params.get("kind") : "vedic";
  const grade = Number(params.get("grade")) || 1;
  const week = Number(params.get("week")) || 1;
  const [subject, Sheet, field] = KINDS[kind];
  const { doc } = useWeekDoc(grade, week, subject);
  const [keyOn, setKeyOn] = useState(false);
  const isTeacher = me?.role === "teacher";
  return (
    <div className="max-w-[8.5in] mx-auto">
      <div className="no-print flex flex-wrap items-center gap-2 mb-4">
        <Btn variant="ghost" onClick={() => navigate(-1)} data-testid="print-back-btn"><ArrowLeft size={15} className="inline -mt-0.5" /> Back</Btn>
        <Btn onClick={() => window.print()} data-testid="print-now-btn"><Printer size={15} className="inline -mt-0.5" /> Print</Btn>
        {isTeacher && (
          <label className="flex items-center gap-2 text-sm ml-2"><input type="checkbox" className="accent-[#007F4E]" checked={keyOn} onChange={(e) => setKeyOn(e.target.checked)} data-testid="print-answer-key-toggle" /> Include answer key</label>
        )}
      </div>
      {doc === undefined ? <Loading /> : !doc?.[field] ? <Empty>Nothing to print for this week yet.</Empty> : (
        <div className="print-sheet bg-white p-8 rounded-xl border border-[#E5E1D5] text-black" data-testid="print-sheet">
          <Sheet doc={doc} keyOn={isTeacher && keyOn} />
        </div>
      )}
    </div>
  );
}
