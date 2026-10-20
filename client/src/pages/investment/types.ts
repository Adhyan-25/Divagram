import type { GoalRequirement, OptionResult, PastPerformance, PlanItem, ProjectionResult, RiskAssessment } from "../../types";

export type Plan = { requirement: GoalRequirement; planItem: PlanItem; monthlyUsed: number; projections: (ProjectionResult & { meetsTarget: boolean })[]; risk: RiskAssessment; disclosure: string; referenceReturnPct: number; options: { items: OptionResult[]; past: PastPerformance; disclosure: string } };
