import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MemoryProfileRepository } from "../src/repositories/memory";
import { buildDemoProfile } from "../src/domain/demo";
import { profileInputSchema } from "../src/validators/schemas";
import type { ProfileInput } from "../src/repositories/types";

const input = () => profileInputSchema.parse(buildDemoProfile(new Date("2026-01-15"))) as unknown as ProfileInput;

describe("file profile store", () => {
  it("persists across instances and leaves no temp file", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dv-"));
    const file = join(dir, "profiles.json");
    const created = await new MemoryProfileRepository(file).create(input());
    expect((await new MemoryProfileRepository(file).get(created.id))?.id).toBe(created.id);
    expect(readdirSync(dir)).toEqual(["profiles.json"]);
  });
  it("survives a corrupt file by backing it up and starting empty", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dv-"));
    const file = join(dir, "profiles.json");
    writeFileSync(file, "{not json");
    const repo = new MemoryProfileRepository(file);
    expect(await repo.list()).toEqual([]);
    expect(readdirSync(dir).some((f) => f.startsWith("profiles.json.corrupt-"))).toBe(true);
  });
});
