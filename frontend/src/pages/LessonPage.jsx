import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Presentation, ListChecks, Users } from "lucide-react";
import { toast } from "sonner";
import { useApi, SUBJECTS } from "@/lib/api";
import { useMe } from "@/context/MeContext";
import { Card, Btn, Loading, Empty, StatusBadge } from "@/components/ui-kit";
import { KIND_LABELS, useOpenFile } from "@/components/LessonFiles";
import SlideDeck from "@/components/SlideDeck";
import ActivityPlayer from "@/components/ActivityPlayer";
import ActivityEditor from "@/components/ActivityEditor";
import Submissions from "@/components/Submissions";

const Tab = ({ active, icon: Icon, children, ...rest }) => (
  <button className={`flex items-center gap-1.5 px-4 h-10 rounded-lg text-sm font-bold border-2 transition-colors ${active ? "bg-[#007F4E] text-white border-[#007F4E]" : "bg-white border-[#E5E1D5] hover:bg-[#E6F5EE]"}`} {...rest}>
    <Icon size={16} /> {children}
  </button>
);

function ActivityTab({ r, teacher, reload }) {
  const api = useApi();
  const [quiz, setQuiz] = useState(undefined);
  useEffect(() => {
    if (!r.quiz_status) return setQuiz(null);
    api("get", `/resources/${r.id}/quiz`, null, { quiet: true }).then(setQuiz).catch(() => setQuiz(null));
    return undefined;
  }, [api, r.id, r.quiz_status]);
  if (quiz === undefined) return <Loading />;
  if (!teacher) return quiz ? <ActivityPlayer rid={r.id} quiz={quiz} /> : <Empty>No activity for this file yet.</Empty>;
  return (
    <div className="space-y-4">
      <ActivityEditor key={quiz ? "q" : "none"} resource={r} quiz={quiz} onSaved={reload} />
      {quiz?.published && <><h3 className="font-bold text-sm text-[#4B5563]">Student view (try it)</h3><ActivityPlayer key={quiz.updated_at} rid={r.id} quiz={quiz} restore={false} /></>}
    </div>
  );
}

export default function LessonPage() {
  const { rid } = useParams();
  const api = useApi();
  const { me } = useMe();
  const open = useOpenFile();
  const teacher = me?.role === "teacher";
  const [r, setR] = useState(undefined);
  const [tab, setTab] = useState(null);
  const [building, setBuilding] = useState(false);
  const load = useCallback(() => api("get", `/resources/${rid}`, null, { quiet: true }).then(setR).catch(() => setR(null)), [api, rid]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (r && !tab) setTab(r.slide_count ? "slides" : "activity");
  }, [r, tab]);

  if (r === undefined) return <Loading />;
  if (!r) return <Empty>This lesson file isn't available.</Empty>;
  const buildSlides = async () => {
    setBuilding(true);
    try {
      await api("post", `/resources/${rid}/slides`);
      toast.success("Slide preview ready");
      await load();
      setTab("slides");
    } finally {
      setBuilding(false);
    }
  };
  const showActivity = teacher || r.quiz_status === "published";

  return (
    <div className="space-y-4">
      <Link to={`/library?grade=${r.grade}&term=${r.term}`} className="no-print text-sm font-semibold text-[#0072A3] flex items-center gap-1" data-testid="lesson-back-link"><ArrowLeft size={15} /> Lesson Library</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-[#0072A3]">Grade {r.grade} · Term {r.term} · Week {r.week} · {SUBJECTS[r.subject]}</div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#004D2E]" data-testid="lesson-title">{r.title}</h1>
          <div className="flex gap-2 mt-2">
            <StatusBadge tone="muted">{KIND_LABELS[r.kind]}</StatusBadge>
            {r.audience === "teachers" && <StatusBadge tone="bad">File: teachers only</StatusBadge>}
          </div>
        </div>
        {!r.file_locked && <Btn variant="ghost" onClick={() => open(r).catch(() => toast.error("Could not open the file"))} data-testid="lesson-download-btn"><Download size={15} className="inline -mt-0.5" /> Open original {r.ext.toUpperCase()}</Btn>}
      </div>
      <div className="flex flex-wrap gap-2">
        {r.slide_count > 0 && <Tab active={tab === "slides"} icon={Presentation} onClick={() => setTab("slides")} data-testid="lesson-tab-slides">Slides ({r.slide_count})</Tab>}
        {showActivity && <Tab active={tab === "activity"} icon={ListChecks} onClick={() => setTab("activity")} data-testid="lesson-tab-activity">Activity{teacher && r.quiz_status ? ` · ${r.quiz_status}` : ""}</Tab>}
        {teacher && r.quiz_status && <Tab active={tab === "answers"} icon={Users} onClick={() => setTab("answers")} data-testid="lesson-tab-answers">Student answers</Tab>}
        {teacher && r.ext === "pptx" && !r.slide_count && <Btn onClick={buildSlides} disabled={building} data-testid="lesson-build-slides-btn">{building ? "Building preview…" : "Build slide preview"}</Btn>}
      </div>
      {tab === "slides" && r.slide_count > 0 && <SlideDeck rid={r.id} showNotes={teacher} />}
      {tab === "activity" && showActivity && <ActivityTab r={r} teacher={teacher} reload={load} />}
      {tab === "answers" && teacher && <Submissions rid={r.id} />}
      {!showActivity && !r.slide_count && (
        <Card className="text-sm text-[#4B5563]">Open the original file above to use this lesson.</Card>
      )}
    </div>
  );
}
