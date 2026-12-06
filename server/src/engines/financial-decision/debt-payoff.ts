import type { Debt } from "../../domain/types.js";
import { DomainError } from "../../domain/errors.js";
import { round2, sum } from "../../domain/money.js";

export type PayoffStrategy = "minimum_only" | "avalanche" | "snowball";
export interface PayoffResult {
  strategy: PayoffStrategy;
  months: number;
  totalInterest: number;
  totalPaid: number;
  /** True when a minimum payment never covers the interest, so the debt cannot clear in 50 years. */
  neverPaysOff: boolean;
  payoffOrder: { id: string; name: string; month: number }[];
  timeline: { month: number; totalBalance: number }[];
}
const MAX_MONTHS = 600;

/**
 * Month-by-month payoff. Each month: interest accrues on every balance, every active debt gets its required
 * payment, and `extraMonthly` plus payments freed by cleared debts roll onto one target debt.
 *  - avalanche: highest interest rate first (lowest total interest)
 *  - snowball:  smallest balance first (fastest early wins)
 *  - minimum_only: no extra and no rollover
 */
export function simulatePayoff(debts: Debt[], extraMonthly: number, strategy: PayoffStrategy): PayoffResult {
  if (!Number.isFinite(extraMonthly) || extraMonthly < 0) throw new DomainError("invalid_extra", "Extra monthly payment cannot be negative.");
  for (const d of debts) {
    if (!(d.balance >= 0) || !(d.annualRatePct >= 0) || !(d.emi >= 0)) throw new DomainError("invalid_debt", `Debt "${d.name}" has an invalid balance, rate or payment.`);
  }
  return runPayoff(debts, extraMonthly, strategy);
}

function runPayoff(debts: Debt[], extraMonthly: number, strategy: PayoffStrategy): PayoffResult {
  const ds = debts.filter((d) => d.balance > 0).map((d) => ({ id: d.id, name: d.name, rate: d.annualRatePct, emi: d.emi, bal: d.balance }));
  const budget = sum(ds.map((d) => d.emi)) + (strategy === "minimum_only" ? 0 : extraMonthly);
  let totalInterest = 0, totalPaid = 0, month = 0;
  const payoffOrder: PayoffResult["payoffOrder"] = [];
  const timeline: PayoffResult["timeline"] = [{ month: 0, totalBalance: round2(sum(ds.map((d) => d.bal))) }];
  const open = () => ds.filter((d) => d.bal > 0.005);

  while (open().length && month < MAX_MONTHS) {
    month++;
    for (const d of open()) { const i = (d.bal * d.rate) / 1200; d.bal += i; totalInterest += i; }
    let pool = budget;
    // 1) required payments on every open debt
    for (const d of open()) {
      const pay = Math.min(d.bal, d.emi, strategy === "minimum_only" ? d.emi : pool);
      d.bal -= pay; pool -= pay; totalPaid += pay;
    }
    // 2) everything left (extra + freed minimums) goes to the target debt, overflowing down the order
    if (strategy !== "minimum_only") {
      const order = open().sort((a, b) => (strategy === "avalanche" ? b.rate - a.rate || a.bal - b.bal : a.bal - b.bal || b.rate - a.rate));
      for (const d of order) {
        if (pool <= 0.005) break;
        const pay = Math.min(d.bal, pool);
        d.bal -= pay; pool -= pay; totalPaid += pay;
      }
    }
    for (const d of ds) {
      if (d.bal <= 0.005 && !payoffOrder.some((o) => o.id === d.id)) { d.bal = 0; payoffOrder.push({ id: d.id, name: d.name, month }); }
    }
    timeline.push({ month, totalBalance: round2(sum(ds.map((d) => d.bal))) });
  }
  return {
    strategy, months: month, totalInterest: round2(totalInterest), totalPaid: round2(totalPaid),
    neverPaysOff: open().length > 0, payoffOrder, timeline,
  };
}

export interface PayoffComparison {
  minimumOnly: PayoffResult; avalanche: PayoffResult; snowball: PayoffResult;
  interestSavedByAvalanche: number; interestSavedBySnowball: number;
  summary: string;
}
export function comparePayoffStrategies(debts: Debt[], extraMonthly: number): PayoffComparison {
  const minimumOnly = simulatePayoff(debts, 0, "minimum_only");
  const avalanche = simulatePayoff(debts, extraMonthly, "avalanche");
  const snowball = simulatePayoff(debts, extraMonthly, "snowball");
  const sA = round2(minimumOnly.totalInterest - avalanche.totalInterest);
  const sS = round2(minimumOnly.totalInterest - snowball.totalInterest);
  const summary = extraMonthly <= 0
    ? "With no extra payment every strategy matches the required payments."
    : avalanche.totalInterest <= snowball.totalInterest
      ? "Avalanche (highest rate first) costs the least interest. Snowball (smallest balance first) clears individual debts sooner."
      : "Snowball happens to cost no more than avalanche for these debts.";
  return { minimumOnly, avalanche, snowball, interestSavedByAvalanche: sA, interestSavedBySnowball: sS, summary };
}
