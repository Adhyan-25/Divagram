import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { NeedsProfile } from "../components/NeedsProfile";
import { useProfile } from "../features/ProfileContext";
import { useAsync, useDebounced } from "../hooks/useAsync";
import { api, describeError } from "../services/api";
import { inr } from "../services/format";
import { CHART } from "../theme/charts";
import { Btn, ErrorState, NumberField, Notice, Section, Spinner, Stat, useToast } from "../components/ui";
import { DISCRETIONARY_KEYS, DISCRETIONARY_LABELS, type DiscretionaryKey, type FinancialProfile, type SpendingAllocation, type SavingsPlanDto } from "../types";

type Prefs = FinancialProfile["spendingPlan"];
interface Payload { prefs: Prefs; allocation: SpendingAllocation; savingsPlan: SavingsPlanDto }

export default function SpendingPlan() { return <NeedsProfile>{(p) => <Body key={p.id} profile={p} />}</NeedsProfile>; }

function Body({ profile }: { profile: FinancialProfile }) {
  const { scale, periodLabel, refresh } = useProfile();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(() => api.get<Payload>(`/profiles/${profile.id}/spending-plan`), [profile.id, profile.updatedAt]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [alloc, setAlloc] = useState<SpendingAllocation | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (data) { setPrefs(structuredClone(data.prefs)); setAlloc(data.allocation); } }, [data]);
  const debounced = useDebounced(prefs, 300);
  useEffect(() => {
    if (!debounced || !data) return;
    api.post<{ allocation: SpendingAllocation }>(`/profiles/${profile.id}/spending-plan/preview`, debounced).then((r) => { setAlloc(r.allocation); setErr(null); }).catch((e) => setErr(describeError(e)));
  }, [debounced]); // eslint-disable-line
  const dirty = useMemo(() => !!data && !!prefs && JSON.stringify(prefs) !== JSON.stringify(data.prefs), [data, prefs]);

  if (loading && !data) return <Spinner />;
  if (error || !data || !prefs || !alloc) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const sp = data.savingsPlan;
  const setW = (k: DiscretionaryKey, v: number) => setPrefs({ ...prefs, weights: { ...prefs.weights, [k]: v } });
  const setFixed = (k: DiscretionaryKey, v: number) => { const f = { ...prefs.fixedTargets }; if (v > 0) f[k] = v; else delete f[k]; setPrefs({ ...prefs, fixedTargets: f }); };
  const save = async () => { try { await api.put(`/profiles/${profile.id}/spending-plan`, prefs); await refresh(); toast("Spending plan saved"); } catch (e) { setErr(describeError(e)); } };
  const chart = alloc.items.map((i) => ({ name: i.label, amount: i.amount * scale }));

  return (
    <div className="space-y-6">
      <Section title="Four different numbers" aside={<span className="text-[13px] text-muted">{periodLabel}</span>}>
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
          <Stat label="Reference benchmark" value={inr(sp.benchmarkSavings * scale)} sub="A common 20% rule of thumb. A guide only." />
          <Stat label="Goals need" value={inr(sp.goalRequiredContributions * scale)} sub="To hit every goal and upcoming expense on time." />
          <Stat label="You can afford" value={inr(sp.affordableSavings * scale)} sub={`After keeping ${inr(sp.floor * scale)} of breathing room.`} />
          <Stat label="Left to spend" value={inr(sp.discretionaryBudget * scale)} sub={`After your ${inr(sp.savingsTarget * scale)} savings target.`} tone={sp.discretionaryBudget === 0 ? "bad" : undefined} />
        </div>
        {!sp.targetFeasible && <div className="mt-4"><Notice tone="warning" title="Your savings target is above what is available">There is nothing left to spend on discretionary categories until the target or your commitments change.</Notice></div>}
      </Section>

      <Section title="Split the discretionary budget" aside={<div className="flex gap-2"><Btn onClick={save} disabled={!dirty}>Save plan</Btn><Btn variant="quiet" onClick={() => setPrefs(structuredClone(data.prefs))} disabled={!dirty}>Reset</Btn></div>}>
        {err && <div className="mb-3"><Notice tone="critical" title="Could not update the split">{err}</Notice></div>}
        <p className="mb-4 text-[14px] text-muted">Weights say how much each category matters to you (0 leaves it out). A fixed target is honoured first; the remainder follows the weights{profile.spendingPlan.history ? " and, to the degree set below, what you spent recently" : ""}.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead><tr className="border-b border-line"><th className="th">Category</th><th className="th">Weight</th><th className="th">Fixed target</th><th className="th text-right">Recently</th><th className="th text-right">Planned</th><th className="th text-right">Share</th></tr></thead>
            <tbody>
              {DISCRETIONARY_KEYS.map((k) => {
                const it = alloc.items.find((i) => i.key === k)!;
                return (
                  <tr key={k} className="border-b border-line/70">
                    <td className="td font-medium">{DISCRETIONARY_LABELS[k]}</td>
                    <td className="td"><div className="flex items-center gap-2"><input type="range" min={0} max={5} step={1} value={prefs.weights[k]} onChange={(e) => setW(k, Number(e.target.value))} aria-label={`${DISCRETIONARY_LABELS[k]} weight`} className="w-28 accent-[var(--brand)]" /><span className="num w-4 text-[13px]">{prefs.weights[k]}</span></div></td>
                    <td className="td w-40"><NumberField label={`Fixed target for ${DISCRETIONARY_LABELS[k]}`} hideLabel prefix="₹" optional value={prefs.fixedTargets[k]} onChange={(v) => setFixed(k, v)} /></td>
                    <td className="td num text-right text-muted">{inr(profile.discretionaryCurrent[k] * scale)}</td>
                    <td className="td num text-right font-medium">{inr(it.amount * scale)}</td>
                    <td className="td num text-right text-muted">{it.sharePct}%</td>
                  </tr>
                );
              })}
              <tr><td className="td font-medium" colSpan={4}>Total</td><td className="td num text-right font-medium">{inr(alloc.allocated * scale)}</td><td /></tr>
            </tbody>
          </table>
        </div>
        {alloc.notes.map((n) => <p key={n} className="mt-2 text-[13.5px] text-warn">{n}</p>)}
        {alloc.unallocated > 0 && <p className="mt-2 text-[13.5px] text-muted">{inr(alloc.unallocated * scale)} is unassigned because no category has weight.</p>}
        {profile.spendingPlan.history && (
          <div className="mt-5 max-w-sm"><label className="label" htmlFor="hist">Influence of recent spending: {Math.round(prefs.historyInfluence * 100)}%</label>
            <input id="hist" type="range" min={0} max={1} step={0.05} value={prefs.historyInfluence} onChange={(e) => setPrefs({ ...prefs, historyInfluence: Number(e.target.value) })} className="w-full accent-[var(--brand)]" />
            <p className="hint">0% follows your weights alone; higher shifts money toward where you actually spend.</p></div>
        )}
        <div className="mt-6 h-64" role="img" aria-label="Planned spending by category">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} layout="vertical" margin={{ left: 30, right: 16 }}>
              <CartesianGrid horizontal={false} stroke={CHART.grid} /><XAxis type="number" tickFormatter={(v) => inr(v)} fontSize={12} /><YAxis type="category" dataKey="name" width={100} fontSize={12} />
              <Tooltip formatter={(v: number) => inr(v)} cursor={{ fill: CHART.cursor }} /><Bar dataKey="amount" fill={CHART.single} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>
    </div>
  );
}
