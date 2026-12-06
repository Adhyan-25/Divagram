import "dotenv/config";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { MemoryProfileRepository, SeedLocationRepository } from "./repositories/memory.js";
import { MongoLocationRepository, MongoProfileRepository, seedLocations } from "./repositories/mongo.js";
import type { Repositories } from "./repositories/types.js";

const port = Number(process.env.PORT ?? 4000);
const uri = process.env.MONGODB_URI?.trim();
const wanted = (process.env.DATA_STORE ?? (uri ? "mongo" : "file")).toLowerCase();

async function buildRepos(): Promise<Repositories> {
  if (wanted === "mongo" && uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
      const LocationModel = (await import("./models/index.js")).LocationModel;
      if ((await LocationModel.countDocuments()) === 0) console.log(`Seeded ${await seedLocations()} locations`);
      console.log("Using MongoDB");
      return { kind: "mongo", profiles: new MongoProfileRepository(), locations: new MongoLocationRepository() };
    } catch (e) {
      console.warn(`MongoDB unavailable (${(e as Error).message}). Falling back to the local JSON store in server/.data.`);
    }
  }
  console.log("Using local JSON file store (server/.data/profiles.json)");
  return { kind: "file", profiles: new MemoryProfileRepository(fileURLToPath(new URL("../.data/profiles.json", import.meta.url))), locations: new SeedLocationRepository() };
}

const repos = await buildRepos();
const server = createApp({ repos, now: () => new Date() }, { corsOrigin: process.env.CLIENT_ORIGIN }).listen(port, () => console.log(`Divagram API on http://localhost:${port} (${repos.kind} store)`));
server.on("error", (e: NodeJS.ErrnoException) => {
  console.error(e.code === "EADDRINUSE" ? `Port ${port} is already in use. Stop the other process or set PORT in server/.env.` : e.message);
  process.exit(1);
});
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => server.close(async () => { if (repos.kind === "mongo") await mongoose.disconnect(); process.exit(0); }));
}
