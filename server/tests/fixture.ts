import type { FinancialProfile } from "../src/domain/types";
import { addMonths, toISODate } from "../src/domain/money";
import { DISCRETIONARY_KEYS } from "../src/domain/types";

/** The original demo profile, kept as a stable fixture for engine and API tests (₹65,000 income, debts, three goals). */
export function buildFixtureProfile(today: Date): Omit<FinancialProfile, "id"> {
  const d = (m: number) => toISODate(addMonths(today, m));
  const zero = Object.fromEntries(DISCRETIONARY_KEYS.map((k) => [k, 0])) as FinancialProfile["discretionaryCurrent"];
  return {
    name: "Demo: Aarav, relocating for work",
    currentCity: "Delhi",
    income: { takeHome: 60000, additional: 5000, variableAvg: 3000 },
    incomeStability: "stable",
    dependants: 2,
    essentials: { housing: 15000, utilities: 2000, groceries: 5500, transport: 2200, insurance: 1500, healthcare: 800, education: 0, other: 1200 },
    familySupport: 10000,
    debts: [
      { id: "edu-loan", name: "Education loan", kind: "loan", balance: 150000, annualRatePct: 9.5, emi: 3500 },
      { id: "card", name: "Credit card", kind: "credit_card", balance: 18000, annualRatePct: 36, emi: 1000 },
    ],
    discretionaryCurrent: { ...zero, eatingOut: 2500, entertainment: 1200, clothing: 800, personalCare: 600, shopping: 900, hobbies: 500, other: 300 },
    savings: { liquid: 60000, emergencyFund: 90000, investments: 40000 },
    monthlySavingsTarget: 15000,
    upcomingExpenses: [{ id: "insurance-premium", name: "Annual health insurance premium", amount: 6000, dueDate: d(4) }],
    goals: [
      { id: "laptop", name: "Work laptop", category: "laptop", targetAmount: 70000, currentAmount: 25000, deadline: d(10), priority: "medium", monthlyContribution: 4500, deadlineFlexible: true },
      { id: "course", name: "Cloud certification course", category: "education", targetAmount: 60000, currentAmount: 10000, deadline: d(12), priority: "high", monthlyContribution: 4200, deadlineFlexible: false },
      { id: "home", name: "Home deposit", category: "home", targetAmount: 600000, currentAmount: 40000, deadline: d(60), priority: "low", monthlyContribution: 9300, inflationPct: 5, expectedReturnPct: 7, deadlineFlexible: true },
    ],
    riskTolerance: "medium",
    spendingPlan: {
      weights: { eatingOut: 5, entertainment: 3, clothing: 1, personalCare: 2, shopping: 1, hobbies: 3, other: 1 },
      fixedTargets: {}, history: { eatingOut: 2500, entertainment: 1200, clothing: 800, personalCare: 600, shopping: 900, hobbies: 500, other: 300 }, historyInfluence: 0.3,
    },
  };
}
