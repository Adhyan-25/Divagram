import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { inr, lakh, signed } from "../../services/format";
import { Segmented, Section } from "../../components/ui";
import { CHART } from "../../theme/charts";
import type { PastPerformance, SeriesKey } from "../../types";

type View = "lump" | "sip" | "yearly";

export function PastData({ past }: { past: PastPerformance }) {
  const [view, setView] = useState<View>("lump");
  const sipLabel = `${inr(past.sip.monthly)} a month`;
  const lumpData = past.lumpSum.points;
  const sipData = past.sip.points.map((p, i) => ({ ...p, invested: past.sip.monthly * 12 * (i + 1) }));
  const lines: { key: SeriesKey | "invested"; label: string; dashed?: boolean }[] = view === "sip"
    ? [{ key: "nifty50", label: "Nifty 50" }, { key: "gold", label: "Gold" }, { key: "fd", label: "Bank FD" }, { key: "invested", label: "Money put in", dashed: true }]
    : [{ key: "nifty50", label: "Nifty 50" }, { key: "gold", label: "Gold" }, { key: "fd", label: "Bank FD" }, { key: "prices", label: "Prices (inflation)", dashed: true }];
  const caption = view === "lump"
    ? `What ₹1 lakh put in during ${past.period.from} was worth each year`
    : view === "sip" ? `What ${sipLabel} from ${past.period.from} had grown to (${lakh(past.sip.invested)} put in)`
    : "How much each option rose or fell each year";

  return (
    <Section title="How these did in the past" aside={
      <Segmented ariaLabel="Chart view" value={view} onChange={setView} options={[{ value: "lump", label: "₹1 lakh once" }, { value: "sip", label: sipLabel }, { value: "yearly", label: "Year by year" }]} />
    }>
      <p className="mb-3 text-[14px] text-muted">{caption}, {past.period.from} to {past.period.to}.</p>
      <div className="h-72" role="img" aria-label={caption}>
        <ResponsiveContainer width="100%" height="100%">
          {view === "yearly" ? (
            <ComposedChart data={past.yearly} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="year" fontSize={12} tickMargin={6} />
              <YAxis fontSize={12} width={48} tickFormatter={(v) => `${v}%`} />
              <ReferenceLine y={0} stroke={CHART.axisReference} />
              <Tooltip formatter={(v: number, n: string) => [signed(v), n]} cursor={{ fill: CHART.cursor }} />
              <Legend />
              <Bar dataKey="nifty50" name="Nifty 50" fill={CHART.past.nifty50} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Bar dataKey="gold" name="Gold" fill={CHART.past.gold} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Bar dataKey="fd" name="Bank FD" fill={CHART.past.fd} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              <Line dataKey="prices" name="Prices (inflation)" stroke={CHART.past.prices} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            </ComposedChart>
          ) : (
            <LineChart data={view === "sip" ? sipData : lumpData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="year" fontSize={12} tickMargin={6} />
              <YAxis fontSize={12} width={64} tickFormatter={lakh} />
              <Tooltip formatter={(v: number, n: string) => [lakh(v), n]} />
              <Legend />
              {lines.map((l) => <Line key={l.key} dataKey={l.key} name={l.label} stroke={CHART.past[l.key]} strokeWidth={l.key === "gold" ? 2.5 : 2} strokeDasharray={l.dashed ? "5 4" : undefined} dot={l.dashed ? false : { r: 2.5 }} isAnimationActive={false} />)}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[620px]">
          <thead><tr className="border-b border-line">
            <th className="th">Option</th><th className="th text-right">₹1 lakh once became</th><th className="th text-right">Average a year</th><th className="th text-right">{sipLabel} became</th><th className="th text-right">Weakest year</th>
          </tr></thead>
          <tbody>{past.summary.map((s) => (
            <tr key={s.key} className="border-b border-line/70">
              <td className="td"><span className="mr-2 inline-block h-2.5 w-2.5 rounded-[3px] align-middle" style={{ background: CHART.past[s.key] }} />{s.label}</td>
              <td className="td num text-right font-semibold">{lakh(s.lumpSumFinal)}</td>
              <td className="td num text-right">{s.cagrPct.toFixed(1)}%</td>
              <td className="td num text-right">{lakh(s.sipFinal)}</td>
              <td className="td num text-right">{signed(s.worstYearPct)} <span className="text-muted">in {s.worstYear}</span></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <ul className="mt-3 space-y-0.5 text-[12.5px] text-muted">
        <li>The {sipLabel} plan puts in {lakh(past.sip.invested)} in total over the {past.period.years + 1} years.</li>
        {past.notes.map((n, i) => <li key={i}>{n} {i === 0 && "The Nifty 50, for example, fell about 38% between January and March 2020."}</li>)}
      </ul>
    </Section>
  );
}
