import type { FinancialProfile, Insight, PlanningConfig } from "../../domain/types.js";
import { inr, monthsBetween, parseISODate } from "../../domain/money.js";
import type { BudgetResult } from "../financial-decision/budget.js";
import type { EmergencyFundResult } from "../financial-decision/emergency.js";
import type { GoalPlan } from "../investment-planning/allocation.js";
import type { SavingsPlan } from "./savings-plan.js";
import { comparePayoffStrategies } from "../financial-decision/debt-payoff.js";

export interface RuleContext {
  profile: FinancialProfile; budget: BudgetResult; emergency: EmergencyFundResult;
  goalPlan: GoalPlan; savingsPlan: SavingsPlan; config: PlanningConfig; today: Date;
}
export interface Rule { id: string; description: string; evaluate: (c: RuleContext) => Insight | null }

/** Each rule is a small pure function with an id, so it can be tested, listed and switched off via config.disabledRules.
 *  Rules describe the situation and the trade-offs. None of them judge the person. */
export const RULES: Rule[] = [
  { id: "no_income", description: "No income entered", evaluate: ({ budget }) => budget.status !== "no_income" ? null : { id: "no_income", severity: "critical", title: "No income entered yet", detail: "Add your monthly take-home income so Divagram can calculate a budget." } },

  { id: "commitment_deficit", description: "Obligations exceed income", evaluate: ({ budget }) => budget.status !== "commitment_deficit" ? null : { id: "commitment_deficit", severity: "critical", title: `Commitments exceed income by ${inr(budget.commitmentDeficit)} a month`, detail: `Essentials, family support and required debt payments come to ${inr(budget.obligationsTotal)} against ${inr(budget.totalIncome)} of income. No savings can be set aside until that gap closes. Look at which commitment can change: income, housing or transport cost, or debt terms.` } },

  { id: "savings_shortfall", description: "Savings target above what is affordable", evaluate: ({ budget }) => budget.status !== "savings_shortfall" ? null : { id: "savings_shortfall", severity: "warning", title: `Your ${inr(budget.savingsTarget)} savings target is ${inr(budget.savingsShortfall)} above what is available`, detail: `After commitments you have ${inr(budget.availableAfterCommitments)} a month. Divagram is keeping your target as you set it and planning with ${inr(budget.plannedSavings)} until you change it.` } },

  { id: "emergency_low", description: "Emergency reserve below target", evaluate: ({ emergency, goalPlan }) => {
    if (emergency.shortfall <= 0.005 || emergency.monthlyObligations <= 0) return null;
    const item = goalPlan.items.find((i) => i.kind === "emergency");
    const sev = emergency.coverageMonths !== null && emergency.coverageMonths < 1 ? "warning" : "notice";
    return { id: "emergency_low", severity: sev, title: `Emergency reserve covers ${emergency.coverageMonths ?? 0} of ${emergency.months} target months`, detail: `The target is ${inr(emergency.target)} (${emergency.reasons.join("; ")}). ${item ? `${inr(item.allocated)} a month is allocated to rebuilding it, ahead of lower-priority goals.` : ""}` };
  } },

  { id: "high_interest_debt", description: "High-interest debt present", evaluate: ({ profile, savingsPlan, config }) => {
    const hi = profile.debts.filter((d) => d.balance > 0 && d.annualRatePct >= config.highInterestRatePct);
    if (!hi.length) return null;
    const monthlyInterest = hi.reduce((a, d) => a + (d.balance * d.annualRatePct) / 1200, 0);
    const extra = Math.floor((savingsPlan.discretionaryBudget * 0.25) / 100) * 100;
    let tail = "Compare repayment strategies in the Decision Center.";
    if (extra > 0) {
      const c = comparePayoffStrategies(profile.debts, extra);
      tail = `Adding ${inr(extra)} a month (a quarter of your discretionary budget) would save about ${inr(c.interestSavedByAvalanche)} in interest and finish ${Math.max(0, c.minimumOnly.months - c.avalanche.months)} months sooner using the avalanche method.`;
    }
    return { id: "high_interest_debt", severity: "warning", title: `${hi.map((d) => d.name).join(", ")} charges ${inr(monthlyInterest)} in interest each month`, detail: `Debt at ${config.highInterestRatePct}% or more usually costs more than savings earn. ${tail}` };
  } },

  { id: "goals_delayed", description: "Goals cannot meet their deadlines", evaluate: ({ goalPlan }) => {
    const late = goalPlan.items.filter((i) => i.kind === "goal" && (i.status === "delayed" || i.status === "unfunded" || i.status === "overdue"));
    if (!late.length) return null;
    return { id: "goals_delayed", severity: "notice", title: `${late.length} goal${late.length > 1 ? "s" : ""} will miss the current deadline`, detail: `${late.map((l) => l.name).join(", ")}. Your goals together need ${inr(goalPlan.goalsRequired + goalPlan.emergencyRequired)} a month and ${inr(goalPlan.pool)} is available, so lower-priority goals wait. Open Goals to see alternatives.` };
  } },

  { id: "short_term_goals", description: "Goals due within 6 months", evaluate: ({ profile, goalPlan, today }) => {
    const soon = goalPlan.items.filter((i) => i.kind === "goal" && i.status !== "achieved" && i.deadline && monthsBetween(today, parseISODate(i.deadline)) <= 6);
    if (!soon.length) return null;
    return { id: "short_term_goals", severity: "info", title: `${soon.length} short-term goal${soon.length > 1 ? "s" : ""} due within 6 months`, detail: soon.map((s) => `${s.name}: ${inr(s.required)} a month needed`).join("; ") + "." };
  } },

  { id: "variable_income", description: "Variable income", evaluate: ({ profile }) => profile.incomeStability !== "variable" ? null : { id: "variable_income", severity: "notice", title: "Variable income calls for a larger buffer", detail: "Only fixed take-home and steady additional income are counted in the budget. Variable income is tracked but treated as a bonus, and the reserve target is higher." } },

  { id: "benchmark", description: "Reference benchmark comparison", evaluate: ({ budget, savingsPlan, config }) => budget.totalIncome <= 0 ? null : { id: "benchmark", severity: "info", title: "How this compares with the 50/30/20 reference", detail: `The ${config.benchmarkNeedsPct}/${config.benchmarkWantsPct}/${config.benchmarkSavingsPct} rule would suggest ${inr(savingsPlan.benchmarkSavings)} in savings. You are planning ${inr(savingsPlan.plannedSavings)} (${Math.round(budget.savingsRate * 100)}% of income). It is a reference point, not a standard everyone should meet; obligations such as family support legitimately change the picture.` } },

  { id: "flexibility", description: "Room for discretionary flexibility", evaluate: ({ profile, budget, emergency, savingsPlan }) => profile.incomeStability === "stable" && budget.status === "ok" && emergency.shortfall <= 0.005 && savingsPlan.discretionaryBudget > 0 ? { id: "flexibility", severity: "info", title: "Stable income and a full reserve give you room", detail: `You have ${inr(savingsPlan.discretionaryBudget)} a month of discretionary budget and a reserve at target, so you can spend more freely or raise savings.` } : null },
];

const ORDER = { critical: 0, warning: 1, notice: 2, info: 3 } as const;
export function evaluateRules(ctx: RuleContext): Insight[] {
  const off = new Set(ctx.config.disabledRules);
  return RULES.filter((r) => !off.has(r.id)).map((r) => r.evaluate(ctx)).filter((x): x is Insight => !!x).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
}
