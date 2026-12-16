import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { myAccessQuery } from "@/lib/curriculum";
import { licenceIsCurrent, makeInviteCode, schoolsQuery, todayISO, type School } from "@/lib/schools";
import { StudioLayout } from "@/components/studio/StudioLayout";
import { SchoolRoster } from "@/components/studio/SchoolRoster";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/schools")({
  head: () => ({ meta: [{ title: "Schools and licences — Global Roots Curriculum" }, { name: "robots", content: "noindex" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(myAccessQuery),
  component: SchoolsPage,
  errorComponent: () => <p className="p-8">The schools page didn't load.</p>,
});

function SchoolsPage() {
  const { data: me } = useSuspenseQuery(myAccessQuery);
  const isAdmin = me.roles.includes("admin");
  const mine = me.schools.filter((s) => s.isSchoolAdmin);
  return (
    <StudioLayout title="Schools and licences">
      <section>
        <p className="text-sm font-bold uppercase tracking-wider text-secondary">{isAdmin ? "Administrator" : "School admin"}</p>
        <h1 className="mt-1 text-3xl font-bold">{isAdmin ? "Schools and licences" : "My school"}</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Each school gets an invite code, a number of teacher seats and an end date. Teachers sign up, enter the code and get
          view-only access straight away. When the end date passes or the licence is switched off, its teachers lose access.
        </p>
      </section>
      {isAdmin ? (
        <>
          <NewSchoolForm />
          <AllSchools myId={me.userId} />
        </>
      ) : mine.length ? (
        mine.map((s) => (
          <section key={s.schoolId} className="space-y-3 rounded-2xl border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{s.name}</h2>
              <Badge variant={s.current ? "default" : "destructive"}>{s.current ? "Licence active" : "Licence ended"}</Badge>
            </div>
            <SchoolRoster schoolId={s.schoolId} schoolName={s.name} myId={me.userId} canChooseAdmins={false} />
          </section>
        ))
      ) : (
        <p>Only administrators and school admins can open this page.</p>
      )}
    </StudioLayout>
  );
}

function oneYearFrom(today: string): string {
  const [y, m, d] = today.split("-");
  return `${Number(y) + 1}-${m}-${m === "02" && d === "29" ? "28" : d}`;
}

function NewSchoolForm() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [seats, setSeats] = useState("10");
  const [expires, setExpires] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const seatLimit = Number.parseInt(seats, 10);
    if (!name.trim() || !Number.isFinite(seatLimit) || seatLimit < 1) {
      toast.error("Enter the school's name and at least 1 seat.");
      return;
    }
    setBusy(true);
    const code = makeInviteCode(name, Math.floor(Math.random() * 10000));
    const { error } = await supabase.from("schools").insert({
      name: name.trim(),
      invite_code: code,
      seat_limit: seatLimit,
      expires_on: expires || oneYearFrom(todayISO()),
      contact_email: contact.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Added ${name.trim()} — code ${code}`);
    setName("");
    setContact("");
    setExpires("");
    await qc.invalidateQueries({ queryKey: ["schools"] });
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="grid gap-3 rounded-2xl border bg-card p-5 md:grid-cols-5 md:items-end">
      <div className="md:col-span-2"><Label htmlFor="s-name">School name</Label><Input id="s-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mandeville Prep" /></div>
      <div><Label htmlFor="s-seats">Teacher seats</Label><Input id="s-seats" type="number" min={1} value={seats} onChange={(e) => setSeats(e.target.value)} /></div>
      <div><Label htmlFor="s-exp">Licence ends</Label><Input id="s-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /><p className="mt-1 text-xs text-muted-foreground">Blank = one year</p></div>
      <div><Label htmlFor="s-contact">Contact email (optional)</Label><Input id="s-contact" type="email" value={contact} onChange={(e) => setContact(e.target.value)} /></div>
      <div className="md:col-span-5"><Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add school"}</Button></div>
    </form>
  );
}

function AllSchools({ myId }: { myId: string | null }) {
  const { data: schools = [], isLoading, error } = useQuery(schoolsQuery);
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading schools…</p>;
  if (error) return <p className="text-sm text-destructive">{error.message}</p>;
  if (!schools.length) return <p className="text-sm text-muted-foreground">No schools yet. Add your first one above.</p>;
  return (
    <div className="space-y-4">
      {schools.map((s) => <SchoolCard key={s.id} school={s} used={s.used} myId={myId} />)}
    </div>
  );
}

function SchoolCard({ school, used, myId }: { school: School; used: number; myId: string | null }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const current = licenceIsCurrent(school.active, school.expires_on, todayISO());

  async function save(patch: Partial<Pick<School, "seat_limit" | "expires_on" | "active">>, message: string) {
    const { error } = await supabase.from("schools").update(patch).eq("id", school.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(message);
    await qc.invalidateQueries({ queryKey: ["schools"] });
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(school.invite_code);
      toast.success("Code copied");
    } catch {
      toast.error("Couldn't copy — select the code and copy it instead.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">{school.name}</h2>
          <Badge variant={current ? "default" : "destructive"}>{current ? "Active" : school.active ? "Ended" : "Switched off"}</Badge>
          {school.contact_email && <span className="text-sm text-muted-foreground">{school.contact_email}</span>}
        </div>
        <div className="flex items-center gap-2">
          <code className="rounded bg-muted px-2 py-1 text-sm font-semibold">{school.invite_code}</code>
          <Button variant="outline" size="sm" onClick={() => void copyCode()}>Copy code</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-4 text-sm">
        <div>
          <Label htmlFor={`seats-${school.id}`}>Seats ({used} used)</Label>
          <Input id={`seats-${school.id}`} type="number" min={1} defaultValue={school.seat_limit} className="w-28"
            onBlur={(e) => {
              const v = Number.parseInt(e.target.value, 10);
              if (Number.isFinite(v) && v >= 1 && v !== school.seat_limit) void save({ seat_limit: v }, `Seats set to ${v}`);
            }} />
        </div>
        <div>
          <Label htmlFor={`exp-${school.id}`}>Licence ends</Label>
          <Input id={`exp-${school.id}`} type="date" defaultValue={school.expires_on} className="w-44"
            onBlur={(e) => {
              if (e.target.value && e.target.value !== school.expires_on) void save({ expires_on: e.target.value }, `Licence now ends ${e.target.value}`);
            }} />
        </div>
        <Button variant="outline" size="sm" onClick={() => void save({ expires_on: oneYearFrom(school.expires_on > todayISO() ? school.expires_on : todayISO()), active: true }, "Renewed for one year")}>Renew 1 year</Button>
        <label className="flex items-center gap-2">
          <Switch checked={school.active} onCheckedChange={(v) => void save({ active: v }, v ? "Licence switched on" : "Licence switched off")} aria-label={`Licence on for ${school.name}`} />
          Licence on
        </label>
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)}>{open ? "Hide teachers" : `Show teachers (${used})`}</Button>
      </div>
      {open && <SchoolRoster schoolId={school.id} schoolName={school.name} myId={myId} canChooseAdmins />}
    </section>
  );
}
