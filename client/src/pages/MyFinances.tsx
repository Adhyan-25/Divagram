import { useEffect, useState } from "react";
import { NeedsProfile } from "../components/NeedsProfile";
import { useProfile } from "../features/ProfileContext";
import { api, describeError } from "../services/api";
import { Btn, Check, DateField, NumberField, Notice, SelectField, Section, TextField, useToast } from "../components/ui";
import { inr, todayISO, uid } from "../services/format";
import { ESSENTIAL_KEYS, type Debt, type FinancialProfile, type FinancialState, type UpcomingExpense } from "../types";

const LABELS: Record<string, string> = { housing: "Housing (rent or EMI)", utilities: "Utilities", groceries: "Groceries", transport: "Transport", insurance: "Insurance", healthcare: "Healthcare", education: "Education", other: "Other essentials" };

export default function MyFinances() { return <NeedsProfile>{(p) => <Form key={p.id} initial={p} />}</NeedsProfile>; }

function Form({ initial }: { initial: FinancialProfile }) {
  const { applyResult, state } = useProfile();
  const toast = useToast();
  const [p, setP] = useState<FinancialProfile>(structuredClone(initial));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setP(structuredClone(initial)); }, [initial.updatedAt]); // eslint-disable-line
  const dirty = JSON.stringify(p) !== JSON.stringify(initial);
  const set = <K extends keyof FinancialProfile>(k: K, v: FinancialProfile[K]) => setP((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setBusy(true); setErr(null);
    try { const { id, createdAt, updatedAt, ...body } = p; void id; void createdAt; void updatedAt; applyResult(await api.put<{ profile: FinancialProfile; state: FinancialState }>(`/profiles/${p.id}`, body)); toast("Finances saved"); }
    catch (e) { setErr(describeError(e)); } finally { setBusy(false); }
  };
  const b = state?.budget;
  const setDebt = (i: number, d: Partial<Debt>) => set("debts", p.debts.map((x, j) => (j === i ? { ...x, ...d } : x)));
  const setUp = (i: number, d: Partial<UpcomingExpense>) => set("upcomingExpenses", p.upcomingExpenses.map((x, j) => (j === i ? { ...x, ...d } : x)));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Section title="Profile">
            <div className="grid gap-4 sm:grid-cols-2"><TextField label="Profile name" value={p.name} onChange={(v) => set("name", v)} /><TextField label="Current city" value={p.currentCity ?? ""} onChange={(v) => set("currentCity", v)} /></div>
          </Section>
          <Section title="Income">
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField label="Monthly take-home" prefix="₹" value={p.income.takeHome} onChange={(v) => set("income", { ...p.income, takeHome: v })} hint="Pay that reaches your account." />
              <NumberField label="Additional steady income" prefix="₹" value={p.income.additional} onChange={(v) => set("income", { ...p.income, additional: v })} hint="Counted in your budget." />
              <NumberField label="Variable income (average)" prefix="₹" value={p.income.variableAvg} onChange={(v) => set("income", { ...p.income, variableAvg: v })} hint="Tracked, not counted." />
              <SelectField label="Income stability" value={p.incomeStability} onChange={(v) => set("incomeStability", v)} options={[{ value: "stable", label: "Stable" }, { value: "moderate", label: "Moderately stable" }, { value: "variable", label: "Variable" }]} hint="Raises the reserve target if less stable." />
              <NumberField label="Dependants" value={p.dependants} min={0} max={20} onChange={(v) => set("dependants", Math.round(v))} />
              <SelectField label="Risk tolerance" value={p.riskTolerance} onChange={(v) => set("riskTolerance", v)} options={[{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }, { value: "high", label: "High" }]} />
            </div>
          </Section>
          <Section title="Essential expenses" aside={<span className="num text-[13px] text-muted">Total {inr(ESSENTIAL_KEYS.reduce((a, k) => a + p.essentials[k], 0))} a month</span>}>
            <div className="grid gap-4 sm:grid-cols-4">{ESSENTIAL_KEYS.map((k) => <NumberField key={k} label={LABELS[k]} prefix="₹" value={p.essentials[k]} onChange={(v) => set("essentials", { ...p.essentials, [k]: v })} />)}</div>
            <div className="mt-4 max-w-xs"><NumberField label="Family support" prefix="₹" value={p.familySupport} onChange={(v) => set("familySupport", v)} hint="Money you send home each month." /></div>
          </Section>
          <Section title="Debts" aside={<Btn variant="quiet" onClick={() => set("debts", [...p.debts, { id: uid("debt"), name: "New debt", kind: "loan", balance: 0, annualRatePct: 0, emi: 0 }])}>Add debt</Btn>}>
            {p.debts.length === 0 ? <p className="text-[14px] text-muted">No debts recorded.</p> : p.debts.map((d, i) => (
              <div key={d.id} className="mb-4 grid gap-3 border-b border-line pb-4 sm:grid-cols-[1.4fr_1fr_1fr_1fr_auto] sm:items-end">
                <TextField label="Name" value={d.name} onChange={(v) => setDebt(i, { name: v })} />
                <NumberField label="Balance" prefix="₹" value={d.balance} onChange={(v) => setDebt(i, { balance: v })} />
                <NumberField label="Interest" suffix="% a year" max={200} value={d.annualRatePct} onChange={(v) => setDebt(i, { annualRatePct: v })} />
                <NumberField label="Required payment" prefix="₹" value={d.emi} onChange={(v) => setDebt(i, { emi: v })} />
                <Btn variant="danger" onClick={() => set("debts", p.debts.filter((_, j) => j !== i))} aria-label={`Remove ${d.name}`}>Remove</Btn>
              </div>
            ))}
          </Section>
          <Section title="Savings and target">
            <div className="grid gap-4 sm:grid-cols-4">
              <NumberField label="Free savings" prefix="₹" value={p.savings.liquid} onChange={(v) => set("savings", { ...p.savings, liquid: v })} hint="Cash you can use." />
              <NumberField label="Emergency fund" prefix="₹" value={p.savings.emergencyFund} onChange={(v) => set("savings", { ...p.savings, emergencyFund: v })} hint="Held only for emergencies." />
              <NumberField label="Investments" prefix="₹" value={p.savings.investments} onChange={(v) => set("savings", { ...p.savings, investments: v })} />
              <NumberField label="Monthly savings target" prefix="₹" value={p.monthlySavingsTarget} onChange={(v) => set("monthlySavingsTarget", v)} hint="Never changed without you." />
            </div>
          </Section>
          <Section title="Upcoming major expenses" aside={<Btn variant="quiet" onClick={() => set("upcomingExpenses", [...p.upcomingExpenses, { id: uid("up"), name: "New expense", amount: 0, dueDate: todayISO() }])}>Add expense</Btn>}>
            {p.upcomingExpenses.length === 0 ? <p className="text-[14px] text-muted">None recorded. Expenses due within six months are saved for in advance.</p> : p.upcomingExpenses.map((u, i) => (
              <div key={u.id} className="mb-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-end">
                <TextField label="What" value={u.name} onChange={(v) => setUp(i, { name: v })} />
                <NumberField label="Amount" prefix="₹" value={u.amount} onChange={(v) => setUp(i, { amount: v })} />
                <DateField label="Due" value={u.dueDate} onChange={(v) => setUp(i, { dueDate: v })} />
                <Btn variant="danger" onClick={() => set("upcomingExpenses", p.upcomingExpenses.filter((_, j) => j !== i))}>Remove</Btn>
              </div>
            ))}
          </Section>
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5 sm:p-6">
            <h2 className="text-[18px]">Saved budget</h2>
            {b && <dl className="num mt-3 space-y-2 text-[14px]">
              {([["Total income", b.totalIncome], ["Essentials", -b.essentialsTotal], ["Family support", -b.familySupport], ["Debt payments", -b.debtPayments]] as [string, number][]).map(([l, v]) => <div key={l} className="flex justify-between"><dt className="text-muted">{l}</dt><dd>{inr(v)}</dd></div>)}
              <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Available</dt><dd className={b.availableAfterCommitments < 0 ? "text-bad" : ""}>{inr(b.availableAfterCommitments)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Savings target</dt><dd>{inr(-b.savingsTarget)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Remaining</dt><dd className={b.remainingAfterSavings < 0 ? "text-bad" : ""}>{inr(b.remainingAfterSavings)}</dd></div>
            </dl>}
            <p className="hint">This reflects the last save. Save to recalculate.</p>
            {err && <div className="mt-3"><Notice tone="critical" title="Not saved">{err}</Notice></div>}
            <div className="mt-4 flex gap-2"><Btn onClick={save} disabled={busy || !dirty}>{busy ? "Saving…" : "Save changes"}</Btn><Btn variant="quiet" onClick={() => setP(structuredClone(initial))} disabled={!dirty}>Discard</Btn></div>
            {dirty && <p className="hint">You have unsaved changes.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
void Check;
