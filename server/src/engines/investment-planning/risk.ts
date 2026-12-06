import type { IncomeStability, RiskTolerance } from "../../domain/types.js";
import { round2 } from "../../domain/money.js";

export const RISK_BANDS = ["capital_preservation", "conservative", "balanced", "growth"] as const;
export type RiskBand = (typeof RISK_BANDS)[number];
export const RISK_BAND_LABELS: Record<RiskBand, string> = {
  capital_preservation: "Capital preservation", conservative: "Conservative", balanced: "Balanced", growth: "Growth-oriented",
};

export interface RiskInput {
  horizonMonths: number;
  /** high = may need the money on short notice; some = could need part of it; none = can leave it untouched */
  liquidityNeed: "high" | "some" | "none";
  riskTolerance: RiskTolerance;
  deadlineFlexible: boolean;
  goalIsEssential: boolean;
  emergencyCoverageMonths: number | null;
  emergencyTargetMonths: number;
  incomeStability: IncomeStability;
  dependants: number;
  debtToIncome: number;
  /** Hypothetical fall in value shown in the stress test. */
  stressDropPct?: number;
  projectedValue?: number;
  goalAmount?: number;
}
export interface RiskLimiter { factor: string; maxBand: RiskBand; reason: string; binding: boolean }
export interface RiskAssessment {
  maxBand: RiskBand; label: string; limiters: RiskLimiter[];
  stressTest: { dropPct: number; valueAfterDrop: number; shortfallVsGoal: number } | null;
  notes: string[];
}

/**
 * The risk band is the LOWEST cap among separate limiters. Horizon is only one of them: a ten-year horizon does not
 * unlock a growth band when tolerance, capacity (reserve, income stability, debt) or deadline flexibility says no.
 * This is a band of risk the user's situation can bear - it never names a product.
 */
export function assessRisk(i: RiskInput): RiskAssessment {
  const idx = (b: RiskBand) => RISK_BANDS.indexOf(b);
  const L: { factor: string; band: RiskBand; reason: string }[] = [];
  const h = i.horizonMonths;
  L.push({ factor: "Time horizon", band: h < 12 ? "capital_preservation" : h < 36 ? "conservative" : h < 60 ? "balanced" : "growth", reason: h < 12 ? "Under 12 months leaves no time to recover from a fall." : h < 36 ? "Under 3 years leaves limited recovery time." : h < 60 ? "3-5 years allows moderate fluctuation." : "5+ years allows more fluctuation, but only if the other limits agree." });
  L.push({ factor: "Risk tolerance", band: i.riskTolerance === "low" ? "conservative" : i.riskTolerance === "medium" ? "balanced" : "growth", reason: `You described your tolerance as ${i.riskTolerance}.` });
  let cap: RiskBand = "growth"; let capReason = "Reserve, income and debt do not restrict risk capacity.";
  const cov = i.emergencyCoverageMonths;
  if (cov === null || cov < 1) { cap = "capital_preservation"; capReason = "Emergency reserve covers under 1 month, so a loss here could force borrowing."; }
  else if (cov < i.emergencyTargetMonths) { cap = "conservative"; capReason = `Reserve covers ${round2(cov)} of ${i.emergencyTargetMonths} target months.`; }
  if (i.debtToIncome > 0.4 && idx(cap) > idx("conservative")) { cap = "conservative"; capReason = "Debt payments exceed 40% of income."; }
  if (i.incomeStability === "variable" && idx(cap) > idx("balanced")) { cap = "balanced"; capReason = "Variable income reduces the losses you can absorb."; }
  L.push({ factor: "Risk capacity", band: cap, reason: capReason });
  if (!i.deadlineFlexible) L.push({ factor: "Deadline flexibility", band: i.goalIsEssential ? "conservative" : "balanced", reason: i.goalIsEssential ? "Essential goal with a fixed date cannot wait out a downturn." : "A fixed deadline cannot wait out a downturn." });
  if (i.liquidityNeed !== "none") L.push({ factor: "Liquidity", band: i.liquidityNeed === "high" ? "capital_preservation" : "conservative", reason: i.liquidityNeed === "high" ? "Money may be needed at short notice." : "Part of the money may be needed early." });
  const minIdx = Math.min(...L.map((l) => idx(l.band)));
  const limiters: RiskLimiter[] = L.map((l) => ({ factor: l.factor, maxBand: l.band, reason: l.reason, binding: idx(l.band) === minIdx }));
  const maxBand = RISK_BANDS[minIdx];
  const notes = ["A longer horizon does not by itself make a higher-risk band appropriate.", "This is a limit on the risk your situation can bear, not a product recommendation or a prediction."];
  let stressTest: RiskAssessment["stressTest"] = null;
  if (i.projectedValue !== undefined && i.goalAmount !== undefined) {
    const drop = i.stressDropPct ?? 20;
    const after = i.projectedValue * (1 - drop / 100);
    stressTest = { dropPct: drop, valueAfterDrop: round2(after), shortfallVsGoal: round2(Math.max(0, i.goalAmount - after)) };
  }
  return { maxBand, label: RISK_BAND_LABELS[maxBand], limiters, stressTest, notes };
}
