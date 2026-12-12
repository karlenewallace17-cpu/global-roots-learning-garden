import type { Competency } from "./competencies";

/** BrightSteps levels 0–4 are stored in the competency columns brightstep_1 … brightstep_5. */
export const BRIGHTSTEP_LEVELS = [0, 1, 2, 3, 4] as const;
export type BrightStepLevel = (typeof BRIGHTSTEP_LEVELS)[number];

export function brightstep(c: Competency, level: BrightStepLevel): string {
  return [c.brightstep_1, c.brightstep_2, c.brightstep_3, c.brightstep_4, c.brightstep_5][level] ?? "";
}
