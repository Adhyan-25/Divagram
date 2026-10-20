import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { MemoryProfileRepository, SeedLocationRepository } from "../src/repositories/memory";
import { computeFinancialState } from "../src/engines/scenario-simulator/state";
import { TODAY } from "./helpers";
import { buildFixtureProfile } from "./fixture";

let app: ReturnType<typeof createApp>;
const mk = () => createApp({ repos: { kind: "memory", profiles: new MemoryProfileRepository(), locations: new SeedLocationRepository() }, now: () => TODAY });
/** Engine/API tests use the stable fixture profile; the demo endpoint has its own tests below. */
const demo = async () => (await request(app).post("/api/profiles").send(buildFixtureProfile(TODAY)).expect(201)).body.profile as { id: string; name: string };
beforeEach(() => { app = mk(); });

describe("profiles", () => {
  it("reports health and the active store", async () => { const r = await request(app).get("/api/health").expect(200); expect(r.body.store).toBe("memory"); });
  it("creates the demo profile and returns server-calculated state", async () => {
    const r = await request(app).post("/api/profiles/demo").expect(201);
    // Ananya: ₹20,000 take-home, ₹2,000 of her own essentials while living with her parents.
    expect(r.body.state.budget.availableAfterCommitments).toBe(18000);
    expect(r.body.profile.id).toBeTruthy();
    expect(r.body.profile.plannedMove.hubId).toBe("delhi-dwarka");
  });
  it("retrieves, updates and recalculates", async () => {
    const p = await demo();
    const got = (await request(app).get(`/api/profiles/${p.id}`).expect(200)).body;
    const next = { ...got.profile, income: { ...got.profile.income, takeHome: 70000 } };
    const put = await request(app).put(`/api/profiles/${p.id}`).send(next).expect(200);
    expect(put.body.state.budget.availableAfterCommitments).toBe(32300);
  });
  it("never trusts client-calculated values: extra fields are ignored", async () => {
    const p = await demo();
    const got = (await request(app).get(`/api/profiles/${p.id}`)).body.profile;
    const r = await request(app).put(`/api/profiles/${p.id}`).send({ ...got, budget: { availableAfterCommitments: 999999 } }).expect(200);
    expect(r.body.state.budget.availableAfterCommitments).toBe(22300);
  });
  it("returns structured validation errors", async () => {
    const r = await request(app).post("/api/profiles").send({ name: "" }).expect(400);
    expect(r.body.error.code).toBe("validation_error");
    expect(Array.isArray(r.body.error.details)).toBe(true);
  });
  it("returns 404 for an unknown profile and deletes with 204", async () => {
    await request(app).get("/api/profiles/nope").expect(404);
    const p = await demo();
    await request(app).delete(`/api/profiles/${p.id}`).expect(204);
    await request(app).get(`/api/profiles/${p.id}`).expect(404);
  });
});

describe("budget, overview, spending plan", () => {
  it("overview matches the engine and has a ledger that sums to income", async () => {
    const p = await demo();
    const r = await request(app).get(`/api/profiles/${p.id}/overview`).expect(200);
    const direct = computeFinancialState(r.body.profile, TODAY);
    expect(r.body.state.budget).toEqual(direct.budget);
    const total = r.body.overview.cashFlow.reduce((a: number, x: { amount: number }) => a + x.amount, 0);
    expect(total).toBe(r.body.state.budget.totalIncome);
    expect(r.body.overview.actions.length).toBeGreaterThan(0);
  });
  it("persists a spending plan and keeps the allocation equal to the discretionary budget", async () => {
    const p = await demo();
    const prefs = { weights: { eatingOut: 5, entertainment: 1, clothing: 1, personalCare: 1, shopping: 1, hobbies: 1, other: 1 }, fixedTargets: { hobbies: 1000 }, historyInfluence: 0 };
    const r = await request(app).put(`/api/profiles/${p.id}/spending-plan`).send(prefs).expect(200);
    expect(r.body.allocation.allocated).toBe(r.body.savingsPlan.discretionaryBudget);
    const again = await request(app).get(`/api/profiles/${p.id}/spending-plan`).expect(200);
    expect(again.body.prefs.fixedTargets.hobbies).toBe(1000);
  });
  it("calculates budget and emergency fund endpoints", async () => {
    const p = await demo();
    expect((await request(app).get(`/api/profiles/${p.id}/budget`).expect(200)).body.budget.status).toBe("ok");
    expect((await request(app).get(`/api/profiles/${p.id}/emergency-fund`).expect(200)).body.months).toBe(4);
  });
});

