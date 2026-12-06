import type { Router } from "express";
import type { RouteContext } from "./context.js";
import { HttpError, asyncHandler, parseBody } from "../middleware/http.js";
import { computeAffordability, evaluateSelection, rankRelocation, type RelocationRequest } from "../engines/relocation/engine.js";
import { summariseEvidence } from "../engines/relocation/evidence.js";
import { ACCOMMODATION_LABELS, TRANSPORT_LABELS } from "../engines/relocation/types.js";
import * as S from "../validators/schemas.js";

/** Locations and the relocation planner. */
export function relocationRoutes(r: Router, { repos, today, load }: RouteContext) {
  // ---------- locations & relocation ----------
  r.get("/locations/meta", asyncHandler(async (_q, res) => {
    const [hubs, locs] = await Promise.all([repos.locations.hubs(), repos.locations.list()]);
    // Only cities with office hubs are offered; people can live anywhere in the hub's region.
    const cities = [...new Set(hubs.map((h) => h.city))];
    res.json({
      disclaimer: repos.locations.disclaimer(), cities: cities.map((c) => ({ city: c, hubs: hubs.filter((h) => h.city === c) })),
      accommodationTypes: Object.entries(ACCOMMODATION_LABELS).map(([id, label]) => ({ id, label })),
      transportModes: Object.entries(TRANSPORT_LABELS).map(([id, label]) => ({ id, label })),
      amenities: [...new Set(locs.flatMap((l) => l.amenities))].sort(),
    });
  }));
  r.get("/locations", asyncHandler(async (q, res) => {
    const city = typeof q.query.city === "string" ? q.query.city : undefined;
    const term = typeof q.query.q === "string" ? q.query.q.toLowerCase() : undefined;
    const status = typeof q.query.dataStatus === "string" ? q.query.dataStatus : undefined;
    const t = today();
    const list = (await repos.locations.list()).filter((l) => (!city || l.city.toLowerCase() === city.toLowerCase()) && (!term || l.name.toLowerCase().includes(term)) && (!status || l.dataStatus === status));
    res.json({ count: list.length, disclaimer: repos.locations.disclaimer(), locations: list.map((l) => ({ ...l, evidenceSummary: summariseEvidence(l, t) })) });
  }));
  r.get("/locations/:id", asyncHandler(async (q, res) => {
    const l = await repos.locations.get(q.params.id); if (!l) throw new HttpError(404, "location_not_found", "That location does not exist.");
    res.json({ location: l, evidenceSummary: summariseEvidence(l, today()), disclaimer: repos.locations.disclaimer() });
  }));
  r.post("/profiles/:id/relocation/affordability", asyncHandler(async (q, res) => { const p = await load(q.params.id); res.json(computeAffordability(p, parseBody(S.relocationRequestSchema, q))); }));
  r.post("/profiles/:id/relocation/rank", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const req = parseBody(S.relocationRequestSchema, q) as RelocationRequest;
    res.json(rankRelocation(p, await repos.locations.list(), await repos.locations.hubs(), req, today()));
  }));
  r.post("/profiles/:id/relocation/evaluate", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const b = parseBody(S.relocationEvaluateSchema, q);
    const loc = await repos.locations.get(b.locationId); if (!loc) throw new HttpError(404, "location_not_found", "That location does not exist.");
    const ev = evaluateSelection(p, loc, await repos.locations.hubs(), b.accommodationType, b.request as RelocationRequest, today());
    res.json({ ...ev, evidence: summariseEvidence(loc, today()), climate: loc.climate });
  }));
}
