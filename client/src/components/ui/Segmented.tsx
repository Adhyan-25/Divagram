import { useRef } from "react";
import type { Option } from "./Select";

/** A row of mutually exclusive choices (a radio group that looks like a toggle). Arrow keys move the selection. */
export function Segmented<T extends string>({ value, onChange, options, ariaLabel, className = "" }: { value: T; onChange: (v: T) => void; options: Option<T>[]; ariaLabel: string; className?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const move = (d: number) => { const n = (idx + d + options.length) % options.length; onChange(options[n].value); refs.current[n]?.focus(); };
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={`inline-flex rounded-full bg-surface p-1 ring-1 ring-line ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(1); } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(-1); } }}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold transition ${on ? "bg-lime text-brand" : "text-muted hover:bg-soft hover:text-ink"}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
