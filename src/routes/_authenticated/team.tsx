import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { myAccessQuery, teamQuery, type AppRole } from "@/lib/curriculum";
import { isAdmin } from "@/lib/content";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROLES: { value: AppRole; label: string; help: string }[] = [
  { value: "admin", label: "Administrator", help: "Full control, structure, team and integrations" },
  { value: "editor", label: "Editor", help: "Writes and imports content, sends it for review" },
  { value: "reviewer", label: "Reviewer", help: "Approves or requests changes; verifies sources" },
  { value: "teacher", label: "Teacher", help: "View only: reads lessons, guides, storybooks and competencies" },
];

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({ meta: [{ title: "Team and permissions — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myAccessQuery),
  component: TeamPage,
  errorComponent: () => <p className="p-8">The team page didn't load.</p>,
});

function TeamPage() {
  return (
    <StudioLayout title="Team and permissions" adminOnly>
      <TeamTable />
    </StudioLayout>
  );
}

function TeamTable() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const { data: team = [], isLoading, error } = useQuery({ ...teamQuery, enabled: isAdmin(me.roles) });
  const qc = useQueryClient();

  async function toggle(userId: string, email: string, role: AppRole, on: boolean) {
    if (on && role === "admin" && !window.confirm(`Make ${email} an administrator? Administrators can change everyone's access.`)) return;
    if (!on && !window.confirm(`Remove the ${role} role from ${email}?`)) return;
    const { error: e } = on
      ? await supabase.from("user_roles").insert({ user_id: userId, role })
      : await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
    if (e) {
      toast.error(e.message);
      return;
    }
    toast.success(on ? `Granted ${role} to ${email}` : `Removed ${role} from ${email}`);
    await qc.invalidateQueries({ queryKey: ["team"] });
  }

  return (
    <>
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">Administrator only</p>
        <h1 className="mt-1 text-3xl font-bold">Team and permissions</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">New sign-ups have no access until you grant a role. The database enforces these permissions; you can't change your own roles here, so the studio always keeps an administrator.</p>
      </section>
      <section className="rounded-2xl border bg-card p-4">
        {isLoading && <p className="text-sm text-muted-foreground">Loading team…</p>}
        {error && <p className="text-sm text-destructive">{error.message}</p>}
        <Table>
          <TableHeader><TableRow><TableHead>Person</TableHead>{ROLES.map((r) => <TableHead key={r.value} title={r.help}>{r.label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>
            {team.map((p) => {
              const self = p.id === me.userId;
              const email = p.email ?? p.display_name ?? p.id;
              return (
                <TableRow key={p.id}>
                  <TableCell><p className="font-semibold">{p.display_name ?? email}</p><p className="text-xs text-muted-foreground">{p.email}{self ? " · you" : ""}{p.roles.length === 0 ? " · waiting for access" : ""}</p></TableCell>
                  {ROLES.map((r) => (
                    <TableCell key={r.value}>
                      <Checkbox
                        aria-label={`${r.label} for ${email}`}
                        disabled={self}
                        checked={p.roles.includes(r.value)}
                        onCheckedChange={(v) => void toggle(p.id, email, r.value, v === true)}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>
    </>
  );
}
