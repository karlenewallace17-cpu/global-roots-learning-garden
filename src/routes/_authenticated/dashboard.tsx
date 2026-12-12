import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { contentQuery, myAccessQuery, structureQuery, STATUSES } from "@/lib/curriculum";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Global Roots Curriculum" },
      { name: "description", content: "Curriculum production dashboard." },
      { property: "og:title", content: "Dashboard — Global Roots Curriculum" },
      { property: "og:description", content: "Curriculum production dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myAccessQuery),
  component: Dashboard,
  errorComponent: () => <p className="p-8">The dashboard didn't load.</p>,
  notFoundComponent: () => <p className="p-8">Not found.</p>,
});

function Dashboard() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b bg-card px-6 py-4">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="font-display text-lg font-semibold">Curriculum dashboard</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {me.roles.length > 0 && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/competencies">Competency management</Link>
            </Button>
          )}
          <span className="text-muted-foreground">{me.profile?.display_name ?? me.email}</span>
          <Button variant="outline" size="sm" onClick={signOut}>Sign out</Button>
        </div>
      </header>
      {me.roles.length === 0 ? (
        <p className="p-8">Your account is waiting for an administrator to grant access.</p>
      ) : (
        <Progress />
      )}
    </div>
  );
}

function Progress() {
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="grid gap-4 md:grid-cols-5">
        {STATUSES.map((st) => (
          <div key={st.value} className="rounded-2xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">{st.label}</p>
            <p className="font-display text-3xl font-bold text-primary">{items.filter((i) => i.status === st.value).length}</p>
          </div>
        ))}
      </div>
      {s.levels.map((l) => {
        const approvedWeeks = new Set(items.filter((i) => i.level_id === l.id && i.status === "approved").map((i) => i.week_number));
        return (
          <section key={l.id} className="rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">{l.name} ({l.age_range}) — {approvedWeeks.size}/36 weeks approved</h2>
            <div className="mt-3 grid grid-cols-12 gap-1">
              {Array.from({ length: 36 }, (_, k) => k + 1).map((w) => (
                <div key={w} title={`Week ${w}`} className={`h-6 rounded text-center text-xs leading-6 ${approvedWeeks.has(w) ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{w}</div>
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}
