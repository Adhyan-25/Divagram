import { round2 } from "../../domain/money.js";
import { CURRENT_FD_RANGE, MARKET_HISTORY, PPF_RATE_PCT, type MarketYear } from "../../data/market-history.js";
import { RISK_BANDS, RISK_BAND_LABELS, type RiskBand } from "./risk.js";

/**
 * Where money for a goal could be kept: broad, generic options (never a named product, never a stock tip), each judged
 * against the goal's timeline and the risk band the user's situation can bear. Past figures come from official data.
 */
export type OptionId = "fd_rd" | "ppf" | "gold" | "nifty50_sip" | "flexicap_sip";
export type Fit = "fits" | "careful" | "not_for_this";
export const FIT_LABELS: Record<Fit, string> = { fits: "Fits this goal", careful: "Possible, with care", not_for_this: "Not for this goal" };

export interface OptionSpec {
  id: OptionId; name: string; what: string;
  risk: "Very low" | "Medium" | "High";
  access: string; returns: string; worstStretch: string; fitsBecause: string;
  /** Lowest risk band at which this option is reasonable. */
  minBand: RiskBand;
  /** Shortest timeline it usually suits. */
  minMonths: number;
  lockMonths?: number;
  /** Which past-data series illustrates it, if any. */
  series?: "nifty50" | "gold" | "fd";
}
export interface OptionResult extends OptionSpec { fit: Fit; fitLabel: string; reason: string }

export interface SeriesPoint { year: string; nifty50: number; gold: number; fd: number; prices: number }
export type SeriesKey = "nifty50" | "gold" | "fd" | "prices";
export const SERIES_LABELS: Record<SeriesKey, string> = { nifty50: "Nifty 50", gold: "Gold", fd: "Bank FD", prices: "Prices (inflation)" };
export interface PastPerformance {
  period: { from: string; to: string; years: number };
  lumpSum: { amount: number; points: SeriesPoint[] };
  sip: { monthly: number; invested: number; points: SeriesPoint[] };
  yearly: SeriesPoint[];
  summary: { key: SeriesKey; label: string; lumpSumFinal: number; cagrPct: number; sipFinal: number; worstYear: string; worstYearPct: number }[];
  notes: string[];
}

const pctChange = (a: number, b: number) => (b / a - 1) * 100;
const cagr = (start: number, end: number, years: number) => (Math.pow(end / start, 1 / years) - 1) * 100;

/** What ₹X once, or ₹Y every month, would have become in each option, year by year. */
export function pastPerformance(opts: { lumpSum?: number; monthly?: number } = {}, data: MarketYear[] = MARKET_HISTORY): PastPerformance {
  const lump = opts.lumpSum ?? 100000, monthly = opts.monthly ?? 5000, yearlyIn = monthly * 12;
  const first = data[0], years = data.length - 1;

  // Lump sum invested at the start of the period.
  const lumpPoints: SeriesPoint[] = [];
  let fd = lump, prices = lump;
  data.forEach((d, i) => {
    if (i > 0) { fd *= 1 + d.fdRatePct / 100; prices *= 1 + d.cpiInflationPct / 100; }
    lumpPoints.push({ year: d.year, nifty50: Math.round(lump * d.nifty50 / first.nifty50), gold: Math.round(lump * d.goldPer10g / first.goldPer10g), fd: Math.round(fd), prices: Math.round(prices) });
  });

  // Monthly SIP: each year's 12 instalments buy at that year's average price; deposits earn about half a year's interest
  // in the year they go in. "Prices" shows what the same instalments would need to grow to just to keep up with inflation.
  const sipPoints: SeriesPoint[] = [];
  let nUnits = 0, gUnits = 0, fdBal = 0, priceBal = 0;
  data.forEach((d) => {
    nUnits += yearlyIn / d.nifty50; gUnits += yearlyIn / d.goldPer10g;
    fdBal = fdBal * (1 + d.fdRatePct / 100) + yearlyIn * (1 + d.fdRatePct / 200);
    priceBal = priceBal * (1 + d.cpiInflationPct / 100) + yearlyIn * (1 + d.cpiInflationPct / 200);
    sipPoints.push({ year: d.year, nifty50: Math.round(nUnits * d.nifty50), gold: Math.round(gUnits * d.goldPer10g), fd: Math.round(fdBal), prices: Math.round(priceBal) });
  });

  const yearly: SeriesPoint[] = data.slice(1).map((d, i) => ({
    year: d.year, nifty50: round2(pctChange(data[i].nifty50, d.nifty50)), gold: round2(pctChange(data[i].goldPer10g, d.goldPer10g)), fd: d.fdRatePct, prices: d.cpiInflationPct,
  }));

  const last = lumpPoints[lumpPoints.length - 1], lastSip = sipPoints[sipPoints.length - 1];
  const summary = (["nifty50", "gold", "fd", "prices"] as SeriesKey[]).map((key) => {
    const worst = yearly.reduce((w, y) => (y[key] < w[key] ? y : w), yearly[0]);
    return { key, label: SERIES_LABELS[key], lumpSumFinal: last[key], cagrPct: round2(cagr(lump, last[key], years)), sipFinal: lastSip[key], worstYear: worst.year, worstYearPct: worst[key] };
  });

  return {
    period: { from: first.year, to: data[data.length - 1].year, years },
    lumpSum: { amount: lump, points: lumpPoints },
    sip: { monthly, invested: yearlyIn * data.length, points: sipPoints },
    yearly, summary,
    notes: [
      "Yearly averages for April to March. Averages smooth out falls inside a year.",
      "Nifty 50 figures leave out dividends. FD figures are before tax.",
      "Past results do not predict future returns.",
    ],
  };
}

