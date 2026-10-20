/** Two-tone progress, as in the reference designs: deep green for what is done, lime for what is left. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="flex h-2.5 w-full gap-1" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      {pct > 0 && <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />}
      {pct < 100 && <div className="h-full flex-1 rounded-full bg-lime" />}
    </div>
  );
}
