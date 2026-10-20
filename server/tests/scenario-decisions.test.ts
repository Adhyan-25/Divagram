import { describe, it, expect } from "vitest";
import { runScenario } from "../src/engines/scenario-simulator/run";
import { applyOverrides } from "../src/engines/scenario-simulator/overrides";
import { analysePurchase } from "../src/engines/financial-decision/purchase";
import { compareOffers } from "../src/engines/financial-decision/job-offers";
import { demo, simple, TODAY } from "./helpers";

describe("scenario engine", () => {
  it("never mutates the saved profile", () => {
    const p = demo(); const before = JSON.stringify(p);
    runScenario(p, { income: { takeHome: 90000 }, essentials: { housing: 40000 }, oneTimeCost: 500000, debts: { add: [{ id: "n", name: "n", balance: 1, annualRatePct: 1, emi: 9000 }] }, goals: { removeIds: ["laptop"] } }, TODAY);
    expect(JSON.stringify(p)).toBe(before);
  });
  it("an income change flows into budget, discretionary budget and goals", () => {
    const r = runScenario(demo(), { takeHomeDelta: 10000 }, TODAY);
    expect(r.diff.availableAfterCommitments).toBe(10000);
    expect(r.diff.discretionaryBudget).toBe(10000);
    expect(r.scenario.spending.allocated).toBe(r.scenario.savingsPlan.discretionaryBudget);
  });
  it("a family support or EMI change propagates to the obligations and the reserve target", () => {
    const a = runScenario(demo(), { familySupport: 15000 }, TODAY);
    expect(a.diff.obligations).toBe(5000);
    expect(a.scenario.emergency.target).toBeGreaterThan(a.baseline.emergency.target);
    const b = runScenario(demo(), { debts: { setEmi: { "edu-loan": 5500 } } }, TODAY);
    expect(b.diff.obligations).toBe(2000);
  });
  it("a cost increase that breaks the savings target delays goals and says so", () => {
    const r = runScenario(demo(), { essentials: { housing: 30000 } }, TODAY);
    expect(r.scenario.budget.status).toBe("savings_shortfall");
    expect(r.diff.goals.some((g) => (g.delayMonths ?? 0) > 0 || g.becameUnreachable)).toBe(true);
    expect(r.tradeoffs.join(" ")).toContain("savings target");
    expect(r.scenario.budget.savingsTarget).toBe(15000);
  });
  it("one-time costs use free savings first, then the reserve, then report unfunded", () => {
    const p = demo();
    expect(applyOverrides(p, { oneTimeCost: 50000 }).profile.savings).toEqual({ liquid: 10000, emergencyFund: 90000, investments: 40000 });
    const mid = applyOverrides(p, { oneTimeCost: 100000 });
    expect(mid.profile.savings.liquid).toBe(0);
    expect(mid.profile.savings.emergencyFund).toBe(50000);
    const big = applyOverrides(p, { oneTimeCost: 200000 });
    expect(big.unfundedOneTime).toBe(50000);
  });
  it("is deterministic", () => {
    const o = { essentials: { housing: 22000 } };
    expect(JSON.stringify(runScenario(demo(), o, TODAY))).toBe(JSON.stringify(runScenario(demo(), o, TODAY)));
  });
});

describe("purchase advisor", () => {
  it("recommends buying a small purchase now without touching the reserve", () => {
    const a = analysePurchase(demo(), { name: "Headphones", price: 8000, importance: "medium" }, TODAY);
    expect(a.recommendation.optionId).toBe("buy_now");
    expect(a.options[0].touchesEmergencyFund).toBe(false);
    expect(a.options[0].goalImpacts.length).toBe(0);
  });
  it("does not call an expensive purchase irresponsible by default: it suggests saving first", () => {
    const a = analysePurchase(demo(), { name: "Phone", price: 100000, importance: "medium" }, TODAY);
    expect(a.options[0].acceptable).toBe(false);
    expect(a.recommendation.optionId).toBe("save_first");
    expect(a.recommendation.headline.toLowerCase()).not.toContain("irresponsible");
  });
  it("reports total financing cost and the EMI effect on cash flow", () => {
    const a = analysePurchase(demo(), { name: "Bike", price: 120000, importance: "high", financing: { annualRatePct: 12, tenureMonths: 24, downPaymentPct: 20 } }, TODAY);
    const f = a.options.find((o) => o.id === "finance")!;
    expect(f.monthlyCashFlowChange).toBeLessThan(0);
    expect(f.financingCost).toBeGreaterThan(0);
    expect(f.totalCost).toBeCloseTo(24000 + -f.monthlyCashFlowChange * 24, 0);
  });
  it("includes a cheaper alternative and shows the saving", () => {
    const a = analysePurchase(demo(), { name: "Laptop", price: 150000, importance: "low", cheaperAlternative: { name: "Refurbished", price: 40000 } }, TODAY);
    expect(a.options.find((o) => o.id === "cheaper")).toBeDefined();
  });
  it("says so honestly when nothing is affordable", () => {
    const p = simple({ monthlySavingsTarget: 30000 });
    const a = analysePurchase(p, { name: "Car", price: 5000000, importance: "medium" }, TODAY);
    expect(a.recommendation.optionId).toBeNull();
  });
  it("save-first is infeasible with no surplus", () => {
    const a = analysePurchase(simple({ monthlySavingsTarget: 30000, savings: { liquid: 0, emergencyFund: 0, investments: 0 } }), { name: "TV", price: 30000, importance: "low" }, TODAY);
    expect(a.options.find((o) => o.id === "save_first")!.feasible).toBe(false);
  });
});

describe("job offers", () => {
  it("does not invent take-home pay: CTC alone needs input", () => {
    const c = compareOffers(demo(), [{ id: "a", name: "A", ctcAnnual: 1200000 }], { surplus: 1, career: 1, commute: 1 }, TODAY);
    expect(c.offers[0].status).toBe("needs_input");
    expect(c.ranking.length).toBe(0);
  });
  it("uses manual take-home and ranks complete offers", () => {
    const c = compareOffers(demo(), [
      { id: "a", name: "A", takeHomeMonthlyFixed: 80000, rent: 25000, careerFit: 3, commuteMinutes: 40 },
      { id: "b", name: "B", takeHomeMonthlyFixed: 70000, rent: 15000, careerFit: 5, commuteMinutes: 20, relocationCost: 30000 },
    ], { surplus: 1, career: 1, commute: 1 }, TODAY);
    expect(c.offers.every((o) => o.status === "complete")).toBe(true);
    expect(c.offers[0].takeHomeSource).toBe("manual");
    expect(c.ranking.length).toBe(2);
    expect(c.offers[1].paybackMonths).not.toBeNull();
  });
  it("derives take-home from gross and an entered tax rate, and says so", () => {
    const c = compareOffers(demo(), [{ id: "a", name: "A", fixedGrossAnnual: 1200000, effectiveTaxRatePct: 20 }], { surplus: 1, career: 1, commute: 1 }, TODAY);
    expect(c.offers[0].takeHomeFixed).toBe(80000);
    expect(c.offers[0].notes.join(" ")).toContain("does not calculate tax");
  });
  it("keeps variable pay out of the conservative figure", () => {
    const c = compareOffers(demo(), [{ id: "a", name: "A", takeHomeMonthlyFixed: 70000, variableTakeHomeMonthly: 8000 }], { surplus: 1, career: 1, commute: 1 }, TODAY);
    expect(c.offers[0].expectedRemaining! - c.offers[0].conservativeRemaining!).toBe(8000);
  });
});
