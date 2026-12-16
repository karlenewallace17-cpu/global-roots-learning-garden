import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { contentQuery, myAccessQuery, structureQuery, STATUSES } from "@/lib/curriculum";
import { competenciesQuery } from "@/lib/competencies";
import { DAYS, kindDef, parseBody } from "@/lib/content";
import { StudioNav } from "@/components/studio/StudioLayout";
import { Logo } from "@/components/Logo";
import { WaitingForAccess } from "@/components/studio/JoinSchool";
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
      <StudioNav roles={me.roles} schoolAdmin={me.schools.some((x) => x.isSchoolAdmin)} />
      {me.roles.length === 0 ? (
        <WaitingForAccess licenceEnded={me.licenceEnded} showBack={false} />
      ) : (
        <Progress />
      )}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-3xl font-bold text-primary">{value}</p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

function Progress() {
  const { data: s } = useSuspenseQuery(structureQuery);
  const { data: items } = useSuspenseQuery(contentQuery);
  const { data: competencies } = useSuspenseQuery(competenciesQuery);
  const parsed = items.map((i) => ({ item: i, env: parseBody(i.body) }));
  const approvedPlans = (type: string, levelId: string, lang: "en" | "es") =>
    parsed.filter(({ item, env }) => item.content_type === type && item.level_id === levelId && env.lang === lang && item.status === "approved");
  const expected = s.levels.reduce((n, l) => n + l.expected_competency_count, 0);
  const published = competencies.filter((c) => c.status === "published" || c.status === "approved").length;
  const activities = parsed.filter(({ item }) => kindDef(item.content_type).group === "activities");
  const resources = parsed.filter(({ item }) => item.content_type === "resource");
  const namedDomains = s.domains.filter((d) => d.name).length;
  const namedInvestigations = s.investigations.filter((i) => i.title).length;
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
      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Learning objectives" value={`${competencies.length}/${expected}`} detail={`${published} approved or published`} />
        <Stat label="STEM, robotics & AI activities" value={activities.length} detail={`${activities.filter(({ item }) => item.status === "approved").length} approved`} />
        <Stat label="Resources" value={resources.length} detail={`${resources.filter(({ env }) => env.lang === "es").length} in Spanish`} />
        <Stat label="Structure named" value={`${namedDomains}/20 · ${namedInvestigations}/12`} detail="domains · investigations" />
      </div>
      {s.levels.map((l) => {
        const approvedWeeks = new Set(items.filter((i) => i.level_id === l.id && i.status === "approved").map((i) => i.week_number));
        const levelComps = competencies.filter((c) => c.level_id === l.id).length;
        return (
          <section key={l.id} className="rounded-2xl border bg-card p-5">
            <h2 className="text-xl font-semibold">{l.name} ({l.age_range}) — {approvedWeeks.size}/36 weeks approved</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {levelComps}/{l.expected_competency_count} competencies ·
              weekly plans {approvedPlans("weekly_plan", l.id, "en").length}/36 English, {approvedPlans("weekly_plan", l.id, "es").length}/36 Spanish ·
              daily plans {approvedPlans("daily_plan", l.id, "en").length}/{36 * DAYS.length} English, {approvedPlans("daily_plan", l.id, "es").length}/{36 * DAYS.length} Spanish
            </p>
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
