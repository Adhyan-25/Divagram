import type { Repositories, ProfileInput } from "../repositories/types";
import type { FinancialProfile } from "../domain/types";
import { HttpError } from "../middleware/http";
import { computeFinancialState } from "../engines/scenario-simulator/state";
import * as S from "../validators/schemas";

export interface Deps { repos: Repositories; now: () => Date }

/** Shared helpers every route module receives. */
export function createContext({ repos, now }: Deps) {
  const today = () => { const d = now(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };

  const load = async (id: string): Promise<FinancialProfile> => {
    const p = await repos.profiles.get(id);
    if (!p) throw new HttpError(404, "profile_not_found", "That profile does not exist.");
    return p;
  };
  /** Re-validates before saving so a bad edit can never reach storage. */
  const save = async (p: FinancialProfile) => {
    const { id, createdAt, updatedAt, ...rest } = p;
    void createdAt; void updatedAt;
    const data = S.profileInputSchema.parse(rest) as unknown as ProfileInput;
    const out = await repos.profiles.update(id, data);
    if (!out) throw new HttpError(404, "profile_not_found", "That profile does not exist.");
    return out;
  };
  const withState = (p: FinancialProfile) => ({ profile: p, state: computeFinancialState(p, today()) });
  return { repos, today, load, save, withState };
}
export type RouteContext = ReturnType<typeof createContext>;
