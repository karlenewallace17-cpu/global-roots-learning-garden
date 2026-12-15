import { useSearchParams } from "react-router-dom";
import { useMe } from "@/context/MeContext";
import { termOf, weeksOf } from "@/lib/api";

export function useWeekParams() {
  const [params, setParams] = useSearchParams();
  const { me } = useMe();
  const grade = Number(params.get("grade")) || me?.grade || 1;
  const week = Number(params.get("week")) || 1;
  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === null || v === undefined ? next.delete(k) : next.set(k, String(v))));
    setParams(next, { replace: true });
  };
  return { grade, week, term: termOf(week), params, set };
}

const pill = (active) =>
  `px-3 h-9 min-w-9 rounded-full text-sm font-semibold tnum border transition-colors ${
    active ? "bg-[#007F4E] text-white border-[#007F4E]" : "bg-white text-[#1F2937] border-[#E5E1D5] hover:bg-[#E6F5EE]"
  }`;

export const Pill = ({ active, children, ...rest }) => (
  <button type="button" className={pill(active)} {...rest}>
    {children}
  </button>
);

export function GradeWeekBar({ grade, week, onChange }) {
  const term = termOf(week);
  return (
    <div className="no-print bg-white border border-[#E5E1D5] rounded-xl p-3 flex flex-col gap-2" data-testid="grade-week-bar">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#4B5563] w-12">Grade</span>
        {[1, 2, 3, 4, 5, 6].map((g) => (
          <Pill key={g} active={g === grade} onClick={() => onChange({ grade: g })} data-testid={`grade-pill-${g}`}>{g}</Pill>
        ))}
        <span className="text-xs font-semibold text-[#4B5563] ml-3">Term</span>
        {[1, 2, 3].map((t) => (
          <Pill key={t} active={t === term} onClick={() => onChange({ week: (t - 1) * 12 + 1 })} data-testid={`term-pill-${t}`}>{t}</Pill>
        ))}
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <span className="text-xs font-semibold text-[#4B5563] w-12 shrink-0 self-center">Week</span>
        {weeksOf(term).map((w) => (
          <Pill key={w} active={w === week} onClick={() => onChange({ week: w })} data-testid={`week-pill-${w}`}>{w}</Pill>
        ))}
      </div>
    </div>
  );
}
