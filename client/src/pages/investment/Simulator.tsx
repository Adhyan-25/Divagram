import { useState } from "react";
import { api, describeError } from "../../services/api";
import { inr } from "../../services/format";
import { NumberField, Btn, Notice, Stat, Section } from "../../components/ui";
import type { ProjectionResult } from "../../types";

export function Simulator() {
  const [f, setF] = useState({ initial: 0, monthlyContribution: 5000, annualReturnPct: 7, years: 10, inflationPct: 0 });
  const [r, setR] = useState<(ProjectionResult & { disclosure: string }) | null>(null); const [err, setErr] = useState<string | null>(null);
  const run = async () => { setErr(null); try { setR(await api.post(`/investment/project`, { initial: f.initial, monthlyContribution: f.monthlyContribution, annualReturnPct: f.annualReturnPct, months: Math.round(f.years * 12), inflationPct: f.inflationPct > 0 ? f.inflationPct : undefined })); } catch (e) { setErr(describeError(e)); setR(null); } };
  return (
    <Section title="Try your own numbers">
      <div className="grid gap-4 sm:grid-cols-5">
        <NumberField label="Starting amount" prefix="₹" value={f.initial} onChange={(v) => setF({ ...f, initial: v })} />
        <NumberField label="Each month" prefix="₹" value={f.monthlyContribution} onChange={(v) => setF({ ...f, monthlyContribution: v })} />
        <NumberField label="Assumed return" suffix="% a year" min={-50} max={100} value={f.annualReturnPct} onChange={(v) => setF({ ...f, annualReturnPct: v })} hint="0 is fine." />
        <NumberField label="For" suffix="years" min={1} max={50} value={f.years} onChange={(v) => setF({ ...f, years: v })} />
        <NumberField label="Inflation" suffix="% a year" optional max={50} value={f.inflationPct} onChange={(v) => setF({ ...f, inflationPct: v })} />
      </div>
      <div className="mt-4"><Btn onClick={run}>Project</Btn></div>
      {err && <div className="mt-3"><Notice tone="critical" title="Check the inputs">{err}</Notice></div>}
      {r && <div className="mt-5 grid grid-cols-2 gap-6 lg:grid-cols-4"><Stat label="You put in" value={inr(r.totalContributed)} /><Stat label="Ends at (nominal)" value={inr(r.finalValue)} /><Stat label="Growth" value={inr(r.gains)} />{r.realFinalValue !== null && <Stat label="In today's money" value={inr(r.realFinalValue)} />}<p className="col-span-full text-[13px] text-muted">{r.disclosure}</p></div>}
    </Section>
  );
}
