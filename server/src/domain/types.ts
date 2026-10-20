// Core domain types shared by all four engines and the API. No runtime imports here:
// the client imports these as types only.

export type Priority = "high" | "medium" | "low";
export type IncomeStability = "stable" | "moderate" | "variable";
export type RiskTolerance = "low" | "medium" | "high";

export const ESSENTIAL_KEYS = ["housing", "utilities", "groceries", "transport", "insurance", "healthcare", "education", "other"] as const;
export type EssentialKey = (typeof ESSENTIAL_KEYS)[number];
export type Essentials = Record<EssentialKey, number>;
/** Essentials that a relocation replaces. The rest (insurance, healthcare, education, other) continue unchanged. */
export const REPLACEABLE_ESSENTIALS: EssentialKey[] = ["housing", "utilities", "groceries", "transport"];

export const DISCRETIONARY_KEYS = ["eatingOut", "entertainment", "clothing", "personalCare", "shopping", "hobbies", "other"] as const;
export type DiscretionaryKey = (typeof DISCRETIONARY_KEYS)[number];
export const DISCRETIONARY_LABELS: Record<DiscretionaryKey, string> = {
  eatingOut: "Eating out", entertainment: "Entertainment", clothing: "Clothing", personalCare: "Personal care",
  shopping: "Shopping", hobbies: "Hobbies", other: "Other",
};

export interface Debt {
  id: string;
  name: string;
  kind?: "loan" | "credit_card" | "other";
  balance: number;
  annualRatePct: number;
  /** Required monthly payment (EMI or card minimum). */
  emi: number;
}

export interface UpcomingExpense { id: string; name: string; amount: number; dueDate: string }

export type GoalCategory = "laptop" | "education" | "emergency" | "vehicle" | "home" | "travel" | "other";
export interface Goal {
  id: string;
  name: string;
  category: GoalCategory;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  priority: Priority;
  /** The monthly amount the user intends to put in. Informational: allocation is computed from required amounts. */
  monthlyContribution?: number;
  inflationPct?: number;
  expectedReturnPct?: number;
  deadlineFlexible?: boolean;
}

export interface SpendingPlanPrefs {
  /** 0-5 preference weights; 0 excludes the category. */
  weights: Record<DiscretionaryKey, number>;
  /** User-set rupee targets that are honoured before weighted distribution. */
  fixedTargets: Partial<Record<DiscretionaryKey, number>>;
  /** Optional recent monthly spending per category. */
  history?: Partial<Record<DiscretionaryKey, number>>;
  /** 0-1: how much history shifts the weighted shares. */
  historyInfluence: number;
}

export interface PlanningConfig {
  emergencyBaseMonths: number;
  emergencyDependantsMonths: number;       // added when dependants >= 1
  emergencyManyDependantsMonths: number;   // added when dependants >= 3 (instead)
  emergencyModerateIncomeMonths: number;
  emergencyVariableIncomeMonths: number;
  emergencyHighDebtMonths: number;         // added when debt payments exceed highDebtRatio of income
  highDebtRatio: number;
  emergencyBuildMonths: number;            // months over which the shortfall is rebuilt
  emergencyMaxSharePct: number;            // cap on the share of the savings pool given to the reserve
  emergencyCriticalShare: number;          // cap used when coverage is critically low
  emergencyCriticalCoverageMonths: number; // below this coverage the critical share applies
  highInterestRatePct: number;
  discretionaryFloorPct: number;           // share of available cash kept for living, not forced into savings
  benchmarkSavingsPct: number;             // 20 in 50/30/20 - a reference, not a rule
  benchmarkNeedsPct: number;
  benchmarkWantsPct: number;
  surplusShareForPurchase: number;
  upcomingHorizonMonths: number;
  catchUpMonths: number;                   // spread for overdue goals
  purchaseLiquidBufferMonths: Record<"low" | "medium" | "high" | "essential", number>;
  maxReasonableWaitMonths: number;
  disabledRules: string[];
}

export interface PlannedMove {
  hubId: string;
  newTakeHome: number;
  newAdditional?: number;
  accommodationTypes?: ("sharing" | "studio" | "1bhk" | "2bhk")[];
  /** How she can actually travel today (e.g. no two-wheeler yet). */
  preferredTransport?: ("public_transit" | "two_wheeler" | "cab_auto" | "walk_cycle")[];
  /** Up to two location ids to open side by side. */
  compare?: string[];
  note?: string;
}

export interface FinancialProfile {
  id: string;
  name: string;
  currentCity?: string;
  income: { takeHome: number; additional: number; variableAvg: number };
  incomeStability: IncomeStability;
  dependants: number;
  essentials: Essentials;
  familySupport: number;
  debts: Debt[];
  discretionaryCurrent: Record<DiscretionaryKey, number>;
  savings: { liquid: number; emergencyFund: number; investments: number };
  monthlySavingsTarget: number;
  upcomingExpenses: UpcomingExpense[];
  goals: Goal[];
  riskTolerance: RiskTolerance;
  spendingPlan: SpendingPlanPrefs;
  planningConfig?: Partial<PlanningConfig>;
  /** Optional move being considered: pre-fills the relocation planner (hub, new take-home, places to compare). */
  plannedMove?: PlannedMove;
  createdAt?: string;
  updatedAt?: string;
}

export type Severity = "info" | "notice" | "warning" | "critical";
export interface Insight { id: string; severity: Severity; title: string; detail: string }
