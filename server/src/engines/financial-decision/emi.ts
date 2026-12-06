import { DomainError } from "../../domain/errors.js";
import { round2 } from "../../domain/money.js";

export interface AmortRow { month: number; payment: number; interest: number; principal: number; balance: number }
export interface LoanResult {
  principal: number; annualRatePct: number; tenureMonths: number;
  emi: number; totalPayable: number; totalInterest: number;
  schedule: AmortRow[];
}

function validateLoan(principal: number, annualRatePct: number, tenureMonths: number) {
  if (!Number.isFinite(principal) || principal < 0) throw new DomainError("invalid_principal", "Loan amount must be zero or more.");
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 200) throw new DomainError("invalid_rate", "Interest rate must be between 0% and 200%.");
  if (!Number.isInteger(tenureMonths) || tenureMonths < 1 || tenureMonths > 600) throw new DomainError("invalid_tenure", "Tenure must be a whole number of months between 1 and 600.");
}

/** EMI = P*r*(1+r)^n / ((1+r)^n - 1), r = annual rate / 12 / 100. At 0% interest EMI = P / n. */
export function calculateEmi(principal: number, annualRatePct: number, tenureMonths: number): number {
  validateLoan(principal, annualRatePct, tenureMonths);
  if (principal === 0) return 0;
  const r = annualRatePct / 1200;
  if (r === 0) return principal / tenureMonths;
  const f = Math.pow(1 + r, tenureMonths);
  return (principal * r * f) / (f - 1);
}

/** Full amortisation with an optional fixed extra monthly prepayment. Ends early when the balance clears. */
export function amortise(principal: number, annualRatePct: number, tenureMonths: number, extraMonthly = 0): LoanResult {
  validateLoan(principal, annualRatePct, tenureMonths);
  if (!Number.isFinite(extraMonthly) || extraMonthly < 0) throw new DomainError("invalid_extra", "Extra payment cannot be negative.");
  const emi = calculateEmi(principal, annualRatePct, tenureMonths);
  const r = annualRatePct / 1200;
  const schedule: AmortRow[] = [];
  let bal = principal, totalInterest = 0, totalPaid = 0;
  for (let m = 1; m <= tenureMonths && bal > 0.005; m++) {
    const interest = bal * r;
    const pay = Math.min(bal + interest, emi + extraMonthly);
    const principalPart = pay - interest;
    bal = Math.max(0, bal - principalPart);
    totalInterest += interest; totalPaid += pay;
    schedule.push({ month: m, payment: round2(pay), interest: round2(interest), principal: round2(principalPart), balance: round2(bal) });
  }
  return {
    principal: round2(principal), annualRatePct, tenureMonths, emi: round2(emi),
    totalPayable: round2(totalPaid), totalInterest: round2(totalInterest), schedule,
  };
}

export interface TenureComparisonRow { tenureMonths: number; emi: number; totalInterest: number; totalPayable: number }
/** Repayment comparison across tenures: shorter tenures cost more per month and less in total interest. */
export function compareTenures(principal: number, annualRatePct: number, tenures: number[]): TenureComparisonRow[] {
  return tenures.map((t) => {
    const l = amortise(principal, annualRatePct, t);
    return { tenureMonths: t, emi: l.emi, totalInterest: l.totalInterest, totalPayable: l.totalPayable };
  });
}

export interface PrepaymentEffect { baseMonths: number; newMonths: number; monthsSaved: number; interestSaved: number }
export function prepaymentEffect(principal: number, annualRatePct: number, tenureMonths: number, extraMonthly: number): PrepaymentEffect {
  const base = amortise(principal, annualRatePct, tenureMonths);
  const withExtra = amortise(principal, annualRatePct, tenureMonths, extraMonthly);
  return {
    baseMonths: base.schedule.length, newMonths: withExtra.schedule.length,
    monthsSaved: base.schedule.length - withExtra.schedule.length,
    interestSaved: round2(base.totalInterest - withExtra.totalInterest),
  };
}
