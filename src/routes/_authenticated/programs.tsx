import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { myAccessQuery } from "@/lib/curriculum";
import { PROGRAMS, type ProgramStatus } from "@/lib/programs";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/programs")({
  head: () => ({
    meta: [{ title: "Programs — Global Roots Curriculum" }, { name: "robots", content: "noindex" }],
  }),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(myAccessQuery);
  },
  component: ProgramsPage,
  errorComponent: () => <p className="p-8">Programs didn't load.</p>,
});

const STATUS_LABEL: Record<ProgramStatus, string> = {
  live: "Live",
  in_studio: "In this studio",
  coming_soon: "Coming soon",
};

function ProgramsPage() {
  return (
    <StudioLayout title="Global Roots Programs">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">One family</p>
        <h1 className="mt-1 text-3xl font-bold">Global Roots Programs</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Every Global Roots program in one place. Programs marked “Coming soon” are saved and being
          prepared for hosting.
        </p>
      </section>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PROGRAMS.map((p) => (
          <article key={p.name} className="flex flex-col rounded-2xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <Badge variant={p.status === "coming_soon" ? "outline" : "secondary"}>
                {STATUS_LABEL[p.status]}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{p.ages}</p>
            <p className="mt-2 flex-1 text-sm">{p.description}</p>
            <div className="mt-4">
              {p.internal ? (
                <Link
                  to={p.internal}
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Open
                </Link>
              ) : p.url ? (
                <a
                  href={p.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  Open <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </StudioLayout>
  );
}
