import { z } from "zod";
import { DISCRETIONARY_KEYS, ESSENTIAL_KEYS } from "../domain/types.js";
import { parseISODate } from "../domain/money.js";

export const money = z.number({ invalid_type_error: "Enter a number" }).finite().min(0, "Cannot be negative").max(1e10, "Too large");
export const pct = z.number().finite().min(0).max(200);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((s) => { try { parseISODate(s); return true; } catch { return false; } }, "Not a valid date");
const priority = z.enum(["high", "medium", "low"]);
const keyed = <K extends readonly string[]>(keys: K, v: z.ZodTypeAny) => z.object(Object.fromEntries(keys.map((k) => [k, v])) as Record<K[number], z.ZodTypeAny>);

export const debtSchema = z.object({
  id: z.string().min(1).max(64), name: z.string().min(1).max(80), kind: z.enum(["loan", "credit_card", "other"]).optional(),
  balance: money, annualRatePct: pct, emi: money,
});
export const goalSchema = z.object({
  id: z.string().min(1).max(64), name: z.string().min(1, "Name the goal").max(80),
  category: z.enum(["laptop", "education", "emergency", "vehicle", "home", "travel", "other"]),
  targetAmount: money.refine((n) => n > 0, "Target must be above zero"), currentAmount: money, deadline: isoDate, priority,
  monthlyContribution: money.optional(), inflationPct: z.number().min(0).max(50).optional(), expectedReturnPct: z.number().min(-50).max(100).optional(),
  deadlineFlexible: z.boolean().optional(),
});
export const goalInputSchema = goalSchema.omit({ id: true }).extend({ id: z.string().optional() });
const weights = keyed(DISCRETIONARY_KEYS, z.number().min(0).max(5));
export const spendingPrefsSchema = z.object({
  weights, fixedTargets: z.record(z.enum(DISCRETIONARY_KEYS), money).default({}),
  history: z.record(z.enum(DISCRETIONARY_KEYS), money).optional(), historyInfluence: z.number().min(0).max(1).default(0),
});
const configSchema = z.object({
  highInterestRatePct: z.number().min(0).max(100), discretionaryFloorPct: z.number().min(0).max(1), benchmarkSavingsPct: z.number().min(0).max(100),
  emergencyBuildMonths: z.number().int().min(1).max(120), emergencyMaxSharePct: z.number().min(0).max(1), surplusShareForPurchase: z.number().min(0).max(1),
  disabledRules: z.array(z.string()),
}).partial();

export const profileInputSchema = z.object({
  name: z.string().min(1, "Give the profile a name").max(80),
  currentCity: z.string().max(60).optional(),
  income: z.object({ takeHome: money, additional: money, variableAvg: money }),
  incomeStability: z.enum(["stable", "moderate", "variable"]),
  dependants: z.number().int().min(0).max(20),
  essentials: keyed(ESSENTIAL_KEYS, money),
  familySupport: money,
  debts: z.array(debtSchema).max(30),
  discretionaryCurrent: keyed(DISCRETIONARY_KEYS, money),
  savings: z.object({ liquid: money, emergencyFund: money, investments: money }),
  monthlySavingsTarget: money,
  upcomingExpenses: z.array(z.object({ id: z.string().min(1), name: z.string().min(1).max(80), amount: money, dueDate: isoDate })).max(30),
  goals: z.array(goalSchema).max(30),
  riskTolerance: z.enum(["low", "medium", "high"]),
  spendingPlan: spendingPrefsSchema,
  planningConfig: configSchema.optional(),
  plannedMove: z.object({
    hubId: z.string().min(1).max(80), newTakeHome: money, newAdditional: money.optional(),
    accommodationTypes: z.array(z.enum(["sharing", "studio", "1bhk", "2bhk"])).max(4).optional(),
    preferredTransport: z.array(z.enum(["public_transit", "two_wheeler", "cab_auto", "walk_cycle"])).max(4).optional(),
    compare: z.array(z.string().min(1).max(80)).max(2).optional(), note: z.string().max(400).optional(),
  }).optional(),
});

