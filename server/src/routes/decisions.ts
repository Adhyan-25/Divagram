import type { Router } from "express";
import type { RouteContext } from "./context";
import { asyncHandler, parseBody } from "../middleware/http";
import { runScenario } from "../engines/scenario-simulator/run";
import { analysePurchase } from "../engines/financial-decision/purchase";
import { compareOffers } from "../engines/financial-decision/job-offers";
import { amortise, compareTenures, prepaymentEffect } from "../engines/financial-decision/emi";
import { comparePayoffStrategies } from "../engines/financial-decision/debt-payoff";
import * as S from "../validators/schemas";

/** Purchase advisor, job offers, loans and repayment, what-if scenarios. */
export function decisionRoutes(r: Router, { today, load }: RouteContext) {
  // ---------- decisions ----------
  r.post("/profiles/:id/purchase/analyze", asyncHandler(async (q, res) => { const p = await load(q.params.id); res.json(analysePurchase(p, parseBody(S.purchaseSchema, q), today())); }));
  r.post("/profiles/:id/job-offers/compare", asyncHandler(async (q, res) => { const p = await load(q.params.id); const b = parseBody(S.offersSchema, q); res.json(compareOffers(p, b.offers, b.weights, today())); }));
  r.post("/debt/emi", asyncHandler(async (q, res) => {
    const b = parseBody(S.emiSchema, q);
    const loan = amortise(b.principal, b.annualRatePct, b.tenureMonths, b.extraMonthly);
    res.json({
      loan: { ...loan, schedule: undefined }, yearly: yearlySchedule(loan.schedule),
      tenures: compareTenures(b.principal, b.annualRatePct, b.compareTenures ?? [Math.max(12, Math.round(b.tenureMonths / 2)), b.tenureMonths, b.tenureMonths * 2].filter((t) => t <= 600)),
      prepayment: b.extraMonthly > 0 ? prepaymentEffect(b.principal, b.annualRatePct, b.tenureMonths, b.extraMonthly) : null,
    });
  }));
  r.post("/profiles/:id/debt/analyze", asyncHandler(async (q, res) => {
    const p = await load(q.params.id); const b = parseBody(S.debtAnalysisSchema, q);
    res.json(comparePayoffStrategies(b.debts ?? p.debts, b.extraMonthly));
  }));

  // ---------- scenarios ----------
  r.post("/profiles/:id/scenarios/run", asyncHandler(async (q, res) => { const p = await load(q.params.id); res.json(runScenario(p, parseBody(S.scenarioSchema, q).overrides, today())); }));
}

function yearlySchedule(rows: { month: number; interest: number; principal: number; balance: number }[]) {
  const out: { year: number; interest: number; principal: number; balance: number }[] = [];
  for (const row of rows) {
    const y = Math.ceil(row.month / 12); let e = out[y - 1];
    if (!e) { e = { year: y, interest: 0, principal: 0, balance: 0 }; out[y - 1] = e; }
    e.interest = Math.round((e.interest + row.interest) * 100) / 100; e.principal = Math.round((e.principal + row.principal) * 100) / 100; e.balance = row.balance;
  }
  return out;
}
