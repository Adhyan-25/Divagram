import { useState } from "react";
import { api, describeError } from "../../services/api";
import { inr } from "../../services/format";
import { NumberField, TextField, Btn, Notice, Section } from "../../components/ui";
import type { FinancialProfile, JobOffer, OfferComparison } from "../../types";

type OfferForm = { id: string; name: string; takeHome: number; varTakeHome: number; fixedGross: number; taxPct: number; ctc: number; rent: number; transport: number; commute: number; relocation: number; career: number };
const SAMPLE_OFFERS = [
  { name: "Stay in Etawah (current job)", takeHome: 20000, rent: 0, transport: 600, commute: 20, relocation: 0, career: 2 },
  { name: "Dwarka offer (Delhi)", takeHome: 50000, rent: 17000, transport: 500, commute: 15, relocation: 61000, career: 4 },
];
const newOffer = (i: number): OfferForm => ({ id: `offer-${i}`, name: `Offer ${String.fromCharCode(65 + i)}`, takeHome: 0, varTakeHome: 0, fixedGross: 0, taxPct: 0, ctc: 0, rent: 0, transport: 0, commute: 0, relocation: 0, career: 3, ...(i < 2 ? SAMPLE_OFFERS[i] : {}) });
const z = (n: number) => (n > 0 ? n : undefined);

