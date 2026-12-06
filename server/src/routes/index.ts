import { Router } from "express";
import { createContext, type Deps } from "./context.js";
import { profileRoutes } from "./profiles.js";
import { planningRoutes } from "./planning.js";
import { decisionRoutes } from "./decisions.js";
import { relocationRoutes } from "./relocation.js";
import { investmentRoutes } from "./investment.js";

export type { Deps } from "./context.js";

/** All API routes, mounted under /api. Each area lives in its own module. */
export function createRouter(deps: Deps) {
  const r = Router();
  const ctx = createContext(deps);
  r.get("/health", (_q, res) => res.json({ status: "ok", store: ctx.repos.kind, date: ctx.today().toISOString().slice(0, 10) }));
  for (const register of [profileRoutes, planningRoutes, decisionRoutes, relocationRoutes, investmentRoutes]) register(r, ctx);
  return r;
}
