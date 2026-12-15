import { useMemo, useState } from "react";
import { Check } from "lucide-react";

const splitPlaces = (n) => {
  const digits = String(n).split("");
  return digits.map((d, i) => Number(d) * 10 ** (digits.length - 1 - i)).filter((v) => v !== 0);
};

export default function AreaModel({ a, b, onChange }) {
  const cols = useMemo(() => splitPlaces(a), [a]);
  const rows = useMemo(() => splitPlaces(b), [b]);
  const [cells, setCells] = useState({});
  const [total, setTotal] = useState("");
  const update = (k, v) => {
    const next = { ...cells, [k]: v };
    setCells(next);
    onChange?.({ cells: next, total });
  };
  const sum = rows.reduce((s, r) => s + cols.reduce((t, c) => t + r * c, 0), 0);
  const filled = rows.every((r, i) => cols.every((c, j) => Number(cells[`${i}-${j}`]) === r * c));

  return (
    <div data-testid="area-model">
      <div className="inline-grid gap-1.5" style={{ gridTemplateColumns: `56px repeat(${cols.length}, minmax(72px, 1fr))` }}>
        <div className="grid place-items-center text-xs font-bold text-[#4B5563]">×</div>
        {cols.map((c) => <div key={c} className="text-center font-bold text-[#0072A3] tnum">{c}</div>)}
        {rows.map((r, i) => (
          <Row key={r} r={r} i={i} cols={cols} cells={cells} update={update} />
        ))}
      </div>
      <div className="flex items-center gap-2 mt-4">
        <span className="text-sm font-semibold">Add the parts:</span>
        <input value={total} inputMode="numeric" data-testid="area-total-input"
          onChange={(e) => { setTotal(e.target.value); onChange?.({ cells, total: e.target.value }); }}
          className={`h-10 w-32 rounded-lg border px-3 tnum font-bold ${Number(total) === sum && filled ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#E5E1D5]"}`} />
        {Number(total) === sum && filled && <span className="text-sm font-bold text-[#007F4E] flex items-center gap-1" data-testid="area-proof-complete"><Check size={16} /> Proof complete</span>}
      </div>
    </div>
  );
}

function Row({ r, i, cols, cells, update }) {
  return (
    <>
      <div className="grid place-items-center font-bold text-[#0072A3] tnum">{r}</div>
      {cols.map((c, j) => {
        const k = `${i}-${j}`;
        const ok = Number(cells[k]) === r * c && cells[k] !== "" && cells[k] !== undefined;
        return (
          <input key={k} value={cells[k] || ""} inputMode="numeric" onChange={(e) => update(k, e.target.value)} data-testid={`area-cell-${k}`}
            className={`h-14 rounded-lg border-2 text-center tnum font-bold text-lg focus:outline-none ${ok ? "border-[#007F4E] bg-[#E6F5EE]" : "border-dashed border-[#E5E1D5] bg-[#FDF6E8]"}`}
            placeholder={`${c}×${r}`} />
        );
      })}
    </>
  );
}
