import { DomainError } from "../../domain/errors.js";
import { round2 } from "../../domain/money.js";

export interface ProjectionInput {
  initial?: number;
  monthlyContribution: number;
  annualReturnPct: number;
  months: number;
  inflationPct?: number;
}
export interface ProjectionYear { year: number; contributed: number; value: number; realValue: number | null }
export interface ProjectionPoint { month: number; value: number }
export interface ProjectionResult {
  months: number; annualReturnPct: number;
  totalContributed: number; finalValue: number; gains: number;
  realFinalValue: number | null;
  yearly: ProjectionYear[];
  /** Chart-ready series from month 0, dense enough that short horizons (under a year) still draw a line. */
  points: ProjectionPoint[];
}

/**
 * Future value with contributions at the END of each month (ordinary annuity):
 *   FV = P*(1+r)^n + C*((1+r)^n - 1)/r        r = annual return / 12
 * When r = 0 the annuity term collapses to C*n (the formula would divide by zero).
 * This is a hypothetical deterministic projection: no volatility, tax or fees.
 */
export function futureValue(initial: number, monthlyContribution: number, annualReturnPct: number, months: number): number {
  const r = annualReturnPct / 1200;
  if (r === 0) return initial + monthlyContribution * months;
  const f = Math.pow(1 + r, months);
  return initial * f + (monthlyContribution * (f - 1)) / r;
}

export function projectInvestment(input: ProjectionInput): ProjectionResult {
  const { monthlyContribution, annualReturnPct, months } = input;
  const initial = input.initial ?? 0;
  if (!Number.isInteger(months) || months < 1 || months > 600) throw new DomainError("invalid_horizon", "Horizon must be a whole number of months between 1 and 600.");
  if (!Number.isFinite(monthlyContribution) || monthlyContribution < 0) throw new DomainError("invalid_contribution", "Monthly contribution cannot be negative.");
  if (!Number.isFinite(initial) || initial < 0) throw new DomainError("invalid_initial", "Starting amount cannot be negative.");
  if (!Number.isFinite(annualReturnPct) || annualReturnPct < -50 || annualReturnPct > 100) throw new DomainError("invalid_return", "Assumed annual return must be between -50% and 100%.");
  const infl = input.inflationPct;
  const real = (nominal: number, m: number) => (infl === undefined ? null : round2(nominal / Math.pow(1 + infl / 100, m / 12)));
  const yearly: ProjectionYear[] = [];
  for (let m = 12; m < months; m += 12) {
    yearly.push({ year: m / 12, contributed: round2(initial + monthlyContribution * m), value: round2(futureValue(initial, monthlyContribution, annualReturnPct, m)), realValue: real(futureValue(initial, monthlyContribution, annualReturnPct, m), m) });
  }
  const fv = futureValue(initial, monthlyContribution, annualReturnPct, months);
  const contributed = initial + monthlyContribution * months;
  yearly.push({ year: round2(months / 12), contributed: round2(contributed), value: round2(fv), realValue: real(fv, months) });
  const step = months <= 24 ? 1 : months <= 120 ? 3 : 12;
  const points: ProjectionPoint[] = [];
  for (let m = 0; m < months; m += step) points.push({ month: m, value: round2(futureValue(initial, monthlyContribution, annualReturnPct, m)) });
  points.push({ month: months, value: round2(fv) });
  return { months, annualReturnPct, totalContributed: round2(contributed), finalValue: round2(fv), gains: round2(fv - contributed), realFinalValue: real(fv, months), yearly, points };
}

/** Illustrative assumption sets. They are labelled hypothetical in the UI and are not forecasts. */
export const HYPOTHETICAL_SCENARIOS = [
  { id: "flat", label: "No growth", annualReturnPct: 0 },
  { id: "cautious", label: "Cautious assumption", annualReturnPct: 4 },
  { id: "moderate", label: "Moderate assumption", annualReturnPct: 7 },
  { id: "ambitious", label: "Ambitious assumption", annualReturnPct: 10 },
] as const;

export const PROJECTION_DISCLOSURE =
  "Hypothetical projection using a constant return. Real returns vary year to year and can be negative. " +
  "It ignores volatility, taxes, fees and (unless shown) inflation, and is not a guarantee or a product recommendation.";
