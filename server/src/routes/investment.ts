import type { Router } from "express";
import type { RouteContext } from "./context.js";
import { HttpError, asyncHandler, parseBody } from "../middleware/http.js";
import { resolveConfig } from "../domain/config.js";
import { DomainError } from "../domain/errors.js";
import { computeFinancialState } from "../engines/scenario-simulator/state.js";
import { goalRequirement } from "../engines/investment-planning/goals.js";
import { PROJECTION_DISCLOSURE, projectInvestment } from "../engines/investment-planning/projection.js";
import { assessRisk } from "../engines/investment-planning/risk.js";
import { judgeOptions, pastPerformance, OPTIONS_DISCLOSURE } from "../engines/investment-planning/options.js";
import * as S from "../validators/schemas.js";

/** Investment projections, goal plans and generic investment options. */
export function investmentRoutes(r: Router, { today, load }: RouteContext) {
  // ---------- investment planning ----------
  r.post("/investment/project", asyncHandler(async (q, res) => { res.json({ ...projectInvestment(parseBody(S.projectionSchema, q)), disclosure: PROJECTION_DISCLOSURE }); }));
  r.post("/profiles/:id/investment/plan", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const b = parseBody(S.investmentPlanSchema, q);
    const goal = p.goals.find((g) => g.id === b.goalId); if (!goal) throw new HttpError(404, "goal_not_found", "That goal does not exist.");
    const t = today(); const state = computeFinancialState(p, t); const cfg = resolveConfig(p);
    const item = state.goalPlan.items.find((i) => i.id === goal.id)!;
    const req = goalRequirement(goal, t, cfg.catchUpMonths);
    const monthly = b.monthlyContribution ?? item.allocated;
    if (req.months < 1) throw new DomainError("deadline_passed", "This goal's deadline has passed, so a forward projection is not meaningful. Move the deadline first.");
    const projections = (b.returns ?? [0, 4, 7, 10]).map((rt) => { const pr = projectInvestment({ initial: goal.currentAmount, monthlyContribution: monthly, annualReturnPct: rt, months: req.months, inflationPct: goal.inflationPct }); return { ...pr, meetsTarget: pr.finalValue >= req.adjustedTarget - 1 }; });
    const ref = projections.find((x) => x.annualReturnPct === 7) ?? projections[0];
    const risk = assessRisk({
      horizonMonths: req.months, liquidityNeed: b.liquidityNeed, riskTolerance: p.riskTolerance, deadlineFlexible: goal.deadlineFlexible ?? false,
      goalIsEssential: goal.priority === "high" && !(goal.deadlineFlexible ?? false), emergencyCoverageMonths: state.emergency.coverageMonths, emergencyTargetMonths: state.emergency.months,
      incomeStability: p.incomeStability, dependants: p.dependants, debtToIncome: state.budget.debtToIncome, stressDropPct: b.stressDropPct, projectedValue: ref.finalValue, goalAmount: req.adjustedTarget,
    });
    // Where the money could sit: generic options judged against this goal, plus what each did in the past.
    const sipMonthly = monthly > 0 ? Math.max(500, Math.round(monthly / 500) * 500) : 5000;
    const options = { items: judgeOptions({ months: req.months, band: risk.maxBand }), past: pastPerformance({ lumpSum: 100000, monthly: sipMonthly }), disclosure: OPTIONS_DISCLOSURE };
    res.json({ goal, requirement: req, planItem: item, monthlyUsed: monthly, projections, risk, disclosure: PROJECTION_DISCLOSURE, referenceReturnPct: ref.annualReturnPct, options });
  }));
}
