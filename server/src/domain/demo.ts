import type { FinancialProfile } from "./types.js";
import { addMonths, toISODate } from "./money.js";
import { DISCRETIONARY_KEYS } from "./types.js";

/**
 * Demo journey: Ananya, 23, from Etawah (a tier-3 town in Uttar Pradesh). She earns ₹20,000 a month and spends very
 * little because she lives with her parents. She now has an offer of ₹50,000 a month in hand at an office in Dwarka,
 * Delhi, and wants to know what living near the office costs compared with living in Palam and commuting.
 * Her current finances are the profile; the Delhi job is the planned move, so every page can show "today" vs "after".
 */
export function buildDemoProfile(today: Date): Omit<FinancialProfile, "id"> {
  const d = (m: number) => toISODate(addMonths(today, m));
  const zero = Object.fromEntries(DISCRETIONARY_KEYS.map((k) => [k, 0])) as FinancialProfile["discretionaryCurrent"];
  return {
    name: "Demo: Ananya, first job in Dwarka",
    currentCity: "Etawah, Uttar Pradesh",
    income: { takeHome: 20000, additional: 0, variableAvg: 0 },
    incomeStability: "stable",
    dependants: 0,
    // Living with her parents: no rent, bills or groceries of her own yet.
    essentials: { housing: 0, utilities: 0, groceries: 0, transport: 600, insurance: 500, healthcare: 300, education: 0, other: 600 },
    familySupport: 0,
    debts: [],
    discretionaryCurrent: { ...zero, eatingOut: 800, entertainment: 400, clothing: 1000, personalCare: 500, shopping: 600, hobbies: 300, other: 200 },
    savings: { liquid: 70000, emergencyFund: 40000, investments: 30000 },
    monthlySavingsTarget: 12000,
    upcomingExpenses: [],
    goals: [
      { id: "laptop", name: "Own laptop for work", category: "laptop", targetAmount: 55000, currentAmount: 15000, deadline: d(6), priority: "high", deadlineFlexible: false },
      { id: "course", name: "Data analytics certification", category: "education", targetAmount: 30000, currentAmount: 5000, deadline: d(10), priority: "medium", deadlineFlexible: true },
      { id: "scooty", name: "Scooty", category: "vehicle", targetAmount: 95000, currentAmount: 0, deadline: d(18), priority: "low", deadlineFlexible: true },
      // A ten-year goal, so the investment page can show when market options (index SIP, gold) fit and when they don't.
      { id: "longterm", name: "Long-term savings (10 years)", category: "other", targetAmount: 1000000, currentAmount: 30000, deadline: d(120), priority: "low", deadlineFlexible: true, inflationPct: 5, expectedReturnPct: 8 },
    ],
    riskTolerance: "medium",
    spendingPlan: {
      weights: { eatingOut: 3, entertainment: 2, clothing: 3, personalCare: 3, shopping: 2, hobbies: 2, other: 1 },
      fixedTargets: {}, history: { eatingOut: 800, entertainment: 400, clothing: 1000, personalCare: 500, shopping: 600, hobbies: 300, other: 200 }, historyInfluence: 0.3,
    },
    plannedMove: {
      hubId: "delhi-dwarka",
      newTakeHome: 50000,
      accommodationTypes: ["sharing", "1bhk"],
      preferredTransport: ["public_transit", "walk_cycle"], // no two-wheeler yet: that is one of her goals
      compare: ["delhi-dwarka", "delhi-palam"],
      note: "Offer: ₹50,000 a month in hand at an office in Dwarka, Delhi. Today she earns ₹20,000 in Etawah and lives with her parents. Live near the office, or in Palam and commute?",
    },
  };
}
