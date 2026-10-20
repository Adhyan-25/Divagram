// Types come straight from the server's domain code (type-only imports, erased at build time),
// so the client and API can never disagree about a response shape.
export type { FinancialProfile, Goal, Debt, Insight, UpcomingExpense, DiscretionaryKey, EssentialKey, PlanningConfig, SpendingPlanPrefs } from "../../../server/src/domain/types";
export { DISCRETIONARY_KEYS, DISCRETIONARY_LABELS, ESSENTIAL_KEYS } from "../../../server/src/domain/types";
export type { FinancialState } from "../../../server/src/engines/scenario-simulator/state";
export type { ScenarioResult, GoalImpact } from "../../../server/src/engines/scenario-simulator/run";
export type { ScenarioOverrides } from "../../../server/src/engines/scenario-simulator/overrides";
export type { PurchaseAnalysis, PurchaseInput, PurchaseOption } from "../../../server/src/engines/financial-decision/purchase";
export type { OfferComparison, JobOffer, OfferResult } from "../../../server/src/engines/financial-decision/job-offers";
export type { PayoffComparison } from "../../../server/src/engines/financial-decision/debt-payoff";
export type { RankingResult, RankedCandidate, EvaluationResult, Affordability, RelocationRequest, Candidate } from "../../../server/src/engines/relocation/engine";
export type { Location, Hub, EvidenceRecord } from "../../../server/src/engines/relocation/types";
export type { EvidenceSummary } from "../../../server/src/engines/relocation/evidence";
export type { ProjectionResult } from "../../../server/src/engines/investment-planning/projection";
export type { RiskAssessment } from "../../../server/src/engines/investment-planning/risk";
export type { OptionResult, PastPerformance, SeriesKey, SeriesPoint } from "../../../server/src/engines/investment-planning/options";
export type { GoalPlan, PlanItem } from "../../../server/src/engines/investment-planning/allocation";
export type { GoalRequirement } from "../../../server/src/engines/investment-planning/goals";
export type { SpendingAllocation } from "../../../server/src/engines/adaptive-planning/spending";
export type { Overview } from "../../../server/src/services/overview";
export type { SavingsPlan as SavingsPlanDto } from "../../../server/src/engines/adaptive-planning/savings-plan";
