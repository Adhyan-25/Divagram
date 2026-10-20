import { describe, it, expect } from "vitest";
import { goalRequirement, projectCompletion, reachableTarget } from "../src/engines/investment-planning/goals";
import { projectInvestment, futureValue } from "../src/engines/investment-planning/projection";
import { assessRisk } from "../src/engines/investment-planning/risk";
import { allocateDiscretionary } from "../src/engines/adaptive-planning/spending";
import { computeFinancialState } from "../src/engines/scenario-simulator/state";
import { addMonths, toISODate } from "../src/domain/money";
import { demo, simple, TODAY } from "./helpers";
import type { Goal } from "../src/domain/types";

const goal = (over: Partial<Goal> = {}): Goal => ({ id: "g", name: "G", category: "other", targetAmount: 120000, currentAmount: 0, deadline: toISODate(addMonths(TODAY, 12)), priority: "medium", ...over });

describe("goal requirement", () => {
  it("divides the remaining amount by months at zero return", () => {
    const r = goalRequirement(goal({ currentAmount: 20000 }), TODAY);
    expect(r.requiredMonthly).toBeCloseTo(100000 / 12, 1);
  });
  it("the required contribution actually reaches the target on the deadline (with return and inflation)", () => {
    const g = goal({ expectedReturnPct: 8, inflationPct: 4, currentAmount: 10000 });
    const r = goalRequirement(g, TODAY);
    const done = projectCompletion(g, r.requiredMonthly, TODAY)!;
    expect(done.months).toBeLessThanOrEqual(12);
    expect(done.months).toBeGreaterThanOrEqual(11);
  });
  it("marks achieved and overdue goals without dividing by zero", () => {
    expect(goalRequirement(goal({ currentAmount: 120000 }), TODAY).achieved).toBe(true);
    const o = goalRequirement(goal({ deadline: toISODate(addMonths(TODAY, -2)), currentAmount: 60000 }), TODAY, 12);
    expect(o.overdue).toBe(true);
    expect(o.requiredMonthly).toBeCloseTo(5000, 1);
    expect(Number.isFinite(o.requiredMonthly)).toBe(true);
  });
  it("reachableTarget is the target a contribution can support by the deadline", () => {
    expect(reachableTarget(goal(), 5000, TODAY)).toBe(60000);
  });
  it("returns null completion when contributions are zero", () => { expect(projectCompletion(goal(), 0, TODAY)).toBeNull(); });
});

describe("shared goal allocation", () => {
  it("never allocates more than the savings pool across goals", () => {
    const s = computeFinancialState(demo(), TODAY);
    expect(s.goalPlan.totalAllocated).toBeLessThanOrEqual(s.goalPlan.pool + 0.01);
    expect(s.goalPlan.goalsRequired + s.goalPlan.emergencyRequired).toBeGreaterThan(s.goalPlan.pool);
  });
  it("funds higher priority first and shows the rest as delayed or unfunded, with alternatives", () => {
    const s = computeFinancialState(demo(), TODAY);
    const by = (id: string) => s.goalPlan.items.find((i) => i.id === id)!;
    expect(by("course").status).toBe("on_track");
    expect(by("home").status).toBe("unfunded");
    expect(by("home").alternatives.length).toBeGreaterThan(0);
    expect(by("laptop").status).toBe("delayed");
    expect(by("laptop").monthsLate).toBeGreaterThan(0);
  });
  it("gives the emergency reserve priority when coverage is critically low", () => {
    const p = demo(); p.savings.emergencyFund = 10000;
    const s = computeFinancialState(p, TODAY);
    // shortfall/12 = 13,400 is capped at 70% of the 15,000 pool
    expect(s.goalPlan.items.find((i) => i.kind === "emergency")!.allocated).toBe(10500);
  });
  it("turns upcoming expenses within the horizon into sinking funds", () => {
    const s = computeFinancialState(demo(), TODAY);
    expect(s.goalPlan.items.find((i) => i.kind === "upcoming")!.required).toBe(1500);
  });
  it("allocates nothing when there is no surplus and keeps the target as set", () => {
    const p = simple({ familySupport: 40000, goals: [goal()] });
    const s = computeFinancialState(p, TODAY);
    expect(s.goalPlan.pool).toBe(0);
    expect(s.goalPlan.items.find((i) => i.id === "g")!.status).toBe("unfunded");
    expect(p.monthlySavingsTarget).toBe(10000);
  });
});

describe("investment projection", () => {
  it("matches the annuity formula", () => { expect(futureValue(0, 1000, 12, 12)).toBeCloseTo(12682.5, 1); });
  it("handles a zero return", () => { const r = projectInvestment({ monthlyContribution: 1000, annualReturnPct: 0, months: 24 }); expect(r.finalValue).toBe(24000); expect(r.gains).toBe(0); });
  it("includes an initial amount and an inflation-adjusted value", () => {
    const r = projectInvestment({ initial: 10000, monthlyContribution: 1000, annualReturnPct: 6, months: 36, inflationPct: 5 });
    expect(r.finalValue).toBeGreaterThan(r.totalContributed);
    expect(r.realFinalValue!).toBeLessThan(r.finalValue);
    expect(r.yearly.length).toBe(3);
  });
  it("rejects invalid inputs", () => {
    expect(() => projectInvestment({ monthlyContribution: 100, annualReturnPct: 5, months: 0 })).toThrow();
    expect(() => projectInvestment({ monthlyContribution: -1, annualReturnPct: 5, months: 12 })).toThrow();
    expect(() => projectInvestment({ monthlyContribution: 100, annualReturnPct: 500, months: 12 })).toThrow();
  });
});

