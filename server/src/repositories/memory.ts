import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, copyFileSync } from "node:fs";
import { dirname } from "node:path";
import type { FinancialProfile } from "../domain/types.js";
import type { LocationRepository, ProfileInput, ProfileRepository } from "./types.js";
import type { RelocationSeed } from "../engines/relocation/types.js";
import seedJson from "../data/relocation-seed.json" with { type: "json" };

const seed = seedJson as unknown as RelocationSeed;

/** Locations come straight from the JSON seed when MongoDB is not in use. */
export class SeedLocationRepository implements LocationRepository {
  async list() { return seed.locations; }
  async get(id: string) { return seed.locations.find((l) => l.id === id) ?? null; }
  async hubs() { return seed.hubs; }
  disclaimer() { return seed.meta.disclaimer; }
}

/** In-memory store (tests) that can optionally persist to a JSON file (local fallback when MongoDB is unavailable). */
export class MemoryProfileRepository implements ProfileRepository {
  private items = new Map<string, FinancialProfile>();
  constructor(private file?: string) {
    if (file && existsSync(file)) {
      try {
        for (const p of JSON.parse(readFileSync(file, "utf8")) as FinancialProfile[]) this.items.set(p.id, p);
      } catch (e) {
        // A corrupt store must not crash the API on boot or be silently overwritten: keep a copy and start empty.
        const backup = `${file}.corrupt-${Date.now()}`;
        copyFileSync(file, backup);
        console.warn(`Could not read ${file} (${(e as Error).message}). Saved a copy to ${backup} and started with no profiles.`);
      }
    }
  }
  private flush() { if (!this.file) return; mkdirSync(dirname(this.file), { recursive: true }); const tmp = `${this.file}.tmp`; writeFileSync(tmp, JSON.stringify([...this.items.values()], null, 1)); renameSync(tmp, this.file); /* atomic: a crash mid-write cannot truncate the store */ }
  async list() { return [...this.items.values()].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")); }
  async get(id: string) { const p = this.items.get(id); return p ? structuredClone(p) : null; }
  async create(data: ProfileInput) { const now = new Date().toISOString(); const p: FinancialProfile = { ...structuredClone(data), id: randomUUID(), createdAt: now, updatedAt: now }; this.items.set(p.id, p); this.flush(); return structuredClone(p); }
  async update(id: string, data: ProfileInput) { const old = this.items.get(id); if (!old) return null; const p: FinancialProfile = { ...structuredClone(data), id, createdAt: old.createdAt, updatedAt: new Date().toISOString() }; this.items.set(id, p); this.flush(); return structuredClone(p); }
  async delete(id: string) { const ok = this.items.delete(id); this.flush(); return ok; }
}
