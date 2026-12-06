import type { Range } from "../../domain/ranges.js";

export type AccommodationType = "sharing" | "studio" | "1bhk" | "2bhk";
export const ACCOMMODATION_TYPES: AccommodationType[] = ["sharing", "studio", "1bhk", "2bhk"];
export const ACCOMMODATION_LABELS: Record<AccommodationType, string> = { sharing: "PG / shared room", studio: "Studio", "1bhk": "1 BHK", "2bhk": "2 BHK" };
export type TransportMode = "public_transit" | "two_wheeler" | "cab_auto" | "walk_cycle";
export const TRANSPORT_LABELS: Record<TransportMode, string> = { public_transit: "Public transit", two_wheeler: "Own two-wheeler", cab_auto: "Cab / auto", walk_cycle: "Walk / cycle" };
export type Level = "low" | "moderate" | "high";

export type Verification = "verified" | "corroborated" | "unverified" | "outdated" | "missing";
export type EvidenceCategory = "official_public_information" | "transport_availability" | "route_information" | "accommodation_security" | "resident_observations" | "environmental_risk";
export const EVIDENCE_LABELS: Record<EvidenceCategory, string> = {
  official_public_information: "Official public information", transport_availability: "Transport availability", route_information: "Route information",
  accommodation_security: "Accommodation security features", resident_observations: "Resident observations", environmental_risk: "Environmental risk",
};

/** One piece of safety- or environment-related evidence. Absence of a record never implies safe or unsafe. */
export interface EvidenceRecord {
  id: string; category: EvidenceCategory; verification: Verification;
  summary: string | null; source: string | null; coverage: string; observedOn: string | null; limitations: string;
}
export interface SeasonClimate { tempC: Range; humidity: Level; rainfall: Level }
export interface CityClimate { label: string; summer: SeasonClimate; monsoon: SeasonClimate; winter: SeasonClimate }
export interface Hub { id: string; city: string; name: string; region?: string; lat?: number; lng?: number; metro?: number }

export type SafetyRating = "safe" | "ok" | "not_so_safe";
export const SAFETY_LABELS: Record<SafetyRating, string> = { safe: "Safe", ok: "OK", not_so_safe: "Not so safe" };
/** Ranking value of each rating (higher is better). */
export const SAFETY_SCORE: Record<SafetyRating, number> = { safe: 1, ok: 0.55, not_so_safe: 0 };

export interface Location {
  id: string; city: string; name: string;
  /** Metro region (e.g. NCR): people can live in one city of the region and work in another. Defaults to the city. */
  region?: string; lat?: number; lng?: number;
  safety?: { rating: SafetyRating; reasons: string[] };
  dataStatus: "illustrative" | "verified";
  lastUpdated: string; source: string; confidence: "low" | "medium" | "high";
  rent: Partial<Record<AccommodationType, Range>>;
  depositMonths: number;
  utilities: Record<AccommodationType, Range>;
  groceries: Range;
  /** Monthly cost of each mode for a typical commute from here. A missing mode means not available or not known. */
  transport: Partial<Record<TransportMode, Range>>;
  /** Per employment hub. `transport` (when present) replaces the location-wide costs for this commute; `note` explains the route. */
  commute: Record<string, { minutes: Range; modes: TransportMode[]; transport?: Partial<Record<TransportMode, Range>>; note?: string }>;
  amenities: string[];
  accommodationFeatures: string[];
  climate: CityClimate;
  evidence: EvidenceRecord[];
}
export interface RelocationSeed { meta: { disclaimer: string; generatedOn: string }; hubs: Hub[]; locations: Location[] }
