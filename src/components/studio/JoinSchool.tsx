import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { normaliseCode } from "@/lib/schools";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Lets a teacher join their school with its invite code; on success they get view-only Teacher access. */
export function JoinSchoolForm() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = normaliseCode(code);
    if (!value) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("redeem_school_code", { _code: value });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Welcome! You've joined ${data ?? "your school"}.`);
    await qc.invalidateQueries();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-6 max-w-md space-y-2 rounded-2xl border bg-card p-4">
      <Label htmlFor="school-code" className="font-semibold">Have a school code?</Label>
      <p className="text-sm text-muted-foreground">Enter the code your school gave you to get teacher access straight away.</p>
      <div className="flex gap-2">
        <Input id="school-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. MANDEVILLE-PREP-4821" autoComplete="off" />
        <Button type="submit" disabled={busy || !code.trim()}>{busy ? "Joining…" : "Join"}</Button>
      </div>
    </form>
  );
}

/** Shown to signed-in accounts with no access yet, or whose school licence has ended. */
export function WaitingForAccess({ licenceEnded = false, showBack = true }: { licenceEnded?: boolean; showBack?: boolean }) {
  return (
    <div className="min-h-screen bg-background p-8">
      {licenceEnded ? (
        <p>Your school's Global Roots licence has ended. Ask your school to renew it, or enter a new school code.</p>
      ) : (
        <p>Your account is waiting for an administrator to grant access.</p>
      )}
      <JoinSchoolForm />
      {showBack && <Button asChild variant="outline" className="mt-4"><Link to="/dashboard">Back to dashboard</Link></Button>}
    </div>
  );
}
