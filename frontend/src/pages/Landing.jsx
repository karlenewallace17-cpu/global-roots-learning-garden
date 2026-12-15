import { Link } from "react-router-dom";
import { Calculator, Layers, PenTool, BookOpen, Printer, Users } from "lucide-react";
import { Crest } from "@/components/AppShell";

const FEATURES = [
  { icon: Calculator, title: "Speed + Proof Labs", body: "Vedic mental math, always followed by a Singapore area-model proof and a Beejank self-check.", color: "#007F4E" },
  { icon: Layers, title: "Untimed Mastery Ladders", body: "Levels 1–10 per skill. Move up after three 100% checks in a row — never against a clock.", color: "#0072A3" },
  { icon: PenTool, title: "Read–Draw–Write Mats", body: "Read, sketch a bar model, write the equation and explain your thinking.", color: "#ED7665" },
  { icon: BookOpen, title: "Socratic Seminars", body: "Five Content Framing Questions, sentence frames and ≥85% Book Tickets. No points, no leaderboards.", color: "#B8860B" },
  { icon: Users, title: "Focus-Skill Groups", body: "Teachers see students grouped by focus skill and corroborate with 1-minute oral checks.", color: "#007F4E" },
  { icon: Printer, title: "Print for Paper Classrooms", body: "One click turns any week's card, mat or ticket into a clean paper copy.", color: "#0072A3" },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="max-w-[1280px] mx-auto px-5 h-20 flex items-center justify-between">
        <Crest />
        <Link to="/sign-in" data-testid="landing-sign-in-btn" className="h-10 px-5 rounded-full bg-[#007F4E] text-white font-semibold grid place-items-center hover:bg-[#006640] transition-colors">
          Sign in
        </Link>
      </header>
      <section className="max-w-[1280px] mx-auto px-5 pt-10 pb-16 grid lg:grid-cols-[1.2fr_1fr] gap-10 items-center">
        <div className="fade-up">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#0072A3] bg-[#E6F2F8] px-3 py-1 rounded-full">Grades 1–6 · 36 weeks · 3 terms</span>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-[#004D2E] mt-5 leading-[1.05]">
            Deep thinking, rooted in the Caribbean.
          </h1>
          <p className="text-base md:text-lg text-[#4B5563] mt-5 max-w-xl">
            An enrichment studio for curious young scholars and their teachers — mental math with proof, close reading with purpose, and growth you can see without a stopwatch.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link to="/sign-up" data-testid="landing-get-started-btn" className="h-12 px-6 rounded-full bg-[#007F4E] text-white font-bold grid place-items-center hover:bg-[#006640] transition-colors">Get started</Link>
            <Link to="/sign-in" data-testid="landing-have-account-btn" className="h-12 px-6 rounded-full bg-white border border-[#E5E1D5] font-semibold grid place-items-center hover:bg-[#E6F5EE] transition-colors">I have an account</Link>
          </div>
        </div>
        <div className="fade-up bg-white rounded-2xl border border-[#E5E1D5] p-6 shadow-[0_2px_4px_rgba(0,0,0,0.04)]" style={{ animationDelay: ".15s" }}>
          <div className="text-xs font-bold text-[#0072A3] uppercase tracking-wider">Grade 4 · Week 2 · Vertically & Crosswise</div>
          <div className="font-display text-5xl font-bold tnum mt-3">23 × 14 = 322</div>
          <div className="grid grid-cols-3 gap-1 mt-5 text-center tnum text-sm">
            <div />
            <div className="font-bold text-[#0072A3]">20</div>
            <div className="font-bold text-[#0072A3]">3</div>
            <div className="font-bold text-[#0072A3] self-center">10</div>
            <div className="bg-[#E6F5EE] rounded p-3 font-bold">200</div>
            <div className="bg-[#E6F5EE] rounded p-3 font-bold">30</div>
            <div className="font-bold text-[#0072A3] self-center">4</div>
            <div className="bg-[#FEF7DF] rounded p-3 font-bold">80</div>
            <div className="bg-[#FEF7DF] rounded p-3 font-bold">12</div>
          </div>
          <div className="mt-5 flex items-center gap-2 text-sm">
            <span className="px-3 py-1 rounded-full bg-[#E6F5EE] text-[#004D2E] font-bold">Beejank: 5 × 5 = 25 → 7 · 3+2+2 = 7 ✓</span>
          </div>
        </div>
      </section>
      <section className="max-w-[1280px] mx-auto px-5 pb-20 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURES.map(({ icon: Icon, title, body, color }, i) => (
          <div key={title} className="fade-up bg-white rounded-xl border border-[#E5E1D5] p-5" style={{ animationDelay: `${0.05 * i + 0.2}s` }}>
            <Icon size={22} style={{ color }} />
            <h2 className="font-bold text-base md:text-lg mt-3">{title}</h2>
            <p className="text-sm text-[#4B5563] mt-1">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
