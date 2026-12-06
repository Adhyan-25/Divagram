import type { FinancialProfile } from "../../domain/types.js";
import { resolveConfig } from "../../domain/config.js";
import { addMonths, inr, parseISODate, round2, toISODate, monthsBetween } from "../../domain/money.js";
import { runScenario, type GoalImpact } from "../scenario-simulator/run.js";
import { amortise, calculateEmi } from "./emi.js";

export type Importance = "low" | "medium" | "high" | "essential";
export interface PurchaseInput {
  name: string; price: number; importance: Importance; desiredDate?: string;
  financing?: { annualRatePct: number; tenureMonths: number; downPaymentPct: number };
  cheaperAlternative?: { name?: string; price: number };
}
export type OptionId = "buy_now" | "save_first" | "cheaper" | "finance";
export interface PurchaseOption {
  id: OptionId; label: string;
  feasible: boolean;     // can be done at all with the money available
  acceptable: boolean;   // can be done without harming the reserve, buffer or savings target
  cashNow: number; remainingLiquid: number; emergencyFundAfter: number; emergencyCoverageAfter: number | null;
  touchesEmergencyFund: boolean;
  /** Amount drawn from the emergency reserve because free savings were not enough. */
  reserveUsed: number;
  monthlyCashFlowChange: number;
  monthlyRemainingAfter: number;
  totalCost: number; financingCost: number;
  purchaseDate: string | null; monthsToWait: number | null;
  goalImpacts: GoalImpact[];
  notes: string[];
}
export interface PurchaseAnalysis {
  options: PurchaseOption[];
  recommendation: { optionId: OptionId | null; headline: string; reasons: string[]; tradeoffs: string[] };
}

/**
 * Compares four ways of making a purchase. Every cash or financing effect is pushed through the shared scenario engine,
 * so reserve coverage, monthly cash flow and goal delays come from the same calculation as the rest of the app.
 * Expensive does not mean irresponsible: the verdict depends on what the purchase does to reserve, buffer and goals.
 */
