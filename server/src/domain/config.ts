import type { FinancialProfile, PlanningConfig } from "./types.js";

/** Every threshold used by the planning rules lives here so rules are transparent and configurable.
 *  A profile may override any value through `profile.planningConfig`. */
export const DEFAULT_PLANNING_CONFIG: PlanningConfig = {
  emergencyBaseMonths: 3,
  emergencyDependantsMonths: 1,
  emergencyManyDependantsMonths: 2,
  emergencyModerateIncomeMonths: 1,
  emergencyVariableIncomeMonths: 2,
  emergencyHighDebtMonths: 1,
  highDebtRatio: 0.3,
  emergencyBuildMonths: 12,
  emergencyMaxSharePct: 0.4,
  emergencyCriticalShare: 0.7,
  emergencyCriticalCoverageMonths: 1,
  highInterestRatePct: 15,
  discretionaryFloorPct: 0.1,
  benchmarkSavingsPct: 20,
  benchmarkNeedsPct: 50,
  benchmarkWantsPct: 30,
  surplusShareForPurchase: 0.5,
  upcomingHorizonMonths: 6,
  catchUpMonths: 12,
  purchaseLiquidBufferMonths: { low: 1, medium: 0.5, high: 0.25, essential: 0 },
  maxReasonableWaitMonths: 18,
  disabledRules: [],
};

export function resolveConfig(profile: Pick<FinancialProfile, "planningConfig">): PlanningConfig {
  return { ...DEFAULT_PLANNING_CONFIG, ...(profile.planningConfig ?? {}) };
}
