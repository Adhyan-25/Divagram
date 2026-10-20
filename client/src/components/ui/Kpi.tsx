import type { ComponentType, ReactNode, SVGProps } from "react";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** The deep green headline card (the reference design's balance card). */
export function HeroCard({ icon: Icon, label, value, sub }: { icon: Icon; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-card bg-brand-deep p-6 text-white">
      <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border-[28px] border-white/[0.04]" />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-10 h-40 w-40 rounded-full bg-lime/[0.07]" />
      <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-lime"><Icon className="h-5 w-5" /></span>
      <p className="relative mt-7 text-[13.5px] font-semibold text-white/70">{label}</p>
      <p className="num relative mt-1 text-[34px] font-bold leading-none tracking-tight">{value}</p>
      {sub && <p className="relative mt-2 text-[13px] font-medium text-white/60">{sub}</p>}
    </div>
  );
}

/** A white figure card with an icon tile, as in the reference KPI row. */
export function KpiCard({ icon: Icon, label, value, sub, tone }: { icon: Icon; label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="card flex flex-col p-5">
      <span className="icon-tile"><Icon className="h-5 w-5" /></span>
      <p className={`num mt-5 text-[28px] font-bold leading-none tracking-tight ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : "text-ink"}`}>{value}</p>
      <p className="mt-2 text-[14px] font-semibold text-ink/80">{label}</p>
      {sub && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{sub}</p>}
    </div>
  );
}
