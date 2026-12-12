/**
 * Near-duplicate detection for learning objectives (adapted from the Phase 4 import package).
 * Compares significant words (3+ letters, accents and punctuation ignored) with Jaccard similarity.
 */

export const NEAR_DUPLICATE_THRESHOLD = 0.85;

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function words(s: string): Set<string> {
  return new Set(normalizeText(s).split(" ").filter((w) => w.length > 2));
}

/** Share of significant words the two texts have in common, 0–1. */
export function similarity(a: string, b: string): number {
  const A = words(a);
  const B = words(b);
  if (A.size === 0 || B.size === 0) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared += 1;
  return shared / (A.size + B.size - shared);
}

export interface Candidate {
  /** Shown in the warning, e.g. "EXP-012 (row 4)" or "EXP-003 (already saved)". */
  label: string;
  /** Texts are only compared inside the same group, e.g. level + domain. */
  group: string;
  text: string;
}

/** For each incoming item, the labels of earlier incoming or existing items it nearly duplicates. */
export function nearDuplicates(incoming: Candidate[], existing: Candidate[], threshold = NEAR_DUPLICATE_THRESHOLD): string[][] {
  const pool = [...existing];
  return incoming.map((item) => {
    const matches = item.text.trim()
      ? pool.filter((o) => o.group === item.group && similarity(item.text, o.text) >= threshold).map((o) => o.label)
      : [];
    pool.push(item);
    return matches;
  });
}