export function analysePurchase(profile: FinancialProfile, input: PurchaseInput, today: Date): PurchaseAnalysis {
  const cfg = resolveConfig(profile);
  const bufferMonths = cfg.purchaseLiquidBufferMonths[input.importance];
  const options: PurchaseOption[] = [];

  const cashOption = (id: OptionId, label: string, price: number): PurchaseOption => {
    const r = runScenario(profile, { oneTimeCost: price }, today);
    const liquidLeft = r.scenario.netWorth.liquid;
    const touches = price > profile.savings.liquid + 0.005;
    const buffer = bufferMonths * r.scenario.budget.obligationsTotal;
    const feasible = r.unfundedOneTime <= 0.005;
    return {
      id, label, feasible, acceptable: feasible && !touches && liquidLeft + 0.005 >= buffer,
      cashNow: round2(price), remainingLiquid: liquidLeft, emergencyFundAfter: r.scenario.netWorth.emergencyFund, emergencyCoverageAfter: r.scenario.emergency.coverageMonths,
      touchesEmergencyFund: touches, reserveUsed: round2(profile.savings.emergencyFund - r.scenario.netWorth.emergencyFund), monthlyCashFlowChange: 0, monthlyRemainingAfter: r.scenario.budget.remainingAfterSavings,
      totalCost: round2(price), financingCost: 0, purchaseDate: toISODate(today), monthsToWait: 0,
      goalImpacts: r.diff.goals.filter((g) => (g.delayMonths ?? 0) > 0 || g.becameUnreachable),
      notes: [...r.notes, ...(!touches && liquidLeft < buffer ? [`Leaves ${inr(liquidLeft)} in free savings, below the ${bufferMonths}-month buffer of ${inr(buffer)} suggested for ${input.importance}-importance purchases.`] : [])],
    };
  };

  options.push(cashOption("buy_now", "Buy now with savings", input.price));

  // Save first: only the discretionary surplus is used, so the savings target and goals are untouched.
  const base = runScenario(profile, {}, today);
  const capacity = Math.max(0, base.baseline.budget.remainingAfterSavings) * cfg.surplusShareForPurchase;
  const need = Math.max(0, input.price - profile.savings.liquid);
  const wait = need <= 0 ? 0 : capacity > 0 ? Math.ceil(need / capacity) : null;
  const when = wait === null ? null : toISODate(addMonths(today, wait));
  const meetsDesired = !input.desiredDate || (when !== null && monthsBetween(parseISODate(when), parseISODate(input.desiredDate)) >= 0);
  const needsOnTime = input.importance === "high" || input.importance === "essential";
  options.push({
    id: "save_first", label: "Save first, then buy",
    feasible: wait !== null, acceptable: wait !== null && wait <= cfg.maxReasonableWaitMonths && (!needsOnTime || meetsDesired),
    cashNow: 0, remainingLiquid: base.baseline.netWorth.liquid, emergencyFundAfter: base.baseline.netWorth.emergencyFund, emergencyCoverageAfter: base.baseline.emergency.coverageMonths,
    touchesEmergencyFund: false, reserveUsed: 0, monthlyCashFlowChange: -round2(capacity), monthlyRemainingAfter: round2(base.baseline.budget.remainingAfterSavings - capacity),
    totalCost: round2(input.price), financingCost: 0, purchaseDate: when, monthsToWait: wait, goalImpacts: [],
    notes: wait === null ? ["There is no monthly surplus to save from after your savings target."] : [
      need <= 0 ? "Free savings already cover the price." : `Setting aside ${inr(capacity)} a month (${Math.round(cfg.surplusShareForPurchase * 100)}% of the surplus after your savings target) covers the gap in ${wait} month${wait === 1 ? "" : "s"}.`,
      "Your savings target and goals are unchanged because only the discretionary surplus is used.",
      ...(input.desiredDate && !meetsDesired ? [`This lands after your desired date of ${input.desiredDate}.`] : []),
    ],
  });

  if (input.cheaperAlternative && input.cheaperAlternative.price < input.price) {
    const o = cashOption("cheaper", `Choose the cheaper option${input.cheaperAlternative.name ? `: ${input.cheaperAlternative.name}` : ""}`, input.cheaperAlternative.price);
    o.notes.unshift(`Saves ${inr(input.price - input.cheaperAlternative.price)} compared with the original.`);
    options.push(o);
  }

  if (input.financing) {
    const f = input.financing;
    const down = (input.price * f.downPaymentPct) / 100;
    const principal = input.price - down;
    const emi = principal > 0 ? calculateEmi(principal, f.annualRatePct, f.tenureMonths) : 0;
    const loan = principal > 0 ? amortise(principal, f.annualRatePct, f.tenureMonths) : null;
    const r = runScenario(profile, { oneTimeCost: down, debts: { add: principal > 0 ? [{ id: "purchase-loan", name: `${input.name} financing`, kind: "loan", balance: principal, annualRatePct: f.annualRatePct, emi }] : [] } }, today);
    const touches = down > profile.savings.liquid + 0.005;
    const feasible = r.unfundedOneTime <= 0.005 && r.scenario.budget.remainingAfterSavings >= 0;
    const buffer = bufferMonths * r.scenario.budget.obligationsTotal;
    const notes = [`EMI of ${inr(emi)} for ${f.tenureMonths} months; total interest ${inr(loan?.totalInterest ?? 0)}.`, ...r.notes];
    if (r.scenario.budget.remainingAfterSavings < 0) notes.push("The EMI would push you below your savings target.");
    if (f.annualRatePct >= cfg.highInterestRatePct) notes.push(`A rate of ${f.annualRatePct}% is in the high-interest range.`);
    options.push({
      id: "finance", label: "Finance it",
      feasible, acceptable: feasible && input.importance !== "low" && !touches && f.annualRatePct < cfg.highInterestRatePct && r.scenario.netWorth.liquid + 0.005 >= buffer,
      cashNow: round2(down), remainingLiquid: r.scenario.netWorth.liquid, emergencyFundAfter: r.scenario.netWorth.emergencyFund, emergencyCoverageAfter: r.scenario.emergency.coverageMonths,
      touchesEmergencyFund: touches, reserveUsed: round2(profile.savings.emergencyFund - r.scenario.netWorth.emergencyFund), monthlyCashFlowChange: -round2(emi), monthlyRemainingAfter: r.scenario.budget.remainingAfterSavings,
      totalCost: round2(down + emi * f.tenureMonths), financingCost: round2(loan?.totalInterest ?? 0), purchaseDate: toISODate(today), monthsToWait: 0,
      goalImpacts: r.diff.goals.filter((g) => (g.delayMonths ?? 0) > 0 || g.becameUnreachable), notes,
    });
  }

  return { options, recommendation: recommend(options, input, cfg.maxReasonableWaitMonths) };
}

