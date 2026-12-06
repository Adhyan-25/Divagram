import type { FinancialProfile } from "../../domain/types.js";
import { REPLACEABLE_ESSENTIALS } from "../../domain/types.js";
import { DomainError } from "../../domain/errors.js";
import { inr, round2, sum } from "../../domain/money.js";
import { mid, addRanges, roundRange, type Range } from "../../domain/ranges.js";
import { runScenario, type ScenarioResult } from "../scenario-simulator/run.js";
import { summariseEvidence, type EvidenceSummary } from "./evidence.js";
import type { AccommodationType, Hub, Level, Location, SafetyRating, TransportMode } from "./types.js";
import { ACCOMMODATION_LABELS, ACCOMMODATION_TYPES, SAFETY_LABELS, SAFETY_SCORE, TRANSPORT_LABELS } from "./types.js";

export interface RelocationConstraints {
  maxRent?: number; maxTotalLivingCost?: number; minMonthlySavings?: number; maxCommuteMinutes?: number;
  requiredTransport?: TransportMode[];      // at least one of these must serve the commute
  requiredAmenities?: string[];             // every one must be confirmed in the dataset
  avoidNotSoSafe?: boolean;                 // exclude areas rated "not so safe"
}
export interface WeatherPrefs { maxSummerTempC?: number; minWinterTempC?: number; humidity?: Level | "any"; rainfall?: Level | "any" }
export interface Weights { cost: number; savings: number; commute: number; safety: number; transport: number; weather: number; accommodation: number; amenities: number }
export const DEFAULT_WEIGHTS: Weights = { cost: 3, savings: 3, commute: 3, safety: 3, transport: 1, weather: 1, accommodation: 1, amenities: 1 };

export interface RelocationRequest {
  hubId: string;
  newTakeHome?: number; newAdditional?: number;
  accommodationTypes?: AccommodationType[];
  locationIds?: string[];
  constraints?: RelocationConstraints;
  preferredTransport?: TransportMode[];
  weather?: WeatherPrefs;
  preferredFeatures?: string[];
  desiredAmenities?: string[];
  weights?: Partial<Weights>;
  assumptions?: { movingCost?: number; brokerageMonths?: number };
}

export interface Affordability {
  income: number;
  continuing: { keptEssentials: number; familySupport: number; debtPayments: number; total: number };
  desiredSavings: number;
  /** Most the new housing + utilities + food + transport can cost while keeping the desired savings. */
  maxAffordableLivingCost: number;
  /** The same, if no savings were set aside. */
  maxLivingCostBeforeSavings: number;
  status: "ok" | "no_room_for_target" | "commitments_exceed_income";
  note: string;
}

export interface Candidate {
  locationId: string; locationName: string; city: string; accommodationType: AccommodationType; accommodationLabel: string;
  dataStatus: Location["dataStatus"]; confidence: Location["confidence"]; lastUpdated: string; source: string;
  costs: { rent: Range; utilities: Range; food: Range; transport: Range; selectedMode: TransportMode; total: Range; totalMid: number };
  commute: { minutes: Range; modes: TransportMode[]; preferredModeUnavailable: boolean; hoursPerMonth: number; note?: string };
  upfront: { moving: number; brokerage: number; nonRefundable: number; refundableDeposit: number; total: number; funding: "free_savings" | "uses_reserve" | "unfunded" };
  monthly: { income: number; continuing: number; surplusBeforeSavings: Range; surplusMid: number; afterTargetMid: number; maxSustainableSavingsMid: number };
  affordability: "comfortable" | "tight" | "stretch" | "unaffordable";
  safety: { rating: SafetyRating; label: string; reasons: string[] } | null;
  evidence: EvidenceSummary;
}
export interface Rejected { locationId: string; locationName: string; accommodationType: AccommodationType; reasons: string[] }
export interface CriterionScore { criterion: keyof Weights; weight: number; score: number | null; note: string }
export interface RankedCandidate extends Candidate {
  score: number; rank: number; dataCoverage: number; breakdown: CriterionScore[];
  reasons: string[]; tradeoffs: string[]; missingInfo: string[];
}
export interface RankingResult {
  affordability: Affordability; ranked: RankedCandidate[]; rejected: Rejected[]; weightsUsed: Weights; notes: string[];
}

