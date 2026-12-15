import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calculator, PenTool, BookOpen, Ticket } from "lucide-react";
import { useApi, SUBJECTS, weeksOf } from "@/lib/api";
import { useMe } from "@/context/MeContext";
import { Pill, useWeekParams } from "@/components/WeekBar";
import { Card, PageTitle, Empty, Loading, StatusBadge, PrintLink, Field, Btn } from "@/components/ui-kit";

function JoinClass() {
  const api = useApi();
  const { me, refresh } = useMe();
  const [code, setCode] = useState("");
  if (me?.role !== "student") return null;
  if (me.class) {
    return <StatusBadge tone="info" data-testid="joined-class-badge">Class: {me.class.name} · {me.class.teacher_name}</StatusBadge>;
  }
  const join = async () => {
    await api("post", "/classes/join", { code });
    await refresh();
  };
  return (
    <Card className="flex flex-wrap items-center gap-3 bg-[#FEF7DF] border-[#F7CC4B]" data-testid="join-class-card">
      <div className="text-sm font-semibold">Join your teacher's class to share your progress:</div>
      <Field value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CLASS CODE" className="w-36 uppercase tracking-widest" data-testid="join-class-code-input" />
      <Btn onClick={join} disabled={code.length < 4} data-testid="join-class-submit-btn">Join</Btn>
    </Card>
  );
}

const ToolLink = ({ to, icon: Icon, label, testid }) => (
  <Link to={to} data-testid={testid} className="flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#E6F5EE] text-[#004D2E] text-sm font-semibold hover:bg-[#CFEBDD] transition-colors">
    <Icon size={15} /> {label}
  </Link>
);

function WeekCard({ item }) {
  const q = `grade=${item.grade}&week=${item.week}`;
  const math = item.subject === "math";
  return (
    <Card className="flex flex-col gap-3 fade-up" data-testid={`week-card-${item.grade}-${item.week}-${item.subject}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold tnum text-[#4B5563]">Grade {item.grade} · Term {item.term} · Week {item.week}</span>
        <StatusBadge tone={math ? "ok" : "info"}>{SUBJECTS[item.subject]}</StatusBadge>
      </div>
      <h3 className="font-bold text-base md:text-lg leading-snug">{item.title}</h3>
      {item.reading_focus && <p className="text-sm text-[#4B5563]">Focus: {item.reading_focus}</p>}
      {item.is_sample && <p className="text-[11px] text-[#7A5800]">{item.source}</p>}
      <div className="flex flex-wrap gap-2 mt-auto">
        {math ? (
          <>
            <ToolLink to={`/vedic?${q}`} icon={Calculator} label="Vedic Lab" testid={`open-vedic-${item.grade}-${item.week}`} />
            <ToolLink to={`/rdw?${q}`} icon={PenTool} label="RDW Mat" testid={`open-rdw-${item.grade}-${item.week}`} />
            <PrintLink kind="vedic" grade={item.grade} week={item.week} testid={`print-vedic-${item.grade}-${item.week}`} />
          </>
        ) : (
          <>
            <ToolLink to={`/seminar?${q}`} icon={BookOpen} label="Seminar" testid={`open-seminar-${item.grade}-${item.week}`} />
            <ToolLink to={`/seminar?${q}#ticket`} icon={Ticket} label="Book Ticket" testid={`open-ticket-${item.grade}-${item.week}`} />
            <PrintLink kind="ticket" grade={item.grade} week={item.week} testid={`print-ticket-${item.grade}-${item.week}`} />
          </>
        )}
      </div>
    </Card>
  );
}

function HubFilters({ grade, term, week, subject, set }) {
  return (
    <Card className="flex flex-col gap-3 mb-5" data-testid="hub-filters">
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs font-semibold text-[#4B5563] w-14">Grade</span>
        {[1, 2, 3, 4, 5, 6].map((g) => <Pill key={g} active={g === grade} onClick={() => set({ grade: g })} data-testid={`hub-grade-${g}`}>{g}</Pill>)}
        <span className="text-xs font-semibold text-[#4B5563] ml-2">Term</span>
        {[1, 2, 3].map((t) => <Pill key={t} active={t === term} onClick={() => set({ term: t, week: null })} data-testid={`hub-term-${t}`}>{t}</Pill>)}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 items-center">
        <span className="text-xs font-semibold text-[#4B5563] w-14 shrink-0">Week</span>
        <Pill active={!week} onClick={() => set({ week: null })} data-testid="hub-week-all">All</Pill>
        {weeksOf(term).map((w) => <Pill key={w} active={w === week} onClick={() => set({ week: w })} data-testid={`hub-week-${w}`}>{w}</Pill>)}
      </div>
      <div className="flex gap-2 items-center">
        <span className="text-xs font-semibold text-[#4B5563] w-14">Subject</span>
        {[["", "Both"], ["math", "Math G&T"], ["ela", "ELA G&T"]].map(([k, l]) => (
          <Pill key={l} active={(subject || "") === k} onClick={() => set({ subject: k || null })} data-testid={`hub-subject-${k || "all"}`}>{l}</Pill>
        ))}
      </div>
    </Card>
  );
}

export default function Hub() {
  const api = useApi();
  const { grade, params, set } = useWeekParams();
  const term = Number(params.get("term")) || 1;
  const week = Number(params.get("week")) || null;
  const subject = params.get("subject") || "";
  const [items, setItems] = useState(null);

  useEffect(() => {
    const q = new URLSearchParams({ grade, term });
    if (week) q.set("week", week);
    if (subject) q.set("subject", subject);
    setItems(null);
    api("get", `/curriculum?${q}`).then(setItems).catch(() => setItems([]));
  }, [api, grade, term, week, subject]);

  return (
    <div>
      <PageTitle kicker="Weekly Extension Hub" title={`Grade ${grade} · Term ${term}`}><JoinClass /></PageTitle>
      <HubFilters grade={grade} term={term} week={week} subject={subject} set={set} />
      {items === null ? <Loading /> : items.length === 0 ? (
        <Empty>No extensions loaded for this selection yet. Teachers can add all 36 weeks with Bulk Import.</Empty>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="hub-week-grid">
          {items.map((it) => <WeekCard key={`${it.grade}-${it.week}-${it.subject}`} item={it} />)}
        </div>
      )}
    </div>
  );
}
