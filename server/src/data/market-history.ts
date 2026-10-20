/**
 * Past market data for Indian savers, by financial year (April to March).
 *
 * Sources (all public, official):
 * - Nifty 50: annual average of daily closing values. RBI Handbook of Statistics on Indian Economy,
 *   Table 181 (2024-25 edition, Aug 2025) and Table 184 (2022-23 edition, Sep 2023); source NSE.
 * - Gold: average price in Mumbai, Rs per 10 grams. RBI Handbook 2024-25, Table 38.
 * - Bank fixed deposits: weighted average domestic term deposit rate on outstanding deposits, % at end-March.
 *   RBI Handbook 2024-25, Table 62 (Structure of Interest Rates).
 * - Inflation: all-India CPI (combined) inflation, % annual average, as published by MoSPI and reported by RBI.
 *
 * Averages smooth out falls inside a year, so each option also carries a plain-language note about its worst stretch.
 */
export interface MarketYear {
  year: string;
  nifty50: number;
  goldPer10g: number;
  fdRatePct: number;
  cpiInflationPct: number;
}

export const MARKET_HISTORY: MarketYear[] = [
  { year: "2015-16", nifty50: 7983.79, goldPer10g: 26534.26, fdRatePct: 7.73, cpiInflationPct: 4.9 },
  { year: "2016-17", nifty50: 8421.19, goldPer10g: 29665.28, fdRatePct: 6.97, cpiInflationPct: 4.5 },
  { year: "2017-18", nifty50: 10030.13, goldPer10g: 29300.08, fdRatePct: 6.67, cpiInflationPct: 3.6 },
  { year: "2018-19", nifty50: 10859.51, goldPer10g: 31193.41, fdRatePct: 6.89, cpiInflationPct: 3.4 },
  { year: "2019-20", nifty50: 11487.96, goldPer10g: 37017.91, fdRatePct: 6.38, cpiInflationPct: 4.8 },
  { year: "2020-21", nifty50: 12016.89, goldPer10g: 48723.22, fdRatePct: 5.28, cpiInflationPct: 6.2 },
  { year: "2021-22", nifty50: 16662.74, goldPer10g: 47999.25, fdRatePct: 5.03, cpiInflationPct: 5.5 },
  { year: "2022-23", nifty50: 17335.92, goldPer10g: 52730.77, fdRatePct: 5.13, cpiInflationPct: 6.7 },
  { year: "2023-24", nifty50: 19978.28, goldPer10g: 60623.95, fdRatePct: 6.89, cpiInflationPct: 5.4 },
  { year: "2024-25", nifty50: 23776.71, goldPer10g: 75841.87, fdRatePct: 7.11, cpiInflationPct: 4.6 },
];

/** Term deposit rates (1 to 3 years) at five major banks, end-March 2025. RBI Handbook 2024-25, Table 62. */
export const CURRENT_FD_RANGE = { min: 6.7, max: 7.25, asOf: "March 2025" };
/** Public Provident Fund rate notified by the Government of India; unchanged since April 2020. */
export const PPF_RATE_PCT = 7.1;
