import { describe, it, expect } from "vitest";
import { calculateBudget } from "../src/engines/financial-decision/budget";
import { emergencyFundTarget } from "../src/engines/financial-decision/emergency";
import { calculateEmi, amortise, compareTenures, prepaymentEffect } from "../src/engines/financial-decision/emi";
import { simulatePayoff, comparePayoffStrategies } from "../src/engines/financial-decision/debt-payoff";
import { demo, simple } from "./helpers";

describe("budget", () => {
  it("applies income - essentials - family - debt, then savings", () => {
    const b = calculateBudget(demo());
    expect(b.totalIncome).toBe(65000);
    expect(b.obligationsTotal).toBe(42700);
    expect(b.availableAfterCommitments).toBe(22300);
    expect(b.remainingAfterSavings).toBe(7300);
    expect(b.status).toBe("ok");
  });
  it("does not count variable income in total income", () => {
    expect(calculateBudget(demo()).variableIncomeAvg).toBe(3000);
    expect(calculateBudget(demo()).totalIncome).toBe(65000);
  });
  it("reports a commitment deficit explicitly and plans zero savings", () => {
    const b = calculateBudget(simple({ familySupport: 40000 }));
    expect(b.status).toBe("commitment_deficit");
    expect(b.availableAfterCommitments).toBeLessThan(0);
    expect(b.commitmentDeficit).toBeGreaterThan(0);
    expect(b.plannedSavings).toBe(0);
  });
  it("reports a savings shortfall without changing the target", () => {
    const p = simple({ monthlySavingsTarget: 35000 });
    const b = calculateBudget(p);
    expect(b.status).toBe("savings_shortfall");
    expect(b.savingsTarget).toBe(35000);
    expect(b.plannedSavings).toBe(b.availableAfterCommitments);
    expect(p.monthlySavingsTarget).toBe(35000);
  });
  it("handles zero income without dividing by zero", () => {
    const b = calculateBudget(simple({ income: { takeHome: 0, additional: 0, variableAvg: 0 } }));
    expect(b.status).toBe("no_income");
    expect(b.savingsRate).toBe(0);
    expect(b.obligationRatio).toBe(0);
  });
});

describe("emergency fund", () => {
  it("scales the month target with dependants and income stability", () => {
    expect(emergencyFundTarget(simple()).months).toBe(3);
    expect(emergencyFundTarget(simple({ dependants: 1 })).months).toBe(4);
    expect(emergencyFundTarget(simple({ dependants: 3 })).months).toBe(5);
    expect(emergencyFundTarget(simple({ incomeStability: "variable" })).months).toBe(5);
  });
  it("computes target, shortfall and coverage", () => {
    const e = emergencyFundTarget(demo());
    expect(e.target).toBe(e.monthlyObligations * e.months);
    expect(e.shortfall).toBeCloseTo(e.target - 90000, 2);
    expect(e.coverageMonths).toBeCloseTo(90000 / 42700, 1);
  });
  it("returns null coverage when there are no obligations", () => {
    const p = simple({ essentials: { housing: 0, utilities: 0, groceries: 0, transport: 0, insurance: 0, healthcare: 0, education: 0, other: 0 } });
    expect(emergencyFundTarget(p).coverageMonths).toBeNull();
  });
});

describe("EMI and loans", () => {
  it("matches the standard formula", () => { expect(calculateEmi(100000, 12, 12)).toBeCloseTo(8884.88, 2); });
  it("handles a zero interest rate", () => { expect(calculateEmi(120000, 0, 12)).toBe(10000); expect(amortise(120000, 0, 12).totalInterest).toBe(0); });
  it("handles zero principal", () => { expect(calculateEmi(0, 10, 12)).toBe(0); });
  it("rejects invalid tenure, rate and principal", () => {
    expect(() => calculateEmi(1000, 10, 0)).toThrow();
    expect(() => calculateEmi(1000, 10, 12.5)).toThrow();
    expect(() => calculateEmi(1000, -1, 12)).toThrow();
    expect(() => calculateEmi(-5, 10, 12)).toThrow();
  });
  it("amortises to a zero balance", () => {
    const l = amortise(500000, 9, 60);
    expect(l.schedule[l.schedule.length - 1].balance).toBe(0);
    expect(l.totalInterest).toBeCloseTo(l.emi * 60 - 500000, 0);
  });
  it("shorter tenures cost less interest", () => {
    const rows = compareTenures(500000, 10, [36, 60, 84]);
    expect(rows[0].totalInterest).toBeLessThan(rows[1].totalInterest);
    expect(rows[0].emi).toBeGreaterThan(rows[2].emi);
  });
  it("prepayment saves months and interest", () => {
    const e = prepaymentEffect(500000, 10, 60, 5000);
    expect(e.monthsSaved).toBeGreaterThan(0);
    expect(e.interestSaved).toBeGreaterThan(0);
  });
});

describe("debt payoff", () => {
  const debts = [
    { id: "a", name: "Card", balance: 20000, annualRatePct: 36, emi: 1000 },
    { id: "b", name: "Loan", balance: 8000, annualRatePct: 10, emi: 500 },
  ];
  it("avalanche never costs more interest than snowball", () => {
    const c = comparePayoffStrategies(debts, 2000);
    expect(c.avalanche.totalInterest).toBeLessThanOrEqual(c.snowball.totalInterest);
    expect(c.avalanche.totalInterest).toBeLessThan(c.minimumOnly.totalInterest);
    expect(c.avalanche.months).toBeLessThan(c.minimumOnly.months);
  });
  it("snowball clears the smallest balance first", () => {
    expect(simulatePayoff(debts, 2000, "snowball").payoffOrder[0].id).toBe("b");
  });
  it("flags a minimum payment that never covers interest", () => {
    const r = simulatePayoff([{ id: "x", name: "Card", balance: 100000, annualRatePct: 36, emi: 1000 }], 0, "minimum_only");
    expect(r.neverPaysOff).toBe(true);
  });
  it("handles no debts and rejects negative extra", () => {
    expect(simulatePayoff([], 500, "avalanche").months).toBe(0);
    expect(() => simulatePayoff(debts, -1, "avalanche")).toThrow();
  });
  it("total paid equals balances plus interest", () => {
    const r = simulatePayoff(debts, 1500, "avalanche");
    expect(r.totalPaid).toBeCloseTo(28000 + r.totalInterest, 0);
  });
});
