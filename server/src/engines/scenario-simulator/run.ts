import type { FinancialProfile } from "../../domain/types.js";
import { inr, monthsBetween, parseISODate, round2 } from "../../domain/money.js";
import { applyOverrides, type ScenarioOverrides } from "./overrides.js";
import { computeFinancialState, type FinancialState } from "./state.js";

export interface GoalImpact {
  id: string; name: string; kind: string;
  baselineStatus: string; scenarioStatus: string;
  baselineProjected: string | null; scenarioProjected: string | null;
  /** Months later (positive) or earlier (negative) than baseline. null when it cannot be compared. */
  delayMonths: number | null;
  becameUnreachable: boolean;
  requiredDelta: number; allocatedDelta: number;
}
export interface ScenarioDiff {
  monthlyIncome: number; essentials: number; obligations: number;
  availableAfterCommitments: number; remainingAfterSavings: number;
  plannedSavings: number; discretionaryBudget: number; savingsRate: number;
  liquidSavings: number; emergencyFund: number; emergencyCoverageMonths: number | null; emergencyShortfall: number;
  goals: GoalImpact[];
}
export interface ScenarioResult {
  baseline: FinancialState; scenario: FinancialState; diff: ScenarioDiff;
  unfundedOneTime: number; notes: string[];
  headline: string; changes: string[]; tradeoffs: string[];
}

/** 1. baseline from the saved profile  2. overrides on a copy  3. recompute  4. diff  5. explain. */
export function runScenario(profile: FinancialProfile, overrides: ScenarioOverrides, today: Date): ScenarioResult {
  const baseline = computeFinancialState(profile, today);
  const applied = applyOverrides(profile, overrides);
  const scenario = computeFinancialState(applied.profile, today);
  const diff = compare(baseline, scenario, profile, applied.profile);
  const { headline, changes, tradeoffs } = explain(baseline, scenario, diff, applied.unfundedOneTime);
  return { baseline, scenario, diff, unfundedOneTime: round2(applied.unfundedOneTime), notes: applied.notes, headline, changes, tradeoffs };
}

function compare(b: FinancialState, s: FinancialState, bp: FinancialProfile, sp: FinancialProfile): ScenarioDiff {
  const d = (x: number, y: number) => round2(y - x);
  const ids = new Set([...b.goalPlan.items.map((i) => i.id), ...s.goalPlan.items.map((i) => i.id)]);
  const goals: GoalImpact[] = [];
  for (const id of ids) {
    const bi = b.goalPlan.items.find((i) => i.id === id), si = s.goalPlan.items.find((i) => i.id === id);
    const it = si ?? bi!;
    let delay: number | null = null;
    const bd = bi?.projectedDate ?? (bi?.status === "achieved" ? "done" : null);
    if (bi?.projectedDate && si?.projectedDate) delay = monthsBetween(parseISODate(bi.projectedDate), parseISODate(si.projectedDate));
    else if (bi?.status === "on_track" && si?.status === "on_track") delay = 0;
    const becameUnreachable = !!bd && bd !== "done" && !!si && !si.projectedDate && si.status !== "achieved";
    goals.push({
      id, name: it.name, kind: it.kind,
      baselineStatus: bi?.status ?? "absent", scenarioStatus: si?.status ?? "absent",
      baselineProjected: bi?.projectedDate ?? null, scenarioProjected: si?.projectedDate ?? null,
      delayMonths: delay, becameUnreachable,
      requiredDelta: d(bi?.required ?? 0, si?.required ?? 0), allocatedDelta: d(bi?.allocated ?? 0, si?.allocated ?? 0),
    });
  }
  return {
    monthlyIncome: d(b.budget.totalIncome, s.budget.totalIncome), essentials: d(b.budget.essentialsTotal, s.budget.essentialsTotal),
    obligations: d(b.budget.obligationsTotal, s.budget.obligationsTotal),
    availableAfterCommitments: d(b.budget.availableAfterCommitments, s.budget.availableAfterCommitments),
    remainingAfterSavings: d(b.budget.remainingAfterSavings, s.budget.remainingAfterSavings),
    plannedSavings: d(b.budget.plannedSavings, s.budget.plannedSavings),
    discretionaryBudget: d(b.savingsPlan.discretionaryBudget, s.savingsPlan.discretionaryBudget),
    savingsRate: d(b.budget.savingsRate, s.budget.savingsRate),
    liquidSavings: d(bp.savings.liquid, sp.savings.liquid), emergencyFund: d(bp.savings.emergencyFund, sp.savings.emergencyFund),
    emergencyCoverageMonths: b.emergency.coverageMonths !== null && s.emergency.coverageMonths !== null ? d(b.emergency.coverageMonths, s.emergency.coverageMonths) : null,
    emergencyShortfall: d(b.emergency.shortfall, s.emergency.shortfall),
    goals,
  };
}

