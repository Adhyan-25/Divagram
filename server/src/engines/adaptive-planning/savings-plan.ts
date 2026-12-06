import type { PlanningConfig } from "../../domain/types.js";
import { round2 } from "../../domain/money.js";
import type { BudgetResult } from "../financial-decision/budget.js";
import type { GoalPlan } from "../investment-planning/allocation.js";

/**
 * Four DIFFERENT numbers that must not be confused:
 *  - benchmarkSavings          a reference (e.g. 20% of income from 50/30/20) - not a rule
 *  - goalRequiredContributions what the goals and upcoming expenses need to hit their dates
 *  - affordableSavings         what the budget can sustain after keeping a living-cost floor
 *  - discretionaryBudget       what is left to spend after the user's chosen savings target
 */
export interface SavingsPlan {
  benchmarkSavings: number;
  goalRequiredContributions: number;
  emergencyContribution: number;
  affordableSavings: number;
  savingsTarget: number;
  plannedSavings: number;
  discretionaryBudget: number;
  floor: number;
  targetFeasible: boolean;
}

export function buildSavingsPlan(b: BudgetResult, gp: GoalPlan, cfg: PlanningConfig): SavingsPlan {
  const available = Math.max(0, b.availableAfterCommitments);
  const floor = available * cfg.discretionaryFloorPct;
  return {
    benchmarkSavings: round2((b.totalIncome * cfg.benchmarkSavingsPct) / 100),
    goalRequiredContributions: gp.goalsRequired,
    emergencyContribution: gp.emergencyRequired,
    affordableSavings: round2(Math.max(0, available - floor)),
    savingsTarget: b.savingsTarget,
    plannedSavings: b.plannedSavings,
    discretionaryBudget: round2(Math.max(0, b.remainingAfterSavings)),
    floor: round2(floor),
    targetFeasible: b.availableAfterCommitments >= b.savingsTarget,
  };
}
