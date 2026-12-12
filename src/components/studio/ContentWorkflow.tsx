import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { historyQuery, statusLabel, type AppRole, type ContentItem, type ContentStatus } from "@/lib/curriculum";
import { allowedContentTransitions } from "@/lib/content";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function StatusBadge({ status }: { status: ContentStatus }) {
  return <Badge variant={status === "approved" ? "default" : status === "changes_requested" ? "destructive" : "outline"}>{statusLabel(status)}</Badge>;
}

/** Workflow status picker limited to the transitions the user's role allows. */
export function ContentStatusControl({ item, roles }: { item: ContentItem; roles: AppRole[] }) {
  const qc = useQueryClient();
  const transitions = allowedContentTransitions(item.status, roles);
  async function change(target: ContentStatus) {
    const note = target === "changes_requested" ? window.prompt("What should the editor change?") : null;
    if (target === "changes_requested" && !note?.trim()) return;
    const { error } = await supabase.from("content_items").update({ status: target, review_note: note }).eq("id", item.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`"${item.title}" moved to ${statusLabel(target)}`);
    await qc.invalidateQueries({ queryKey: ["content"] });
    await qc.invalidateQueries({ queryKey: ["history", item.id] });
  }
  if (!transitions.length) return null;
  return (
    <Select value={item.status} onValueChange={(v: ContentStatus) => void change(v)}>
      <SelectTrigger className="mt-2 w-44" aria-label={`Change status for ${item.title}`}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={item.status} disabled>{statusLabel(item.status)}</SelectItem>
        {transitions.map((t) => <SelectItem key={t} value={t}>{statusLabel(t)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function ContentHistoryDialog({ item, onClose }: { item: ContentItem; onClose: () => void }) {
  const { data: history = [], isLoading } = useQuery(historyQuery(item.id));
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Workflow history</DialogTitle><DialogDescription>{item.title}</DialogDescription></DialogHeader>
        {isLoading ? <p className="text-sm text-muted-foreground">Loading history…</p> : (
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {history.length === 0 && <p className="text-sm text-muted-foreground">No history yet.</p>}
            {history.map((h) => (
              <div key={h.id} className="rounded-xl border p-3 text-sm">
                <p className="font-semibold">{h.from_status ? `${statusLabel(h.from_status)} → ` : ""}{statusLabel(h.to_status)}</p>
                <p className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString()}</p>
                {h.note && <p className="mt-2">{h.note}</p>}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
