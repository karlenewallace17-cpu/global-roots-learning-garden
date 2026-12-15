import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { UserButton } from "@clerk/react";
import { BookOpen, Calculator, LayoutGrid, Layers, PenTool, Users, Upload, Sprout, Library } from "lucide-react";
import { useMe } from "@/context/MeContext";

const STUDENT_NAV = [
  { to: "/hub", label: "Weekly Hub", icon: LayoutGrid },
  { to: "/library", label: "Lesson Library", icon: Library },
  { to: "/vedic", label: "Vedic Lab", icon: Calculator },
  { to: "/ladder", label: "Mastery Ladder", icon: Layers },
  { to: "/rdw", label: "RDW Mat", icon: PenTool },
  { to: "/seminar", label: "Seminar & Book Ticket", icon: BookOpen },
];
const TEACHER_NAV = [
  { to: "/teacher", label: "Grouping Board", icon: Users },
  { to: "/teacher/import", label: "Bulk Import", icon: Upload },
  ...STUDENT_NAV,
];

export const Crest = () => (
  <div className="flex items-center gap-2">
    <span className="h-9 w-9 rounded-full bg-[#007F4E] grid place-items-center text-[#F7CC4B]">
      <Sprout size={20} />
    </span>
    <div className="leading-tight">
      <div className="font-display font-bold text-[17px] text-[#004D2E]">Global Roots</div>
      <div className="text-[11px] font-semibold text-[#0072A3] tracking-wide uppercase">Gifted & Talented Studio</div>
    </div>
  </div>
);

export default function AppShell() {
  const { me } = useMe();
  const navigate = useNavigate();
  const nav = me?.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;
  return (
    <div className="min-h-screen">
      <header className="no-print bg-white/90 backdrop-blur border-b border-[#E5E1D5] sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-5 h-16 flex items-center justify-between gap-3">
          <button onClick={() => navigate("/")} data-testid="brand-home-link"><Crest /></button>
          <div className="flex items-center gap-3">
            <span data-testid="role-badge" className={`text-xs font-bold px-3 py-1 rounded-full ${me?.role === "teacher" ? "bg-[#E6F2F8] text-[#003D59]" : "bg-[#FEF7DF] text-[#7A5800]"}`}>
              {me?.role === "teacher" ? "Teacher" : `Student · Grade ${me?.grade ?? "-"}`}
            </span>
            <UserButton />
          </div>
        </div>
        <nav className="max-w-[1280px] mx-auto px-5 pb-2 flex gap-1.5 overflow-x-auto">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end data-testid={`nav-${to.replace(/\//g, "-").slice(1)}`}
              className={({ isActive }) => `shrink-0 flex items-center gap-1.5 px-3 h-9 rounded-lg text-sm font-semibold transition-colors ${isActive ? "bg-[#E6F5EE] text-[#004D2E]" : "text-[#4B5563] hover:bg-[#F5EEDC]"}`}>
              <Icon size={16} /> {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="max-w-[1280px] mx-auto px-5 py-6">
        <Outlet />
      </main>
    </div>
  );
}
