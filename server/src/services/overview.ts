import type { FinancialProfile } from "../domain/types.js";
import { inr, round2 } from "../domain/money.js";
import type { FinancialState } from "../engines/scenario-simulator/state.js";

export interface NextAction { id: string; label: string; detail: string; to: string }
export interface Overview {
  hasData: boolean;
  cashFlow: { key: string; label: string; amount: number }[];
  goalProgress: { id: string; name: string; saved: number; target: number; pctSaved: number; status: string; required: number; allocated: number; deadline: string }[];
  actions: NextAction[];
}

/** Everything here is derived from the profile and the shared state. Nothing is hard-coded for display. */
export function buildOverview(p: FinancialProfile, s: FinancialState): Overview {
  const b = s.budget;
  const hasData = b.totalIncome > 0;
  const discretionary = s.savingsPlan.discretionaryBudget;
  const cashFlow = [
    { key: "essentials", label: "Essentials", amount: b.essentialsTotal },
    { key: "family", label: "Family support", amount: b.familySupport },
    { key: "debt", label: "Debt payments", amount: b.debtPayments },
    { key: "savings", label: "Savings", amount: b.plannedSavings },
    { key: "discretionary", label: "Discretionary", amount: discretionary },
  ].filter((x) => x.amount > 0);
  const goalProgress = p.goals.map((g) => {
    const it = s.goalPlan.items.find((i) => i.id === g.id);
    return { id: g.id, name: g.name, saved: g.currentAmount, target: g.targetAmount, pctSaved: round2(Math.min(1, g.currentAmount / g.targetAmount)), status: it?.status ?? "on_track", required: it?.required ?? 0, allocated: it?.allocated ?? 0, deadline: g.deadline };
  });
  const a: NextAction[] = [];
  const has = (id: string) => s.insights.some((i) => i.id === id);
  if (!hasData) a.push({ id: "income", label: "Enter your income and expenses", detail: "Divagram needs these to calculate a budget.", to: "/finances" });
  if (has("commitment_deficit")) a.push({ id: "commitments", label: "Review your commitments", detail: `They exceed income by ${inr(b.commitmentDeficit)} a month.`, to: "/finances" });
  if (has("savings_shortfall")) a.push({ id: "target", label: "Revisit your savings target", detail: `${inr(b.savingsShortfall)} of it is not affordable at present.`, to: "/finances" });
  if (has("high_interest_debt")) a.push({ id: "debt", label: "Compare debt repayment plans", detail: "You have high-interest debt.", to: "/decisions?tab=debt" });
  if (s.emergency.shortfall > 0.5 && hasData) a.push({ id: "reserve", label: "Build the emergency reserve", detail: `${inr(s.emergency.shortfall)} short of the ${s.emergency.months}-month target.`, to: "/goals" });
  if (has("goals_delayed")) a.push({ id: "goals", label: "Review goals that will miss their deadlines", detail: "See alternatives for each.", to: "/goals" });
  if (hasData && !p.goals.length) a.push({ id: "first-goal", label: "Add your first goal", detail: "Goals turn your surplus into a plan.", to: "/goals" });
  if (hasData && discretionary > 0) a.push({ id: "spend", label: "Plan your discretionary spending", detail: `${inr(discretionary)} a month is unassigned.`, to: "/spending" });
  if (hasData && a.length < 3) a.push({ id: "reloc", label: "Compare neighbourhoods before a move", detail: "See how each affects your savings and goals.", to: "/relocation" });
  return { hasData, cashFlow, goalProgress, actions: a.slice(0, 5) };
}