export function computeAffordability(p: FinancialProfile, req: Pick<RelocationRequest, "newTakeHome" | "newAdditional">): Affordability {
  const income = (req.newTakeHome ?? p.income.takeHome) + (req.newAdditional ?? p.income.additional);
  const kept = sum((["insurance", "healthcare", "education", "other"] as const).map((k) => p.essentials[k]));
  const debt = sum(p.debts.map((d) => d.emi));
  const total = kept + p.familySupport + debt;
  const beforeSavings = income - total;
  const max = beforeSavings - p.monthlySavingsTarget;
  const status = beforeSavings < 0 ? "commitments_exceed_income" : max < 0 ? "no_room_for_target" : "ok";
  return {
    income: round2(income), continuing: { keptEssentials: round2(kept), familySupport: round2(p.familySupport), debtPayments: round2(debt), total: round2(total) },
    desiredSavings: round2(p.monthlySavingsTarget),
    maxAffordableLivingCost: round2(Math.max(0, max)), maxLivingCostBeforeSavings: round2(Math.max(0, beforeSavings)), status,
    note: status === "ok" ? `After continuing commitments and your ${inr(p.monthlySavingsTarget)} savings target, up to ${inr(max)} a month is available for housing, utilities, food and transport.`
      : status === "no_room_for_target" ? `Continuing commitments leave ${inr(beforeSavings)} a month, which is less than your ${inr(p.monthlySavingsTarget)} savings target, so any location cuts into savings.`
      : "Continuing commitments alone exceed income, so no location is affordable without changing something else.",
  };
}

const LEVELS: Level[] = ["low", "moderate", "high"];

type TransportCosts = Location["transport"];
/** Costs for the commute to this hub: hub-specific figures when the data has them, otherwise the location-wide ones. */
export function transportFor(loc: Location, hubId: string): TransportCosts { return loc.commute[hubId]?.transport ?? loc.transport; }

function cheapest(modes: TransportMode[], costs: TransportCosts): TransportMode | null {
  const avail = modes.filter((m) => costs[m]);
  if (!avail.length) return null;
  return avail.reduce((a, b) => (mid(costs[a]!) <= mid(costs[b]!) ? a : b));
}
/** Hours spent travelling to work in a month (typical minutes, both ways, 22 working days). */
export const monthlyCommuteHours = (minutes: Range) => Math.round((mid(minutes) * 2 * 22) / 60);

/** Costs and monthly position for one (neighbourhood, accommodation type) pair. Returns null if there is no data for it. */
export function buildCandidate(p: FinancialProfile, loc: Location, type: AccommodationType, req: RelocationRequest, aff: Affordability, today: Date): Candidate | null {
  const rent = loc.rent[type], commute = loc.commute[req.hubId];
  if (!rent || !commute) return null;
  const preferred = req.preferredTransport ?? [];
  const prefOk = preferred.filter((m) => commute.modes.includes(m));
  const costs = transportFor(loc, req.hubId);
  let mode = prefOk.length ? cheapest(prefOk, costs) : null;
  const preferredModeUnavailable = preferred.length > 0 && !mode;
  mode = mode ?? cheapest(commute.modes, costs);
  if (!mode) return null;
  const transport = costs[mode]!;
  const utilities = loc.utilities[type], food = loc.groceries;
  const total = addRanges(rent, utilities, food, transport);
  const surplus: Range = { min: aff.income - aff.continuing.total - total.max, max: aff.income - aff.continuing.total - total.min };
  const surplusMid = (surplus.min + surplus.max) / 2;
  const moving = req.assumptions?.movingCost ?? 10000, brokerageMonths = req.assumptions?.brokerageMonths ?? 1;
  const deposit = loc.depositMonths * mid(rent), brokerage = brokerageMonths * mid(rent);
  const upfrontTotal = moving + brokerage + deposit;
  const funding = upfrontTotal <= p.savings.liquid ? "free_savings" : upfrontTotal <= p.savings.liquid + p.savings.emergencyFund ? "uses_reserve" : "unfunded";
  const target = p.monthlySavingsTarget;
  const affordability = surplus.min >= target ? "comfortable" : surplusMid >= target ? "tight" : surplus.max >= target ? "stretch" : "unaffordable";
  return {
    locationId: loc.id, locationName: loc.name, city: loc.city, accommodationType: type, accommodationLabel: ACCOMMODATION_LABELS[type],
    dataStatus: loc.dataStatus, confidence: loc.confidence, lastUpdated: loc.lastUpdated, source: loc.source,
    costs: { rent: roundRange(rent), utilities: roundRange(utilities), food: roundRange(food), transport: roundRange(transport), selectedMode: mode, total: roundRange(total), totalMid: Math.round(mid(total)) },
    commute: { minutes: commute.minutes, modes: commute.modes, preferredModeUnavailable, hoursPerMonth: monthlyCommuteHours(commute.minutes), ...(commute.note ? { note: commute.note } : {}) },
    upfront: { moving: round2(moving), brokerage: round2(brokerage), nonRefundable: round2(moving + brokerage), refundableDeposit: round2(deposit), total: round2(upfrontTotal), funding },
    monthly: { income: aff.income, continuing: aff.continuing.total, surplusBeforeSavings: roundRange(surplus), surplusMid: Math.round(surplusMid), afterTargetMid: Math.round(surplusMid - target), maxSustainableSavingsMid: Math.max(0, Math.round(surplusMid)) },
    affordability, safety: loc.safety ? { ...loc.safety, label: SAFETY_LABELS[loc.safety.rating] } : null, evidence: summariseEvidence(loc, today),
  };
}

