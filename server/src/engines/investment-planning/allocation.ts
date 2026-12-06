import type { FinancialProfile, Goal, PlanningConfig, Priority } from "../../domain/types.js";
import { addMonths, monthsBetween, parseISODate, round2, sum, toISODate } from "../../domain/money.js";
import { goalRequirement, projectCompletion, reachableTarget } from "./goals.js";
import type { EmergencyFundResult } from "../financial-decision/emergency.js";

export type ItemKind = "upcoming" | "emergency" | "goal";
export type ItemStatus = "achieved" | "on_track" | "delayed" | "unfunded" | "overdue";
export interface Alternative { type: "extend_deadline" | "reduce_target" | "increase_contribution"; label: string; newDeadline?: string; newTarget?: number; extraMonthly?: number }

export interface PlanItem {
  id: string; kind: ItemKind; name: string; priority: Priority | "n/a";
  deadline: string | null;
  target: number; current: number;
  required: number; allocated: number;
  status: ItemStatus;
  projectedDate: string | null;
  /** Months between the deadline and the projected completion at the allocated rate (null when unknown or no deadline). */
  monthsLate: number | null;
  plannedContribution?: number;
  alternatives: Alternative[];
  note?: string;
}
export interface GoalPlan {
  pool: number;
  items: PlanItem[];
  goalsRequired: number;       // sum of required contributions for goals + upcoming expenses
  emergencyRequired: number;
  totalAllocated: number;
  unallocated: number;
  shortfall: number;           // required (all items) minus allocated
  plannedContributionsTotal: number;
  plannedExceedsPool: boolean;
}

const PRIORITY_RANK: Record<Priority, number> = { high: 2, medium: 3, low: 4 };

/**
 * Splits ONE monthly savings pool across every claim on it, so the same rupee is never promised to two goals.
 * Funding is a waterfall (full funding in rank order) rather than pro-rata, so high-priority goals stay on time and
 * lower-priority goals are visibly delayed instead of every goal slipping a little.
 * Rank: upcoming expenses -> emergency reserve (capped share) -> goals by priority, then earliest deadline.
 */
export function buildGoalPlan(p: FinancialProfile, pool: number, emergency: EmergencyFundResult, today: Date, cfg: PlanningConfig): GoalPlan {
  type Demand = { item: PlanItem; rank: number; sort: string };
  const demands: Demand[] = [];

  // Upcoming one-off expenses inside the horizon become sinking funds.
  for (const u of p.upcomingExpenses) {
    const months = monthsBetween(today, parseISODate(u.dueDate));
    if (months < 0 || months > cfg.upcomingHorizonMonths) continue;
    demands.push({ rank: 0, sort: u.dueDate, item: { id: `upcoming:${u.id}`, kind: "upcoming", name: u.name, priority: "n/a", deadline: u.dueDate, target: u.amount, current: 0, required: round2(u.amount / Math.max(1, months)), allocated: 0, status: "on_track", projectedDate: null, monthsLate: null, alternatives: [] } });
  }

  // Emergency reserve: rebuild over emergencyBuildMonths, but never take more than its capped share of the pool.
  if (emergency.shortfall > 0.005) {
    const critical = emergency.coverageMonths !== null && emergency.coverageMonths < cfg.emergencyCriticalCoverageMonths;
    const share = critical ? cfg.emergencyCriticalShare : cfg.emergencyMaxSharePct;
    const wanted = emergency.shortfall / cfg.emergencyBuildMonths;
    const demand = Math.min(wanted, pool * share);
    demands.push({ rank: 1, sort: "", item: { id: "emergency", kind: "emergency", name: "Emergency reserve", priority: "n/a", deadline: null, target: emergency.target, current: emergency.current, required: round2(demand), allocated: 0, status: "on_track", projectedDate: null, monthsLate: null, alternatives: [], note: critical ? `Coverage is below ${cfg.emergencyCriticalCoverageMonths} month, so the reserve gets priority (up to ${Math.round(share * 100)}% of the pool).` : `Reserve receives up to ${Math.round(share * 100)}% of the pool until the target is met.` } });
  }

  for (const g of p.goals) {
    const req = goalRequirement(g, today, cfg.catchUpMonths);
    demands.push({ rank: PRIORITY_RANK[g.priority], sort: g.deadline, item: { id: g.id, kind: "goal", name: g.name, priority: g.priority, deadline: g.deadline, target: g.targetAmount, current: g.currentAmount, required: req.requiredMonthly, allocated: 0, status: req.achieved ? "achieved" : req.overdue ? "overdue" : "on_track", projectedDate: null, monthsLate: null, plannedContribution: g.monthlyContribution, alternatives: [] } });
  }

  demands.sort((a, b) => a.rank - b.rank || a.sort.localeCompare(b.sort));
  let left = Math.max(0, pool);
  for (const d of demands) {
    const it = d.item;
    it.allocated = round2(Math.min(it.required, left));
    left -= it.allocated;
  }
  for (const d of demands) finishItem(d.item, p, today, cfg);

  const items = demands.map((d) => d.item);
  const goalsRequired = sum(items.filter((i) => i.kind !== "emergency").map((i) => i.required));
  const emergencyRequired = sum(items.filter((i) => i.kind === "emergency").map((i) => i.required));
  const totalAllocated = sum(items.map((i) => i.allocated));
  const plannedContributionsTotal = sum(items.map((i) => i.plannedContribution ?? 0));
  return {
    pool: round2(pool), items, goalsRequired: round2(goalsRequired), emergencyRequired: round2(emergencyRequired),
    totalAllocated: round2(totalAllocated), unallocated: round2(Math.max(0, pool - totalAllocated)),
    shortfall: round2(Math.max(0, goalsRequired + emergencyRequired - totalAllocated)),
    plannedContributionsTotal: round2(plannedContributionsTotal), plannedExceedsPool: plannedContributionsTotal > pool + 0.5,
  };
}

