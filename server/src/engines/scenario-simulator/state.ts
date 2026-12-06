import type { FinancialProfile, Insight } from "../../domain/types.js";
import { resolveConfig } from "../../domain/config.js";
import { round2, sum } from "../../domain/money.js";
import { calculateBudget, type BudgetResult } from "../financial-decision/budget.js";
import { emergencyFundTarget, type EmergencyFundResult } from "../financial-decision/emergency.js";
import { buildGoalPlan, type GoalPlan } from "../investment-planning/allocation.js";
import { buildSavingsPlan, type SavingsPlan } from "../adaptive-planning/savings-plan.js";
import { allocateDiscretionary, type SpendingAllocation } from "../adaptive-planning/spending.js";
import { evaluateRules } from "../adaptive-planning/rules.js";

export interface FinancialState {
  today: string;
  budget: BudgetResult;
  emergency: EmergencyFundResult;
  goalPlan: GoalPlan;
  savingsPlan: SavingsPlan;
  spending: SpendingAllocation;
  insights: Insight[];
  netWorth: { liquid: number; emergencyFund: number; investments: number; debt: number; net: number };
}

/**
 * The single entry point every engine and page uses to turn a profile into results.
 * Budget -> emergency target -> one shared goal allocation -> savings plan -> spending split -> insights.
 * Because everything flows from here, a relocation, purchase or income change reaches every output.
 */
export function computeFinancialState(p: FinancialProfile, today: Date): FinancialState {
  const cfg = resolveConfig(p);
  const budget = calculateBudget(p);
  const emergency = emergencyFundTarget(p, cfg);
  const goalPlan = buildGoalPlan(p, budget.plannedSavings, emergency, today, cfg);
  const savingsPlan = buildSavingsPlan(budget, goalPlan, cfg);
  const spending = allocateDiscretionary(savingsPlan.discretionaryBudget, p.spendingPlan);
  const insights = evaluateRules({ profile: p, budget, emergency, goalPlan, savingsPlan, config: cfg, today });
  const debt = sum(p.debts.map((d) => d.balance));
  const assets = p.savings.liquid + p.savings.emergencyFund + p.savings.investments;
  return {
    today: today.toISOString().slice(0, 10), budget, emergency, goalPlan, savingsPlan, spending, insights,
    netWorth: { liquid: round2(p.savings.liquid), emergencyFund: round2(p.savings.emergencyFund), investments: round2(p.savings.investments), debt: round2(debt), net: round2(assets - debt) },
  };
}
