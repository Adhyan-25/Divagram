import { inr, inrRange } from "../../services/format";
import { Notice } from "../../components/ui";
import type { RankedCandidate } from "../../types";
import { SafetyBadge, SafetyChecks } from "./Safety";
import type { Eval } from "./types";

export function ChoiceDetail({ ev, title, rank }: { ev: Eval; title?: string; rank?: RankedCandidate }) {
  const c = ev.candidate, s = ev.scenario, b = s.scenario.budget;
  const delayed = s.diff.goals.filter((g) => (g.delayMonths ?? 0) > 0 || g.becameUnreachable);
  return (
    <div className="space-y-5">
      {title && <h3 className="text-[22px]">{title} <span className="text-[15px] text-muted">{c.accommodationLabel}</span></h3>}
      <Notice tone={b.status === "ok" ? "ok" : "warning"} title={s.headline}>
        {s.changes.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-5">{s.changes.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        {s.tradeoffs.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5">{s.tradeoffs.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      </Notice>
      <dl className="num grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-[14px]">
        <dt className="text-muted">Rent</dt><dd>{inrRange(c.costs.rent)}</dd><dt className="text-muted">Utilities</dt><dd>{inrRange(c.costs.utilities)}</dd><dt className="text-muted">Food</dt><dd>{inrRange(c.costs.food)}</dd><dt className="text-muted">Getting to work</dt><dd>{inrRange(c.costs.transport)}</dd>
        <dt className="border-t border-line pt-1.5 font-medium">Monthly living cost</dt><dd className="border-t border-line pt-1.5 font-medium">{inrRange(c.costs.total)}</dd>
        <dt className="text-muted">Left each month (typical)</dt><dd>{inr(b.availableAfterCommitments)}</dd><dt className="text-muted">After your savings target</dt><dd className={b.remainingAfterSavings < 0 ? "text-bad" : ""}>{inr(b.remainingAfterSavings)}</dd>
        <dt className="text-muted">Commute, one way</dt><dd>{c.commute.minutes.min} to {c.commute.minutes.max} min</dd>
        <dt className="text-muted">Time on the road</dt><dd>about {c.commute.hoursPerMonth} hours a month</dd>
      </dl>
      {c.commute.note && <div><p className="text-[13px] font-medium text-muted">Getting to work</p><p className="mt-1 text-[14px]">{c.commute.note}</p></div>}
      <div><p className="text-[13px] font-medium text-muted">Upfront cash</p><dl className="num mt-1 grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-[14px]"><dt>Moving and broker fee (gone)</dt><dd>{inr(c.upfront.nonRefundable)}</dd><dt>Security deposit (refundable)</dt><dd>{inr(c.upfront.refundableDeposit)}</dd><dt className="font-medium">Total needed</dt><dd className="font-medium">{inr(c.upfront.total)}</dd></dl>
        <p className="hint">{c.upfront.funding === "free_savings" ? "Covered by your free savings." : c.upfront.funding === "uses_reserve" ? "Free savings fall short, so part comes from your emergency reserve." : "More than all your savings."}</p></div>
      {delayed.length > 0 && <div><p className="text-[13px] font-medium text-muted">Goals affected</p><ul className="mt-1 space-y-1 text-[14px]">{delayed.map((g) => <li key={g.id}>{g.name}: {g.becameUnreachable ? "no longer funded" : `${g.delayMonths} ${g.delayMonths === 1 ? "month" : "months"} later`}</li>)}</ul></div>}
      <div><p className="text-[13px] font-medium text-muted">Typical weather</p>
        <table className="mt-1 w-full text-[13.5px]"><tbody>{(["summer", "monsoon", "winter"] as const).map((k) => <tr key={k} className="border-t border-line"><td className="py-1 capitalize">{k}</td><td className="num py-1">{ev.climate[k].tempC.min} to {ev.climate[k].tempC.max} °C</td><td className="py-1 text-muted">{ev.climate[k].humidity} humidity, {ev.climate[k].rainfall} rain</td></tr>)}</tbody></table></div>
      <div><p className="text-[13px] font-medium text-muted">Safety</p>
        {c.safety ? <div className="mt-1.5"><SafetyBadge safety={c.safety} large /><ul className="mt-2 list-disc space-y-0.5 pl-5 text-[14px]">{c.safety.reasons.map((x, i) => <li key={i}>{x}</li>)}</ul></div> : <p className="mt-1 text-[14px] text-muted">No rating for this area yet.</p>}
        <SafetyChecks /></div>
      {rank && <div><p className="text-[13px] font-medium text-muted">Why it ranks here</p><ul className="mt-1 list-disc space-y-1 pl-5 text-[13.5px]">{rank.reasons.map((x, i) => <li key={i}>{x}</li>)}{rank.tradeoffs.map((x, i) => <li key={`t${i}`}>{x}</li>)}</ul></div>}
    </div>
  );
}