function recommend(options: PurchaseOption[], input: PurchaseInput, maxWait: number): PurchaseAnalysis["recommendation"] {
  const get = (id: OptionId) => options.find((o) => o.id === id);
  const buy = get("buy_now")!, save = get("save_first")!, cheap = get("cheaper"), fin = get("finance");
  const alt = (omit: OptionId) => options.filter((o) => o.id !== omit && o.feasible).map((o) => `${o.label}: ${o.id === "save_first" ? (o.monthsToWait === 0 ? "affordable now" : `about ${o.monthsToWait} months`) : o.id === "finance" ? `${inr(-o.monthlyCashFlowChange)} a month, ${inr(o.financingCost)} interest` : `${inr(o.cashNow)} now`}`);
  let optionId: OptionId | null = null;
  const reasons: string[] = [];
  let headline = "";
  if (buy.acceptable) {
    optionId = "buy_now"; headline = `You can buy ${input.name} now without weakening your plan.`;
    reasons.push(`It uses ${inr(buy.cashNow)} of free savings and leaves ${inr(buy.remainingLiquid)}.`, "Your emergency reserve is untouched.", buy.goalImpacts.length ? `${buy.goalImpacts.length} goal(s) shift.` : "No goal is delayed.");
  } else if (save.acceptable && (save.monthsToWait ?? 99) <= maxWait) {
    optionId = "save_first"; headline = `Saving first works: you could buy ${input.name} around ${save.purchaseDate}.`;
    reasons.push(...save.notes);
    if (!buy.feasible) reasons.push("Buying now would use more than your savings.");
    else if (buy.touchesEmergencyFund) reasons.push("Buying now would dip into your emergency reserve.");
    else reasons.push("Buying now would leave less free savings than a comfortable buffer.");
  } else if (cheap?.acceptable) {
    optionId = "cheaper"; headline = `The cheaper option fits your finances today.`;
    reasons.push(`${inr(cheap.cashNow)} now, leaving ${inr(cheap.remainingLiquid)} in free savings.`);
  } else if (fin?.acceptable) {
    optionId = "finance"; headline = `Financing is the option that keeps your reserve and goals intact.`;
    reasons.push(...fin.notes, `Total cost over the loan is ${inr(fin.totalCost)}, which is ${inr(fin.financingCost)} more than the price.`);
  } else if (buy.feasible && input.importance === "essential") {
    optionId = "buy_now"; headline = `This is an essential purchase, so buying now is reasonable, with a cost to your reserve.`;
    reasons.push(...buy.notes, buy.touchesEmergencyFund ? `It draws ${inr(buy.reserveUsed)} from the emergency reserve because free savings fall short.` : "It reduces your free savings below the usual buffer.");
  } else if (save.feasible) {
    optionId = "save_first"; headline = `Waiting is the safest route: about ${save.monthsToWait} months of saving.`;
    reasons.push(...save.notes, `That is longer than the ${maxWait} months usually considered reasonable, so the cheaper option or a lower price may be worth a look.`);
  } else {
    headline = `${input.name} is not affordable right now without harming your plan.`;
    reasons.push("None of the options leaves your reserve, buffer and savings target intact.", "Reducing the price, or raising your monthly surplus first, would change this.");
  }
  return { optionId, headline, reasons: reasons.filter(Boolean), tradeoffs: optionId ? alt(optionId) : [] };
}
