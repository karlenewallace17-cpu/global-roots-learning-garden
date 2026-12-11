import { createFileRoute, Link } from "@tanstack/react-router";
import { Compass, Lightbulb, Sprout, CalendarRange, Layers, ListChecks, Globe2 } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Global Roots Curriculum — Early childhood learning for ages 3–6" },
      { name: "description", content: "Caribbean Roots. Global Minds. Future-Ready Learners. An international early childhood curriculum for ages 3–6." },
      { property: "og:title", content: "Global Roots Curriculum" },
      { property: "og:description", content: "Caribbean Roots. Global Minds. Future-Ready Learners." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const LEVELS = [
  { name: "Little Explorers", ages: "Ages 3–4", icon: Compass, tone: "bg-primary text-primary-foreground" },
  { name: "Little Discoverers", ages: "Ages 4–5", icon: Sprout, tone: "bg-secondary text-secondary-foreground" },
  { name: "Little Innovators", ages: "Ages 5–6", icon: Lightbulb, tone: "bg-coral text-coral-foreground" },
];

const STRUCTURE = [
  { n: "3", label: "Terms", icon: CalendarRange },
  { n: "36", label: "Weeks", icon: Layers },
  { n: "12", label: "Investigations", icon: ListChecks },
  { n: "20", label: "Learning domains", icon: Globe2 },
];

function Index() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-lg font-semibold">Global Roots Curriculum</span>
        </Link>
        <Button asChild variant="outline" className="rounded-full">
          <Link to="/auth">Team sign in</Link>
        </Button>
      </header>

      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 md:grid-cols-2 md:pt-16">
          <div>
            <p className="mb-4 inline-block rounded-full bg-accent px-4 py-1 text-sm font-bold text-accent-foreground">
              Early childhood · Ages 3–6
            </p>
            <h1 className="text-4xl font-bold leading-tight text-foreground md:text-6xl">
              Caribbean Roots.
              <br />
              <span className="text-primary">Global Minds.</span>
              <br />
              <span className="text-secondary">Future-Ready Learners.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">
              An international early childhood curriculum, organised into three developmental levels and a full
              school year of investigations.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full">
                <a href="#levels">Explore the levels</a>
              </Button>
            </div>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-md" aria-hidden="true">
            <div className="absolute right-6 top-4 h-40 w-40 rounded-full bg-sunshine shadow-soft" />
            <div className="absolute bottom-0 left-0 right-0 h-2/3 rounded-[3rem] bg-hero" />
            <div className="absolute bottom-10 left-8 h-24 w-24 rounded-full bg-coral" />
            <svg viewBox="0 0 400 80" className="absolute bottom-24 left-0 w-full fill-background/30">
              <path d="M0 40c50-30 100-30 150 0s100 30 150 0 100-30 100-30v70H0z" />
            </svg>
            <div className="absolute bottom-8 right-8 rounded-2xl bg-card px-5 py-4 shadow-soft">
              <p className="font-display text-3xl font-bold text-primary">3 · 36 · 12 · 20</p>
              <p className="text-sm text-muted-foreground">terms · weeks · investigations · domains</p>
            </div>
          </div>
        </div>
      </section>

      <section id="levels" className="bg-card py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold md:text-4xl">Three developmental levels</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">Each level follows the same year structure, pitched to how children grow.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {LEVELS.map((l) => (
              <div key={l.name} className="rounded-3xl border bg-background p-7 shadow-soft">
                <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${l.tone}`}>
                  <l.icon className="h-7 w-7" />
                </div>
                <h3 className="text-2xl font-semibold">{l.name}</h3>
                <p className="mt-1 font-bold text-muted-foreground">{l.ages}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold md:text-4xl">A full year, carefully structured</h2>
          <div className="mt-10 grid grid-cols-2 gap-5 md:grid-cols-4">
            {STRUCTURE.map((s) => (
              <div key={s.label} className="rounded-3xl bg-muted p-6 text-center">
                <s.icon className="mx-auto h-7 w-7 text-secondary" />
                <p className="mt-3 font-display text-5xl font-bold text-primary">{s.n}</p>
                <p className="mt-1 font-semibold">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        © Global Roots Curriculum · Caribbean Roots. Global Minds. Future-Ready Learners.
      </footer>
    </div>
  );
}
