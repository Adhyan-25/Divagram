import type { EvaluationResult, Hub, EvidenceSummary, Location } from "../../types";

export interface Meta { disclaimer: string; cities: { city: string; hubs: Hub[] }[]; accommodationTypes: { id: string; label: string }[]; transportModes: { id: string; label: string }[]; amenities: string[] }
export type Eval = EvaluationResult & { evidence: EvidenceSummary; climate: Location["climate"] };
export type Sel = { locationId: string; accommodationType: string };
export const WEIGHT_LABELS: Record<string, string> = { cost: "Low monthly cost", savings: "More left to save", commute: "Short commute", safety: "Safety", transport: "Transport fit", weather: "Weather", accommodation: "Accommodation features", amenities: "Amenities" };
