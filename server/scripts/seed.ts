// Seeds the location collection and (optionally) a demo profile.  Usage: npm run seed
import "dotenv/config";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { seedLocations, MongoProfileRepository } from "../src/repositories/mongo";
import { MemoryProfileRepository } from "../src/repositories/memory";
import { buildDemoProfile } from "../src/domain/demo";
import { profileInputSchema } from "../src/validators/schemas";
import type { ProfileInput } from "../src/repositories/types";

const uri = process.env.MONGODB_URI?.trim();
const now = new Date(); const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
const demo = profileInputSchema.parse(buildDemoProfile(today)) as unknown as ProfileInput;

if (uri && (process.env.DATA_STORE ?? "mongo") === "mongo") {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log(`Seeded ${await seedLocations()} illustrative locations into MongoDB.`);
  const repo = new MongoProfileRepository();
  if (!(await repo.list()).some((p) => p.name === demo.name)) { await repo.create(demo); console.log("Created the demo profile."); } else console.log("Demo profile already exists.");
  await mongoose.disconnect();
} else {
  const repo = new MemoryProfileRepository(fileURLToPath(new URL("../.data/profiles.json", import.meta.url)));
  if (!(await repo.list()).some((p) => p.name === demo.name)) { await repo.create(demo); console.log("Created the demo profile in server/.data/profiles.json."); } else console.log("Demo profile already exists.");
  console.log("Locations are read directly from src/data/relocation-seed.json in file mode.");
}
