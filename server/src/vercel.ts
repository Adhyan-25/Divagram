import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { createApp } from "./app.js";
import { buildDemoProfile } from "./domain/demo.js";
import type { FinancialProfile } from "./domain/types.js";
import { SeedLocationRepository } from "./repositories/memory.js";
import type { ProfileInput, ProfileRepository } from "./repositories/types.js";

// Vercel's file router reliably maps one segment after /api. The UI sends its
// actual API path in __path; this adapter restores it before Express routing.
const DEMO_ID = "demo-ananya-seed";
const copies = <T,>(value: T): T => structuredClone(value);
const makeDemoProfile = (): FinancialProfile => {
  const now = new Date().toISOString();
  return { ...buildDemoProfile(new Date()), id: DEMO_ID, createdAt: now, updatedAt: now };
};

class DemoProfileRepository implements ProfileRepository {
  private items = new Map<string, FinancialProfile>();

  private seed() {
    if (!this.items.has(DEMO_ID)) this.items.set(DEMO_ID, makeDemoProfile());
  }

  async list() {
    this.seed();
    return [...this.items.values()].sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")).map(copies);
  }

  async get(id: string) {
    this.seed();
    const profile = this.items.get(id);
    return profile ? copies(profile) : null;
  }

  async create(data: ProfileInput) {
    const now = new Date().toISOString();
    const profile: FinancialProfile = { ...copies(data), id: randomUUID(), createdAt: now, updatedAt: now };
    this.items.set(profile.id, profile);
    return copies(profile);
  }

  async update(id: string, data: ProfileInput) {
    this.seed();
    const previous = this.items.get(id);
    if (!previous) return null;
    const profile: FinancialProfile = { ...copies(data), id, createdAt: previous.createdAt, updatedAt: new Date().toISOString() };
    this.items.set(id, profile);
    return copies(profile);
  }

  async delete(id: string) { return this.items.delete(id); }
}

const profiles = new DemoProfileRepository();
const repos = { kind: "memory" as const, profiles, locations: new SeedLocationRepository() };
const app = createApp({ repos, now: () => new Date() }, { serveClient: false });

export default async function vercelHandler(req: Request, res: Response) {
  const target = req.query.__path;
  if (typeof target === "string" && target.startsWith("/")) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (key === "__path") continue;
      for (const item of Array.isArray(value) ? value : [value]) {
        if (typeof item === "string") query.append(key, item);
      }
    }
    req.url = `/api${target}${query.size ? `?${query}` : ""}`;
  }
  await profiles.list();
  return app(req, res);
}
