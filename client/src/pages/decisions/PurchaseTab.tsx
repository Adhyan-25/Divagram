import { useState } from "react";
import { api, describeError } from "../../services/api";
import { inr, dateFmt } from "../../services/format";
import { NumberField, TextField, DateField, SelectField, Check, Btn, Notice, Section } from "../../components/ui";
import type { FinancialProfile, PurchaseAnalysis } from "../../types";

export function PurchaseTab({ profile }: { profile: FinancialProfile }) {
  const [f, setF] = useState({ name: "Laptop for work", price: 55000, importance: "medium" as "low" | "medium" | "high" | "essential", desiredDate: "" });
  const [fin, setFin] = useState(false); const [fr, setFr] = useState({ annualRatePct: 12, tenureMonths: 12, downPaymentPct: 20 });
  const [alt, setAlt] = useState(false); const [al, setAl] = useState({ name: "", price: 0 });
  const [res, setRes] = useState<PurchaseAnalysis | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!f.name.trim() || f.price <= 0) { setErr("Name the purchase and enter a price above zero."); return; }
    setBusy(true); setErr(null);
    try { setRes(await api.post<PurchaseAnalysis>(`/profiles/${profile.id}/purchase/analyze`, { name: f.name, price: f.price, importance: f.importance, desiredDate: f.desiredDate || undefined, financing: fin ? fr : undefined, cheaperAlternative: alt && al.price > 0 ? { name: al.name || undefined, price: al.price } : undefined })); }
    catch (e) { setErr(describeError(e)); setRes(null); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-6">
      <Section>
        <div className="grid gap-4 sm:grid-cols-4">
          <TextField label="What are you buying?" value={f.name} onChange={(v) => setF({ ...f, name: v })} />
          <NumberField label="Price" prefix="₹" value={f.price} onChange={(v) => setF({ ...f, price: v })} />
          <SelectField label="How important is it?" value={f.importance} onChange={(v) => setF({ ...f, importance: v })} options={[{ value: "low", label: "Nice to have" }, { value: "medium", label: "Useful" }, { value: "high", label: "Important" }, { value: "essential", label: "Essential" }]} hint="Stricter buffers for nice-to-haves." />
          <DateField label="Wanted by (optional)" value={f.desiredDate} onChange={(v) => setF({ ...f, desiredDate: v })} />
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div><Check label="Consider financing" checked={fin} onChange={setFin} />{fin && <div className="mt-3 grid gap-3 sm:grid-cols-3"><NumberField label="Interest" suffix="% a year" value={fr.annualRatePct} max={200} onChange={(v) => setFr({ ...fr, annualRatePct: v })} /><NumberField label="Tenure" suffix="months" value={fr.tenureMonths} min={1} max={600} onChange={(v) => setFr({ ...fr, tenureMonths: Math.round(v) })} /><NumberField label="Down payment" suffix="%" value={fr.downPaymentPct} max={100} onChange={(v) => setFr({ ...fr, downPaymentPct: v })} /></div>}</div>
          <div><Check label="Compare a cheaper alternative" checked={alt} onChange={setAlt} />{alt && <div className="mt-3 grid gap-3 sm:grid-cols-2"><TextField label="Alternative" value={al.name} onChange={(v) => setAl({ ...al, name: v })} /><NumberField label="Its price" prefix="₹" value={al.price} onChange={(v) => setAl({ ...al, price: v })} /></div>}</div>
        </div>
        <div className="mt-5"><Btn onClick={run} disabled={busy}>{busy ? "Working it out…" : "Analyse purchase"}</Btn></div>
        {err && <div className="mt-3"><Notice tone="critical" title="Cannot analyse yet">{err}</Notice></div>}
      </Section>
      {res && (
        <Section title="What the numbers say">
          <Notice tone={res.recommendation.optionId ? "verdict" : "warning"} title={res.recommendation.headline}>
            <ul className="mt-1 list-disc space-y-1 pl-5">{res.recommendation.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
            {res.recommendation.tradeoffs.length > 0 && <p className={`mt-2 text-[13.5px] ${res.recommendation.optionId ? "text-white/65" : "text-muted"}`}>Other routes: {res.recommendation.tradeoffs.join(" · ")}</p>}
          </Notice>
          <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[820px]">
            <thead><tr className="border-b border-line"><th className="th">Option</th><th className="th text-right">Cash now</th><th className="th text-right">Free savings after</th><th className="th text-right">Reserve cover after</th><th className="th text-right">Monthly effect</th><th className="th text-right">Total cost</th><th className="th">When</th><th className="th">Fit</th></tr></thead>
            <tbody>{res.options.map((o) => (
              <tr key={o.id} className={`border-b border-line/70 ${res.recommendation.optionId === o.id ? "bg-brand-soft/50" : ""}`}>
                <td className="td"><p className="font-medium">{o.label}</p>{res.recommendation.optionId === o.id && <p className="text-[12.5px] text-brand">Suggested</p>}<ul className="mt-1 space-y-0.5 text-[12.5px] text-muted">{o.notes.map((n, i) => <li key={i}>{n}</li>)}{o.goalImpacts.map((g) => <li key={g.id} className="text-warn">{g.name}: {g.becameUnreachable ? "no longer funded" : `${g.delayMonths} mo later`}</li>)}</ul></td>
                <td className="td num text-right">{inr(o.cashNow)}</td><td className="td num text-right">{inr(o.remainingLiquid)}</td>
                <td className="td num text-right">{o.emergencyCoverageAfter === null ? "-" : `${o.emergencyCoverageAfter} mo`}{o.reserveUsed > 0 && <p className="text-[12.5px] text-bad">uses {inr(o.reserveUsed)}</p>}</td>
                <td className="td num text-right">{o.monthlyCashFlowChange ? inr(o.monthlyCashFlowChange) : "-"}</td>
                <td className="td num text-right">{inr(o.totalCost)}{o.financingCost > 0 && <p className="text-[12.5px] text-muted">{inr(o.financingCost)} interest</p>}</td>
                <td className="td num">{o.monthsToWait === null ? "Not possible" : o.monthsToWait === 0 ? "Now" : dateFmt(o.purchaseDate)}</td>
                <td className="td text-[13px] font-medium">{!o.feasible ? <span className="pill bg-bad-soft text-bad">Not feasible</span> : o.acceptable ? <span className="pill bg-good-soft text-good">Fits your plan</span> : <span className="pill bg-warn-soft text-warn">Possible, with cost</span>}</td>
              </tr>))}</tbody></table></div>
        </Section>
      )}
    </div>
  );
}
