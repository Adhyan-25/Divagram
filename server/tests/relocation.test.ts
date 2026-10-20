import { describe, it, expect } from "vitest";
import { rankRelocation, computeAffordability, evaluateSelection, buildCandidate } from "../src/engines/relocation/engine";
import { summariseEvidence, effectiveVerification } from "../src/engines/relocation/evidence";
import type { Location } from "../src/engines/relocation/types";
import { demo, simple, LOCATIONS, HUBS, TODAY } from "./helpers";

const HUB = "gurugram-cyber-city";
const loc = (id: string) => LOCATIONS.find((l) => l.id === id)!;

describe("seed data", () => {
  it("covers the major corporate cities with plenty of neighbourhoods each", () => {
    for (const [city, min] of [["Delhi", 15], ["Gurugram", 10], ["Noida", 8], ["Bengaluru", 15], ["Pune", 6], ["Hyderabad", 6]] as const) {
      expect(LOCATIONS.filter((l) => l.city === city).length).toBeGreaterThanOrEqual(min);
    }
  });
  it("gives every neighbourhood a safety rating with reasons", () => {
    for (const l of LOCATIONS) { expect(["safe", "ok", "not_so_safe"]).toContain(l.safety?.rating); expect(l.safety!.reasons.length).toBeGreaterThan(0); }
  });
  it("connects every office hub to several neighbourhoods people can commute from", () => {
    for (const h of HUBS) expect(LOCATIONS.filter((l) => l.commute[h.id]).length).toBeGreaterThanOrEqual(5);
  });
  it("lets people live in one NCR city and work in another", () => {
    expect(loc("delhi-dwarka").commute["gurugram-cyber-city"]).toBeTruthy();
    expect(loc("delhi-mayur-vihar-phase-1").commute["noida-sector-62"]).toBeTruthy();
  });
  it("uses commute-specific travel costs for the Dwarka office", () => {
    const palam = LOCATIONS.find((l) => l.id === "delhi-palam")!, dwarka = LOCATIONS.find((l) => l.id === "delhi-dwarka")!;
    expect(palam.commute["delhi-dwarka"].transport?.public_transit).toBeTruthy();
    expect(palam.commute["delhi-dwarka"].note).toContain("Janakpuri West");
    expect(dwarka.commute["delhi-dwarka"].minutes.max).toBeLessThanOrEqual(20);
  });
});

describe("affordability", () => {
  it("computes the maximum affordable living cost from continuing obligations only", () => {
    const a = computeAffordability(demo(), { newTakeHome: 68000 });
    // kept essentials 1500+800+0+1200 = 3500; family 10000; debt 4500; income 73000; savings 15000
    expect(a.continuing.total).toBe(18000);
    expect(a.maxAffordableLivingCost).toBe(40000);
    expect(a.status).toBe("ok");
  });
  it("reports when commitments leave no room for the savings target", () => {
    expect(computeAffordability(simple({ monthlySavingsTarget: 60000 }), {}).status).toBe("no_room_for_target");
    expect(computeAffordability(simple({ familySupport: 90000 }), {}).status).toBe("commitments_exceed_income");
  });
});

describe("candidates, constraints and ranking", () => {
  const req = { hubId: HUB, newTakeHome: 68000 };
  it("rejects candidates that break a hard constraint before ranking", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, constraints: { maxRent: 20000, maxCommuteMinutes: 20, minMonthlySavings: 15000 }, accommodationTypes: ["1bhk"] }, TODAY);
    expect(r.rejected.length).toBeGreaterThan(0);
    for (const c of r.ranked) {
      expect(c.accommodationType).toBe("1bhk");
      expect((c.costs.rent.min + c.costs.rent.max) / 2).toBeLessThanOrEqual(20000);
      expect((c.commute.minutes.min + c.commute.minutes.max) / 2).toBeLessThanOrEqual(20);
      expect(c.monthly.surplusMid).toBeGreaterThanOrEqual(15000);
    }
  });
  it("a cheap place cannot compensate for violating a constraint", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, constraints: { maxCommuteMinutes: 5 } }, TODAY);
    expect(r.ranked.length).toBe(0);
    expect(r.rejected.every((x) => x.reasons.some((m) => m.includes("commute")))).toBe(true);
  });
  it("only ranks locations in the hub's region and returns ranks in score order", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, req, TODAY);
    expect(r.ranked.every((c) => ["Gurugram", "Delhi", "Noida", "Ghaziabad"].includes(c.city))).toBe(true);
    expect(r.ranked.some((c) => c.city === "Delhi")).toBe(true);
    for (let i = 1; i < r.ranked.length; i++) expect(r.ranked[i - 1].score).toBeGreaterThanOrEqual(r.ranked[i].score);
    expect(r.ranked[0].rank).toBe(1);
  });
  it("represents costs as ranges and keeps refundable deposit apart from non-refundable costs", () => {
    const c = rankRelocation(demo(), LOCATIONS, HUBS, req, TODAY).ranked[0];
    expect(c.costs.total.max).toBeGreaterThan(c.costs.total.min);
    expect(c.upfront.refundableDeposit).toBeGreaterThan(0);
    expect(c.upfront.nonRefundable + c.upfront.refundableDeposit).toBeCloseTo(c.upfront.total, 2);
  });
  it("labels an unaffordable option honestly", () => {
    const poor = demo({ monthlySavingsTarget: 20000 });
    const c = buildCandidate(poor, loc("gurugram-dlf-phase-3"), "2bhk", { hubId: HUB }, computeAffordability(poor, {}), TODAY)!;
    expect(c.affordability).toBe("unaffordable");
  });
  it("skips criteria with no data and renormalises instead of scoring them", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, preferredFeatures: ["lift"] }, TODAY);
    const acc = r.ranked[0].breakdown.find((b) => b.criterion === "accommodation")!;
    expect(acc.score).toBeNull();
    expect(r.ranked[0].dataCoverage).toBeLessThan(1);
  });
  it("excludes areas missing a required amenity", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, constraints: { requiredAmenities: ["swimming_pool"] } }, TODAY);
    expect(r.ranked.length).toBe(0);
    expect(r.rejected[0].reasons[0]).toContain("swimming_pool");
  });
  it("can exclude not-so-safe areas and ranks safer areas higher when weighted", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, constraints: { avoidNotSoSafe: true } }, TODAY);
    expect(r.ranked.every((c) => c.safety?.rating !== "not_so_safe")).toBe(true);
    expect(r.rejected.some((x) => x.reasons.some((m) => m.includes("not so safe")))).toBe(true);
    const only = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, weights: { cost: 0, savings: 0, commute: 0, safety: 5, transport: 0, weather: 0, accommodation: 0, amenities: 0 } }, TODAY);
    expect(only.ranked[0].safety?.rating).toBe("safe");
  });
  it("applies weather preferences from the illustrative climate bands", () => {
    const r = rankRelocation(demo(), LOCATIONS, HUBS, { ...req, weather: { maxSummerTempC: 30 } }, TODAY);
    expect(r.ranked[0].breakdown.find((b) => b.criterion === "weather")!.score).toBeLessThan(1);
  });
  it("throws for an unknown hub", () => { expect(() => rankRelocation(demo(), LOCATIONS, HUBS, { hubId: "nope" }, TODAY)).toThrow(); });
});

