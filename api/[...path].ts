import type { Request, Response } from "express";
import { createApp } from "../server/src/app.js";
import { buildDemoProfile } from "../server/src/domain/demo.js";
import { MemoryProfileRepository, SeedLocationRepository } from "../server/src/repositories/memory.js";

// The public Vercel demo uses seeded, synthetic data and needs no Atlas account.
// Memory is scoped to a warm function instance; each cold start gets a clean demo profile.
const profiles = new MemoryProfileRepository();
const locations = new SeedLocationRepository();
const repos = { kind: "memory" as const, profiles, locations };
const app = createApp({ repos, now: () => new Date() }, { serveClient: false });
let seeded: Promise<void> | undefined;

export default async function handler(req: Request, res: Response) {
  seeded ??= profiles.create(buildDemoProfile(new Date())).then(() => undefined);
  await seeded;
  return app(req, res);
}
