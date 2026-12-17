export type ProgramStatus = "live" | "in_studio" | "coming_soon";
export interface Program {
  name: string;
  ages: string;
  description: string;
  status: ProgramStatus;
  url?: string;
  internal?: string;
}

/** The Global Roots family of programs. Update a url once a program is hosted. */
export const PROGRAMS: Program[] = [
  {
    name: "Global Roots Learning Garden",
    ages: "Ages 3–6",
    description:
      "36-week curriculum: daily lessons, weekly guides, STEM, storybooks and songs, BrightSteps.",
    status: "in_studio",
    internal: "/dashboard",
  },
  {
    name: "Thinking Tools™",
    ages: "Ages 3–6",
    description:
      "ROOTS and one short thinking routine per domain, with phrases, gestures and chants.",
    status: "in_studio",
    internal: "/thinking-tools",
  },
  {
    name: "Global Roots Literacy & Assessment Hub",
    ages: "Grades 1, 3, 4 and 6",
    description:
      "Placement test, structured phonics lessons, fluency checks, Patwa–SJE bridge and MoESYI-style practice.",
    status: "coming_soon",
  },
  {
    name: "Global Math Excellence (GME)",
    ages: "K–Grade 5",
    description:
      "Caribbean-first mathematics with mastery, mental maths and problem-solving, plus K–5 reading checks (pilot).",
    status: "live",
    url: "https://gme.globalrootslearning.org",
  },
  {
    name: "Elementa STEM",
    ages: "K–Grade 5",
    description: "Hands-on STEM topics built from the Global Roots STEM curriculum.",
    status: "coming_soon",
  },
  {
    name: "Roots GT Studio",
    ages: "Grades 1–6",
    description:
      "Gifted and talented enrichment: mental maths with proof, close reading and growth.",
    status: "coming_soon",
  },
];