/** Hard constraints are applied BEFORE ranking. A cheap place cannot buy its way past a non-negotiable. Mid estimates are used. */
function checkConstraints(c: Candidate, loc: Location, k: RelocationConstraints, accTypes: AccommodationType[] | undefined, hubId: string): string[] {
  const why: string[] = [];
  if (accTypes?.length && !accTypes.includes(c.accommodationType)) why.push(`Not a required accommodation type (${accTypes.map((t) => ACCOMMODATION_LABELS[t]).join(" or ")}).`);
  const rentMid = mid(c.costs.rent);
  if (k.maxRent !== undefined && rentMid > k.maxRent) why.push(`Typical rent ${inr(rentMid)} is above your ${inr(k.maxRent)} maximum.`);
  if (k.maxTotalLivingCost !== undefined && c.costs.totalMid > k.maxTotalLivingCost) why.push(`Typical living cost ${inr(c.costs.totalMid)} is above your ${inr(k.maxTotalLivingCost)} maximum.`);
  if (k.minMonthlySavings !== undefined && c.monthly.surplusMid < k.minMonthlySavings) why.push(`Typical monthly surplus ${inr(c.monthly.surplusMid)} is below your ${inr(k.minMonthlySavings)} minimum savings.`);
  if (k.maxCommuteMinutes !== undefined && mid(c.commute.minutes) > k.maxCommuteMinutes) why.push(`Typical commute ${Math.round(mid(c.commute.minutes))} min is above your ${k.maxCommuteMinutes} min limit.`);
  if (k.requiredTransport?.length && !k.requiredTransport.some((m) => c.commute.modes.includes(m) && transportFor(loc, hubId)[m])) why.push(`None of the required transport modes (${k.requiredTransport.map((m) => TRANSPORT_LABELS[m]).join(", ")}) serves this commute.`);
  const missing = (k.requiredAmenities ?? []).filter((a) => !loc.amenities.includes(a));
  if (missing.length) why.push(`Not listed for this area: ${missing.join(", ")}.`);
  if (k.avoidNotSoSafe && loc.safety?.rating === "not_so_safe") why.push("Rated not so safe, and you chose to avoid such areas.");
  return why;
}

function weatherScore(loc: Location, w: WeatherPrefs | undefined): { s: number | null; note: string } {
  if (!w) return { s: null, note: "No weather preferences set." };
  const parts: number[] = [];
  const c = loc.climate;
  if (w.maxSummerTempC !== undefined) parts.push(c.summer.tempC.max <= w.maxSummerTempC ? 1 : Math.max(0, 1 - (c.summer.tempC.max - w.maxSummerTempC) / 10));
  if (w.minWinterTempC !== undefined) parts.push(c.winter.tempC.min >= w.minWinterTempC ? 1 : Math.max(0, 1 - (w.minWinterTempC - c.winter.tempC.min) / 10));
  const lvl = (want: Level | "any" | undefined, have: Level) => want && want !== "any" ? 1 - Math.abs(LEVELS.indexOf(want) - LEVELS.indexOf(have)) / 2 : null;
  const h = lvl(w.humidity, c.monsoon.humidity), r = lvl(w.rainfall, c.monsoon.rainfall);
  if (h !== null) parts.push(h);
  if (r !== null) parts.push(r);
  return parts.length ? { s: sum(parts) / parts.length, note: "Matched against illustrative seasonal climate bands, not forecasts." } : { s: null, note: "No weather preferences set." };
}