export const purchaseSchema = z.object({
  name: z.string().min(1).max(80), price: money.refine((n) => n > 0, "Price must be above zero"),
  importance: z.enum(["low", "medium", "high", "essential"]), desiredDate: isoDate.optional(),
  financing: z.object({ annualRatePct: pct, tenureMonths: z.number().int().min(1).max(600), downPaymentPct: z.number().min(0).max(100) }).optional(),
  cheaperAlternative: z.object({ name: z.string().max(80).optional(), price: money }).optional(),
});
export const offerSchema = z.object({
  id: z.string().min(1), name: z.string().min(1).max(80),
  ctcAnnual: money.optional(), fixedGrossAnnual: money.optional(), variableAnnualTarget: money.optional(), variablePayoutPct: z.number().min(0).max(300).optional(),
  takeHomeMonthlyFixed: money.optional(), variableTakeHomeMonthly: money.optional(), effectiveTaxRatePct: z.number().min(0).max(60).optional(),
  rent: money.optional(), utilities: money.optional(), groceries: money.optional(), transport: money.optional(),
  commuteMinutes: z.number().min(0).max(300).optional(), relocationCost: money.optional(), careerFit: z.number().min(1).max(5).optional(),
});
export const offersSchema = z.object({
  offers: z.array(offerSchema).min(1).max(6),
  weights: z.object({ surplus: z.number().min(0).max(10), career: z.number().min(0).max(10), commute: z.number().min(0).max(10) }).default({ surplus: 3, career: 1, commute: 1 }),
});
export const emiSchema = z.object({
  principal: money, annualRatePct: pct, tenureMonths: z.number().int().min(1).max(600),
  extraMonthly: money.default(0), compareTenures: z.array(z.number().int().min(1).max(600)).max(8).optional(),
});
export const debtAnalysisSchema = z.object({ extraMonthly: money.default(0), debts: z.array(debtSchema).optional() });

const level = z.enum(["low", "moderate", "high"]);
const mode = z.enum(["public_transit", "two_wheeler", "cab_auto", "walk_cycle"]);
const acc = z.enum(["sharing", "studio", "1bhk", "2bhk"]);
export const relocationRequestSchema = z.object({
  hubId: z.string().min(1), newTakeHome: money.optional(), newAdditional: money.optional(),
  accommodationTypes: z.array(acc).optional(), locationIds: z.array(z.string()).optional(),
  constraints: z.object({ maxRent: money.optional(), maxTotalLivingCost: money.optional(), minMonthlySavings: money.optional(), maxCommuteMinutes: z.number().min(0).max(300).optional(), requiredTransport: z.array(mode).optional(), requiredAmenities: z.array(z.string()).optional(), avoidNotSoSafe: z.boolean().optional() }).optional(),
  preferredTransport: z.array(mode).optional(),
  weather: z.object({ maxSummerTempC: z.number().min(0).max(60).optional(), minWinterTempC: z.number().min(-20).max(40).optional(), humidity: z.union([level, z.literal("any")]).optional(), rainfall: z.union([level, z.literal("any")]).optional() }).optional(),
  preferredFeatures: z.array(z.string()).optional(), desiredAmenities: z.array(z.string()).optional(),
  weights: z.object({ cost: z.number().min(0).max(10), savings: z.number().min(0).max(10), commute: z.number().min(0).max(10), safety: z.number().min(0).max(10), transport: z.number().min(0).max(10), weather: z.number().min(0).max(10), accommodation: z.number().min(0).max(10), amenities: z.number().min(0).max(10) }).partial().optional(),
  assumptions: z.object({ movingCost: money.optional(), brokerageMonths: z.number().min(0).max(6).optional() }).optional(),
});
export const relocationEvaluateSchema = z.object({ request: relocationRequestSchema, locationId: z.string().min(1), accommodationType: acc });

export const overridesSchema = z.object({
  income: z.object({ takeHome: money, additional: money, variableAvg: money }).partial().optional(),
  takeHomeDelta: z.number().finite().min(-1e9).max(1e9).optional(),
  essentials: keyed(ESSENTIAL_KEYS, money).partial().optional(),
  extraMonthlyExpense: money.optional(), familySupport: money.optional(),
  debts: z.object({ add: z.array(debtSchema).optional(), removeIds: z.array(z.string()).optional(), setEmi: z.record(z.string(), money).optional() }).optional(),
  savingsTarget: money.optional(), oneTimeCost: money.optional(),
  goals: z.object({ upsert: z.array(goalSchema).optional(), removeIds: z.array(z.string()).optional() }).optional(),
});
export const scenarioSchema = z.object({ overrides: overridesSchema });

export const projectionSchema = z.object({
  initial: money.default(0), monthlyContribution: money, annualReturnPct: z.number().min(-50).max(100),
  months: z.number().int().min(1).max(600), inflationPct: z.number().min(0).max(50).optional(),
});
export const investmentPlanSchema = z.object({
  goalId: z.string().min(1), monthlyContribution: money.optional(),
  liquidityNeed: z.enum(["high", "some", "none"]).default("none"), stressDropPct: z.number().min(0).max(90).default(20),
  returns: z.array(z.number().min(-50).max(100)).max(6).optional(),
});
