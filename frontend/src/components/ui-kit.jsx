import { Link } from "react-router-dom";
import { Printer } from "lucide-react";

export const Card = ({ className = "", children, ...rest }) => (
  <div className={`bg-white rounded-xl border border-[#E5E1D5] p-5 shadow-[0_2px_4px_rgba(0,0,0,0.04)] ${className}`} {...rest}>{children}</div>
);

export const PageTitle = ({ kicker, title, children }) => (
  <div className="no-print flex flex-wrap items-end justify-between gap-3 mb-4">
    <div>
      {kicker && <div className="text-xs font-bold uppercase tracking-widest text-[#0072A3]">{kicker}</div>}
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#004D2E]">{title}</h1>
    </div>
    <div className="flex gap-2">{children}</div>
  </div>
);

export const PrintLink = ({ kind, grade, week, testid }) => (
  <Link to={`/print?kind=${kind}&grade=${grade}&week=${week}`} data-testid={testid || `print-${kind}-link`}
    className="h-10 px-4 rounded-lg bg-white border border-[#E5E1D5] text-sm font-semibold flex items-center gap-2 hover:bg-[#E6F5EE] transition-colors">
    <Printer size={16} /> Print view
  </Link>
);

export const Btn = ({ variant = "primary", className = "", ...rest }) => {
  const styles = {
    primary: "bg-[#007F4E] text-white hover:bg-[#006640]",
    ocean: "bg-[#0072A3] text-white hover:bg-[#005E87]",
    ghost: "bg-white border border-[#E5E1D5] hover:bg-[#E6F5EE]",
  };
  return <button className={`h-10 px-4 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${styles[variant]} ${className}`} {...rest} />;
};

export const Empty = ({ children }) => (
  <Card className="text-center text-[#4B5563] py-12" data-testid="empty-state">{children}</Card>
);

export const Loading = () => <div className="py-16 text-center text-[#4B5563]" data-testid="loading">Loading…</div>;

export const StatusBadge = ({ tone = "ok", children, ...rest }) => {
  const t = {
    ok: "bg-[#E6F5EE] text-[#004D2E]",
    warn: "bg-[#FEF7DF] text-[#7A5800]",
    bad: "bg-[#FDF0EE] text-[#8C281B]",
    info: "bg-[#E6F2F8] text-[#003D59]",
    muted: "bg-[#F5EEDC] text-[#4B5563]",
  }[tone];
  return <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${t}`} {...rest}>{children}</span>;
};

export const Area = (props) => (
  <textarea {...props} className={`w-full min-h-[96px] rounded-lg border border-[#E5E1D5] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#007F4E] ${props.className || ""}`} />
);

export const Field = (props) => (
  <input {...props} className={`h-10 rounded-lg border border-[#E5E1D5] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#007F4E] ${props.className || ""}`} />
);
