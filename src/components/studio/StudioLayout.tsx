import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { myAccessQuery, type AppRole } from "@/lib/curriculum";
import type { KindGroup } from "@/lib/content";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { WaitingForAccess } from "@/components/studio/JoinSchool";

export { WaitingForAccess };

interface NavItem {
  to: string;
  label: string;
  group?: KindGroup;
  adminOnly?: boolean;
  /** Hidden from view-only teachers. */
  staffOnly?: boolean;
  /** Shown to administrators and school admins. */
  schoolAdmin?: boolean;
}

export const STUDIO_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/programs", label: "Programs" },
  { to: "/calendar", label: "Calendar" },
  { to: "/content", label: "Lesson plans", group: "plans" },
  { to: "/content", label: "STEM & AI", group: "activities" },
  { to: "/content", label: "Storybooks & songs", group: "stories" },
  { to: "/content", label: "Resources", group: "library" },
  { to: "/competencies", label: "Competencies" },
  { to: "/rubric", label: "BrightSteps" },
  { to: "/thinking-tools", label: "Thinking Tools" },
  { to: "/review", label: "Review", staffOnly: true },
  { to: "/transfer", label: "Import / export", staffOnly: true },
  { to: "/structure", label: "Structure", staffOnly: true },
  { to: "/integrations", label: "Integrations", staffOnly: true },
  { to: "/team", label: "Team", adminOnly: true },
  { to: "/schools", label: "Schools", schoolAdmin: true },
];

const LINK_CLASS = "whitespace-nowrap rounded-full px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground";
const ACTIVE = { className: "bg-primary/10 font-semibold text-primary" };

/** Studio navigation. Hidden from accounts without a role; admin-only items hidden from others. */
export function StudioNav({ roles, schoolAdmin = false }: { roles: AppRole[]; schoolAdmin?: boolean }) {
  if (!roles.length) return null;
  const staff = roles.some((r) => r !== "teacher");
  const items = STUDIO_NAV.filter((i) =>
    (!i.adminOnly || roles.includes("admin")) && (!i.staffOnly || staff) && (!i.schoolAdmin || roles.includes("admin") || schoolAdmin));
  return (
    <nav aria-label="Studio" className="border-b bg-card/60">
      <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4 py-2 text-sm">
        {items.map((i) => i.group ? (
          <Link
            key={`${i.to}-${i.label}`}
            to="/content"
            search={{ group: i.group }}
            className={LINK_CLASS}
            activeProps={ACTIVE}
            activeOptions={{ includeSearch: true }}
          >
            {i.label}
          </Link>
        ) : (
          <Link key={`${i.to}-${i.label}`} to={i.to} className={LINK_CLASS} activeProps={ACTIVE}>
            {i.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function useSignOut() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}

/** Page frame for studio pages: header, navigation and the waiting state for accounts without a role. */
export function StudioLayout({ title, children, adminOnly = false }: { title: string; children: ReactNode; adminOnly?: boolean }) {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const signOut = useSignOut();
  if (!me.roles.length) return <WaitingForAccess licenceEnded={me.licenceEnded} />;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-5 py-4">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><Logo /><span className="font-display text-lg font-semibold">{title}</span></div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted-foreground md:inline">{me.profile?.display_name ?? me.email}</span>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </div>
      </header>
      <StudioNav roles={me.roles} schoolAdmin={me.schools.some((x) => x.isSchoolAdmin)} />
      <main className="mx-auto max-w-[1400px] space-y-6 p-5 md:p-8">
        {adminOnly && !me.roles.includes("admin") ? <p>Only administrators can open this page.</p> : children}
      </main>
    </div>
  );
}

