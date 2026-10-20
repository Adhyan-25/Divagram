import { useRef } from "react";

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(0, tabs.findIndex((t) => t.id === value));
  const move = (d: number) => { const n = (idx + d + tabs.length) % tabs.length; onChange(tabs[n].id); refs.current[n]?.focus(); };
  return (
    <div role="tablist" className="inline-flex max-w-full flex-wrap gap-1 rounded-full bg-surface p-1.5 ring-1 ring-line">
      {tabs.map((t, i) => {
        const on = value === t.id;
        return (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onChange(t.id)}
            onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); move(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); } }}
            className={`rounded-full px-4 py-2 text-[14px] font-bold transition ${on ? "bg-lime text-brand" : "text-muted hover:bg-soft hover:text-ink"}`}>{t.label}</button>
        );
      })}
    </div>
  );
}
