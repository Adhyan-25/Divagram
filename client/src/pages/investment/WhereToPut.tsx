import { Section, Pill } from "../../components/ui";
import type { OptionResult } from "../../types";

const FIT_TONE = { fits: "good", careful: "warn", not_for_this: "muted" } as const;
const RISK_TONE = { "Very low": "good", Medium: "warn", High: "bad" } as const;
const FIT_BOX = { fits: "bg-good-soft/70 text-good", careful: "bg-warn-soft/80 text-warn", not_for_this: "bg-soft text-muted" } as const;

export function WhereToPut({ items, goalName, months, disclosure }: { items: OptionResult[]; goalName: string; months: number; disclosure: string }) {
  const away = months >= 24 ? `${Math.round(months / 12)} years away` : `${months} months away`;
  return (
    <Section title="Where this money could go" aside={<span className="text-[13px] text-muted">{goalName}, {away}</span>}>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((o) => (
          <article key={o.id} className={`flex flex-col rounded-2xl border border-line bg-surface p-4 ${o.fit === "not_for_this" ? "opacity-75" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-[15.5px] leading-snug">{o.name}</h3>
              <Pill tone={FIT_TONE[o.fit]}>{o.fitLabel}</Pill>
            </div>
            <p className="mt-1 text-[13.5px] leading-snug text-muted">{o.what}</p>
            <dl className="mt-3 space-y-1.5 text-[13px] leading-snug">
              <div className="flex gap-3"><dt className="w-[74px] shrink-0 text-muted">Risk</dt><dd><Pill tone={RISK_TONE[o.risk]}>{o.risk}</Pill></dd></div>
              <div className="flex gap-3"><dt className="w-[74px] shrink-0 text-muted">Returns</dt><dd>{o.returns}</dd></div>
              <div className="flex gap-3"><dt className="w-[74px] shrink-0 text-muted">Taking out</dt><dd>{o.access}</dd></div>
              <div className="flex gap-3"><dt className="w-[74px] shrink-0 text-muted">Bad times</dt><dd>{o.worstStretch}</dd></div>
            </dl>
            <div className="mt-auto pt-3.5"><p className={`rounded-xl px-3 py-2 text-[13px] font-medium leading-snug ${FIT_BOX[o.fit]}`}>{o.reason}</p></div>
          </article>
        ))}
      </div>
      <p className="mt-4 text-[12.5px] text-muted">{disclosure}</p>
    </Section>
  );
}
