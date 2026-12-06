import type { DiscretionaryKey, SpendingPlanPrefs } from "../../domain/types.js";
import { DISCRETIONARY_KEYS, DISCRETIONARY_LABELS } from "../../domain/types.js";
import { round2, sum } from "../../domain/money.js";

export interface SpendingItem {
  key: DiscretionaryKey; label: string; amount: number; sharePct: number;
  source: "fixed" | "weighted" | "excluded"; historyAmount?: number;
}
export interface SpendingAllocation {
  budget: number; items: SpendingItem[]; allocated: number; unallocated: number;
  fixedTargetsScaledDown: boolean; notes: string[];
}

/**
 * Distributes a discretionary budget:
 *  1. user-set fixed targets are honoured first (scaled down proportionally, and flagged, if they exceed the budget);
 *  2. the rest is split by preference weight, optionally blended with recent spending history:
 *       share = (1 - h) * weightShare + h * historyShare       (h = historyInfluence)
 *  3. amounts are rounded to Rs 10 (Rs 1 for small budgets) with largest-remainder so the parts sum exactly.
 */
export function allocateDiscretionary(budgetIn: number, prefs: SpendingPlanPrefs): SpendingAllocation {
  const budget = Math.max(0, Number.isFinite(budgetIn) ? budgetIn : 0);
  const unit = budget >= 1000 ? 10 : 1;
  const notes: string[] = [];
  const fixedKeys = DISCRETIONARY_KEYS.filter((k) => (prefs.fixedTargets[k] ?? 0) > 0);
  const fixedSum = sum(fixedKeys.map((k) => prefs.fixedTargets[k]!));
  const scale = fixedSum > budget && fixedSum > 0 ? budget / fixedSum : 1;
  if (scale < 1) notes.push("Your fixed targets add up to more than the budget, so they were scaled down proportionally.");
  const exact: Record<string, number> = {};
  for (const k of fixedKeys) exact[k] = prefs.fixedTargets[k]! * scale;
  const remaining = Math.max(0, budget - Math.min(fixedSum, budget));

  const wKeys = DISCRETIONARY_KEYS.filter((k) => !fixedKeys.includes(k) && (prefs.weights[k] ?? 0) > 0);
  const wSum = sum(wKeys.map((k) => prefs.weights[k]));
  const h = Math.min(1, Math.max(0, prefs.historyInfluence ?? 0));
  const histSum = sum(wKeys.map((k) => prefs.history?.[k] ?? 0));
  for (const k of wKeys) {
    const wShare = prefs.weights[k] / wSum;
    const hShare = histSum > 0 ? (prefs.history?.[k] ?? 0) / histSum : 0;
    const share = histSum > 0 && h > 0 ? (1 - h) * wShare + h * hShare : wShare;
    exact[k] = remaining * share;
  }
  if (!wKeys.length && remaining > 0) notes.push("No category has a positive weight, so part of the budget is unassigned.");

  const keys = Object.keys(exact);
  const totalExact = sum(keys.map((k) => exact[k]));
  const amounts: Record<string, number> = {};
  let usedUnits = 0;
  const fracs: { k: string; f: number }[] = [];
  for (const k of keys) { const u = Math.floor(exact[k] / unit + 1e-9); amounts[k] = u * unit; usedUnits += u; fracs.push({ k, f: exact[k] / unit - u }); }
  const targetUnits = Math.floor(totalExact / unit + 1e-9);
  fracs.sort((a, b) => b.f - a.f);
  for (let i = 0; usedUnits < targetUnits && i < fracs.length; i++, usedUnits++) amounts[fracs[i].k] += unit;
  // put the sub-unit residue on the largest line so the total matches the budget exactly
  const allocatedBefore = sum(Object.values(amounts));
  const residue = round2(totalExact - allocatedBefore);
  if (keys.length && residue > 0.004) { const big = keys.reduce((a, b) => (amounts[a] >= amounts[b] ? a : b)); amounts[big] = round2(amounts[big] + residue); }

  const allocated = round2(sum(Object.values(amounts)));
  const items: SpendingItem[] = DISCRETIONARY_KEYS.map((k) => ({
    key: k, label: DISCRETIONARY_LABELS[k], amount: amounts[k] ?? 0,
    sharePct: allocated > 0 ? round2(((amounts[k] ?? 0) / allocated) * 100) : 0,
    source: fixedKeys.includes(k) ? "fixed" : wKeys.includes(k) ? "weighted" : "excluded",
    historyAmount: prefs.history?.[k],
  }));
  return { budget: round2(budget), items, allocated, unallocated: round2(budget - allocated), fixedTargetsScaledDown: scale < 1, notes };
}