describe("relocation scenarios", () => {
  const req = { hubId: HUB, newTakeHome: 68000 };
  it("replaces only housing, utilities, groceries and transport (no double counting)", () => {
    const p = demo();
    const ev = evaluateSelection(p, loc("gurugram-sector-56"), HUBS, "1bhk", req, TODAY);
    const s = ev.scenario.scenario.budget.essentialsByCategory;
    expect(s.insurance).toBe(p.essentials.insurance);
    expect(s.healthcare).toBe(p.essentials.healthcare);
    expect(s.other).toBe(p.essentials.other);
    expect(s.housing).not.toBe(p.essentials.housing);
  });
  it("recalculates surplus, goals and upfront cash when the selection changes", () => {
    const cheap = evaluateSelection(demo(), loc("gurugram-sohna-road-sector-48-49"), HUBS, "1bhk", req, TODAY);
    const dear = evaluateSelection(demo(), loc("gurugram-dlf-phase-3"), HUBS, "2bhk", req, TODAY);
    expect(dear.scenario.scenario.budget.remainingAfterSavings).toBeLessThan(cheap.scenario.scenario.budget.remainingAfterSavings);
    expect(dear.candidate.upfront.total).toBeGreaterThan(cheap.candidate.upfront.total);
    expect(dear.scenario.diff.goals.length).toBeGreaterThan(0);
  });
  it("shows an infeasible option as a savings shortfall instead of hiding it", () => {
    const ev = evaluateSelection(demo(), loc("gurugram-dlf-phase-3"), HUBS, "2bhk", { hubId: HUB }, TODAY);
    expect(ev.scenario.scenario.budget.status).not.toBe("ok");
  });
  it("does not change the saved profile", () => {
    const p = demo(); const before = JSON.stringify(p);
    evaluateSelection(p, loc("gurugram-sector-56"), HUBS, "1bhk", req, TODAY);
    expect(JSON.stringify(p)).toBe(before);
  });
  it("fails clearly when there is no data for the chosen combination", () => {
    expect(() => evaluateSelection(demo(), loc("gurugram-sector-56"), HUBS, "1bhk", { hubId: "bengaluru-electronic-city" }, TODAY)).toThrow();
  });
});

describe("evidence handling", () => {
  const base = loc("gurugram-sector-56");
  const withEvidence = (ev: Location["evidence"]): Location => ({ ...base, evidence: ev });
  const rec = (over: Partial<Location["evidence"][0]>) => ({ id: "x", category: "official_public_information" as const, verification: "verified" as const, summary: "s", source: "src", coverage: "c", observedOn: "2026-06-01", limitations: "l", ...over });
  it("no evidence records means no_evidence", () => {
    expect(summariseEvidence(base, TODAY).status).toBe("no_evidence");
  });
  it("verified evidence across categories is documented; a single category is limited", () => {
    expect(summariseEvidence(withEvidence([rec({}), rec({ id: "y", category: "transport_availability" })]), TODAY).status).toBe("documented");
    expect(summariseEvidence(withEvidence([rec({})]), TODAY).status).toBe("limited");
  });
  it("treats old verified records as outdated", () => {
    expect(effectiveVerification(rec({ observedOn: "2022-01-01" }), TODAY)).toBe("outdated");
    expect(summariseEvidence(withEvidence([rec({ observedOn: "2022-01-01" })]), TODAY).status).toBe("no_evidence");
  });
  it("shows safety as a simple label with reasons on every candidate", () => {
    const c = rankRelocation(demo(), LOCATIONS, HUBS, { hubId: HUB }, TODAY).ranked[0];
    expect(["Safe", "OK", "Not so safe"]).toContain(c.safety?.label);
    expect(c.safety!.reasons.length).toBeGreaterThan(0);
  });
});
