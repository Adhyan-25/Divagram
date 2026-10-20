import type { ReactNode } from "react";

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "bad" | "good" }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className={`num mt-1 text-[26px] font-bold leading-tight tracking-tight ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : "text-ink"}`}>{value}</p>
      {sub && <p className="mt-1 text-[12.5px] leading-snug text-muted">{sub}</p>}
    </div>
  );
}
