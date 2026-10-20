import { Fragment, useState } from "react";
import { NeedsProfile } from "../components/NeedsProfile";
import { useProfile } from "../features/ProfileContext";
import { useAsync } from "../hooks/useAsync";
import { api, describeError } from "../services/api";
import { addMonthsISO, dateFmt, inr } from "../services/format";
import { Btn, Check, DateField, EmptyState, ErrorState, NumberField, Notice, Section, SelectField, Spinner, Stat, StatusText, TextField, useToast } from "../components/ui";
import type { FinancialProfile, FinancialState, Goal, GoalPlan } from "../types";

interface Payload { goals: Goal[]; plan: GoalPlan; emergency: FinancialState["emergency"]; budget: FinancialState["budget"] }
const CATS = ["laptop", "education", "emergency", "vehicle", "home", "travel", "other"] as const;
const blank = (): Omit<Goal, "id"> => ({ name: "", category: "other", targetAmount: 0, currentAmount: 0, deadline: addMonthsISO(12), priority: "medium", deadlineFlexible: true });

export default function Goals() { return <NeedsProfile>{(p) => <Body key={p.id} profile={p} />}</NeedsProfile>; }

function Body({ profile }: { profile: FinancialProfile }) {
  const { refresh, scale, periodLabel } = useProfile();
  const toast = useToast();
  const { data, error, loading, reload } = useAsync(() => api.get<Payload>(`/profiles/${profile.id}/goals`), [profile.id, profile.updatedAt]);
  const [editing, setEditing] = useState<(Omit<Goal, "id"> & { id?: string }) | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const { plan, goals } = data;
  const done = async () => { await refresh(); reload(); };
  const wrap = async (f: () => Promise<unknown>, msg: string) => { try { setErr(null); await f(); await done(); toast(msg); return true; } catch (e) { setErr(describeError(e)); return false; } };

  const saveGoal = async () => {
    if (!editing) return;
    const ok = await wrap(() => editing.id ? api.put(`/profiles/${profile.id}/goals/${editing.id}`, editing) : api.post(`/profiles/${profile.id}/goals`, editing), "Goal saved");
    if (ok) setEditing(null);
  };
  const apply = (g: Goal, a: GoalPlan["items"][number]["alternatives"][number]) => {
    if (a.type === "increase_contribution") {
      if (!window.confirm(`Raise your monthly savings target by ${inr(a.extraMonthly ?? 0)}? Your target is only changed because you asked.`)) return;
      const { id, createdAt, updatedAt, ...body } = profile; void id; void createdAt; void updatedAt;
      return wrap(() => api.put(`/profiles/${profile.id}`, { ...body, monthlySavingsTarget: profile.monthlySavingsTarget + (a.extraMonthly ?? 0) }), "Savings target raised");
    }
    const next = a.type === "extend_deadline" ? { ...g, deadline: a.newDeadline! } : { ...g, targetAmount: a.newTarget! };
    if (!window.confirm(`${a.label}? This changes the goal "${g.name}".`)) return;
    return wrap(() => api.put(`/profiles/${profile.id}/goals/${g.id}`, next), "Goal updated");
  };
  const remove = (g: Goal) => { if (window.confirm(`Delete "${g.name}"?`)) wrap(() => api.del(`/profiles/${profile.id}/goals/${g.id}`), "Goal deleted"); };

  return (
    <div className="space-y-6">
      <Section title="One pool, shared out" aside={<span className="text-[13px] text-muted">{periodLabel}</span>}>
        <div className="grid grid-cols-2 gap-x-8 gap-y-6 lg:grid-cols-4">
          <Stat label="Available to save" value={inr(plan.pool * scale)} sub="Your savings target, capped by what the budget allows." />
          <Stat label="Goals and bills need" value={inr(plan.goalsRequired * scale)} sub="To finish on their dates." />
          <Stat label="Emergency reserve" value={inr(plan.emergencyRequired * scale)} sub={`${data.emergency.coverageMonths ?? 0} of ${data.emergency.months} months held.`} />
          <Stat label="Short by" value={inr(plan.shortfall * scale)} tone={plan.shortfall > 0 ? "bad" : "good"} sub={plan.shortfall > 0 ? "Some goals will finish late." : "Everything is funded."} />
        </div>
        <p className="mt-4 max-w-3xl text-[14px] text-muted">The same money is never promised to two goals. Upcoming bills come first, then the reserve (up to a set share), then goals by priority and deadline. Goals lower down are shown as delayed rather than quietly shrinking everything.</p>
        {plan.plannedExceedsPool && <div className="mt-3"><Notice tone="warning" title="Your planned contributions add up to more than you can save">The monthly amounts entered on goals total {inr(plan.plannedContributionsTotal)}, above the {inr(plan.pool)} available.</Notice></div>}
      </Section>

      {err && <Notice tone="critical" title="That did not work">{err}</Notice>}
      <Section title="Plan" aside={<Btn onClick={() => setEditing(blank())}>Add a goal</Btn>}>
        {plan.items.length === 0 ? <EmptyState title="No goals yet" action={<Btn onClick={() => setEditing(blank())}>Add your first goal</Btn>}>Name something you are saving for and Divagram works out what it needs each month.</EmptyState> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead><tr className="border-b border-line"><th className="th">Item</th><th className="th">Due</th><th className="th text-right">Saved / target</th><th className="th text-right">Needs</th><th className="th text-right">Allocated</th><th className="th">Status</th><th className="th">Projected</th><th className="th" /></tr></thead>
              <tbody>
                {plan.items.map((it) => {
                  const g = goals.find((x) => x.id === it.id);
                  return (
                    <Fragment key={it.id}>
                      <tr className="border-b border-line/70">
                        <td className="td"><p className="font-medium">{it.name}</p><p className="text-[12.5px] text-muted">{it.kind === "goal" ? `${it.priority} priority` : it.kind === "emergency" ? "Reserve" : "Upcoming bill"}</p></td>
                        <td className="td num">{it.deadline ? dateFmt(it.deadline) : "-"}</td>
                        <td className="td num text-right">{inr(it.current)} / {inr(it.target)}</td>
                        <td className="td num text-right">{inr(it.required * scale)}</td>
                        <td className="td num text-right">{inr(it.allocated * scale)}</td>
                        <td className="td"><StatusText status={it.status} />{it.monthsLate ? <p className="text-[12.5px] text-muted">{it.monthsLate} mo late</p> : null}</td>
                        <td className="td num">{it.projectedDate ? dateFmt(it.projectedDate) : it.status === "achieved" ? "Done" : "-"}</td>
                        <td className="td text-right whitespace-nowrap">
                          {(it.alternatives.length > 0 || it.note) && <button className="mr-3 text-[13px] text-brand underline" onClick={() => setOpen(open === it.id ? null : it.id)}>{open === it.id ? "Hide" : "Options"}</button>}
                          {g && <><button className="mr-3 text-[13px] text-brand underline" onClick={() => setEditing(g)}>Edit</button><button className="text-[13px] text-bad underline" onClick={() => remove(g)}>Delete</button></>}
                        </td>
                      </tr>
                      {open === it.id && (
                        <tr className="bg-soft/60"><td colSpan={8} className="px-4 py-3">
                          {it.note && <p className="mb-2 text-[13.5px] text-muted">{it.note}</p>}
                          {it.alternatives.length > 0 && <p className="mb-2 text-[13.5px]">This will not finish on time at the current allocation. Nothing changes unless you choose:</p>}
                          <div className="flex flex-wrap gap-2">{it.alternatives.map((a) => <Btn key={a.type} variant="quiet" disabled={!g && a.type !== "increase_contribution"} onClick={() => apply(g ?? ({} as Goal), a)}>{a.label}</Btn>)}</div>
                        </td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {editing && (
        <Section title={editing.id ? "Edit goal" : "New goal"}>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Goal name" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} />
            <SelectField label="Category" value={editing.category} onChange={(v) => setEditing({ ...editing, category: v })} options={CATS.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))} />
            <SelectField label="Priority" value={editing.priority} onChange={(v) => setEditing({ ...editing, priority: v })} options={[{ value: "high", label: "High" }, { value: "medium", label: "Medium" }, { value: "low", label: "Low" }]} />
            <NumberField label="Target amount" prefix="₹" value={editing.targetAmount} onChange={(v) => setEditing({ ...editing, targetAmount: v })} />
            <NumberField label="Saved so far" prefix="₹" value={editing.currentAmount} onChange={(v) => setEditing({ ...editing, currentAmount: v })} />
            <DateField label="Deadline" value={editing.deadline} onChange={(v) => setEditing({ ...editing, deadline: v })} />
            <NumberField label="Monthly contribution you intend" prefix="₹" optional value={editing.monthlyContribution} onChange={(v) => setEditing({ ...editing, monthlyContribution: v || undefined })} hint="Optional. Compared with what the plan can fund." />
            <NumberField label="Price inflation" suffix="% a year" optional max={50} value={editing.inflationPct} onChange={(v) => setEditing({ ...editing, inflationPct: v || undefined })} />
            <NumberField label="Assumed return on savings" suffix="% a year" optional value={editing.expectedReturnPct} onChange={(v) => setEditing({ ...editing, expectedReturnPct: v || undefined })} hint="Hypothetical. Leave empty for none." />
          </div>
          <div className="mt-4"><Check label="The deadline is flexible" checked={editing.deadlineFlexible ?? false} onChange={(b) => setEditing({ ...editing, deadlineFlexible: b })} hint="Used when judging how much investment risk is suitable." /></div>
          <div className="mt-5 flex gap-2"><Btn onClick={saveGoal}>Save goal</Btn><Btn variant="quiet" onClick={() => setEditing(null)}>Cancel</Btn></div>
        </Section>
      )}
    </div>
  );
}
