import { useEffect, useMemo, useState } from "react";
import { NeedsProfile } from "../components/NeedsProfile";
import { useAsync } from "../hooks/useAsync";
import { api, describeError } from "../services/api";
import { inr, inrRange } from "../services/format";
import { NumberField, SelectField, Chip, ChipGroup, Check, Btn, Notice, Stat, Section, StatusText, Spinner, ErrorState } from "../components/ui";
import type { FinancialProfile, RankedCandidate, RankingResult } from "../types";
import { ChoiceDetail } from "./relocation/ChoiceDetail";
import { SafetyBadge } from "./relocation/Safety";
import { WEIGHT_LABELS, type Eval, type Meta, type Sel } from "./relocation/types";

export default function Relocation() { return <NeedsProfile>{(p) => <Body key={p.id} profile={p} />}</NeedsProfile>; }

function Body({ profile }: { profile: FinancialProfile }) {
  const meta = useAsync(() => api.get<Meta>("/locations/meta"), []);
  if (meta.loading && !meta.data) return <Spinner />;
  if (meta.error || !meta.data) return <ErrorState message={meta.error ?? "No data"} onRetry={meta.reload} />;
  return <Planner profile={profile} meta={meta.data} />;
}

function Planner({ profile, meta }: { profile: FinancialProfile; meta: Meta }) {
  // A planned move on the profile (the demo has one) pre-fills the planner and opens its comparison.
  const plan = profile.plannedMove;
  const planCity = plan && meta.cities.find((c) => c.hubs.some((h) => h.id === plan.hubId));
  const defaultCity = planCity ?? meta.cities.find((c) => c.city === "Delhi") ?? meta.cities[0];
  const [city, setCity] = useState(defaultCity.city);
  const hubs = meta.cities.find((c) => c.city === city)!.hubs;
  const [hubId, setHubId] = useState(planCity ? plan!.hubId : hubs[0].id);
  const [newTakeHome, setNewTakeHome] = useState(plan?.newTakeHome ?? profile.income.takeHome);
  const [types, setTypes] = useState<string[]>(plan?.accommodationTypes?.length ? plan.accommodationTypes : ["1bhk"]);
  const firstType = plan?.accommodationTypes?.includes("1bhk") ? "1bhk" : (plan?.accommodationTypes?.[0] ?? "1bhk");
  const planSel = (i: number): Sel | null => (planCity && plan?.compare?.[i] ? { locationId: plan.compare[i], accommodationType: firstType } : null);
  const [c, setC] = useState({ maxRent: 0, maxTotal: 0, minSavings: 0, maxCommute: 0 });
  const [transport, setTransport] = useState<string[]>(plan?.preferredTransport ?? []);
  const [requireTransport, setRequireTransport] = useState(false);
  const [wx, setWx] = useState({ summer: 0, winter: 0 });
  const [amen, setAmen] = useState<string[]>([]);
  const [avoidUnsafe, setAvoidUnsafe] = useState(false);
  const [weights, setWeights] = useState<Record<string, number>>({ cost: 3, savings: 3, commute: 3, safety: 3, transport: 1, weather: 1, accommodation: 1, amenities: 1 });
  const [moving, setMoving] = useState(10000); const [brokerage, setBrokerage] = useState(1);
  const [res, setRes] = useState<RankingResult | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [a, setA] = useState<Sel | null>(planSel(0)); const [b, setB] = useState<Sel | null>(planSel(1));
  const [evA, setEvA] = useState<Eval | null>(null); const [evB, setEvB] = useState<Eval | null>(null);
  const [evErr, setEvErr] = useState<string | null>(null);
  const [showRejected, setShowRejected] = useState(false);

  const request = useMemo(() => ({
    hubId, newTakeHome: newTakeHome > 0 ? newTakeHome : undefined, accommodationTypes: types.length ? types : undefined,
    constraints: { maxRent: c.maxRent || undefined, maxTotalLivingCost: c.maxTotal || undefined, minMonthlySavings: c.minSavings || undefined, maxCommuteMinutes: c.maxCommute || undefined, requiredTransport: requireTransport && transport.length ? transport : undefined, requiredAmenities: amen.length ? amen : undefined, avoidNotSoSafe: avoidUnsafe || undefined },
    preferredTransport: transport.length ? transport : undefined,
    weather: wx.summer || wx.winter ? { maxSummerTempC: wx.summer || undefined, minWinterTempC: wx.winter || undefined } : undefined,
    desiredAmenities: amen.length ? amen : undefined, weights, assumptions: { movingCost: moving, brokerageMonths: brokerage },
  }), [hubId, newTakeHome, types, c, transport, requireTransport, wx, amen, weights, moving, brokerage, avoidUnsafe]);

  const rank = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api.post<RankingResult>(`/profiles/${profile.id}/relocation/rank`, request);
      // Keep a pinned choice only while it is still among the options (e.g. not after switching city).
      const has = (s: Sel | null) => !!s && r.ranked.some((x) => x.locationId === s.locationId && x.accommodationType === s.accommodationType);
      const top = r.ranked[0] ? { locationId: r.ranked[0].locationId, accommodationType: r.ranked[0].accommodationType } : null;
      setA((cur) => (has(cur) ? cur : top)); setB((cur) => (has(cur) ? cur : null)); setRes(r);
    }
    catch (e) { setErr(describeError(e)); setRes(null); } finally { setBusy(false); }
  };
  useEffect(() => { rank(); /* eslint-disable-next-line */ }, []);
  const [firstCity] = useState(city);
  useEffect(() => { if (city !== firstCity || !planCity) setHubId(hubs[0].id); /* eslint-disable-next-line */ }, [city]);

  const evaluate = async (s: Sel | null, set: (e: Eval | null) => void) => {
    if (!s) { set(null); return; }
    try { set(await api.post<Eval>(`/profiles/${profile.id}/relocation/evaluate`, { request, locationId: s.locationId, accommodationType: s.accommodationType })); setEvErr(null); }
    catch (e) { setEvErr(describeError(e)); set(null); }
  };
  useEffect(() => { evaluate(a, setEvA); /* eslint-disable-next-line */ }, [a, res]);
  useEffect(() => { evaluate(b, setEvB); /* eslint-disable-next-line */ }, [b, res]);
  const toggle = (arr: string[], v: string, set: (x: string[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const locName = (s: Sel | null) => (s && res?.ranked.find((r) => r.locationId === s.locationId)?.locationName) ?? s?.locationId;

  return (
    <div className="space-y-6">
      {plan?.note && <Notice tone="info" title="The move being considered">{plan.note}</Notice>}

      <Section title="Where and what matters">
        <div className="grid gap-4 sm:grid-cols-4">
          <SelectField label="City" value={city} onChange={setCity} options={meta.cities.map((x) => ({ value: x.city, label: x.city }))} />
          <SelectField label="Employment hub" value={hubId} onChange={setHubId} options={hubs.map((h) => ({ value: h.id, label: h.name }))} />
          <NumberField label="Take-home at the new job" prefix="₹" value={newTakeHome} onChange={setNewTakeHome} hint={`Today ${inr(profile.income.takeHome)}.`} />
          <ChipGroup label="Accommodation">{meta.accommodationTypes.map((t) => <Chip key={t.id} label={t.label} selected={types.includes(t.id)} onToggle={() => toggle(types, t.id, setTypes)} />)}</ChipGroup>
        </div>
        <div className="mt-6 grid gap-x-8 gap-y-5 lg:grid-cols-2">
          <div><p className="mb-3 text-[14px] font-semibold text-ink">Non-negotiables (blank means no limit)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField label="Maximum rent" prefix="₹" optional value={c.maxRent} onChange={(v) => setC({ ...c, maxRent: v })} />
              <NumberField label="Maximum total living cost" prefix="₹" optional value={c.maxTotal} onChange={(v) => setC({ ...c, maxTotal: v })} />
              <NumberField label="Minimum monthly savings" prefix="₹" optional value={c.minSavings} onChange={(v) => setC({ ...c, minSavings: v })} />
              <NumberField label="Maximum commute" suffix="min" optional value={c.maxCommute} onChange={(v) => setC({ ...c, maxCommute: v })} />
            </div>
            <div className="mt-3"><Check label="Hide areas rated not so safe" checked={avoidUnsafe} onChange={setAvoidUnsafe} /></div></div>
          <div><p className="mb-3 text-[14px] font-semibold text-ink">Transport and amenities</p>
            <ChipGroup label="How you'll get to work">{meta.transportModes.map((m) => <Chip key={m.id} label={m.label} selected={transport.includes(m.id)} onToggle={() => toggle(transport, m.id, setTransport)} />)}</ChipGroup>
            <div className="mt-3"><Check label="Treat the chosen transport as a requirement" checked={requireTransport} onChange={setRequireTransport} hint="Otherwise it only affects the preference score." /></div>
            <div className="mt-4"><ChipGroup label="Must have nearby">{meta.amenities.map((m) => <Chip key={m} label={m[0].toUpperCase() + m.slice(1)} selected={amen.includes(m)} onToggle={() => toggle(amen, m, setAmen)} />)}</ChipGroup></div></div>
          <div><p className="mb-3 text-[14px] font-semibold text-ink">Weather preferences</p>
            <div className="grid gap-3 sm:grid-cols-2"><NumberField label="Summer highs no more than" suffix="°C" optional max={60} value={wx.summer} onChange={(v) => setWx({ ...wx, summer: v })} /><NumberField label="Winter lows no less than" suffix="°C" optional min={-20} max={40} value={wx.winter} onChange={(v) => setWx({ ...wx, winter: v })} /></div></div>
          <div><p className="mb-3 text-[14px] font-semibold text-ink">One-off cost assumptions</p>
            <div className="grid gap-3 sm:grid-cols-2"><NumberField label="Moving cost" prefix="₹" value={moving} onChange={setMoving} /><NumberField label="Broker fee" suffix="months of rent" max={6} value={brokerage} onChange={setBrokerage} /></div></div>
        </div>
        <details className="mt-5"><summary className="cursor-pointer text-[14px] font-medium text-brand">Ranking weights</summary>
          <div className="mt-3 grid gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">{Object.keys(weights).map((k) => <div key={k}><label className="label" htmlFor={`rw-${k}`}>{WEIGHT_LABELS[k]}: {weights[k]}</label><input id={`rw-${k}`} type="range" min={0} max={5} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} className="w-full accent-[var(--brand)]" /></div>)}</div>
          <p className="hint">Scores compare the options with each other.</p></details>
        <div className="mt-5"><Btn onClick={rank} disabled={busy}>{busy ? "Ranking…" : "Find neighbourhoods"}</Btn></div>
        {err && <div className="mt-3"><Notice tone="critical" title="Cannot rank yet">{err}</Notice></div>}
      </Section>

      {res && (<>
        <Section title="What you can afford there">
          <div className="grid grid-cols-2 gap-x-8 gap-y-5 lg:grid-cols-4">
            <Stat label="Monthly income" value={inr(res.affordability.income)} sub="With the new take-home." />
            <Stat label="Commitments that continue" value={inr(res.affordability.continuing.total)} sub="Family, debt, insurance and other essentials." />
            <Stat label="Savings target" value={inr(res.affordability.desiredSavings)} />
            <Stat label="Most for housing, bills, food and travel" value={inr(res.affordability.maxAffordableLivingCost)} tone={res.affordability.status === "ok" ? "good" : "bad"} />
          </div>
          <p className="mt-3 text-[14px] text-muted">{res.affordability.note}</p>
        </Section>

        <Section title={`Options that pass your requirements (${res.ranked.length})`} aside={res.rejected.length > 0 && <button className="text-[13.5px] text-brand underline" onClick={() => setShowRejected(!showRejected)}>{showRejected ? "Hide" : "Show"} {res.rejected.length} excluded</button>}>
          {res.ranked.length === 0 ? <Notice tone="warning" title="Nothing passes every requirement">Loosen one of the non-negotiables. Excluded options and the reason for each are listed below.</Notice> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[900px]">
              <thead><tr className="border-b border-line"><th className="th">#</th><th className="th">Neighbourhood</th><th className="th text-right">Monthly cost (range)</th><th className="th text-right">Left before saving</th><th className="th text-right">Commute (one way)</th><th className="th">Savings target</th><th className="th">Safety</th><th className="th text-right">Score</th><th className="th" /></tr></thead>
              <tbody>{res.ranked.slice(0, 25).map((r: RankedCandidate) => {
                const isA = a?.locationId === r.locationId && a.accommodationType === r.accommodationType; const isB = b?.locationId === r.locationId && b.accommodationType === r.accommodationType;
                return (<tr key={r.locationId + r.accommodationType} className={`border-b border-line/70 ${isA ? "bg-brand-soft/70" : isB ? "bg-warn-soft/70" : ""}`}>
                  <td className="td num">{r.rank}</td>
                  <td className="td"><p className="font-medium">{r.locationName}</p><p className="text-[12.5px] text-muted">{r.accommodationLabel}{r.city !== city ? ` · ${r.city}` : ""}</p></td>
                  <td className="td num text-right">{inrRange(r.costs.total)}</td><td className="td num text-right">{inrRange(r.monthly.surplusBeforeSavings)}</td>
                  <td className="td num text-right">{r.commute.minutes.min} to {r.commute.minutes.max} min<p className="text-[12px] text-muted">~{r.commute.hoursPerMonth} h a month</p></td><td className="td"><StatusText status={r.affordability} /></td>
                  <td className="td"><SafetyBadge safety={r.safety} /></td>
                  <td className="td num text-right">{r.score.toFixed(2)}</td>
                  <td className="td whitespace-nowrap text-right"><button className="mr-3 text-[13px] text-brand underline" onClick={() => setA({ locationId: r.locationId, accommodationType: r.accommodationType })}>{isA ? "Selected" : "Select"}</button><button className="text-[13px] text-warn underline" onClick={() => setB(isB ? null : { locationId: r.locationId, accommodationType: r.accommodationType })}>{isB ? "Unpin" : "Compare"}</button></td>
                </tr>);
              })}</tbody></table></div>
          )}
          {showRejected && <ul className="mt-4 space-y-2 border-t border-line pt-3 text-[13.5px]">{res.rejected.slice(0, 60).map((x) => <li key={x.locationId + x.accommodationType}><span className="font-medium">{x.locationName}, {x.accommodationType}</span> <span className="text-muted">{x.reasons.join(" ")}</span></li>)}</ul>}
          {res.notes.map((n, i) => <p key={i} className="mt-2 text-[12.5px] text-muted">{n}</p>)}
        </Section>

        {evErr && <Notice tone="critical" title="Cannot evaluate this choice">{evErr}</Notice>}
        {evA && (
          <Section title={evB ? "Side by side" : `If you choose ${locName(a)}`} aside={<span className="text-[13px] text-muted">Everything below is recalculated from your profile</span>}>
            <div className={`grid gap-10 ${evB ? "lg:grid-cols-2" : ""}`}>
              <ChoiceDetail ev={evA} title={evB ? locName(a) : undefined} rank={res.ranked.find((r) => r.locationId === a?.locationId && r.accommodationType === a?.accommodationType)} />
              {evB && <ChoiceDetail ev={evB} title={locName(b)} rank={res.ranked.find((r) => r.locationId === b?.locationId && r.accommodationType === b?.accommodationType)} />}
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-3"><SelectField label="Change accommodation type" value={a?.accommodationType ?? "1bhk"} onChange={(v) => a && setA({ ...a, accommodationType: v })} options={meta.accommodationTypes.map((t) => ({ value: t.id, label: t.label }))} hint="Recalculates every figure." /></div>
          </Section>
        )}
      </>)}
    </div>
  );
}
