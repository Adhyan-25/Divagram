import type { FinancialProfile, Essentials } from "../../domain/types.js";
import { ESSENTIAL_KEYS } from "../../domain/types.js";
import { round2, safeDiv, sum } from "../../domain/money.js";

export type BudgetStatus = "no_income" | "commitment_deficit" | "savings_shortfall" | "ok";

export interface BudgetResult {
  totalIncome: number;
  variableIncomeAvg: number; // tracked, deliberately NOT counted in totalIncome
  essentialsByCategory: Essentials;
  essentialsTotal: number;
  familySupport: number;
  debtPayments: number;
  obligationsTotal: number;
  /** total income - essentials - family support - required debt payments (may be negative) */
  availableAfterCommitments: number;
  savingsTarget: number;
  /** available - savings target (may be negative; never hidden) */
  remainingAfterSavings: number;
  /** what actually flows to savings: min(target, max(0, available)) */
  plannedSavings: number;
  commitmentDeficit: number; // > 0 when obligations exceed income
  savingsShortfall: number;  // > 0 when the target exceeds what is available
  status: BudgetStatus;
  savingsRate: number;       // plannedSavings / totalIncome (0..1)
  obligationRatio: number;   // obligations / income
  debtToIncome: number;
}

/**
 * Monthly budget.
 *   total income         = take-home + additional income        (variable income is excluded: it is not reliable)
 *   available            = total income - essentials - family support - required debt payments
 *   remaining after save = available - chosen savings target
 * Negative values are reported as-is and surfaced through `status`.
 */
export function calculateBudget(p: FinancialProfile): BudgetResult {
  const totalIncome = Math.max(0, p.income.takeHome) + Math.max(0, p.income.additional);
  const essentialsTotal = sum(ESSENTIAL_KEYS.map((k) => p.essentials[k] ?? 0));
  const debtPayments = sum(p.debts.map((d) => d.emi));
  const obligationsTotal = essentialsTotal + p.familySupport + debtPayments;
  const available = totalIncome - obligationsTotal;
  const remaining = available - p.monthlySavingsTarget;
  const plannedSavings = Math.min(p.monthlySavingsTarget, Math.max(0, available));
  const commitmentDeficit = Math.max(0, -available);
  const savingsShortfall = available >= 0 ? Math.max(0, -remaining) : p.monthlySavingsTarget;
  let status: BudgetStatus = "ok";
  if (totalIncome <= 0) status = "no_income";
  else if (available < 0) status = "commitment_deficit";
  else if (remaining < 0) status = "savings_shortfall";
  return {
    totalIncome: round2(totalIncome),
    variableIncomeAvg: round2(p.income.variableAvg),
    essentialsByCategory: { ...p.essentials },
    essentialsTotal: round2(essentialsTotal),
    familySupport: round2(p.familySupport),
    debtPayments: round2(debtPayments),
    obligationsTotal: round2(obligationsTotal),
    availableAfterCommitments: round2(available),
    savingsTarget: round2(p.monthlySavingsTarget),
    remainingAfterSavings: round2(remaining),
    plannedSavings: round2(plannedSavings),
    commitmentDeficit: round2(commitmentDeficit),
    savingsShortfall: round2(savingsShortfall),
    status,
    savingsRate: round2(safeDiv(plannedSavings, totalIncome)),
    obligationRatio: round2(safeDiv(obligationsTotal, totalIncome)),
    debtToIncome: round2(safeDiv(debtPayments, totalIncome)),
  };
}
