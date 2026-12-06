import { monthsBetween, parseISODate } from "../../domain/money.js";
import type { EvidenceCategory, EvidenceRecord, Location, Verification } from "./types.js";
import { EVIDENCE_LABELS } from "./types.js";

export const EVIDENCE_MAX_AGE_MONTHS = 24;

/** A verified or corroborated record older than 24 months is treated as outdated. */
export function effectiveVerification(r: EvidenceRecord, today: Date): Verification {
  if ((r.verification === "verified" || r.verification === "corroborated") && r.observedOn && monthsBetween(parseISODate(r.observedOn), today) > EVIDENCE_MAX_AGE_MONTHS) return "outdated";
  return r.verification;
}

export interface EvidenceSummary {
  /** Evidence quality - deliberately NOT a safety score. */
  status: "no_evidence" | "limited" | "documented";
  counts: Record<Verification, number>;
  categoriesWithEvidence: EvidenceCategory[];
  categoriesMissing: EvidenceCategory[];
  headline: string;
  records: (EvidenceRecord & { effective: Verification; label: string })[];
}

/**
 * Summarises how much safety-related evidence exists. Missing evidence is reported as missing: it is never read as
 * proof of safety or of danger, and no number is produced that could be mistaken for a safety probability.
 */
export function summariseEvidence(loc: Location, today: Date): EvidenceSummary {
  const counts: Record<Verification, number> = { verified: 0, corroborated: 0, unverified: 0, outdated: 0, missing: 0 };
  const records = loc.evidence.map((r) => { const e = effectiveVerification(r, today); counts[e]++; return { ...r, effective: e, label: EVIDENCE_LABELS[r.category] }; });
  const good = new Set(records.filter((r) => r.effective === "verified" || r.effective === "corroborated").map((r) => r.category));
  const all: EvidenceCategory[] = ["official_public_information", "transport_availability", "route_information", "accommodation_security", "resident_observations", "environmental_risk"];
  const status = good.size === 0 ? "no_evidence" : good.size === 1 ? "limited" : "documented";
  const headline = status === "no_evidence"
    ? "No verified safety evidence is loaded for this area. That is not a sign the area is safe or unsafe."
    : status === "limited" ? "Evidence covers one category only. Treat the rest as unknown."
    : "Evidence covers several categories. Read each record's limitations before relying on it.";
  return { status, counts, categoriesWithEvidence: [...good], categoriesMissing: all.filter((c) => !good.has(c)), headline, records };
}
