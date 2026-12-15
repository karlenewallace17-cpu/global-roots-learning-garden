import { useEffect, useState } from "react";
import { FileText, Presentation, Image as ImageIcon, File, Lock, ExternalLink } from "lucide-react";
import { useAuth } from "@clerk/react";
import { useApi } from "@/lib/api";
import { StatusBadge } from "@/components/ui-kit";

const ICONS = { pdf: FileText, pptx: Presentation, ppt: Presentation, png: ImageIcon, jpg: ImageIcon, jpeg: ImageIcon };
export const KIND_LABELS = { slides: "Slides", worksheet: "Worksheet", answer_key: "Answer key", other: "Resource" };
const INLINE = ["pdf", "png", "jpg", "jpeg", "mp3", "mp4"];

export function useOpenFile() {
  const { getToken } = useAuth();
  return async (r) => {
    const win = INLINE.includes(r.ext) ? window.open("", "_blank") : null;
    const token = await getToken();
    const res = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/resources/${r.id}/file`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      win?.close();
      throw new Error("Could not open file");
    }
    const url = URL.createObjectURL(await res.blob());
    if (win) {
      win.location.href = url;
    } else {
      const a = document.createElement("a");
      a.href = url;
      a.download = r.original_filename;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
}

export const FileChip = ({ r, onOpen }) => {
  const Icon = ICONS[r.ext] || File;
  return (
    <button onClick={() => onOpen(r)} data-testid={`lesson-file-${r.id}`}
      className="flex items-center gap-2 h-10 px-3 rounded-lg bg-white border border-[#E5E1D5] text-sm font-semibold hover:bg-[#E6F5EE] transition-colors text-left">
      <Icon size={16} className="text-[#0072A3] shrink-0" />
      <span className="truncate max-w-[220px]">{r.title}</span>
      <span className="text-[11px] text-[#4B5563] font-normal uppercase">{r.ext}</span>
      {r.audience === "teachers" && <Lock size={12} className="text-[#8C281B]" />}
      {INLINE.includes(r.ext) && <ExternalLink size={12} className="text-[#4B5563]" />}
    </button>
  );
};

export default function LessonFiles({ grade, week, subject }) {
  const api = useApi();
  const open = useOpenFile();
  const [files, setFiles] = useState([]);
  useEffect(() => {
    let live = true;
    api("get", `/resources?grade=${grade}&week=${week}&subject=${subject}`, null, { quiet: true })
      .then((r) => live && setFiles(r))
      .catch(() => live && setFiles([]));
    return () => { live = false; };
  }, [api, grade, week, subject]);
  if (!files.length) return null;
  return (
    <div className="no-print bg-[#FEF7DF] border border-[#F7CC4B] rounded-xl p-3 flex flex-wrap items-center gap-2" data-testid="lesson-files-panel">
      <StatusBadge tone="warn">Lesson files</StatusBadge>
      {files.map((r) => <FileChip key={r.id} r={r} onOpen={(x) => open(x).catch(() => {})} />)}
    </div>
  );
}
