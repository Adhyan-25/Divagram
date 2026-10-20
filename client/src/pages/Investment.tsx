import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { NeedsProfile } from "../components/NeedsProfile";
import { api, describeError } from "../services/api";
import { inr, dateFmt } from "../services/format";
import { NumberField, SelectField, Btn, Notice, Stat, Section, StatusText, EmptyState } from "../components/ui";
import { CHART } from "../theme/charts";
import type { FinancialProfile } from "../types";
import { PastData } from "./investment/PastData";
import { WhereToPut } from "./investment/WhereToPut";
import { Simulator } from "./investment/Simulator";
import type { Plan } from "./investment/types";

export default function Investment() { return <NeedsProfile>{(p) => <Body key={p.id} profile={p} />}</NeedsProfile>; }

function Body({ profile }: { profile: FinancialProfile }) {
  const [goalId, setGoalId] = useState(profile.goals[0]?.id ?? "");
  const [liquidity, setLiquidity] = useState<"none" | "some" | "high">("none");
  const [stress, setStress] = useState(20);
  const [monthly, setMonthly] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!goalId) return; setBusy(true); setErr(null);
    try { setPlan(await api.post<Plan>(`/profiles/${profile.id}/investment/plan`, { goalId, liquidityNeed: liquidity, stressDropPct: stress, monthlyContribution: monthly > 0 ? monthly : undefined })); }
    catch (e) { setErr(describeError(e)); setPlan(null); } finally { setBusy(false); }
  };
  useEffect(() => { run(); /* eslint-disable-next-line */ }, [goalId]);
  const goal = profile.goals.find((g) => g.id === goalId);

  return (
    <div className="space-y-6">
      <Notice tone="info" title="Planning, not advice">Everything here is a hypothetical projection from the assumptions you see. Whether a goal is reachable is kept separate from how much investment risk suits you, and no specific product is recommended.</Notice>
      {profile.goals.length === 0 ? <EmptyState title="Add a goal first" action={<Link className="btn btn-primary" to="/goals">Go to Goals</Link>}>Projections are built around a goal and its deadline.</EmptyState> : (<>
        <Section title="Pick a goal">
          <div className="grid gap-4 sm:grid-cols-4">
            <SelectField label="Goal" value={goalId} onChange={setGoalId} options={profile.goals.map((g) => ({ value: g.id, label: g.name }))} />
            <SelectField label="Might you need the money early?" value={liquidity} onChange={setLiquidity} options={[{ value: "none", label: "No" }, { value: "some", label: "Possibly part of it" }, { value: "high", label: "Yes, at short notice" }]} />
            <NumberField label="Stress test: fall in value" suffix="%" max={90} value={stress} onChange={setStress} hint="A hypothetical drop just before the deadline." />
            <NumberField label="Monthly amount to model" prefix="₹" optional value={monthly} onChange={setMonthly} hint="Blank uses what the plan funds today." />
          </div>
          <div className="mt-4"><Btn onClick={run} disabled={busy}>{busy ? "Calculating…" : "Update projection"}</Btn></div>
          {err && <div className="mt-3"><Notice tone="warning" title="No projection">{err}</Notice></div>}
        </Section>

        {plan && goal && (<>
          <Section title="Is the goal reachable?">
            <div className="grid grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-5">
              <Stat label="Target" value={inr(plan.requirement.adjustedTarget)} sub={goal.inflationPct ? `Includes ${goal.inflationPct}% yearly inflation` : "No inflation assumed"} />
              <Stat label="Still to build" value={inr(plan.requirement.need)} sub={`${Math.max(0, plan.requirement.months)} months left`} />
              <Stat label="Needs each month" value={inr(plan.requirement.requiredMonthly)} />
              <Stat label="Funded each month" value={inr(plan.planItem.allocated)} sub="Your share of the savings pool." />
              <div><p className="text-[13px] text-muted">Status</p><p className="mt-2"><StatusText status={plan.planItem.status} /></p>{plan.planItem.projectedDate && <p className="text-[12.5px] text-muted">Projected {dateFmt(plan.planItem.projectedDate)}</p>}</div>
            </div>
            {plan.planItem.alternatives.length > 0 && <div className="mt-4"><Notice tone="notice" title="At the current funding this will not finish on time">{plan.planItem.alternatives.map((a) => a.label).join(". ")}. Change these in Goals; nothing is changed for you.</Notice></div>}
          </Section>

          <WhereToPut items={plan.options.items} goalName={goal.name} months={plan.requirement.months} disclosure={plan.options.disclosure} />
          <PastData past={plan.options.past} />

          <Section title="What different returns would do" aside={<span className="text-[13px] text-muted">Hypothetical, constant yearly returns</span>}>
            <p className="mb-3 text-[14px] text-muted">Modelling {inr(plan.monthlyUsed)} a month from {inr(goal.currentAmount)} already saved. Actual returns move around and can be negative.</p>
            <div className="h-72" role="img" aria-label="Projected value over time under different return assumptions">
              <ResponsiveContainer width="100%" height="100%"><LineChart data={plan.projections[0].points.map((pt, i) => ({ month: pt.month, ...Object.fromEntries(plan.projections.map((p) => [`r${p.annualReturnPct}`, p.points[i].value])) }))}>
                <CartesianGrid vertical={false} stroke={CHART.grid} /><XAxis dataKey="month" type="number" domain={[0, "dataMax"]} fontSize={12} tickFormatter={(m) => m < 24 ? `${m} mo` : `Yr ${Math.round(m / 12 * 10) / 10}`} /><YAxis fontSize={12} width={72} tickFormatter={(v) => inr(v)} />
                <Tooltip formatter={(v: number) => inr(v)} labelFormatter={(m) => `Month ${m}`} /><Legend />
                <ReferenceLine y={plan.requirement.adjustedTarget} stroke={CHART.target} strokeWidth={2} strokeDasharray="5 5" label={{ value: "Target", fontSize: 12, position: "insideTopLeft" }} />
                {plan.projections.map((p, i) => <Line key={p.annualReturnPct} dataKey={`r${p.annualReturnPct}`} name={`${p.annualReturnPct}% a year`} stroke={CHART.returnRamp[i % 4]} dot={false} strokeWidth={2} isAnimationActive={false} />)}
              </LineChart></ResponsiveContainer>
            </div>
            <table className="mt-4 w-full min-w-[560px]"><thead><tr className="border-b border-line"><th className="th">Assumed return</th><th className="th text-right">Contributed</th><th className="th text-right">Ends at</th><th className="th text-right">Growth</th>{plan.projections[0].realFinalValue !== null && <th className="th text-right">In today's money</th>}<th className="th">Reaches target?</th></tr></thead>
              <tbody>{plan.projections.map((p) => <tr key={p.annualReturnPct} className="border-b border-line/70"><td className="td">{p.annualReturnPct}% a year</td><td className="td num text-right">{inr(p.totalContributed)}</td><td className="td num text-right">{inr(p.finalValue)}</td><td className="td num text-right">{inr(p.gains)}</td>{p.realFinalValue !== null && <td className="td num text-right">{inr(p.realFinalValue)}</td>}<td className="td">{p.meetsTarget ? <span className="pill bg-good-soft text-good">Yes</span> : <span className="pill bg-bad-soft text-bad">No</span>}</td></tr>)}</tbody></table>
            <p className="mt-3 text-[13px] text-muted">{plan.disclosure}</p>
          </Section>

          <Section title="How much risk your situation can bear">
            <p className="text-[15px]">The most that horizon, tolerance, reserve, income and deadline allow together: <span className="ml-1 rounded-full bg-brand-soft px-3 py-1 text-[15px] font-semibold text-brand-strong">{plan.risk.label}</span></p>
            <ul className="mt-3 divide-y divide-line border-y border-line">{plan.risk.limiters.map((l) => <li key={l.factor} className="flex flex-wrap items-baseline justify-between gap-3 py-2.5"><div><p className="font-medium">{l.factor}{l.binding && <span className="ml-2 text-[12.5px] font-normal text-warn">sets the limit</span>}</p><p className="text-[13.5px] text-muted">{l.reason}</p></div><p className="text-[13.5px]">up to {l.maxBand.replace("_", " ")}</p></li>)}</ul>
            {plan.risk.stressTest && <p className="mt-4 text-[14px]">If the value fell {plan.risk.stressTest.dropPct}% just before the deadline, you would hold about {inr(plan.risk.stressTest.valueAfterDrop)}{plan.risk.stressTest.shortfallVsGoal > 0 ? `, ${inr(plan.risk.stressTest.shortfallVsGoal)} short of the target.` : ", still at or above the target."} (Using the {plan.referenceReturnPct}% assumption.)</p>}
            {plan.risk.notes.map((n, i) => <p key={i} className="mt-1 text-[13px] text-muted">{n}</p>)}
          </Section>
        </>)}
      </>)}
      <Simulator />
    </div>
  );
}
