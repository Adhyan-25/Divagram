import type { FinancialProfile } from "../domain/types.js";
import type { Hub, Location } from "../engines/relocation/types.js";

export type ProfileInput = Omit<FinancialProfile, "id" | "createdAt" | "updatedAt">;
export interface ProfileRepository {
  list(): Promise<FinancialProfile[]>;
  get(id: string): Promise<FinancialProfile | null>;
  create(data: ProfileInput): Promise<FinancialProfile>;
  update(id: string, data: ProfileInput): Promise<FinancialProfile | null>;
  delete(id: string): Promise<boolean>;
}
export interface LocationRepository {
  list(): Promise<Location[]>;
  get(id: string): Promise<Location | null>;
  hubs(): Promise<Hub[]>;
  disclaimer(): string;
}
export interface Repositories { profiles: ProfileRepository; locations: LocationRepository; kind: "memory" | "file" | "mongo" }
