import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, describeError } from "../../services/api";
import { inr, addMonthsISO } from "../../services/format";
import { NumberField, Btn, Notice, Section } from "../../components/ui";
import type { FinancialProfile, PayoffComparison } from "../../types";
import { CHART } from "../../theme/charts";

export function DebtTab({ profile }: { profile: FinancialProfile }) {
  const [e, setE] = useState({ principal: 500000, annualRatePct: 9.5, tenureMonths: 60, extraMonthly: 0 });
  const [emi, setEmi] = useState<{ loan: { emi: number; totalInterest: number; totalPayable: number }; yearly: { year: number; interest: number; principal: number }[]; tenures: { tenureMonths: number; emi: number; totalInterest: number }[]; prepayment: { monthsSaved: number; interestSaved: number } | null } | null>(null);
  const [eErr, setEErr] = useState<string | null>(null);
  const [extra, setExtra] = useState(2000);
  const [cmp, setCmp] = useState<PayoffComparison | null>(null); const [pErr, setPErr] = useState<string | null>(null);
  const calc = async () => { setEErr(null); try { setEmi(await api.post(`/debt/emi`, e)); } catch (x) { setEErr(describeError(x)); setEmi(null); } };
  const payoff = async () => { setPErr(null); try { setCmp(await api.post<PayoffComparison>(`/profiles/${profile.id}/debt/analyze`, { extraMonthly: extra })); } catch (x) { setPErr(describeError(x)); setCmp(null); } };
  const series = cmp ? Array.from({ length: Math.min(120, Math.max(cmp.minimumOnly.timeline.length, cmp.avalanche.timeline.length, cmp.snowball.timeline.length)) }, (_, m) => ({ month: m, minimum: cmp.minimumOnly.timeline[m]?.totalBalance ?? 0, avalanche: cmp.avalanche.timeline[m]?.totalBalance ?? 0, snowball: cmp.snowball.timeline[m]?.totalBalance ?? 0 })) : [];
  return (
    <div className="space-y-6">
      <Section title="Loan and EMI">
        <div className="grid gap-4 sm:grid-cols-4">
          <NumberField label="Loan amount" prefix="₹" value={e.principal} onChange={(v) => setE({ ...e, principal: v })} />
          <NumberField label="Interest" suffix="% a year" max={200} value={e.annualRatePct} onChange={(v) => setE({ ...e, annualRatePct: v })} hint="0 is fine." />
          <NumberField label="Tenure" suffix="months" min={1} max={600} value={e.tenureMonths} onChange={(v) => setE({ ...e, tenureMonths: Math.round(v) })} />
          <NumberField label="Extra paid each month" prefix="₹" value={e.extraMonthly} onChange={(v) => setE({ ...e, extraMonthly: v })} />
        </div>
        <div className="mt-4"><Btn onClick={calc}>Calculate</Btn></div>
        {eErr && <div className="mt-3"><Notice tone="critical" title="Check the inputs">{eErr}</Notice></div>}
        {emi && (<div className="mt-6 space-y-6">
          <div className="grid grid-cols-3 gap-6"><div><p className="text-[13px] text-muted">Monthly EMI</p><p className="num mt-1 text-[26px] font-semibold tracking-tight">{inr(emi.loan.emi)}</p></div><div><p className="text-[13px] text-muted">Total interest</p><p className="num mt-1 text-[26px] font-semibold tracking-tight">{inr(emi.loan.totalInterest)}</p></div><div><p className="text-[13px] text-muted">Total payable</p><p className="num mt-1 text-[26px] font-semibold tracking-tight">{inr(emi.loan.totalPayable)}</p></div></div>
          {emi.prepayment && <Notice tone="ok" title={`Paying ${inr(e.extraMonthly)} extra saves ${inr(emi.prepayment.interestSaved)} and ${emi.prepayment.monthsSaved} months.`} />}
          <table className="w-full max-w-lg"><thead><tr className="border-b border-line"><th className="th">Tenure</th><th className="th text-right">EMI</th><th className="th text-right">Total interest</th></tr></thead><tbody>{emi.tenures.map((t) => <tr key={t.tenureMonths} className="border-b border-line/70"><td className="td">{t.tenureMonths} months</td><td className="td num text-right">{inr(t.emi)}</td><td className="td num text-right">{inr(t.totalInterest)}</td></tr>)}</tbody></table>
          <div className="h-60" role="img" aria-label="Principal and interest paid each year"><ResponsiveContainer width="100%" height="100%"><BarChart data={emi.yearly}><CartesianGrid vertical={false} stroke={CHART.grid} /><XAxis dataKey="year" fontSize={12} tickFormatter={(v) => `Year ${v}`} /><YAxis fontSize={12} tickFormatter={(v) => inr(v)} width={70} /><Tooltip formatter={(v: number) => inr(v)} /><Legend /><Bar dataKey="principal" stackId="a" fill={CHART.principal} stroke="#fff" strokeWidth={2} name="Principal" isAnimationActive={false} /><Bar dataKey="interest" stackId="a" fill={CHART.interest} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} name="Interest" isAnimationActive={false} /></BarChart></ResponsiveContainer></div>
        </div>)}
      </Section>

      <Section title="Pay down the debts you have">
        {profile.debts.length === 0 ? <p className="text-[14px] text-muted">No debts are recorded in My Finances.</p> : (<>
          <p className="mb-3 text-[14px] text-muted">{profile.debts.map((d) => `${d.name} (${inr(d.balance)} at ${d.annualRatePct}%)`).join(" · ")}</p>
          <div className="flex items-end gap-3"><div className="w-56"><NumberField label="Extra to pay each month" prefix="₹" value={extra} onChange={setExtra} /></div><Btn onClick={payoff}>Compare strategies</Btn></div>
          {pErr && <div className="mt-3"><Notice tone="critical" title="Cannot compare">{pErr}</Notice></div>}
          {cmp && (<div className="mt-6 space-y-5">
            <table className="w-full min-w-[520px]"><thead><tr className="border-b border-line"><th className="th">Strategy</th><th className="th text-right">Debt-free in</th><th className="th text-right">Total interest</th><th className="th text-right">Interest saved</th></tr></thead><tbody>
              {([["Required payments only", cmp.minimumOnly, 0], ["Avalanche (highest rate first)", cmp.avalanche, cmp.interestSavedByAvalanche], ["Snowball (smallest balance first)", cmp.snowball, cmp.interestSavedBySnowball]] as const).map(([l, r, s]) => (
                <tr key={l} className="border-b border-line/70"><td className="td">{l}</td><td className="td num text-right">{r.neverPaysOff ? "Never at this payment" : `${r.months} months`}</td><td className="td num text-right">{inr(r.totalInterest)}</td><td className="td num text-right">{s ? inr(s) : "-"}</td></tr>))}</tbody></table>
            <p className="text-[14px] text-muted">{cmp.summary}</p>
            <div className="h-60" role="img" aria-label="Total debt balance over time by strategy"><ResponsiveContainer width="100%" height="100%"><LineChart data={series}><CartesianGrid vertical={false} stroke={CHART.grid} /><XAxis dataKey="month" fontSize={12} tickFormatter={(v) => `${v}m`} /><YAxis fontSize={12} tickFormatter={(v) => inr(v)} width={70} /><Tooltip formatter={(v: number) => inr(v)} labelFormatter={(m) => `Month ${m}`} /><Legend />
              <Line dataKey="minimum" name="Required only" stroke={CHART.payoff.minimum} strokeWidth={2} dot={false} isAnimationActive={false} /><Line dataKey="avalanche" name="Avalanche" stroke={CHART.payoff.avalanche} strokeWidth={2} dot={false} isAnimationActive={false} /><Line dataKey="snowball" name="Snowball" stroke={CHART.payoff.snowball} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
          </div>)}
        </>)}
      </Section>
    </div>
  );
}
void addMonthsISO;