describe("goals", () => {
  it("creates, updates and deletes a goal and returns the shared plan", async () => {
    const p = await demo();
    const created = await request(app).post(`/api/profiles/${p.id}/goals`).send({ name: "Trip", category: "travel", targetAmount: 50000, currentAmount: 0, deadline: "2027-12-01", priority: "low" }).expect(201);
    const id = created.body.goals.find((g: { name: string }) => g.name === "Trip").id;
    expect(created.body.plan.items.some((i: { id: string }) => i.id === id)).toBe(true);
    const upd = await request(app).put(`/api/profiles/${p.id}/goals/${id}`).send({ name: "Trip", category: "travel", targetAmount: 60000, currentAmount: 0, deadline: "2027-12-01", priority: "low" }).expect(200);
    expect(upd.body.goals.find((g: { id: string }) => g.id === id).targetAmount).toBe(60000);
    await request(app).delete(`/api/profiles/${p.id}/goals/${id}`).expect(200);
  });
  it("rejects an invalid goal", async () => {
    const p = await demo();
    await request(app).post(`/api/profiles/${p.id}/goals`).send({ name: "x", category: "other", targetAmount: 0, currentAmount: 0, deadline: "not-a-date", priority: "low" }).expect(400);
  });
});

describe("decisions", () => {
  it("analyses a purchase", async () => {
    const p = await demo();
    const r = await request(app).post(`/api/profiles/${p.id}/purchase/analyze`).send({ name: "Phone", price: 90000, importance: "medium", financing: { annualRatePct: 14, tenureMonths: 12, downPaymentPct: 10 } }).expect(200);
    expect(r.body.options.length).toBeGreaterThanOrEqual(3);
    expect(r.body.recommendation.headline).toBeTruthy();
  });
  it("computes EMI at zero interest and rejects an invalid tenure", async () => {
    const r = await request(app).post("/api/debt/emi").send({ principal: 120000, annualRatePct: 0, tenureMonths: 12 }).expect(200);
    expect(r.body.loan.emi).toBe(10000);
    await request(app).post("/api/debt/emi").send({ principal: 1000, annualRatePct: 10, tenureMonths: 0 }).expect(400);
  });
  it("compares payoff strategies for the profile's debts", async () => {
    const p = await demo();
    const r = await request(app).post(`/api/profiles/${p.id}/debt/analyze`).send({ extraMonthly: 2000 }).expect(200);
    expect(r.body.avalanche.totalInterest).toBeLessThanOrEqual(r.body.snowball.totalInterest);
  });
  it("compares job offers and refuses to invent take-home", async () => {
    const p = await demo();
    const r = await request(app).post(`/api/profiles/${p.id}/job-offers/compare`).send({ offers: [{ id: "a", name: "A", ctcAnnual: 1500000 }, { id: "b", name: "B", takeHomeMonthlyFixed: 75000 }] }).expect(200);
    expect(r.body.offers[0].status).toBe("needs_input");
    expect(r.body.offers[1].status).toBe("complete");
  });
});

describe("scenarios", () => {
  it("runs a scenario without changing the saved profile", async () => {
    const p = await demo();
    const before = (await request(app).get(`/api/profiles/${p.id}`)).body.profile;
    const r = await request(app).post(`/api/profiles/${p.id}/scenarios/run`).send({ overrides: { essentials: { housing: 30000 }, oneTimeCost: 80000 } }).expect(200);
    expect(r.body.diff.remainingAfterSavings).toBeLessThan(0);
    const after = (await request(app).get(`/api/profiles/${p.id}`)).body.profile;
    expect(after).toEqual(before);
  });
});

