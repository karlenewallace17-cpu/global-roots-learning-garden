import { digitChain, beejank } from "@/lib/api";
import { StatusBadge } from "@/components/ui-kit";

export default function BeejankChecker({ vedic, answer }) {
  const has = answer !== "" && !Number.isNaN(Number(answer));
  const b = beejank(vedic.operation, vedic.operands, has ? Number(answer) : 0);
  return (
    <div className="space-y-3" data-testid="beejank-checker">
      <div className="flex flex-wrap gap-2">
        {vedic.operands.map((n, i) => (
          <span key={i} className="px-3 py-1.5 rounded-full bg-[#E6F2F8] text-[#003D59] text-sm font-semibold tnum">
            {n}: {digitChain(n)} → <b>{b.roots[i]}</b>
          </span>
        ))}
      </div>
      <div className="text-sm tnum">
        Left side: <b>{b.combinedLabel}</b> = {b.combined} → <b className="text-[#0072A3]">{b.left}</b>
      </div>
      <div className="text-sm tnum">
        Your answer: {has ? <><b>{answer}</b>: {digitChain(Number(answer))} → <b className="text-[#0072A3]">{b.right}</b></> : <span className="text-[#4B5563]">type a mental answer above</span>}
      </div>
      {has && (
        b.match
          ? <StatusBadge tone="ok" data-testid="beejank-result">Pass — digit sums match ({b.left} = {b.right})</StatusBadge>
          : <StatusBadge tone="bad" data-testid="beejank-result">Caution — digit sums differ ({b.left} ≠ {b.right}). Re-check!</StatusBadge>
      )}
      <p className="text-xs text-[#4B5563]">
        G&T caveat: a mismatch proves an error, but a match does not guarantee correctness (322 and 232 share a digit sum).
      </p>
    </div>
  );
}
