import type { Competency } from "./competencies";

/**
 * BrightSteps assessment scale, levels 0–4, with the official labels. The descriptors are
 * stored in the competency columns brightstep_1 … brightstep_5 (level 0 = brightstep_1).
 */
export const BRIGHTSTEP_LEVELS = [0, 1, 2, 3, 4] as const;
export type BrightStepLevel = (typeof BRIGHTSTEP_LEVELS)[number];

export const BRIGHTSTEP_LABELS: Record<BrightStepLevel, string> = {
  0: "Not Yet Observed",
  1: "Emerging",
  2: "Developing",
  3: "Independent",
  4: "Extending",
};

export const BRIGHTSTEP_COLUMNS = {
  0: "brightstep_1",
  1: "brightstep_2",
  2: "brightstep_3",
  3: "brightstep_4",
  4: "brightstep_5",
} as const satisfies Record<BrightStepLevel, string>;

export function brightstepLabel(level: BrightStepLevel): string {
  return `Level ${level} · ${BRIGHTSTEP_LABELS[level]}`;
}

export function brightstep(c: Pick<Competency, (typeof BRIGHTSTEP_COLUMNS)[BrightStepLevel]>, level: BrightStepLevel): string {
  return c[BRIGHTSTEP_COLUMNS[level]];
}
