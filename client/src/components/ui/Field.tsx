import { useEffect, useId, useState, type ReactNode } from "react";

export function Field({ label, hint, error, children, hideLabel }: { label: string; hint?: string; error?: string | null; children: (id: string, labelId: string) => ReactNode; hideLabel?: boolean }) {
  const id = useId();
  const labelId = `${id}-label`;
  return (
    <div>
      <label id={labelId} className={hideLabel ? "sr-only" : "label"} htmlFor={id}>{label}</label>
      {children(id, labelId)}
      {error ? <p className="mt-1.5 text-[12.5px] text-bad" role="alert">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

/** Keeps its own text while typing so "", "1." and "-" are allowed; reports a number (or 0 when empty). */
export function NumberField({ label, value, onChange, hint, min = 0, max, step, prefix, suffix, error, optional, hideLabel }: {
  label: string; hideLabel?: boolean; value: number | undefined; onChange: (n: number) => void; hint?: string; min?: number; max?: number; step?: number; prefix?: string; suffix?: string; error?: string | null; optional?: boolean;
}) {
  const show = (v: number | undefined) => (v === undefined || (optional && v === 0) ? "" : String(v));
  const [text, setText] = useState(show(value));
  useEffect(() => { if (Number(text) !== (value ?? 0) || (value === undefined && text !== "")) setText(show(value)); /* eslint-disable-next-line */ }, [value]);
  const bad = text !== "" && (Number.isNaN(Number(text)) || Number(text) < min || (max !== undefined && Number(text) > max));
  return (
    <Field label={label} hideLabel={hideLabel} hint={hint} error={error ?? (bad ? `Enter a number${min !== undefined ? ` from ${min}` : ""}${max !== undefined ? ` to ${max}` : ""}` : null)}>
      {(id) => (
        <div className="relative">
          {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">{prefix}</span>}
          <input id={id} className={`field num ${prefix ? "pl-8" : ""} ${suffix ? "pr-14" : ""}`} inputMode="decimal" value={text} placeholder={optional ? "Optional" : "0"} step={step}
            aria-invalid={bad} onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value === "") onChange(0); else if (!Number.isNaN(n)) onChange(n); }} />
          {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-muted">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

export function TextField({ label, value, onChange, hint, placeholder, error }: { label: string; value: string; onChange: (s: string) => void; hint?: string; placeholder?: string; error?: string | null }) {
  return <Field label={label} hint={hint} error={error}>{(id) => <input id={id} className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</Field>;
}
export function DateField({ label, value, onChange, hint, error }: { label: string; value: string; onChange: (s: string) => void; hint?: string; error?: string | null }) {
  return <Field label={label} hint={hint} error={error}>{(id) => <input id={id} type="date" className="field num" value={value} onChange={(e) => onChange(e.target.value)} />}</Field>;
}
