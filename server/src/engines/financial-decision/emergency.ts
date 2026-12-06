import type { FinancialProfile, PlanningConfig } from "../../domain/types.js";
import { resolveConfig } from "../../domain/config.js";
import { round2, safeDiv } from "../../domain/money.js";
import { calculateBudget } from "./budget.js";

export interface EmergencyFundResult {
  /** Target number of months of obligations to hold in reserve. */
  months: number;
  reasons: string[];
  monthlyObligations: number;
  target: number;
  current: number;
  shortfall: number;
  /** Months of obligations covered today; null when there are no obligations to measure against. */
  coverageMonths: number | null;
  fundedPct: number;
}

/** Reserve target = months x monthly obligations (essentials + family support + required debt payments).
 *  The month count rises with dependants, income variability and heavy debt load - it is not a fixed 6. */
export function emergencyFundTarget(p: FinancialProfile, cfg: PlanningConfig = resolveConfig(p)): EmergencyFundResult {
  const b = calculateBudget(p);
  let months = cfg.emergencyBaseMonths;
  const reasons = [`Base reserve of ${cfg.emergencyBaseMonths} months of obligations`];
  if (p.dependants >= 3) { months += cfg.emergencyManyDependantsMonths; reasons.push(`+${cfg.emergencyManyDependantsMonths} for ${p.dependants} dependants`); }
  else if (p.dependants >= 1) { months += cfg.emergencyDependantsMonths; reasons.push(`+${cfg.emergencyDependantsMonths} for dependants`); }
  if (p.incomeStability === "variable") { months += cfg.emergencyVariableIncomeMonths; reasons.push(`+${cfg.emergencyVariableIncomeMonths} for variable income`); }
  else if (p.incomeStability === "moderate") { months += cfg.emergencyModerateIncomeMonths; reasons.push(`+${cfg.emergencyModerateIncomeMonths} for moderately stable income`); }
  if (b.debtToIncome > cfg.highDebtRatio) { months += cfg.emergencyHighDebtMonths; reasons.push(`+${cfg.emergencyHighDebtMonths} because debt payments exceed ${Math.round(cfg.highDebtRatio * 100)}% of income`); }
  const monthlyObligations = b.obligationsTotal;
  const target = monthlyObligations * months;
  const current = Math.max(0, p.savings.emergencyFund);
  return {
    months, reasons, monthlyObligations: round2(monthlyObligations),
    target: round2(target), current: round2(current), shortfall: round2(Math.max(0, target - current)),
    coverageMonths: monthlyObligations > 0 ? round2(current / monthlyObligations) : null,
    fundedPct: round2(safeDiv(current, target, target === 0 ? 1 : 0)),
  };
}
