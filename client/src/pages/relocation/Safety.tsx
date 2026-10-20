import type { RankedCandidate } from "../../types";

const SAFETY_CLS: Record<string, string> = { safe: "bg-good-soft text-good", ok: "bg-warn-soft text-warn", not_so_safe: "bg-bad-soft text-bad" };
export function SafetyBadge({ safety, large }: { safety: RankedCandidate["safety"]; large?: boolean }) {
  if (!safety) return <span className="text-[13px] text-muted">Not rated</span>;
  return <span className={`pill ${large ? "px-3 py-1 text-[14px]" : ""} ${SAFETY_CLS[safety.rating]}`}>{safety.label}</span>;
}

/** Practical checks worth doing in person before signing anything. */
export function SafetyChecks() {
  const items = [
    "Walk from the metro station or bus stop to the building after 8 pm. Look at lighting, open shops and how many people are around.",
    "Do the actual commute once at your office hours, both ways, before you pay any deposit.",
    "For a PG: ask if it is women-only, who holds keys, whether there is a guard or CCTV at the entrance, and what the entry curfew is.",
    "Ask the owner for police tenant verification; it is required in Delhi and protects you too.",
    "Talk to two or three women who live there now about how the area feels late in the evening.",
    "Save 112 (emergency) and share your live location with someone you trust for the first few weeks.",
  ];
  return (
    <div className="mt-4 rounded-2xl bg-soft p-4">
      <p className="text-[13px] font-medium">Before you sign: quick checks</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[13.5px]">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}
