// Money and date helpers. All amounts are INR rupees held as JS numbers; results are rounded
// to 2 decimals only at the boundary of each engine (never mid-calculation).
import { DomainError } from "./errors.js";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const roundRupee = (n: number) => Math.round(n);
export const safeDiv = (a: number, b: number, fallback = 0) => (b === 0 || !Number.isFinite(b) ? fallback : a / b);
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const isFiniteNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Parse "YYYY-MM-DD" (or full ISO) as UTC midnight. Throws DomainError for invalid dates. */
export function parseISODate(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) throw new DomainError("invalid_date", `Invalid date: ${s}`);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (Number.isNaN(d.getTime()) || d.getUTCMonth() !== +m[2] - 1) throw new DomainError("invalid_date", `Invalid date: ${s}`);
  return d;
}
export const toISODate = (d: Date) => d.toISOString().slice(0, 10);

/** Whole calendar months from `from` to `to` (negative when `to` is earlier). 15 Jan -> 14 Feb = 0, -> 15 Feb = 1. */
export function monthsBetween(from: Date, to: Date): number {
  let m = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  if (to.getUTCDate() < from.getUTCDate()) m -= 1;
  return m;
}

/** Add whole months, clamping the day to the target month's length (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(d: Date, n: number): Date {
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + n;
  const y = Math.floor(total / 12);
  const mo = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(d.getUTCDate(), last)));
}

export const inr = (n: number) => `${n < 0 ? "-" : ""}₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
