import type { ReactNode } from "react";

const toneCls = {
  info: "border-l-brand bg-surface ring-1 ring-line/80",
  notice: "border-l-warn bg-warn-soft/70",
  warning: "border-l-bad bg-bad-soft/70",
  critical: "border-l-bad bg-bad-soft",
  ok: "border-l-good bg-good-soft/70",
  verdict: "border-l-lime bg-brand-deep text-white",
} as const;
export type Tone = keyof typeof toneCls;
export function Notice({ tone = "info", title, children }: { tone?: Tone; title?: string; children?: ReactNode }) {
  const dark = tone === "verdict";
  return (
    <div className={`rounded-2xl border-l-4 px-4 py-3.5 ${toneCls[tone]}`} role={tone === "critical" || tone === "warning" ? "alert" : "status"}>
      {title && <p className={`text-[14.5px] font-semibold ${dark ? "text-white" : "text-ink"}`}>{title}</p>}
      {children && <div className={`text-[14px] ${title ? "mt-1" : ""} ${dark ? "text-white/80 [&_li::marker]:text-lime" : "text-ink/85"}`}>{children}</div>}
    </div>
  );
}