function finishItem(it: PlanItem, p: FinancialProfile, today: Date, cfg: PlanningConfig) {
  if (it.kind === "emergency") {
    const remaining = it.target - it.current;
    if (it.allocated <= 0) { it.status = "unfunded"; return; }
    const months = Math.ceil(remaining / it.allocated);
    it.projectedDate = toISODate(addMonths(today, months));
    it.status = it.allocated + 0.5 >= it.required ? "on_track" : "delayed";
    return;
  }
  if (it.status === "achieved") return;
  const goal: Goal | undefined = p.goals.find((g) => g.id === it.id);
  const fundedOnTime = it.allocated + 0.5 >= it.required;
  if (it.kind === "upcoming") { it.status = fundedOnTime ? "on_track" : it.allocated > 0 ? "delayed" : "unfunded"; return; }
  if (!goal) return;
  const done = it.allocated > 0 ? projectCompletion(goal, it.allocated, today) : null;
  it.projectedDate = done?.date ?? null;
  if (it.status === "overdue") { /* stays overdue; projection shows catch-up date */ }
  else if (fundedOnTime) it.status = "on_track";
  else it.status = it.allocated > 0 ? "delayed" : "unfunded";
  if (done && it.deadline) it.monthsLate = Math.max(0, monthsBetween(parseISODate(it.deadline), parseISODate(done.date)));
  if (it.status === "on_track") return;
  // Alternatives are offered, never applied silently.
  if (done) it.alternatives.push({ type: "extend_deadline", newDeadline: done.date, label: `Move the deadline to ${done.date}` });
  if (it.allocated > 0 && it.status !== "overdue") it.alternatives.push({ type: "reduce_target", newTarget: Math.round(reachableTarget(goal, it.allocated, today)), label: `Reduce the target to about ₹${Math.round(reachableTarget(goal, it.allocated, today)).toLocaleString("en-IN")}` });
  const extra = round2(it.required - it.allocated);
  if (extra > 0) it.alternatives.push({ type: "increase_contribution", extraMonthly: extra, label: `Find ₹${Math.round(extra).toLocaleString("en-IN")} more per month` });
}
