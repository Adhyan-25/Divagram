import type { FinancialProfile } from "../domain/types.js";
import type { RelocationSeed, Location } from "../engines/relocation/types.js";
import type { LocationRepository, ProfileInput, ProfileRepository } from "./types.js";
import { LocationModel, ProfileModel } from "../models/index.js";
import seedJson from "../data/relocation-seed.json";

const seed = seedJson as unknown as RelocationSeed;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toProfile(doc: any): FinancialProfile {
  const o = doc.toObject ? doc.toObject({ flattenMaps: true }) : doc;
  const { _id, __v, createdAt, updatedAt, ...rest } = o;
  return { ...rest, id: String(_id), createdAt: createdAt?.toISOString?.(), updatedAt: updatedAt?.toISOString?.() } as FinancialProfile;
}

export class MongoProfileRepository implements ProfileRepository {
  async list() { return (await ProfileModel.find().sort({ updatedAt: -1 })).map(toProfile); }
  async get(id: string) { try { const d = await ProfileModel.findById(id); return d ? toProfile(d) : null; } catch { return null; } }
  async create(data: ProfileInput) { return toProfile(await ProfileModel.create(data)); }
  async update(id: string, data: ProfileInput) { try { const d = await ProfileModel.findByIdAndUpdate(id, data, { new: true, overwrite: true } as never); return d ? toProfile(d) : null; } catch { return null; } }
  async delete(id: string) { try { return !!(await ProfileModel.findByIdAndDelete(id)); } catch { return false; } }
}

export class MongoLocationRepository implements LocationRepository {
  async list() { return (await LocationModel.find().lean()) as unknown as Location[]; }
  async get(id: string) { return (await LocationModel.findOne({ id }).lean()) as unknown as Location | null; }
  async hubs() { return seed.hubs; }
  disclaimer() { return seed.meta.disclaimer; }
}

/** Replaces the locations collection with the JSON seed. */
export async function seedLocations() {
  await LocationModel.deleteMany({});
  await LocationModel.insertMany(seed.locations);
  return seed.locations.length;
}
