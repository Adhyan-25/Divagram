import { useState } from "react";
import { NeedsProfile } from "../components/NeedsProfile";
import { useProfile } from "../features/ProfileContext";
import { api, describeError } from "../services/api";
import { Btn, Check, NumberField, Notice, Section, useToast } from "../components/ui";
import type { FinancialProfile, FinancialState, PlanningConfig } from "../types";

const RULES = [
  ["no_income", "No income entered"], ["commitment_deficit", "Obligations exceed income"], ["savings_shortfall", "Savings target above what is available"],
  ["emergency_low", "Emergency reserve below target"], ["high_interest_debt", "High-interest debt"], ["goals_delayed", "Goals will miss deadlines"],
  ["short_term_goals", "Goals due within 6 months"], ["variable_income", "Variable income"], ["benchmark", "50/30/20 reference comparison"], ["flexibility", "Room for discretionary flexibility"],
] as const;

export default function Settings() {
  const { profiles, activeId, setActiveId, createDemo, createBlank, removeProfile } = useProfile();
  const toast = useToast(); const [err, setErr] = useState<string | null>(null);
  const run = async (f: () => Promise<void>, ok: string) => { try { setErr(null); await f(); toast(ok); } catch (e) { setErr(describeError(e)); } };
  return (
    <div className="space-y-6">
      {err && <Notice tone="critical" title="That did not work">{err}</Notice>}
      <Section title="Profiles" aside={<div className="flex gap-2"><Btn variant="quiet" onClick={() => run(createDemo, "Demo profile added")}>Add the demo profile</Btn><Btn variant="quiet" onClick={() => run(createBlank, "Blank profile created")}>New blank profile</Btn></div>}>
        {profiles.length === 0 ? <p className="text-[14px] text-muted">No profiles yet.</p> : (
          <ul className="divide-y divide-line border-y border-line">{profiles.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{p.name}</p>{p.id === activeId && <p className="text-[12.5px] text-brand">In use</p>}</div>
              <div className="flex gap-2">{p.id !== activeId && <Btn variant="quiet" onClick={() => setActiveId(p.id)}>Use this</Btn>}<Btn variant="danger" onClick={() => { if (window.confirm(`Delete "${p.name}" and everything in it?`)) run(() => removeProfile(p.id), "Profile deleted"); }}>Delete</Btn></div></li>))}</ul>
        )}
      </Section>
      <NeedsProfile>{(p) => <Rules key={p.id} profile={p} />}</NeedsProfile>
      <Section title="About the data">
        <ul className="max-w-3xl list-disc space-y-2 pl-5 text-[14px] text-muted">
          <li>All calculations use explicit formulas and rules in the server code. No AI model or external service is called.</li>
          <li>Relocation rents, utilities, commute times and transport costs are typical ranges for each area. Check the actual listing before paying anything.</li>
          <li>Each area has a simple safety rating (Safe, OK or Not so safe) with the reasons behind it, such as lighting, footfall late in the evening and access to transport.</li>
          <li>Investment projections are hypothetical and ignore volatility, tax and fees unless stated.</li>
        </ul>
      </Section>
    </div>
  );
}

function Rules({ profile }: { profile: FinancialProfile }) {
  const { applyResult } = useProfile(); const toast = useToast();
  const cfg = profile.planningConfig ?? {};
  const [c, setC] = useState<Partial<PlanningConfig>>(cfg);
  const [err, setErr] = useState<string | null>(null);
  const off = new Set(c.disabledRules ?? []);
  const toggle = (id: string, on: boolean) => { const s = new Set(off); if (on) s.delete(id); else s.add(id); setC({ ...c, disabledRules: [...s] }); };
  const save = async () => {
    try { const { id, createdAt, updatedAt, ...body } = profile; void id; void createdAt; void updatedAt; applyResult(await api.put<{ profile: FinancialProfile; state: FinancialState }>(`/profiles/${profile.id}`, { ...body, planningConfig: c })); toast("Planning rules saved"); setErr(null); }
    catch (e) { setErr(describeError(e)); }
  };
  return (
    <Section title="Planning rules" aside={<Btn onClick={save}>Save rules</Btn>}>
      <p className="mb-4 max-w-3xl text-[14px] text-muted">These thresholds drive the insights and the savings plan. Defaults are shown; change any to fit your situation.</p>
      {err && <div className="mb-3"><Notice tone="critical" title="Not saved">{err}</Notice></div>}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <NumberField label="High-interest debt from" suffix="%" value={c.highInterestRatePct ?? 15} onChange={(v) => setC({ ...c, highInterestRatePct: v })} />
        <NumberField label="Breathing room kept" suffix="%" value={(c.discretionaryFloorPct ?? 0.1) * 100} onChange={(v) => setC({ ...c, discretionaryFloorPct: v / 100 })} hint="Of what is available." />
        <NumberField label="Benchmark savings" suffix="%" value={c.benchmarkSavingsPct ?? 20} onChange={(v) => setC({ ...c, benchmarkSavingsPct: v })} hint="Reference only." />
        <NumberField label="Rebuild reserve over" suffix="months" min={1} max={120} value={c.emergencyBuildMonths ?? 12} onChange={(v) => setC({ ...c, emergencyBuildMonths: Math.max(1, Math.round(v)) })} />
        <NumberField label="Share of surplus for a purchase" suffix="%" value={(c.surplusShareForPurchase ?? 0.5) * 100} onChange={(v) => setC({ ...c, surplusShareForPurchase: v / 100 })} />
      </div>
      <p className="mb-2 mt-6 text-[13px] font-medium text-muted">Insights to show</p>
      <div className="grid gap-2 sm:grid-cols-2">{RULES.map(([id, label]) => <Check key={id} label={label} checked={!off.has(id)} onChange={(on) => toggle(id, on)} />)}</div>
    </Section>
  );
}
