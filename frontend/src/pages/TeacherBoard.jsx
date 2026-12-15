import { useCallback, useEffect, useState } from "react";
import { Plus, MessageSquarePlus, AlertTriangle, Copy } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "@/lib/api";
import { Card, PageTitle, Btn, Empty, Loading, StatusBadge, Field, Area } from "@/components/ui-kit";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function NewClass({ onCreated }) {
  const api = useApi();
  const [name, setName] = useState("");
  const [grade, setGrade] = useState(1);
  const create = async () => {
    const c = await api("post", "/classes", { name, grade: Number(grade) });
    toast.success(`Class created. Share code ${c.code} with students.`);
    setName("");
    onCreated(c);
  };
  return (
    <div className="flex flex-wrap gap-2 items-center" data-testid="new-class-form">
      <Field value={name} onChange={(e) => setName(e.target.value)} placeholder="New class name, e.g. 4B Explorers" className="w-60" data-testid="new-class-name" />
      <select value={grade} onChange={(e) => setGrade(e.target.value)} className="h-10 rounded-lg border border-[#E5E1D5] px-2 text-sm" data-testid="new-class-grade">
        {[1, 2, 3, 4, 5, 6].map((g) => <option key={g} value={g}>Grade {g}</option>)}
      </select>
      <Btn onClick={create} disabled={!name.trim()} data-testid="new-class-submit"><Plus size={15} className="inline -mt-0.5" /> Create class</Btn>
    </div>
  );
}

function NoteDialog({ student, classId, skills, onClose, onSaved }) {
  const api = useApi();
  const [note, setNote] = useState("");
  const [checkType, setCheckType] = useState("oral");
  const [ready, setReady] = useState(false);
  const save = async () => {
    await api("post", `/classes/${classId}/students/${student.user_id}/notes`, { note, check_type: checkType, ready, skill: student.focus_skill });
    toast.success("Check note saved.");
    onSaved();
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="note-dialog">
        <DialogHeader><DialogTitle>1-minute check · {student.name}</DialogTitle></DialogHeader>
        <p className="text-sm text-[#4B5563]">Focus: {skills[student.focus_skill] || "Not yet assigned"}. Corroborate before regrouping — never move a group on one score alone.</p>
        <div className="flex gap-2">
          {[["oral", "Oral check"], ["fact", "Fact check"], ["classwork", "Classwork"]].map(([k, l]) => (
            <button key={k} onClick={() => setCheckType(k)} data-testid={`note-type-${k}`}
              className={`px-3 h-9 rounded-lg text-sm font-semibold border ${checkType === k ? "bg-[#007F4E] text-white border-[#007F4E]" : "border-[#E5E1D5]"}`}>{l}</button>
          ))}
        </div>
        <Area value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you observe in the 1-minute check?" data-testid="note-text" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-[#007F4E] h-4 w-4" checked={ready} onChange={(e) => setReady(e.target.checked)} data-testid="note-ready" /> Readiness confirmed for the next level/group</label>
        <Btn onClick={save} disabled={!note.trim()} data-testid="note-save-btn">Save note</Btn>
      </DialogContent>
    </Dialog>
  );
}

