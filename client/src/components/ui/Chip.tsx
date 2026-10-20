import { useId, type ReactNode } from "react";
import { IconCheck } from "../icons";

/** A toggle chip for multi-select groups. */
export function Chip({ label, selected, onToggle }: { label: string; selected: boolean; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13.5px] font-medium transition ${selected ? "border-lime bg-lime font-bold text-brand" : "border-line bg-surface text-ink hover:border-brand/30 hover:bg-soft"}`}>
      {selected && <IconCheck className="h-3.5 w-3.5" strokeWidth={2.6} />}
      {label}
    </button>
  );
}
export function ChipGroup({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="label">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