const growthOf = (key: "nifty50" | "goldPer10g") => cagr(MARKET_HISTORY[0][key], MARKET_HISTORY[MARKET_HISTORY.length - 1][key], MARKET_HISTORY.length - 1).toFixed(1);
const period = `${MARKET_HISTORY[0].year} to ${MARKET_HISTORY[MARKET_HISTORY.length - 1].year}`;

export const OPTION_SPECS: OptionSpec[] = [
  {
    id: "fd_rd", name: "Bank FD or RD", series: "fd", risk: "Very low", minBand: "capital_preservation", minMonths: 0,
    what: "Put a lump sum (FD) or a fixed amount every month (RD) in a bank for a set time.",
    access: "Can be closed early with a small interest penalty",
    returns: `${CURRENT_FD_RANGE.min}% to ${CURRENT_FD_RANGE.max}% a year at major banks for 1 to 3 years (${CURRENT_FD_RANGE.asOf})`,
    worstStretch: "Rates fell to about 5% in 2020 to 2022 before rising again. Interest is taxed at your income-tax rate.",
    fitsBecause: "Your money stays safe and you know the return in advance, so it suits a fixed date.",
  },
  {
    id: "ppf", name: "Public Provident Fund (PPF)", risk: "Very low", minBand: "capital_preservation", minMonths: 84, lockMonths: 180,
    what: "A government savings scheme. You can put in up to ₹1.5 lakh a year.",
    access: "Locked for 15 years; part can be withdrawn from year 7",
    returns: `${PPF_RATE_PCT}% a year, tax-free. The government reviews the rate every quarter.`,
    worstStretch: "The rate has moved between 7.1% and 8.7% over the last ten years; your money itself never falls.",
    fitsBecause: "Safe and tax-free for very long goals such as retirement.",
  },
  {
    id: "gold", name: "Gold (gold ETF or gold fund)", series: "gold", risk: "Medium", minBand: "conservative", minMonths: 36,
    what: "Follows the price of gold without buying jewellery. You can start with a small amount.",
    access: "Can be sold on any working day",
    returns: `About ${growthOf("goldPer10g")}% a year from ${period}`,
    worstStretch: "The yearly average price fell about 12% between 2012-13 and 2015-16.",
    fitsBecause: "Often rises when shares fall, so a small share of savings in gold can steady the whole.",
  },
  {
    id: "nifty50_sip", name: "Nifty 50 index fund (monthly SIP)", series: "nifty50", risk: "High", minBand: "balanced", minMonths: 60,
    what: "Owns India's 50 largest listed companies in one go, at low cost. A SIP puts in a fixed amount every month.",
    access: "Can be sold on any working day; money arrives in a few days",
    returns: `About ${growthOf("nifty50")}% a year from ${period}, before dividends`,
    worstStretch: "Fell about 38% between January and March 2020, then recovered by the end of that year.",
    fitsBecause: "The goal is far enough away to ride out falls, and costs are low.",
  },
  {
    id: "flexicap_sip", name: "Flexi-cap mutual fund (monthly SIP)", risk: "High", minBand: "growth", minMonths: 84,
    what: "A fund manager picks companies of any size. Results differ a lot from one fund to another.",
    access: "Can be sold on any working day; some funds charge a small fee in the first year",
    returns: "Varies by fund. Compare a fund's 5- and 10-year record with the Nifty 500 index, and its yearly cost.",
    worstStretch: "Can fall as much as or more than the Nifty 50 in a bad year, because it also holds smaller companies.",
    fitsBecause: "Long enough to ride out falls. Pick a fund with a steady record and low costs.",
  },
];

const span = (m: number) => (m >= 24 ? `${Math.round(m / 12)} years` : `${m} months`);

/** Judges every option against how far away the goal is and how much risk the user's situation can bear. */
export function judgeOptions(input: { months: number; band: RiskBand }, specs: OptionSpec[] = OPTION_SPECS): OptionResult[] {
  const bandIdx = RISK_BANDS.indexOf(input.band);
  const judged = specs.map((o): OptionResult => {
    const out = (fit: Fit, reason: string) => ({ ...o, fit, fitLabel: FIT_LABELS[fit], reason });
    if (o.lockMonths && input.months < o.lockMonths) {
      return input.months < o.minMonths
        ? out("not_for_this", `Locked for 15 years, and this goal is ${span(input.months)} away.`)
        : out("careful", "Locked for 15 years; only part of it can be taken out from year 7.");
    }
    if (bandIdx < RISK_BANDS.indexOf(o.minBand)) {
      return out("not_for_this", `Its value can drop sharply within months, and your situation suits "${RISK_BAND_LABELS[input.band]}" at most.`);
    }
    if (input.months < o.minMonths) {
      return out(input.months >= o.minMonths * 0.6 ? "careful" : "not_for_this", `Usually needs ${span(o.minMonths)} or more to ride out a fall; this goal is ${span(input.months)} away.`);
    }
    return out("fits", o.fitsBecause);
  });
  const order: Record<Fit, number> = { fits: 0, careful: 1, not_for_this: 2 };
  return judged.sort((a, b) => order[a.fit] - order[b.fit]);
}

export const OPTIONS_DISCLOSURE = "General options, not a recommendation of any specific fund, scheme or share. Past data does not predict future returns.";
