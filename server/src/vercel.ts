import type { Request, Response } from "express";
import { createApp } from "./app.js";
import { buildDemoProfile } from "./domain/demo.js";
import { MemoryProfileRepository, SeedLocationRepository } from "./repositories/memory.js";

// Vercel's file router reliably maps one segment after /api. The UI sends its
// actual API path in __path; this adapter restores it before Express routing.
const profiles = new MemoryProfileRepository();
const repos = { kind: "memory" as const, profiles, locations: new SeedLocationRepository() };
const app = createApp({ repos, now: () => new Date() }, { serveClient: false });
let seeded: Promise<void> | undefined;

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
  seeded ??= profiles.create(buildDemoProfile(new Date())).then(() => undefined);
  await seeded;
  return app(req, res);
}
