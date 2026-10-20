import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { IconCheck, IconChevronDown } from "../icons";
import { Field } from "./Field";

export interface Option<T extends string> { value: T; label: string }

/**
 * A styled dropdown that behaves like a native select: click or Enter/Space/arrows to open, arrows and typing to move,
 * Enter to choose, Escape to close. It opens upwards when there is no room below.
 */
export function Select<T extends string>({ id, value, onChange, options, labelledBy, ariaLabel, compact, align = "left", className = "" }: {
  id?: string; value: T; onChange: (v: T) => void; options: Option<T>[]; labelledBy?: string; ariaLabel?: string; compact?: boolean; align?: "left" | "right"; className?: string;
}) {
  const autoId = useId();
  const btnId = id ?? autoId, listId = `${btnId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const wrap = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const selectedIndex = options.findIndex((o) => o.value === value);
  const current = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close); document.addEventListener("touchstart", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("touchstart", close); };
  }, [open]);
  useEffect(() => { if (open) list.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [open, active]);

  const show = () => {
    const r = btn.current?.getBoundingClientRect();
    const need = Math.min(300, options.length * 40 + 16);
    setUp(!!r && window.innerHeight - r.bottom < need + 16 && r.top > window.innerHeight - r.bottom);
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  };
  const pick = (i: number) => { const o = options[i]; if (o && o.value !== value) onChange(o.value); setOpen(false); btn.current?.focus(); };
  const jump = (key: string) => {
    const t = typed.current, now = Date.now();
    t.text = now - t.at > 700 ? key.toLowerCase() : t.text + key.toLowerCase(); t.at = now;
    const i = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
    if (i >= 0) setActive(i);
  };
  const onListKey = (e: KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); break;
      case "ArrowUp": e.preventDefault(); setActive((a) => Math.max(0, a - 1)); break;
      case "Home": e.preventDefault(); setActive(0); break;
      case "End": e.preventDefault(); setActive(options.length - 1); break;
      case "Enter": case " ": e.preventDefault(); pick(active); break;
      case "Escape": e.preventDefault(); setOpen(false); btn.current?.focus(); break;
      case "Tab": setOpen(false); break;
      default: if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) jump(e.key);
    }
  };
  const onButtonKey = (e: KeyboardEvent) => { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); show(); } };

  return (
    <div ref={wrap} className={`relative ${className}`}>
      <button ref={btn} id={btnId} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-labelledby={labelledBy ? `${labelledBy} ${btnId}` : undefined} aria-label={labelledBy ? undefined : ariaLabel}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onButtonKey}
        className={`field flex items-center justify-between gap-3 text-left ${compact ? "py-2 text-[13.5px]" : ""} ${open ? "border-brand ring-4 ring-lime/50" : ""}`}>
        <span className="truncate">{current?.label ?? "Choose"}</span>
        <IconChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-150 ${open ? "rotate-180 text-brand" : "text-muted"}`} />
      </button>
      {open && (
        <ul ref={list} id={listId} role="listbox" tabIndex={-1} aria-activedescendant={`${listId}-${active}`} aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : ariaLabel} onKeyDown={onListKey}
          className={`absolute z-50 max-h-[300px] w-max min-w-full max-w-[min(24rem,88vw)] overflow-auto rounded-2xl border border-line bg-surface p-1.5 shadow-pop focus:outline-none ${align === "right" ? "right-0" : "left-0"} ${up ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top"} animate-[dvPop_120ms_ease-out]`}>
          {options.map((o, i) => {
            const sel = o.value === value;
            return (
              <li key={o.value} id={`${listId}-${i}`} data-index={i} role="option" aria-selected={sel}
                onMouseMove={() => active !== i && setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(i)}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-2 text-[14.5px] ${i === active ? "bg-soft" : ""} ${sel ? "font-bold text-brand" : "text-ink"}`}>
                <span>{o.label}</span>
                {sel && <IconCheck className="h-4 w-4 shrink-0" strokeWidth={2.4} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (v: T) => void; options: Option<T>[]; hint?: string }) {
  return <Field label={label} hint={hint}>{(id, labelId) => <Select id={id} labelledBy={labelId} value={value} onChange={onChange} options={options} />}</Field>;
}
