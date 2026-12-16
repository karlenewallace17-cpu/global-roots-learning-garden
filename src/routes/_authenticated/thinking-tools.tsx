import { createFileRoute } from "@tanstack/react-router";
import { myAccessQuery } from "@/lib/curriculum";
import { THINKING_TOOLS, type ThinkingTool } from "@/lib/thinking-tools";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/thinking-tools")({
  head: () => ({
    meta: [
      { title: "Thinking Tools — Global Roots Curriculum" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(myAccessQuery);
  },
  component: ThinkingToolsPage,
  errorComponent: () => <p className="p-8">Thinking Tools didn't load.</p>,
});

function ToolCard({ tool }: { tool: ThinkingTool }) {
  return (
    <article className="rounded-2xl border bg-card p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-bold tracking-wide text-primary">{tool.name}</h2>
        <Badge variant="secondary">{tool.domain}</Badge>
      </div>
      {tool.subtitle && <p className="mt-1 text-muted-foreground">{tool.subtitle}</p>}
      <ol className="mt-4 space-y-2">
        {tool.steps.map((s, i) => (
          <li key={`${tool.name}-${i}`} className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">
              {s.letter}
            </span>
            <span>
              <span className="font-semibold">{s.word}</span> — {s.phrase}
              {s.gesture && (
                <span className="block text-sm text-muted-foreground">Gesture: {s.gesture}</span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {tool.chant && (
        <p className="mt-4 text-sm">
          <span className="font-semibold">Chant: </span>
          {tool.chant}
        </p>
      )}
      {tool.say && (
        <p className="mt-2 text-sm">
          <span className="font-semibold">Say this: </span>
          {tool.say}
        </p>
      )}
      {tool.note && <p className="mt-2 text-sm text-muted-foreground">{tool.note}</p>}
    </article>
  );
}

function ThinkingToolsPage() {
  const starters = THINKING_TOOLS.filter((t) => t.starter);
  const others = THINKING_TOOLS.filter((t) => !t.starter);
  return (
    <StudioLayout title="Thinking Tools">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">
          Classroom routines
        </p>
        <h1 className="mt-1 text-3xl font-bold">Global Roots Thinking Tools™</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          ROOTS is the universal thinking tool for every domain. Each domain also has its own short
          tool with a power word per letter, a classroom phrase and, for the starter set, a gesture
          and chant.
        </p>
      </section>
      <h2 className="text-xl font-semibold">Six starter tools</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {starters.map((t) => (
          <ToolCard key={t.name} tool={t} />
        ))}
      </div>
      <h2 className="text-xl font-semibold">Tools for the other domains</h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {others.map((t) => (
          <ToolCard key={t.name} tool={t} />
        ))}
      </div>
    </StudioLayout>
  );
}
