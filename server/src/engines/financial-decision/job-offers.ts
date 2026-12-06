import type { FinancialProfile } from "../../domain/types.js";
import { clamp, inr, round2, safeDiv } from "../../domain/money.js";
import { runScenario, type ScenarioResult } from "../scenario-simulator/run.js";

/** Pay terms are kept apart on purpose: CTC is not gross, gross is not take-home, and variable pay is not guaranteed. */
export interface JobOffer {
  id: string; name: string;
  ctcAnnual?: number;                 // employer's total cost, includes items you never receive as cash
  fixedGrossAnnual?: number;          // fixed pay before tax
  variableAnnualTarget?: number;      // target variable / bonus, gross
  variablePayoutPct?: number;         // expected payout of the variable target (default 100)
  takeHomeMonthlyFixed?: number;      // MANUAL net fixed pay per month (preferred when tax details are unknown)
  variableTakeHomeMonthly?: number;   // MANUAL net variable pay per month (average)
  effectiveTaxRatePct?: number;       // user-supplied estimate; used only if take-home is not entered
  rent?: number; utilities?: number; groceries?: number; transport?: number;
  commuteMinutes?: number; relocationCost?: number;
  careerFit?: number;                 // 1-5, the user's own rating
}
export interface OfferWeights { surplus: number; career: number; commute: number }
export interface OfferResult {
  id: string; name: string; status: "complete" | "needs_input";
  missing: string[];
  takeHomeFixed: number | null; takeHomeVariable: number | null; takeHomeSource: "manual" | "tax_rate" | null;
  conservativeRemaining: number | null;   // after commitments and savings target, fixed pay only
  expectedRemaining: number | null;       // including expected variable pay
  availableAfterCommitments: number | null;
  vsCurrent: number | null;               // change in money available after commitments, fixed pay only
  paybackMonths: number | null;
  score: number | null;
  scenario?: ScenarioResult;
  notes: string[];
}
export interface OfferComparison { offers: OfferResult[]; ranking: string[]; notes: string[] }

export function compareOffers(profile: FinancialProfile, offers: JobOffer[], weights: OfferWeights, today: Date): OfferComparison {
  const results: OfferResult[] = offers.map((o) => evaluate(profile, o, today));
  const complete = results.filter((r) => r.status === "complete");
  const norm = (vals: number[], v: number, higher = true) => { const lo = Math.min(...vals), hi = Math.max(...vals); return hi === lo ? 1 : higher ? (v - lo) / (hi - lo) : (hi - v) / (hi - lo); };
  const rem = complete.map((r) => r.conservativeRemaining!);
  const careers = complete.map((r) => offers.find((o) => o.id === r.id)?.careerFit ?? 3);
  const commutes = complete.map((r) => offers.find((o) => o.id === r.id)?.commuteMinutes ?? 0);
  const wsum = weights.surplus + weights.career + weights.commute || 1;
  complete.forEach((r, i) => {
    r.score = round2((weights.surplus * norm(rem, rem[i]) + weights.career * norm(careers, careers[i]) + weights.commute * norm(commutes, commutes[i], false)) / wsum);
  });
  const ranking = [...complete].sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).map((r) => r.id);
  return { offers: results, ranking, notes: ["Scores are relative to the offers entered. They are a convenience for comparing preferences, not a measure of which job is right.", ...(complete.length < results.length ? ["Offers that need more information are excluded from the ranking."] : [])] };
}

function evaluate(profile: FinancialProfile, o: JobOffer, today: Date): OfferResult {
  const missing: string[] = [];
  const notes: string[] = [];
  let fixed: number | null = null, variable: number | null = null, source: OfferResult["takeHomeSource"] = null;
  if (o.takeHomeMonthlyFixed !== undefined && o.takeHomeMonthlyFixed > 0) {
    fixed = o.takeHomeMonthlyFixed; source = "manual";
    variable = o.variableTakeHomeMonthly ?? (o.effectiveTaxRatePct !== undefined && o.variableAnnualTarget ? (o.variableAnnualTarget * (o.variablePayoutPct ?? 100) / 100 / 12) * (1 - o.effectiveTaxRatePct / 100) : null);
  } else if (o.fixedGrossAnnual && o.effectiveTaxRatePct !== undefined) {
    const t = clamp(o.effectiveTaxRatePct, 0, 60) / 100;
    fixed = (o.fixedGrossAnnual / 12) * (1 - t); source = "tax_rate";
    variable = o.variableAnnualTarget ? ((o.variableAnnualTarget * (o.variablePayoutPct ?? 100)) / 100 / 12) * (1 - t) : 0;
    notes.push(`Take-home uses the ${o.effectiveTaxRatePct}% effective tax rate you entered. Divagram does not calculate tax.`);
  } else {
    missing.push("Enter your estimated monthly take-home pay, or a fixed gross salary with an effective tax rate. Divagram does not guess taxes, and CTC alone cannot be converted to take-home.");
  }
  if (o.ctcAnnual && o.fixedGrossAnnual && o.ctcAnnual < o.fixedGrossAnnual) notes.push("CTC is lower than fixed gross, which is unusual. Check the figures.");
  if (variable === null) notes.push("No variable pay is counted. It is shown only when you enter a take-home estimate for it.");
  if (missing.length) return { id: o.id, name: o.name, status: "needs_input", missing, takeHomeFixed: null, takeHomeVariable: null, takeHomeSource: null, conservativeRemaining: null, expectedRemaining: null, availableAfterCommitments: null, vsCurrent: null, paybackMonths: null, score: null, notes };

  const essentials: Record<string, number> = {};
  for (const k of ["housing", "utilities", "groceries", "transport"] as const) { const key = k === "housing" ? o.rent : k === "utilities" ? o.utilities : k === "groceries" ? o.groceries : o.transport; if (key !== undefined) essentials[k] = key; }
  const base = { income: { takeHome: fixed! }, essentials, oneTimeCost: o.relocationCost ?? 0 } as const;
  const cons = runScenario(profile, { ...base }, today);
  const exp = variable ? runScenario(profile, { ...base, income: { takeHome: fixed!, additional: profile.income.additional + variable } }, today) : cons;
  const vsCurrent = round2(cons.scenario.budget.availableAfterCommitments - cons.baseline.budget.availableAfterCommitments);
  const payback = (o.relocationCost ?? 0) > 0 && vsCurrent > 0 ? Math.ceil(safeDiv(o.relocationCost!, vsCurrent)) : null;
  if ((o.relocationCost ?? 0) > 0 && vsCurrent <= 0) notes.push(`Relocation cost of ${inr(o.relocationCost!)} is not recovered: this offer leaves you with no more money after commitments than today.`);
  return {
    id: o.id, name: o.name, status: "complete", missing: [], takeHomeFixed: round2(fixed!), takeHomeVariable: variable === null ? null : round2(variable), takeHomeSource: source,
    conservativeRemaining: cons.scenario.budget.remainingAfterSavings, expectedRemaining: exp.scenario.budget.remainingAfterSavings,
    availableAfterCommitments: cons.scenario.budget.availableAfterCommitments, vsCurrent, paybackMonths: payback, score: null, scenario: cons, notes,
  };
}
