import { buildFixtureProfile } from "./fixture";
import type { FinancialProfile } from "../src/domain/types";
import { DISCRETIONARY_KEYS } from "../src/domain/types";
import seed from "../src/data/relocation-seed.json";
import type { Location, Hub } from "../src/engines/relocation/types";

export const TODAY = new Date(Date.UTC(2026, 9, 13));
export const demo = (over: Partial<FinancialProfile> = {}): FinancialProfile => ({ id: "t1", ...buildFixtureProfile(TODAY), ...over });
export const LOCATIONS = (seed as unknown as { locations: Location[] }).locations;
export const HUBS = (seed as unknown as { hubs: Hub[] }).hubs;
const zero = Object.fromEntries(DISCRETIONARY_KEYS.map((k) => [k, 0])) as FinancialProfile["discretionaryCurrent"];
/** A bare profile: ₹50,000 income, ₹20,000 essentials, no debts, no goals. */
export const simple = (over: Partial<FinancialProfile> = {}): FinancialProfile => ({
  id: "s1", name: "Simple", income: { takeHome: 50000, additional: 0, variableAvg: 0 }, incomeStability: "stable", dependants: 0,
  essentials: { housing: 12000, utilities: 2000, groceries: 4000, transport: 1000, insurance: 500, healthcare: 500, education: 0, other: 0 },
  familySupport: 0, debts: [], discretionaryCurrent: zero, savings: { liquid: 50000, emergencyFund: 60000, investments: 0 },
  monthlySavingsTarget: 10000, upcomingExpenses: [], goals: [], riskTolerance: "medium",
  spendingPlan: { weights: { eatingOut: 3, entertainment: 3, clothing: 3, personalCare: 3, shopping: 3, hobbies: 3, other: 3 }, fixedTargets: {}, historyInfluence: 0 }, ...over,
});
