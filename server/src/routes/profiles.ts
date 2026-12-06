import type { Router } from "express";
import type { RouteContext } from "./context.js";
import { HttpError, asyncHandler, parseBody } from "../middleware/http.js";
import type { ProfileInput } from "../repositories/types.js";
import { buildDemoProfile } from "../domain/demo.js";
import * as S from "../validators/schemas.js";

/** Profiles: list, create, the demo, read, update, delete. */
export function profileRoutes(r: Router, { repos, today, load, withState }: RouteContext) {
  // ---------- profiles ----------
  r.get("/profiles", asyncHandler(async (_q, res) => { res.json({ profiles: (await repos.profiles.list()).map((p) => ({ id: p.id, name: p.name, updatedAt: p.updatedAt })) }); }));
  r.post("/profiles", asyncHandler(async (q, res) => { const data = parseBody(S.profileInputSchema, q) as unknown as ProfileInput; res.status(201).json(withState(await repos.profiles.create(data))); }));
  r.post("/profiles/demo", asyncHandler(async (_q, res) => { res.status(201).json(withState(await repos.profiles.create(S.profileInputSchema.parse(buildDemoProfile(today())) as unknown as ProfileInput))); }));
  r.get("/profiles/:id", asyncHandler(async (q, res) => res.json(withState(await load(q.params.id)))));
  r.put("/profiles/:id", asyncHandler(async (q, res) => {
    await load(q.params.id);
    const data = parseBody(S.profileInputSchema, q) as unknown as ProfileInput;
    const out = await repos.profiles.update(q.params.id, data);
    res.json(withState(out!));
  }));
  r.delete("/profiles/:id", asyncHandler(async (q, res) => { if (!(await repos.profiles.delete(q.params.id))) throw new HttpError(404, "profile_not_found", "That profile does not exist."); res.status(204).end(); }));
}
