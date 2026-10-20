import { NavLink } from "react-router-dom";
import { IconClose } from "../icons";
import { NAV } from "./nav";

export function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand">
        <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true"><path d="M10 8h6a8 8 0 0 1 0 16h-6z" fill="none" stroke="var(--lime)" strokeWidth="3" strokeLinejoin="round" /></svg>
      </span>
      <div>
        <p className="text-[22px] font-extrabold leading-none tracking-tight text-ink">Divagram</p>
        <p className="mt-1 text-[12px] font-medium text-muted">Decisions, worked out.</p>
      </div>
    </div>
  );
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="mt-9 flex flex-col gap-1">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === "/"} onClick={onNavigate}
          className={({ isActive }) => `flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] transition ${isActive ? "bg-lime font-bold text-brand" : "font-medium text-[#68706b] hover:bg-white/70 hover:text-ink"}`}>
          <n.icon className="h-5 w-5 shrink-0" />
          {n.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Desktop sidebar: pale green, with the active page in a lime pill. */
export function Sidebar() {
  return (
    <aside className="hidden border-r border-[#e2ecdf] bg-sidebar lg:block">
      <div className="sticky top-0 flex h-screen flex-col px-5 py-7"><Brand /><Nav /></div>
    </aside>
  );
}

/** Phone and tablet: the same menu in a drawer. */
export function MobileNav({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 bg-brand-deep/40 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-sidebar px-5 py-6">
        <div className="flex items-start justify-between"><Brand /><button className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-white hover:text-ink" aria-label="Close navigation" onClick={onClose}><IconClose className="h-5 w-5" /></button></div>
        <Nav onNavigate={onClose} />
      </aside>
    </div>
  );
}
