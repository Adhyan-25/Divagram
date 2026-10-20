import { Link } from "react-router-dom";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { NeedsProfile } from "../components/NeedsProfile";
import { useProfile } from "../features/ProfileContext";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { inr, months, pctFmt, dateFmt } from "../services/format";
import { EmptyState, ErrorState, HeroCard, KpiCard, Notice, ProgressBar, Section, Spinner, StatusText } from "../components/ui";
import { IconCoins, IconPercent, IconPiggy, IconReceipt, IconShield, IconWallet } from "../components/icons";
import type { FinancialProfile, FinancialState, Overview as OverviewData } from "../types";
import { CHART } from "../theme/charts";


export default function Overview() {
  return <NeedsProfile>{(p) => <Body profile={p} />}</NeedsProfile>;
}

function Body({ profile }: { profile: FinancialProfile }) {
  const { scale, periodLabel } = useProfile();
  const { data, error, loading, reload } = useAsync(() => api.get<{ state: FinancialState; overview: OverviewData }>(`/profiles/${profile.id}/overview`), [profile.id, profile.updatedAt]);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const { state: s, overview: o } = data;
  const b = s.budget;
  if (!o.hasData) return <EmptyState title="Nothing to calculate yet" action={<Link className="btn btn-primary" to="/finances">Enter your finances</Link>}>Add your monthly income and expenses and this page fills in from your own numbers.</EmptyState>;

  const flows = o.cashFlow.map((c) => ({ ...c, amount: c.amount * scale }));
  const deficit = b.commitmentDeficit > 0 || b.remainingAfterSavings < 0;
  const row: Record<string, number | string> = { name: "income" };
  flows.forEach((f) => (row[f.key] = f.amount));
  const lead = s.insights[0];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <HeroCard icon={IconWallet} label="Take-home income" value={inr(b.totalIncome * scale)} sub={periodLabel} />
        <KpiCard icon={IconReceipt} label="Essentials and obligations" value={inr(b.obligationsTotal * scale)} sub={`${pctFmt(b.obligationRatio)} of income`} />
        <KpiCard icon={IconCoins} label="Monthly surplus" value={inr(b.remainingAfterSavings * scale)} sub={b.remainingAfterSavings < 0 ? "Shortfall after savings target" : "After commitments and savings"} tone={b.remainingAfterSavings < 0 ? "bad" : undefined} />
        <KpiCard icon={IconPercent} label="Savings rate" value={pctFmt(b.savingsRate)} sub={`${inr(b.plannedSavings * scale)} planned`} />
        <KpiCard icon={IconShield} label="Emergency fund" value={s.emergency.coverageMonths === null ? "-" : `${s.emergency.coverageMonths} mo`} sub={`Target ${s.emergency.months} months`} tone={s.emergency.shortfall > 0 ? undefined : "good"} />
        <KpiCard icon={IconPiggy} label="Savings held" value={inr(s.netWorth.liquid + s.netWorth.emergencyFund + s.netWorth.investments)} sub={`Debt ${inr(s.netWorth.debt)}`} />
      </div>

      {lead && <Notice tone={lead.severity === "info" ? "info" : lead.severity} title={lead.title}>{lead.detail}</Notice>}

      <Section title="Where the income goes" aside={<span className="text-[13px] text-muted">{periodLabel}</span>}>
        <div className="h-12 overflow-hidden rounded-xl" role="img" aria-label="Cash flow split of income">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={[row]} layout="vertical" margin={{ top: 0, right: 0, bottom: 0, left: 0 }} barCategoryGap={0}>
              <XAxis type="number" hide domain={[0, Math.max(b.totalIncome * scale, flows.reduce((a, f) => a + f.amount, 0))]} />
              <YAxis type="category" dataKey="name" hide />
              <Tooltip formatter={(v: number, n: string) => [inr(v), flows.find((f) => f.key === n)?.label ?? n]} cursor={false} />
              {flows.map((f) => <Bar key={f.key} dataKey={f.key} stackId="a" fill={CHART.incomeSplit[f.key]} stroke="#fff" strokeWidth={2} isAnimationActive={false}><Cell fill={CHART.incomeSplit[f.key]} /></Bar>)}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="mt-3 w-full text-left">
          <tbody>
            {flows.map((f) => (
              <tr key={f.key} className="border-t border-line">
                <td className="td w-5 pr-0"><span className="inline-block h-3 w-3 rounded-[4px]" style={{ background: CHART.incomeSplit[f.key] }} /></td>
                <td className="td">{f.label}</td>
                <td className="td num text-right">{inr(f.amount)}</td>
                <td className="td num w-16 text-right text-muted">{pctFmt(f.amount / (b.totalIncome * scale || 1))}</td>
              </tr>
            ))}
            {deficit && <tr className="border-t border-line"><td className="td" /><td className="td text-bad">{b.commitmentDeficit > 0 ? "Commitments exceed income by" : "Savings target exceeds what is available by"}</td><td className="td num text-right text-bad">{inr((b.commitmentDeficit || b.savingsShortfall) * scale)}</td><td /></tr>}
          </tbody>
        </table>
        {b.variableIncomeAvg > 0 && <p className="hint">Variable income of about {inr(b.variableIncomeAvg * scale)} is tracked but not counted above.</p>}
      </Section>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Section title="Goals">
          {o.goalProgress.length === 0 ? <EmptyState title="No goals yet" action={<Link className="btn btn-quiet" to="/goals">Add a goal</Link>}>Goals turn your monthly surplus into dated targets.</EmptyState> : (
            <ul className="divide-y divide-line">
              {o.goalProgress.map((g) => (
                <li key={g.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3"><p className="font-medium">{g.name}</p><StatusText status={g.status} /></div>
                  <div className="my-2.5"><ProgressBar value={g.pctSaved} label={`${g.name} saved`} /></div>
                  <p className="num text-[13px] text-muted">{inr(g.saved)} of {inr(g.target)} by {dateFmt(g.deadline)} · needs {inr(g.required)} a month, {inr(g.allocated)} allocated</p>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Next steps">
          <ul className="divide-y divide-line">
            {o.actions.map((a) => (
              <li key={a.id} className="py-3"><Link to={a.to} className="font-medium text-brand underline-offset-2 hover:underline">{a.label}</Link><p className="text-[13.5px] text-muted">{a.detail}</p></li>
            ))}
          </ul>
        </Section>
      </div>

      {s.insights.length > 1 && (
        <Section title="Also worth knowing">
          <ul className="space-y-3">{s.insights.slice(1).map((i) => <li key={i.id}><p className="font-medium">{i.title}</p><p className="text-[14px] text-muted">{i.detail}</p></li>)}</ul>
        </Section>
      )}
      <p className="text-[12.5px] text-muted">Reserve funding of {inr(s.goalPlan.emergencyRequired)} a month is included in your planned savings. Reserve coverage: {months(s.emergency.coverageMonths)}.</p>
    </div>
  );
}
