import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { rosterQuery } from "@/lib/schools";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** Teachers in one school. Studio administrators can also choose the school's admins. */
export function SchoolRoster({ schoolId, schoolName, myId, canChooseAdmins }: { schoolId: string; schoolName: string; myId: string | null; canChooseAdmins: boolean }) {
  const { data: roster = [], isLoading, error } = useQuery(rosterQuery(schoolId));
  const qc = useQueryClient();

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["school-roster", schoolId] }),
      qc.invalidateQueries({ queryKey: ["schools"] }),
      qc.invalidateQueries({ queryKey: ["team"] }),
    ]);
  }

  async function remove(userId: string, label: string) {
    if (!window.confirm(`Remove ${label} from ${schoolName}? Their seat is freed and they lose access unless they belong to another school.`)) return;
    const { error: e } = await supabase.rpc("remove_school_member", { _school_id: schoolId, _user_id: userId });
    if (e) {
      toast.error(e.message);
      return;
    }
    toast.success(`Removed ${label}`);
    await refresh();
  }

  async function setSchoolAdmin(userId: string, label: string, on: boolean) {
    const { error: e } = await supabase.from("school_members").update({ is_school_admin: on }).eq("school_id", schoolId).eq("user_id", userId);
    if (e) {
      toast.error(e.message);
      return;
    }
    toast.success(on ? `${label} can now manage ${schoolName}'s teachers` : `${label} is no longer a school admin`);
    await refresh();
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading teachers…</p>;
  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  if (!roster.length) return <p className="text-sm text-muted-foreground">No teachers have joined yet. Share the school code with them.</p>;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Teacher</TableHead>
          <TableHead>Joined</TableHead>
          <TableHead>School admin</TableHead>
          <TableHead className="text-right">Seat</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {roster.map((r) => {
          const label = r.email ?? r.display_name ?? "this teacher";
          const self = r.user_id === myId;
          return (
            <TableRow key={r.user_id}>
              <TableCell><p className="font-semibold">{r.display_name ?? r.email}</p><p className="text-xs text-muted-foreground">{r.email}{self ? " · you" : ""}</p></TableCell>
              <TableCell className="text-sm">{r.joined_at.slice(0, 10)}</TableCell>
              <TableCell>
                {canChooseAdmins ? (
                  <Checkbox aria-label={`School admin for ${label}`} checked={r.is_school_admin} onCheckedChange={(v) => void setSchoolAdmin(r.user_id, label, v === true)} />
                ) : (
                  <span className="text-sm">{r.is_school_admin ? "Yes" : "—"}</span>
                )}
              </TableCell>
              <TableCell className="text-right">
                {!self && <Button variant="outline" size="sm" onClick={() => void remove(r.user_id, label)}>Remove</Button>}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