function explain(b: FinancialState, s: FinancialState, d: ScenarioDiff, unfunded: number) {
  const changes: string[] = [], tradeoffs: string[] = [];
  const sign = (n: number) => (n >= 0 ? "up" : "down");
  if (d.availableAfterCommitments !== 0) changes.push(`Money available after commitments is ${sign(d.availableAfterCommitments)} ${inr(Math.abs(d.availableAfterCommitments))} to ${inr(s.budget.availableAfterCommitments)} a month.`);
  if (d.remainingAfterSavings !== 0) changes.push(`What remains after your savings target is ${sign(d.remainingAfterSavings)} ${inr(Math.abs(d.remainingAfterSavings))} (${inr(b.budget.remainingAfterSavings)} to ${inr(s.budget.remainingAfterSavings)}).`);
  if (d.liquidSavings !== 0 || d.emergencyFund !== 0) changes.push(`Upfront cash used: ${inr(-(d.liquidSavings + d.emergencyFund))}${d.emergencyFund < 0 ? ` (including ${inr(-d.emergencyFund)} from the emergency reserve)` : ""}.`);
  const delayed = d.goals.filter((g) => (g.delayMonths ?? 0) > 0 || g.becameUnreachable);
  const improved = d.goals.filter((g) => (g.delayMonths ?? 0) < 0);
  for (const g of delayed) changes.push(g.becameUnreachable ? `${g.name} no longer has a funded path to completion.` : `${g.name} finishes ${g.delayMonths} month${g.delayMonths === 1 ? "" : "s"} later.`);
  for (const g of improved) changes.push(`${g.name} finishes ${-(g.delayMonths as number)} month${g.delayMonths === -1 ? "" : "s"} sooner.`);
  if (b.budget.status === "ok" && s.budget.status === "savings_shortfall") tradeoffs.push(`Your ${inr(s.budget.savingsTarget)} savings target stops being fully affordable; ${inr(s.budget.plannedSavings)} can be saved. Your target is unchanged until you change it.`);
  if (s.budget.status === "commitment_deficit") tradeoffs.push(`Commitments exceed income by ${inr(s.budget.commitmentDeficit)} a month in this scenario, so nothing can be saved.`);
  if (s.budget.status === "ok" && s.budget.remainingAfterSavings < b.budget.remainingAfterSavings) tradeoffs.push(`The savings target still holds, with ${inr(s.savingsPlan.discretionaryBudget)} left for discretionary spending.`);
  if (s.emergency.shortfall > b.emergency.shortfall + 0.5) tradeoffs.push(`The emergency reserve falls ${inr(s.emergency.shortfall - b.emergency.shortfall)} further below target, which takes priority over lower-ranked goals.`);
  if (unfunded > 0) tradeoffs.push(`${inr(unfunded)} of the upfront cost cannot be covered from savings.`);
  if (d.discretionaryBudget > 0.5) tradeoffs.push(`Discretionary budget rises by ${inr(d.discretionaryBudget)} a month.`);
  const headline = d.remainingAfterSavings === 0 && !delayed.length && d.liquidSavings === 0 ? "No material change to your monthly position." : d.remainingAfterSavings >= 0 && !delayed.length ? `Your monthly position improves by ${inr(d.remainingAfterSavings)} and no goal is delayed.` : d.remainingAfterSavings < 0 || delayed.length ? `Monthly position moves by ${d.remainingAfterSavings >= 0 ? "+" : "-"}${inr(Math.abs(d.remainingAfterSavings))}${delayed.length ? `; ${delayed.length} goal${delayed.length > 1 ? "s" : ""} delayed` : ""}.` : "";
  return { headline, changes, tradeoffs };
}
