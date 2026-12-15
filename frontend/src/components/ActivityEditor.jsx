import { useState } from "react";
import { Plus, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { Card, Btn, Field, Area, StatusBadge } from "@/components/ui-kit";

const blank = () => ({ type: "choice", question: "", options: ["", "", ""], answer_index: 0, kind: "literal", hint: "", sample_answer: "" });

function QEditor({ q, i, update, remove }) {
  const set = (patch) => update({ ...q, ...patch });
  return (
    <div className="border border-[#E5E1D5] rounded-lg p-3 space-y-2" data-testid={`edit-q${i}`}>
      <div className="flex gap-2 items-center">
        <span className="font-bold text-sm w-6">{i + 1}.</span>
        <Field className="flex-1" value={q.question} onChange={(e) => set({ question: e.target.value })} data-testid={`edit-q${i}-text`} />
        <select value={q.type} onChange={(e) => set({ type: e.target.value, options: q.options?.length ? q.options : ["", ""], answer_index: q.answer_index ?? 0 })}
          className="h-10 rounded-lg border border-[#E5E1D5] px-2 text-sm" data-testid={`edit-q${i}-type`}>
          <option value="choice">Multiple choice</option><option value="text">Written answer</option>
        </select>
        <button onClick={remove} className="h-9 w-9 grid place-items-center text-[#8C281B] rounded hover:bg-[#FDF0EE]" data-testid={`edit-q${i}-delete`}><Trash2 size={15} /></button>
      </div>
      {q.type === "choice" ? (
        <div className="pl-8 space-y-1.5">
          {q.options.map((o, oi) => (
            <label key={oi} className="flex items-center gap-2">
              <input type="radio" checked={q.answer_index === oi} onChange={() => set({ answer_index: oi })} className="accent-[#007F4E]" data-testid={`edit-q${i}-correct-${oi}`} />
              <Field className="flex-1" value={o} onChange={(e) => set({ options: q.options.map((x, j) => (j === oi ? e.target.value : x)) })} data-testid={`edit-q${i}-opt${oi}`} />
            </label>
          ))}
          <button className="text-xs font-semibold text-[#0072A3]" onClick={() => set({ options: [...q.options, ""] })} data-testid={`edit-q${i}-add-opt`}>+ Add option</button>
        </div>
      ) : (
        <div className="pl-8 grid sm:grid-cols-2 gap-2">
          <Field value={q.hint || ""} onChange={(e) => set({ hint: e.target.value })} placeholder="Hint for students" />
          <Field value={q.sample_answer || ""} onChange={(e) => set({ sample_answer: e.target.value })} placeholder="Example answer (shown after checking)" />
        </div>
      )}
    </div>
  );
}

export default function ActivityEditor({ resource, quiz, onSaved }) {
  const api = useApi();
  const [draft, setDraft] = useState(quiz);
  const [busy, setBusy] = useState(false);
  const generate = async () => {
    if (draft && !window.confirm("Replace the current activity with a new AI draft?")) return;
    setBusy(true);
    try {
      setDraft(await api("post", `/resources/${resource.id}/quiz/generate`));
      toast.success("Draft ready — check it, then publish.");
      onSaved();
    } finally {
      setBusy(false);
    }
  };
  const save = async (published) => {
    await api("put", `/resources/${resource.id}/quiz`, { ...draft, published });
    setDraft({ ...draft, published });
    toast.success(published ? "Published — students can do it now." : "Saved as draft.");
    onSaved();
  };
  const canAI = ["pdf", "pptx", "docx"].includes(resource.ext);

  if (!draft) {
    return (
      <Card className="text-center space-y-3 py-10" data-testid="activity-empty">
        <Sparkles className="mx-auto text-[#007F4E]" />
        <p className="font-semibold">Turn this file into an on-screen activity</p>
        <p className="text-sm text-[#4B5563]">AI reads the {resource.ext.toUpperCase()} and drafts the questions with your answer key. You review before students see it.</p>
        <div className="flex justify-center gap-2">
          {canAI && <Btn onClick={generate} disabled={busy} data-testid="activity-generate-btn">{busy ? "Reading the file… (up to a minute)" : "Make it interactive"}</Btn>}
          <Btn variant="ghost" onClick={() => setDraft({ title: resource.title, instructions: "", questions: [blank()], published: false })} data-testid="activity-blank-btn">Start from scratch</Btn>
        </div>
      </Card>
    );
  }
  return (
    <Card className="space-y-3" data-testid="activity-editor">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-bold text-base md:text-lg">Activity editor</h2>
        <StatusBadge tone={draft.published ? "ok" : "warn"} data-testid="activity-status">{draft.published ? "Published" : "Draft — students can't see it yet"}</StatusBadge>
        {canAI && <Btn variant="ghost" className="ml-auto" onClick={generate} disabled={busy} data-testid="activity-regenerate-btn"><Sparkles size={14} className="inline -mt-0.5" /> {busy ? "Working…" : "Redo with AI"}</Btn>}
      </div>
      <Field className="w-full" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} data-testid="activity-title" />
      <Area className="min-h-[56px]" value={draft.instructions} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} placeholder="Instructions for students" data-testid="activity-instructions" />
      {draft.questions.map((q, i) => (
        <QEditor key={i} q={q} i={i} update={(nq) => setDraft({ ...draft, questions: draft.questions.map((x, j) => (j === i ? nq : x)) })}
          remove={() => setDraft({ ...draft, questions: draft.questions.filter((_, j) => j !== i) })} />
      ))}
      <button className="text-sm font-semibold text-[#0072A3] flex items-center gap-1" onClick={() => setDraft({ ...draft, questions: [...draft.questions, blank()] })} data-testid="activity-add-question"><Plus size={15} /> Add question</button>
      <div className="flex gap-2">
        <Btn variant="ghost" onClick={() => save(false)} data-testid="activity-save-draft">Save draft</Btn>
        <Btn onClick={() => save(true)} data-testid="activity-publish-btn">{draft.published ? "Save & keep published" : "Publish to students"}</Btn>
        {draft.published && <Btn variant="ghost" onClick={() => save(false)} data-testid="activity-unpublish-btn">Unpublish</Btn>}
      </div>
    </Card>
  );
}
