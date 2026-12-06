import type { Router } from "express";
import type { RouteContext } from "./context.js";
import { randomUUID } from "node:crypto";
import { HttpError, asyncHandler, parseBody } from "../middleware/http.js";
import type { FinancialProfile, Goal } from "../domain/types.js";
import { computeFinancialState } from "../engines/scenario-simulator/state.js";
import { allocateDiscretionary } from "../engines/adaptive-planning/spending.js";
import { buildOverview } from "../services/overview.js";
import * as S from "../validators/schemas.js";

/** Overview, budget, emergency fund, spending plan and goals. */
export function planningRoutes(r: Router, { today, load, save, withState }: RouteContext) {
  // ---------- overview, budget, emergency fund ----------
  r.get("/profiles/:id/overview", asyncHandler(async (q, res) => { const { profile, state } = withState(await load(q.params.id)); res.json({ profile, state, overview: buildOverview(profile, state) }); }));
  r.get("/profiles/:id/budget", asyncHandler(async (q, res) => { const { state } = withState(await load(q.params.id)); res.json({ budget: state.budget, emergency: state.emergency, savingsPlan: state.savingsPlan }); }));
  r.get("/profiles/:id/emergency-fund", asyncHandler(async (q, res) => { const { state } = withState(await load(q.params.id)); res.json(state.emergency); }));

  // ---------- spending plan ----------
  r.get("/profiles/:id/spending-plan", asyncHandler(async (q, res) => { const { profile, state } = withState(await load(q.params.id)); res.json({ prefs: profile.spendingPlan, allocation: state.spending, savingsPlan: state.savingsPlan }); }));
  r.post("/profiles/:id/spending-plan/preview", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const prefs = parseBody(S.spendingPrefsSchema, q);
    res.json({ allocation: allocateDiscretionary(computeFinancialState(p, today()).savingsPlan.discretionaryBudget, prefs as FinancialProfile["spendingPlan"]) });
  }));
  r.put("/profiles/:id/spending-plan", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); p.spendingPlan = parseBody(S.spendingPrefsSchema, q) as FinancialProfile["spendingPlan"];
    const saved = await save(p); const { state } = withState(saved);
    res.json({ prefs: saved.spendingPlan, allocation: state.spending, savingsPlan: state.savingsPlan });
  }));

  // ---------- goals ----------
  const goalsPayload = (p: FinancialProfile) => { const { state } = withState(p); return { goals: p.goals, plan: state.goalPlan, emergency: state.emergency, budget: state.budget }; };
  r.get("/profiles/:id/goals", asyncHandler(async (q, res) => res.json(goalsPayload(await load(q.params.id)))));
  r.post("/profiles/:id/goals", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const g = parseBody(S.goalInputSchema, q); const goal = { ...g, id: g.id ?? randomUUID() } as Goal;
    S.goalSchema.parse(goal); p.goals.push(goal); res.status(201).json(goalsPayload(await save(p)));
  }));
  r.put("/profiles/:id/goals/:goalId", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const i = p.goals.findIndex((g) => g.id === q.params.goalId);
    if (i < 0) throw new HttpError(404, "goal_not_found", "That goal does not exist.");
    p.goals[i] = { ...(parseBody(S.goalInputSchema, q) as Goal), id: q.params.goalId }; res.json(goalsPayload(await save(p)));
  }));
  r.delete("/profiles/:id/goals/:goalId", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); if (!p.goals.some((g) => g.id === q.params.goalId)) throw new HttpError(404, "goal_not_found", "That goal does not exist.");
    p.goals = p.goals.filter((g) => g.id !== q.params.goalId); res.json(goalsPayload(await save(p)));
  }));
}
