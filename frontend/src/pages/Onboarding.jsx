import { useState } from "react";
import { useUser } from "@clerk/react";
import { GraduationCap, School } from "lucide-react";
import { Crest } from "@/components/AppShell";
import { Pill } from "@/components/WeekBar";
import { useApi } from "@/lib/api";
import { useMe } from "@/context/MeContext";

const RoleCard = ({ active, icon: Icon, title, body, ...rest }) => (
  <button type="button" {...rest}
    className={`text-left rounded-xl border-2 p-5 transition-colors ${active ? "border-[#007F4E] bg-[#E6F5EE]" : "border-[#E5E1D5] bg-white hover:bg-[#FDF6E8]"}`}>
    <Icon className="text-[#007F4E]" />
    <div className="font-bold mt-2">{title}</div>
    <div className="text-sm text-[#4B5563]">{body}</div>
  </button>
);

export default function Onboarding() {
  const { user } = useUser();
  const api = useApi();
  const { refresh } = useMe();
  const [role, setRole] = useState("student");
  const [name, setName] = useState(user?.fullName || "");
  const [grade, setGrade] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await api("post", "/me/onboard", { role, name, grade: role === "student" ? grade : null });
      await refresh();
    } catch {
      setBusy(false);
    }
  };
  const ready = name.trim() && (role === "teacher" || grade);

  return (
    <div className="min-h-screen grid place-items-center px-5 py-10">
      <div className="w-full max-w-xl bg-white rounded-2xl border border-[#E5E1D5] p-6 sm:p-8 fade-up" data-testid="onboarding-card">
        <Crest />
        <h1 className="font-display text-3xl font-bold text-[#004D2E] mt-6">Welcome! Who are you?</h1>
        <div className="grid sm:grid-cols-2 gap-3 mt-5">
          <RoleCard active={role === "student"} icon={GraduationCap} title="I'm a Student" body="Practise labs, ladders, mats and book tickets." onClick={() => setRole("student")} data-testid="role-student-btn" />
          <RoleCard active={role === "teacher"} icon={School} title="I'm a Teacher" body="Create classes, group students, import & print." onClick={() => setRole("teacher")} data-testid="role-teacher-btn" />
        </div>
        <label className="block text-sm font-semibold mt-6">Your name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} data-testid="onboarding-name-input"
          className="mt-1 w-full h-11 rounded-lg border border-[#E5E1D5] px-3 focus:outline-none focus:ring-2 focus:ring-[#007F4E]" placeholder="e.g. Keisha Brown" />
        {role === "student" && (
          <>
            <label className="block text-sm font-semibold mt-5">Your grade</label>
            <div className="flex gap-2 mt-2">
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <Pill key={g} active={grade === g} onClick={() => setGrade(g)} data-testid={`onboarding-grade-${g}`}>{g}</Pill>
              ))}
            </div>
          </>
        )}
        <p className="text-xs text-[#4B5563] mt-5">Your role can't be changed later, so pick carefully.</p>
        <button disabled={!ready || busy} onClick={submit} data-testid="onboarding-submit-btn"
          className="mt-4 w-full h-12 rounded-full bg-[#007F4E] text-white font-bold disabled:opacity-50 hover:bg-[#006640] transition-colors">
          {busy ? "Setting up…" : "Enter the Studio"}
        </button>
      </div>
    </div>
  );
}
