import type { Debt, Essentials, FinancialProfile, Goal } from "../../domain/types.js";

/** Hypothetical changes. They are applied to a COPY of the profile; the saved profile is never mutated. */
export interface ScenarioOverrides {
  income?: Partial<FinancialProfile["income"]>;
  /** Added to take-home income (e.g. a raise). Applied after `income`. */
  takeHomeDelta?: number;
  /** Absolute replacements for essential categories (a relocation replaces housing, utilities, groceries, transport). */
  essentials?: Partial<Essentials>;
  /** Extra recurring monthly cost, added to the "other" essential category. */
  extraMonthlyExpense?: number;
  familySupport?: number;
  debts?: { add?: Debt[]; removeIds?: string[]; setEmi?: Record<string, number> };
  savingsTarget?: number;
  /** One-off cash outflow. Paid from free liquid savings first, then the emergency reserve. */
  oneTimeCost?: number;
  goals?: { upsert?: Goal[]; removeIds?: string[] };
}

export interface AppliedScenario {
  profile: FinancialProfile;
  /** One-off cost that neither liquid savings nor the reserve could cover. */
  unfundedOneTime: number;
  notes: string[];
}

export function applyOverrides(base: FinancialProfile, o: ScenarioOverrides): AppliedScenario {
  const p: FinancialProfile = structuredClone(base);
  const notes: string[] = [];
  if (o.income) Object.assign(p.income, o.income);
  if (o.takeHomeDelta) p.income.takeHome += o.takeHomeDelta;
  if (o.essentials) Object.assign(p.essentials, o.essentials);
  if (o.extraMonthlyExpense) p.essentials.other += o.extraMonthlyExpense;
  if (o.familySupport !== undefined) p.familySupport = o.familySupport;
  if (o.debts) {
    if (o.debts.removeIds) p.debts = p.debts.filter((d) => !o.debts!.removeIds!.includes(d.id));
    if (o.debts.setEmi) for (const d of p.debts) if (o.debts.setEmi[d.id] !== undefined) d.emi = o.debts.setEmi[d.id];
    if (o.debts.add) p.debts.push(...structuredClone(o.debts.add));
  }
  if (o.savingsTarget !== undefined) p.monthlySavingsTarget = o.savingsTarget;
  if (o.goals) {
    if (o.goals.removeIds) p.goals = p.goals.filter((g) => !o.goals!.removeIds!.includes(g.id));
    for (const g of o.goals.upsert ?? []) { const i = p.goals.findIndex((x) => x.id === g.id); if (i >= 0) p.goals[i] = structuredClone(g); else p.goals.push(structuredClone(g)); }
  }
  let unfunded = 0;
  if (o.oneTimeCost && o.oneTimeCost > 0) {
    const fromLiquid = Math.min(p.savings.liquid, o.oneTimeCost);
    p.savings.liquid -= fromLiquid;
    let rest = o.oneTimeCost - fromLiquid;
    if (rest > 0) {
      const fromEf = Math.min(p.savings.emergencyFund, rest);
      p.savings.emergencyFund -= fromEf; rest -= fromEf;
      if (fromEf > 0) notes.push("The one-time cost exceeds free savings, so part comes from the emergency reserve.");
    }
    unfunded = rest;
    if (rest > 0) notes.push("The one-time cost is more than all savings combined; the remainder is unfunded.");
  }
  return { profile: p, unfundedOneTime: Math.max(0, unfunded), notes };
}
