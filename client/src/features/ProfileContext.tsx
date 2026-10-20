import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, describeError } from "../services/api";
import type { FinancialProfile, FinancialState } from "../types";

export type Period = "month" | "quarter" | "year";
interface Ctx {
  ready: boolean; error: string | null;
  profiles: { id: string; name: string }[];
  profile: FinancialProfile | null; state: FinancialState | null;
  activeId: string | null; setActiveId: (id: string) => void;
  refresh: () => Promise<void>; applyResult: (r: { profile: FinancialProfile; state: FinancialState }) => void;
  createDemo: () => Promise<void>; createBlank: () => Promise<void>; removeProfile: (id: string) => Promise<void>;
  period: Period; setPeriod: (p: Period) => void; scale: number; periodLabel: string;
}
const C = createContext<Ctx | null>(null);
export const useProfile = () => { const c = useContext(C); if (!c) throw new Error("ProfileProvider missing"); return c; };

export const blankProfile = (): Omit<FinancialProfile, "id"> => ({
  name: "My finances", income: { takeHome: 0, additional: 0, variableAvg: 0 }, incomeStability: "stable", dependants: 0,
  essentials: { housing: 0, utilities: 0, groceries: 0, transport: 0, insurance: 0, healthcare: 0, education: 0, other: 0 },
  familySupport: 0, debts: [], discretionaryCurrent: { eatingOut: 0, entertainment: 0, clothing: 0, personalCare: 0, shopping: 0, hobbies: 0, other: 0 },
  savings: { liquid: 0, emergencyFund: 0, investments: 0 }, monthlySavingsTarget: 0, upcomingExpenses: [], goals: [], riskTolerance: "medium",
  spendingPlan: { weights: { eatingOut: 3, entertainment: 3, clothing: 3, personalCare: 3, shopping: 3, hobbies: 3, other: 3 }, fixedTargets: {}, historyInfluence: 0 },
});

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<{ id: string; name: string }[]>([]);
  const [activeId, setActive] = useState<string | null>(() => localStorage.getItem("divagram.active"));
  const [profile, setProfile] = useState<FinancialProfile | null>(null);
  const [state, setState] = useState<FinancialState | null>(null);
  const [period, setPeriod] = useState<Period>("month");

  const loadList = useCallback(async () => { const r = await api.get<{ profiles: { id: string; name: string }[] }>("/profiles"); setProfiles(r.profiles); return r.profiles; }, []);
  const loadActive = useCallback(async (id: string) => { const r = await api.get<{ profile: FinancialProfile; state: FinancialState }>(`/profiles/${id}`); setProfile(r.profile); setState(r.state); }, []);
  const setActiveId = useCallback((id: string) => { localStorage.setItem("divagram.active", id); setActive(id); }, []);

  useEffect(() => {
    (async () => {
      try {
        const list = await loadList();
        const id = list.find((p) => p.id === activeId)?.id ?? list[0]?.id ?? null;
        if (id) { if (id !== activeId) setActiveId(id); await loadActive(id); } else { setProfile(null); setState(null); }
        setError(null);
      } catch (e) { setError(describeError(e)); } finally { setReady(true); }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const refresh = useCallback(async () => { if (activeId) { await loadActive(activeId); await loadList(); } }, [activeId, loadActive, loadList]);
  const applyResult = useCallback((r: { profile: FinancialProfile; state: FinancialState }) => { setProfile(r.profile); setState(r.state); loadList(); }, [loadList]);
  const create = async (path: string, body?: unknown) => { const r = await api.post<{ profile: FinancialProfile }>(path, body); setActiveId(r.profile.id); await loadList(); };
  const createDemo = () => create("/profiles/demo");
  const createBlank = () => create("/profiles", blankProfile());
  const removeProfile = async (id: string) => { await api.del(`/profiles/${id}`); const list = await loadList(); if (id === activeId) { const next = list[0]?.id; if (next) setActiveId(next); else { localStorage.removeItem("divagram.active"); setActive(null); setProfile(null); setState(null); } } };

  const scale = period === "month" ? 1 : period === "quarter" ? 3 : 12;
  const periodLabel = period === "month" ? "per month" : period === "quarter" ? "per quarter" : "per year";
  const value = useMemo(() => ({ ready, error, profiles, profile, state, activeId, setActiveId, refresh, applyResult, createDemo, createBlank, removeProfile, period, setPeriod, scale, periodLabel }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, error, profiles, profile, state, activeId, period]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