function StudentCard({ s, skills, classId, onFocus, onNote }) {
  const domainLevel = s.ladder?.[s.focus_skill];
  const checkin = Object.values(s.ladder || {}).some((l) => l.needs_checkin);
  const ticket = s.book_tickets?.[0];
  const last = s.notes?.[0];
  return (
    <div className="bg-white rounded-lg border border-[#E5E1D5] p-3 space-y-2" data-testid={`student-card-${s.user_id}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="font-bold text-sm">{s.name}</div>
        <span className="text-xs text-[#4B5563]">G{s.grade}</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {domainLevel && <StatusBadge tone="info">Lvl {domainLevel.level} · {domainLevel.streak}/3</StatusBadge>}
        {!domainLevel && Object.entries(s.ladder || {}).map(([d, l]) => <StatusBadge key={d} tone="muted">{d} L{l.level}</StatusBadge>)}
        {ticket && <StatusBadge tone={ticket.score >= 85 ? "ok" : "warn"}>Ticket W{ticket.week}: {ticket.score}%</StatusBadge>}
        {checkin && <StatusBadge tone="bad"><AlertTriangle size={11} /> Check-in</StatusBadge>}
      </div>
      {last && <p className="text-xs text-[#4B5563] line-clamp-2">{last.ready ? "✓ Ready · " : ""}{last.check_type}: {last.note}</p>}
      <div className="flex gap-1.5">
        <select value={s.focus_skill || ""} onChange={(e) => onFocus(s, e.target.value || null)} data-testid={`focus-select-${s.user_id}`}
          className="flex-1 h-8 rounded-md border border-[#E5E1D5] text-xs px-1">
          <option value="">Not yet assigned</option>
          {Object.entries(skills).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button onClick={() => onNote(s)} title="Add 1-minute check note" data-testid={`add-note-${s.user_id}`} className="h-8 w-8 rounded-md bg-[#E6F5EE] text-[#004D2E] grid place-items-center"><MessageSquarePlus size={15} /></button>
      </div>
    </div>
  );
}

function Board({ classId }) {
  const api = useApi();
  const [data, setData] = useState(null);
  const [noteFor, setNoteFor] = useState(null);
  const load = useCallback(() => api("get", `/classes/${classId}/roster`).then(setData), [api, classId]);
  useEffect(() => {
    load();
  }, [load]);
  if (!data) return <Loading />;
  const skills = data.focus_skills;
  const setFocus = async (s, focus) => {
    await api("patch", `/classes/${classId}/students/${s.user_id}/focus`, { focus_skill: focus });
    load();
  };
  const columns = [...Object.keys(skills), ""];
  return (
    <div>
      <Card className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-sm">Students join with code</span>
        <span className="font-display text-2xl font-bold tracking-[0.2em] text-[#007F4E]" data-testid="class-code">{data.class.code}</span>
        <button onClick={() => { navigator.clipboard?.writeText(data.class.code); toast.success("Code copied"); }} className="text-[#0072A3]" data-testid="copy-class-code"><Copy size={16} /></button>
        <span className="text-sm text-[#4B5563] ml-auto">{data.students.length} students</span>
      </Card>
      {data.students.length === 0 ? <Empty>No students yet. Share the class code above — students enter it on their Weekly Hub.</Empty> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-5 gap-3" data-testid="grouping-board">
          {columns.map((k) => {
            const group = data.students.filter((s) => (s.focus_skill || "") === k);
            return (
              <div key={k || "none"} className="bg-[#F5EEDC] rounded-xl p-3 space-y-2" data-testid={`group-col-${k || "unassigned"}`}>
                <div className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">{skills[k] || "Not yet assigned"} <span className="tnum">({group.length})</span></div>
                {[...group].sort((a, b) => (a.ladder?.[k]?.level || 0) - (b.ladder?.[k]?.level || 0)).map((s) => (
                  <StudentCard key={s.user_id} s={s} skills={skills} classId={classId} onFocus={setFocus} onNote={setNoteFor} />
                ))}
              </div>
            );
          })}
        </div>
      )}
      {noteFor && <NoteDialog student={noteFor} classId={classId} skills={skills} onClose={() => setNoteFor(null)} onSaved={load} />}
    </div>
  );
}

export default function TeacherBoard() {
  const api = useApi();
  const [classes, setClasses] = useState(null);
  const [active, setActive] = useState(null);
  const load = useCallback(async () => {
    const cs = await api("get", "/classes");
    setClasses(cs);
    setActive((a) => a || cs[0]?.id || null);
  }, [api]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <div>
      <PageTitle kicker="Teacher" title="Class Roster & Focus-Skill Groups" />
      <Card className="mb-4 space-y-3">
        <NewClass onCreated={(c) => { setActive(c.id); load(); }} />
        {classes?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {classes.map((c) => (
              <button key={c.id} onClick={() => setActive(c.id)} data-testid={`class-tab-${c.code}`}
                className={`px-3 h-9 rounded-full text-sm font-semibold border ${active === c.id ? "bg-[#0072A3] text-white border-[#0072A3]" : "bg-white border-[#E5E1D5]"}`}>
                {c.name} · G{c.grade} <span className="tnum opacity-75">({c.student_count})</span>
              </button>
            ))}
          </div>
        )}
      </Card>
      {classes === null ? <Loading /> : !active ? <Empty>Create your first class to get a code for students.</Empty> : <Board key={active} classId={active} />}
    </div>
  );
}
