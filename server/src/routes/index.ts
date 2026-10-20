import { Router } from "express";
import { createContext, type Deps } from "./context";
import { profileRoutes } from "./profiles";
import { planningRoutes } from "./planning";
import { decisionRoutes } from "./decisions";
import { relocationRoutes } from "./relocation";
import { investmentRoutes } from "./investment";

export type { Deps } from "./context";

/** All API routes, mounted under /api. Each area lives in its own module. */
export function createRouter(deps: Deps) {
  const r = Router();
  const ctx = createContext(deps);
  r.get("/health", (_q, res) => res.json({ status: "ok", store: ctx.repos.kind, date: ctx.today().toISOString().slice(0, 10) }));
  for (const register of [profileRoutes, planningRoutes, decisionRoutes, relocationRoutes, investmentRoutes]) register(r, ctx);
  return r;
}