describe("locations and relocation", () => {
  it("lists and filters locations and exposes evidence summaries", async () => {
    const all = await request(app).get("/api/locations").expect(200);
    expect(all.body.count).toBeGreaterThanOrEqual(75);
    const pune = await request(app).get("/api/locations?city=Pune").expect(200);
    expect(pune.body.locations.every((l: { city: string }) => l.city === "Pune")).toBe(true);
    expect(pune.body.locations[0].safety.rating).toBeTruthy();
  });
  it("returns meta and a single location", async () => {
    expect((await request(app).get("/api/locations/meta").expect(200)).body.cities.length).toBe(6);
    await request(app).get("/api/locations/gurugram-sector-56").expect(200);
    await request(app).get("/api/locations/nowhere").expect(404);
  });
  it("evaluates affordability, ranks, and evaluates a selection", async () => {
    const p = await demo();
    const body = { hubId: "gurugram-cyber-city", newTakeHome: 68000, accommodationTypes: ["1bhk"], constraints: { maxCommuteMinutes: 40 } };
    expect((await request(app).post(`/api/profiles/${p.id}/relocation/affordability`).send(body).expect(200)).body.maxAffordableLivingCost).toBe(40000);
    const rank = await request(app).post(`/api/profiles/${p.id}/relocation/rank`).send(body).expect(200);
    expect(rank.body.ranked.length).toBeGreaterThan(0);
    const first = rank.body.ranked[0];
    const ev = await request(app).post(`/api/profiles/${p.id}/relocation/evaluate`).send({ request: body, locationId: first.locationId, accommodationType: first.accommodationType }).expect(200);
    expect(ev.body.scenario.scenario.budget.essentialsByCategory.housing).toBeGreaterThan(0);
    expect(ev.body.candidate.safety.label).toBeTruthy();
  });
  it("compares living near a Dwarka office with Palam for the demo profile", async () => {
    const p = (await request(app).post("/api/profiles/demo").expect(201)).body.profile as { id: string; plannedMove: { hubId: string; newTakeHome: number; preferredTransport: string[] } };
    const body = { hubId: p.plannedMove.hubId, newTakeHome: p.plannedMove.newTakeHome, accommodationTypes: ["1bhk"], preferredTransport: p.plannedMove.preferredTransport };
    const rank = (await request(app).post(`/api/profiles/${p.id}/relocation/rank`).send(body).expect(200)).body;
    const near = rank.ranked.find((r: { locationId: string }) => r.locationId === "delhi-dwarka");
    const palam = rank.ranked.find((r: { locationId: string }) => r.locationId === "delhi-palam");
    expect(near.costs.totalMid).toBeGreaterThan(palam.costs.totalMid);            // Palam is cheaper to live in...
    expect(palam.commute.hoursPerMonth).toBeGreaterThan(near.commute.hoursPerMonth); // ...but costs time on the road
    expect(palam.costs.selectedMode).toBe("public_transit");
    const ev = (await request(app).post(`/api/profiles/${p.id}/relocation/evaluate`).send({ request: body, locationId: "delhi-palam", accommodationType: "1bhk" }).expect(200)).body;
    expect(ev.candidate.safety.label).toBe("OK");
    expect(near.safety.label).toBe("Safe");
    expect(ev.candidate.commute.note).toContain("Magenta Line");
  });
  it("returns 422 for an unknown hub", async () => {
    const p = await demo();
    const r = await request(app).post(`/api/profiles/${p.id}/relocation/rank`).send({ hubId: "mars" }).expect(422);
    expect(r.body.error.code).toBe("unknown_hub");
  });
});

describe("investment planning", () => {
  it("projects a hypothetical future value and includes the disclosure", async () => {
    const r = await request(app).post("/api/investment/project").send({ monthlyContribution: 1000, annualReturnPct: 12, months: 12 }).expect(200);
    expect(r.body.finalValue).toBeCloseTo(12682.5, 1);
    expect(r.body.disclosure).toContain("not a guarantee");
  });
  it("plans a goal with risk band and projections", async () => {
    const p = await demo();
    const r = await request(app).post(`/api/profiles/${p.id}/investment/plan`).send({ goalId: "home" }).expect(200);
    expect(r.body.projections.length).toBe(4);
    expect(r.body.risk.limiters.length).toBeGreaterThan(0);
    expect(r.body.risk.maxBand).toBeTruthy();
  });
  it("rejects invalid projection inputs", async () => {
    await request(app).post("/api/investment/project").send({ monthlyContribution: -5, annualReturnPct: 5, months: 12 }).expect(400);
  });
});