describe("risk assessment", () => {
  const base = { horizonMonths: 120, liquidityNeed: "none" as const, riskTolerance: "high" as const, deadlineFlexible: true, goalIsEssential: false, emergencyCoverageMonths: 6, emergencyTargetMonths: 4, incomeStability: "stable" as const, dependants: 0, debtToIncome: 0.1 };
  it("allows a growth band only when every limiter agrees", () => { expect(assessRisk(base).maxBand).toBe("growth"); });
  it("a long horizon does not override a thin emergency reserve", () => {
    const r = assessRisk({ ...base, emergencyCoverageMonths: 0.5 });
    expect(r.maxBand).toBe("capital_preservation");
    expect(r.limiters.find((l) => l.binding)!.factor).toBe("Risk capacity");
  });
  it("a fixed essential deadline caps the band", () => { expect(assessRisk({ ...base, deadlineFlexible: false, goalIsEssential: true }).maxBand).toBe("conservative"); });
  it("reports a stress test when amounts are given", () => {
    const r = assessRisk({ ...base, projectedValue: 100000, goalAmount: 95000, stressDropPct: 20 });
    expect(r.stressTest!.valueAfterDrop).toBe(80000);
    expect(r.stressTest!.shortfallVsGoal).toBe(15000);
  });
});

describe("discretionary allocation", () => {
  const w = { eatingOut: 5, entertainment: 2, clothing: 1, personalCare: 1, shopping: 1, hobbies: 1, other: 1 };
  it("sums exactly to the budget", () => {
    for (const b of [8000, 7300, 1234, 99, 0]) expect(allocateDiscretionary(b, { weights: w, fixedTargets: {}, historyInfluence: 0 }).allocated).toBe(b);
  });
  it("gives the prioritised category the largest share", () => {
    const a = allocateDiscretionary(8000, { weights: w, fixedTargets: {}, historyInfluence: 0 });
    const eat = a.items.find((i) => i.key === "eatingOut")!.amount;
    expect(eat).toBe(Math.max(...a.items.map((i) => i.amount)));
    expect(eat).toBeGreaterThan(8000 / 7);
  });
  it("honours fixed targets first and scales them down when they exceed the budget", () => {
    const ok = allocateDiscretionary(8000, { weights: w, fixedTargets: { eatingOut: 3500 }, historyInfluence: 0 });
    expect(ok.items.find((i) => i.key === "eatingOut")!.amount).toBe(3500);
    const over = allocateDiscretionary(1000, { weights: w, fixedTargets: { eatingOut: 3000, hobbies: 1000 }, historyInfluence: 0 });
    expect(over.fixedTargetsScaledDown).toBe(true);
    expect(over.allocated).toBe(1000);
  });
  it("excludes zero-weight categories and handles all-zero weights", () => {
    const z = allocateDiscretionary(5000, { weights: { ...w, clothing: 0 }, fixedTargets: {}, historyInfluence: 0 });
    expect(z.items.find((i) => i.key === "clothing")!.amount).toBe(0);
    const none = allocateDiscretionary(5000, { weights: { eatingOut: 0, entertainment: 0, clothing: 0, personalCare: 0, shopping: 0, hobbies: 0, other: 0 }, fixedTargets: {}, historyInfluence: 0 });
    expect(none.unallocated).toBe(5000);
  });
  it("history shifts shares toward past spending", () => {
    const flat = { eatingOut: 3, entertainment: 3, clothing: 3, personalCare: 3, shopping: 3, hobbies: 3, other: 3 };
    const a = allocateDiscretionary(7000, { weights: flat, fixedTargets: {}, history: { eatingOut: 6000, entertainment: 1000 }, historyInfluence: 0.5 });
    expect(a.items.find((i) => i.key === "eatingOut")!.amount).toBeGreaterThan(a.items.find((i) => i.key === "clothing")!.amount);
  });
});

describe("planning rules", () => {
  it("emits a commitment-deficit insight and no savings advice", () => {
    const s = computeFinancialState(simple({ familySupport: 40000 }), TODAY);
    expect(s.insights[0].id).toBe("commitment_deficit");
    expect(s.insights.some((i) => i.id === "flexibility")).toBe(false);
  });
  it("flags high-interest debt with a repayment analysis", () => {
    const i = computeFinancialState(demo(), TODAY).insights.find((x) => x.id === "high_interest_debt")!;
    expect(i.detail).toContain("avalanche");
  });
  it("keeps benchmark, goal need, affordable savings and discretionary budget as separate numbers", () => {
    const sp = computeFinancialState(demo(), TODAY).savingsPlan;
    expect(new Set([sp.benchmarkSavings, sp.goalRequiredContributions, sp.affordableSavings, sp.discretionaryBudget]).size).toBe(4);
  });
  it("can switch rules off through config", () => {
    const p = demo({ planningConfig: { disabledRules: ["benchmark"] } });
    expect(computeFinancialState(p, TODAY).insights.some((i) => i.id === "benchmark")).toBe(false);
  });
});

import { projectInvestment as _proj } from "../src/engines/investment-planning/projection";
describe("projection chart points", () => {
  it("draws a real line for horizons under a year, starting at the initial amount", () => {
    const r = _proj({ initial: 25000, monthlyContribution: 3333, annualReturnPct: 7, months: 10 });
    expect(r.points.length).toBe(11);
    expect(r.points[0]).toEqual({ month: 0, value: 25000 });
    expect(r.points.at(-1)!.value).toBe(r.finalValue);
  });
});