/** Normalised, explainable preference scoring. A criterion with no data for a candidate is dropped and the remaining
 *  weights are renormalised, so missing data is never scored as good or bad. */
export function rankRelocation(p: FinancialProfile, locations: Location[], hubs: Hub[], req: RelocationRequest, today: Date): RankingResult {
  const hub = hubs.find((h) => h.id === req.hubId);
  if (!hub) throw new DomainError("unknown_hub", `Unknown employment hub: ${req.hubId}`);
  const weights: Weights = { ...DEFAULT_WEIGHTS, ...(req.weights ?? {}) };
  const aff = computeAffordability(p, req);
  const region = hub.region ?? hub.city;
  const pool = locations.filter((l) => (l.region ?? l.city) === region && (!req.locationIds?.length || req.locationIds.includes(l.id)));
  const types = ACCOMMODATION_TYPES;
  const feasible: { c: Candidate; loc: Location }[] = [];
  const rejected: Rejected[] = [];
  for (const loc of pool) for (const t of types) {
    const c = buildCandidate(p, loc, t, req, aff, today);
    if (!c) continue;
    const why = checkConstraints(c, loc, req.constraints ?? {}, req.accommodationTypes, req.hubId);
    if (why.length) rejected.push({ locationId: loc.id, locationName: loc.name, accommodationType: t, reasons: why });
    else feasible.push({ c, loc });
  }
  const cost = feasible.map((f) => f.c.costs.totalMid), sur = feasible.map((f) => f.c.monthly.surplusMid), com = feasible.map((f) => mid(f.c.commute.minutes));
  const norm = (vals: number[], v: number, higher: boolean) => { const lo = Math.min(...vals), hi = Math.max(...vals); return hi === lo ? 1 : higher ? (v - lo) / (hi - lo) : (hi - v) / (hi - lo); };
  const scored = feasible.map(({ c, loc }, i) => {
    const wx = weatherScore(loc, req.weather);
    const prefT = req.preferredTransport ?? [];
    const feat = req.preferredFeatures ?? [], amen = req.desiredAmenities ?? [];
    const bd: CriterionScore[] = [
      { criterion: "cost", weight: weights.cost, score: norm(cost, cost[i], false), note: `Typical total ${inr(c.costs.totalMid)} a month.` },
      { criterion: "savings", weight: weights.savings, score: norm(sur, sur[i], true), note: `Typical surplus ${inr(c.monthly.surplusMid)} before savings.` },
      { criterion: "commute", weight: weights.commute, score: norm(com, com[i], false), note: `About ${Math.round(com[i])} minutes.` },
      { criterion: "safety", weight: weights.safety, score: loc.safety ? SAFETY_SCORE[loc.safety.rating] : null, note: loc.safety ? `Rated ${SAFETY_LABELS[loc.safety.rating].toLowerCase()}.` : "No safety rating for this area." },
      { criterion: "transport", weight: weights.transport, score: prefT.length ? (c.commute.preferredModeUnavailable ? 0 : 1) : null, note: prefT.length ? (c.commute.preferredModeUnavailable ? "No preferred mode serves this commute." : "A preferred mode serves this commute.") : "No transport preference set." },
      { criterion: "weather", weight: weights.weather, score: wx.s, note: wx.note },
      { criterion: "accommodation", weight: weights.accommodation, score: feat.length && loc.accommodationFeatures.length ? feat.filter((f) => loc.accommodationFeatures.includes(f)).length / feat.length : null, note: !feat.length ? "No feature preferences set." : !loc.accommodationFeatures.length ? "No verified accommodation features on file, so this criterion is skipped." : "Share of preferred features confirmed." },
      { criterion: "amenities", weight: weights.amenities, score: amen.length ? amen.filter((a) => loc.amenities.includes(a)).length / amen.length : null, note: amen.length ? "Share of wanted amenities listed (illustrative data)." : "No amenity preferences set." },
    ];
    const active = bd.filter((b) => b.score !== null && b.weight > 0);
    const wsum = sum(active.map((b) => b.weight));
    const score = wsum ? sum(active.map((b) => b.weight * (b.score as number))) / wsum : 0;
    const totalW = sum(bd.map((b) => b.weight));
    return { c, loc, bd, score: round2(score), coverage: totalW ? round2(wsum / totalW) : 0 };
  }).sort((a, b) => b.score - a.score || a.c.costs.totalMid - b.c.costs.totalMid);

  const best = scored[0];
  const ranked: RankedCandidate[] = scored.map((s, i) => {
    const c = s.c;
    const reasons = [
      `Passes every hard constraint${req.constraints && Object.keys(req.constraints).length ? "" : " (none set)"}.`,
      `Typical living cost ${inr(c.costs.totalMid)} a month (range ${inr(c.costs.total.min)} to ${inr(c.costs.total.max)}) against ${inr(aff.maxAffordableLivingCost)} affordable with your savings target.`,
      c.affordability === "comfortable" ? "Your savings target holds even at the top of the cost range." : c.affordability === "tight" ? "Your savings target holds at the typical cost but not at the top of the range." : c.affordability === "stretch" ? "Your savings target holds only if costs land at the low end." : `Your savings target does not hold; about ${inr(c.monthly.maxSustainableSavingsMid)} a month could be saved.`,
      `Commute about ${Math.round(mid(c.commute.minutes))} minutes (${Math.round(c.commute.minutes.min)} to ${Math.round(c.commute.minutes.max)}) by ${TRANSPORT_LABELS[c.costs.selectedMode].toLowerCase()}.`,
      ...(c.safety ? [`Safety: ${c.safety.label.toLowerCase()} (${c.safety.reasons[0].toLowerCase()}).`] : []),
    ];
    const tradeoffs: string[] = [];
    if (i > 0) {
      const dc = c.costs.totalMid - best.c.costs.totalMid, dm = Math.round(mid(c.commute.minutes) - mid(best.c.commute.minutes));
      const dh = c.commute.hoursPerMonth - best.c.commute.hoursPerMonth;
      tradeoffs.push(`Compared with the top choice (${best.c.locationName}, ${best.c.accommodationLabel}): ${dc >= 0 ? inr(dc) + " more" : inr(-dc) + " less"} a month and a commute ${dm >= 0 ? dm + " min longer" : -dm + " min shorter"} each way${dh !== 0 ? ` (about ${Math.abs(dh)} hours a month ${dh > 0 ? "more" : "less"} on the road)` : ""}.`);
    }
    if (c.upfront.funding !== "free_savings") tradeoffs.push(c.upfront.funding === "uses_reserve" ? `Upfront cost of ${inr(c.upfront.total)} would use part of your emergency reserve.` : `Upfront cost of ${inr(c.upfront.total)} exceeds all your savings.`);
    const missingInfo: string[] = [];
    return { ...c, score: s.score, rank: i + 1, dataCoverage: s.coverage, breakdown: s.bd, reasons, tradeoffs, missingInfo };
  });
  return {
    affordability: aff, ranked, rejected, weightsUsed: weights,
    notes: ["Scores compare the options with each other using your weights for cost, savings, commute and safety."],
  };
}

