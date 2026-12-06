import type { Goal } from "../../domain/types.js";
import { addMonths, monthsBetween, parseISODate, round2, toISODate } from "../../domain/money.js";

export interface GoalRequirement {
  months: number;          // whole months to the deadline (can be <= 0)
  adjustedTarget: number;  // target after the goal's own inflation assumption
  need: number;            // amount contributions must still produce
  requiredMonthly: number; // monthly contribution to hit the target on the deadline
  achieved: boolean;
  overdue: boolean;        // deadline reached (or < 1 month away) and still short
}

/**
 * Required monthly contribution (end-of-month contributions, return r = annual/12):
 *   adjustedTarget = target * (1 + inflation)^(months/12)
 *   need           = adjustedTarget - current*(1+r)^n
 *   C              = need * r / ((1+r)^n - 1)          (C = need / n when r = 0)
 * When the deadline has passed (n <= 0) the shortfall is spread over `catchUpMonths` instead of dividing by zero.
 */
export function goalRequirement(goal: Goal, today: Date, catchUpMonths = 12): GoalRequirement {
  const months = monthsBetween(today, parseISODate(goal.deadline));
  const infl = (goal.inflationPct ?? 0) / 100;
  const r = (goal.expectedReturnPct ?? 0) / 1200;
  const adjustedTarget = goal.targetAmount * Math.pow(1 + infl, Math.max(0, months) / 12);
  const grownCurrent = months > 0 ? goal.currentAmount * Math.pow(1 + r, months) : goal.currentAmount;
  const need = Math.max(0, adjustedTarget - grownCurrent);
  const achieved = need <= 0.005;
  const overdue = !achieved && months <= 0;
  let requiredMonthly = 0;
  if (!achieved) {
    if (overdue) requiredMonthly = need / catchUpMonths;
    else if (r === 0) requiredMonthly = need / months;
    else requiredMonthly = (need * r) / (Math.pow(1 + r, months) - 1);
  }
  return { months, adjustedTarget: round2(adjustedTarget), need: round2(need), requiredMonthly: round2(requiredMonthly), achieved, overdue };
}

/** Month-by-month simulation: first month in which the balance reaches the (inflating) target. null = not within 50 years. */
export function projectCompletion(goal: Pick<Goal, "targetAmount" | "currentAmount" | "inflationPct" | "expectedReturnPct">, monthly: number, today: Date, maxMonths = 600): { months: number; date: string } | null {
  const r = (goal.expectedReturnPct ?? 0) / 1200;
  const infl = (goal.inflationPct ?? 0) / 100;
  let bal = goal.currentAmount;
  for (let m = 0; m <= maxMonths; m++) {
    const target = goal.targetAmount * Math.pow(1 + infl, m / 12);
    // 1 rupee tolerance: required contributions are rounded to paise, which can leave a ~10 paise gap
    if (bal >= target - 1) return { months: m, date: toISODate(addMonths(today, m)) };
    bal = bal * (1 + r) + monthly;
  }
  return null;
}

/** Largest target (in today's money) reachable by the deadline with a given monthly contribution. */
export function reachableTarget(goal: Goal, monthly: number, today: Date): number {
  const n = Math.max(0, monthsBetween(today, parseISODate(goal.deadline)));
  const r = (goal.expectedReturnPct ?? 0) / 1200;
  const infl = (goal.inflationPct ?? 0) / 100;
  const fv = r === 0 ? goal.currentAmount + monthly * n : goal.currentAmount * Math.pow(1 + r, n) + (monthly * (Math.pow(1 + r, n) - 1)) / r;
  return round2(fv / Math.pow(1 + infl, n / 12));
}