export function JobOffersTab({ profile }: { profile: FinancialProfile }) {
  const [offers, setOffers] = useState<OfferForm[]>([newOffer(0), newOffer(1)]);
  const [w, setW] = useState({ surplus: 3, career: 1, commute: 1 });
  const [res, setRes] = useState<OfferComparison | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const up = (i: number, d: Partial<OfferForm>) => setOffers(offers.map((o, j) => (j === i ? { ...o, ...d } : o)));
  const run = async () => {
    setBusy(true); setErr(null);
    const body: { offers: JobOffer[]; weights: typeof w } = { weights: w, offers: offers.map((o) => ({ id: o.id, name: o.name || o.id, takeHomeMonthlyFixed: z(o.takeHome), variableTakeHomeMonthly: z(o.varTakeHome), fixedGrossAnnual: z(o.fixedGross), effectiveTaxRatePct: o.taxPct > 0 ? o.taxPct : undefined, ctcAnnual: z(o.ctc), rent: z(o.rent), transport: z(o.transport), commuteMinutes: z(o.commute), relocationCost: z(o.relocation), careerFit: o.career })) };
    try { setRes(await api.post<OfferComparison>(`/profiles/${profile.id}/job-offers/compare`, body)); } catch (e) { setErr(describeError(e)); setRes(null); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-6">
      <Notice tone="info" title="Take-home, not CTC">Enter your estimated monthly take-home for each offer. If you only know gross pay, add an effective tax rate you trust. Divagram will not guess your tax, and CTC alone cannot be turned into take-home.</Notice>
      <div className="grid gap-6 lg:grid-cols-2">
        {offers.map((o, i) => (
          <Section key={o.id} title={o.name} aside={offers.length > 1 && <button className="text-[13px] text-bad underline" onClick={() => setOffers(offers.filter((_, j) => j !== i))}>Remove</button>}>
            <TextField label="Offer name" value={o.name} onChange={(v) => up(i, { name: v })} />
            <p className="mb-3 mt-5 text-[14px] font-semibold text-ink">Pay</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField label="Take-home a month (fixed)" prefix="₹" optional value={o.takeHome} onChange={(v) => up(i, { takeHome: v })} />
              <NumberField label="Take-home variable pay a month" prefix="₹" optional value={o.varTakeHome} onChange={(v) => up(i, { varTakeHome: v })} hint="Left out of the cautious figure." />
              <NumberField label="Fixed gross a year" prefix="₹" optional value={o.fixedGross} onChange={(v) => up(i, { fixedGross: v })} />
              <NumberField label="Effective tax rate" suffix="%" optional max={60} value={o.taxPct} onChange={(v) => up(i, { taxPct: v })} />
              <NumberField label="CTC a year" prefix="₹" optional value={o.ctc} onChange={(v) => up(i, { ctc: v })} hint="Context only." />
            </div>
            <p className="mb-3 mt-5 text-[14px] font-semibold text-ink">Living there (blank keeps today's figure)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <NumberField label="Rent a month" prefix="₹" optional value={o.rent} onChange={(v) => up(i, { rent: v })} />
              <NumberField label="Transport a month" prefix="₹" optional value={o.transport} onChange={(v) => up(i, { transport: v })} />
              <NumberField label="Commute (minutes one way)" optional value={o.commute} onChange={(v) => up(i, { commute: v })} />
              <NumberField label="One-time relocation cost" prefix="₹" optional value={o.relocation} onChange={(v) => up(i, { relocation: v })} />
              <NumberField label="Career fit (1 to 5)" min={1} max={5} value={o.career} onChange={(v) => up(i, { career: Math.min(5, Math.max(1, v)) })} />
            </div>
          </Section>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-4">
        {offers.length < 3 && <Btn variant="quiet" onClick={() => setOffers([...offers, newOffer(offers.length)])}>Add another offer</Btn>}
        {(["surplus", "career", "commute"] as const).map((k) => <div key={k}><label className="label" htmlFor={`w-${k}`}>{k === "surplus" ? "Money left" : k === "career" ? "Career fit" : "Short commute"} weight {w[k]}</label><input id={`w-${k}`} type="range" min={0} max={5} value={w[k]} onChange={(e) => setW({ ...w, [k]: Number(e.target.value) })} className="w-32 accent-[var(--brand)]" /></div>)}
        <Btn onClick={run} disabled={busy}>{busy ? "Comparing…" : "Compare offers"}</Btn>
      </div>
      {err && <Notice tone="critical" title="Cannot compare yet">{err}</Notice>}
      {res && (
        <Section title="Comparison">
          <div className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead><tr className="border-b border-line"><th className="th">Offer</th><th className="th text-right">Take-home (fixed)</th><th className="th text-right">Left after savings (cautious)</th><th className="th text-right">With variable pay</th><th className="th text-right">Change vs today</th><th className="th text-right">Move paid back</th><th className="th text-right">Preference score</th></tr></thead>
            <tbody>{res.offers.map((o) => o.status === "needs_input" ? (
              <tr key={o.id} className="border-b border-line/70"><td className="td font-medium">{o.name}</td><td className="td" colSpan={6}><Notice tone="notice">{o.missing.join(" ")}</Notice></td></tr>
            ) : (
              <tr key={o.id} className={`border-b border-line/70 ${res.ranking[0] === o.id ? "bg-brand-soft/50" : ""}`}>
                <td className="td"><p className="font-medium">{o.name}</p>{res.ranking[0] === o.id && <p className="text-[12.5px] text-brand">Highest score for your weights</p>}{o.notes.map((n, i) => <p key={i} className="text-[12.5px] text-muted">{n}</p>)}</td>
                <td className="td num text-right">{inr(o.takeHomeFixed)}<p className="text-[12.5px] text-muted">{o.takeHomeSource === "manual" ? "entered by you" : "from your tax rate"}</p></td>
                <td className="td num text-right">{inr(o.conservativeRemaining)}</td><td className="td num text-right">{o.takeHomeVariable ? inr(o.expectedRemaining) : "-"}</td>
                <td className="td num text-right">{inr(o.vsCurrent)}</td><td className="td num text-right">{o.paybackMonths === null ? "-" : `${o.paybackMonths} mo`}</td><td className="td num text-right">{o.score}</td>
              </tr>))}</tbody></table></div>
          {res.notes.map((n, i) => <p key={i} className="mt-2 text-[13px] text-muted">{n}</p>)}
        </Section>
      )}
    </div>
  );
}