export interface EvaluationResult { candidate: Candidate; scenario: ScenarioResult; affordability: Affordability }

/** Applies one chosen neighbourhood + accommodation type to the profile through the shared scenario engine. */
export function evaluateSelection(p: FinancialProfile, loc: Location, hubs: Hub[], type: AccommodationType, req: RelocationRequest, today: Date): EvaluationResult {
  if (!hubs.find((h) => h.id === req.hubId)) throw new DomainError("unknown_hub", `Unknown employment hub: ${req.hubId}`);
  const aff = computeAffordability(p, req);
  const c = buildCandidate(p, loc, type, req, aff, today);
  if (!c) throw new DomainError("no_data", `No ${ACCOMMODATION_LABELS[type]} data or commute data for ${loc.name} to the chosen hub.`);
  const scenario = runScenario(p, {
    income: { ...(req.newTakeHome !== undefined ? { takeHome: req.newTakeHome } : {}), ...(req.newAdditional !== undefined ? { additional: req.newAdditional } : {}) },
    // Replace ONLY the four relocatable categories; everything else continues, so nothing is double counted.
    essentials: { housing: Math.round(mid(c.costs.rent)), utilities: Math.round(mid(c.costs.utilities)), groceries: Math.round(mid(c.costs.food)), transport: Math.round(mid(c.costs.transport)) },
    oneTimeCost: c.upfront.total,
  }, today);
  return { candidate: c, scenario, affordability: aff };
}
export const RELOCATED_CATEGORIES = REPLACEABLE_ESSENTIALS;
