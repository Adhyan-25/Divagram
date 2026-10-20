import type { ReactNode } from "react";

const pillTone = { good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", neutral: "bg-brand-soft text-brand", muted: "bg-soft text-muted" } as const;
const statusMap: Record<string, { label: string; tone: keyof typeof pillTone }> = {
  on_track: { label: "On track", tone: "good" }, achieved: { label: "Achieved", tone: "good" },
  delayed: { label: "Delayed", tone: "warn" }, unfunded: { label: "No funding yet", tone: "bad" }, overdue: { label: "Overdue", tone: "bad" },
  comfortable: { label: "Comfortable", tone: "good" }, tight: { label: "Tight", tone: "warn" }, stretch: { label: "Stretch", tone: "warn" }, unaffordable: { label: "Over budget", tone: "bad" },
};
export function StatusText({ status }: { status: string }) {
  const s = statusMap[status] ?? { label: status, tone: "neutral" as const };
  return <span className={`pill ${pillTone[s.tone]}`}>{s.label}</span>;
}
export function Pill({ tone = "neutral", children }: { tone?: keyof typeof pillTone; children: ReactNode }) {
  return <span className={`pill ${pillTone[tone]}`}>{children}</span>;
}
