import { describe, it, expect } from "vitest";
import { judgeOptions, pastPerformance, OPTION_SPECS } from "../src/engines/investment-planning/options";
import { MARKET_HISTORY } from "../src/data/market-history";

const fitOf = (r: ReturnType<typeof judgeOptions>, id: string) => r.find((o) => o.id === id)!.fit;

describe("investment options", () => {
  it("keeps a goal six months away in safe, fixed-return options", () => {
    const r = judgeOptions({ months: 6, band: "capital_preservation" });
    expect(fitOf(r, "fd_rd")).toBe("fits");
    for (const id of ["ppf", "gold", "nifty50_sip", "flexicap_sip"]) expect(fitOf(r, id)).toBe("not_for_this");
    expect(r[0].id).toBe("fd_rd"); // fits are listed first
  });
  it("opens up market options for a long goal when the situation can bear the risk", () => {
    const r = judgeOptions({ months: 120, band: "growth" });
    for (const id of ["fd_rd", "gold", "nifty50_sip", "flexicap_sip"]) expect(fitOf(r, id)).toBe("fits");
    expect(fitOf(r, "ppf")).toBe("careful"); // 10 years is inside the 15-year lock
  });
  it("never lets a long timeline override a low risk band", () => {
    const r = judgeOptions({ months: 240, band: "conservative" });
    expect(fitOf(r, "nifty50_sip")).toBe("not_for_this");
    expect(fitOf(r, "gold")).toBe("fits");
    expect(fitOf(r, "ppf")).toBe("fits");
  });
  it("names only broad options, never a specific fund or share", () => {
    for (const o of OPTION_SPECS) expect(o.name).not.toMatch(/HDFC|SBI|ICICI|Axis|Nippon|Parag|Reliance|Tata/i);
  });
});

describe("past performance from official data", () => {
  const p = pastPerformance({ lumpSum: 100000, monthly: 5000 });
  it("grows a lump sum in line with the index", () => {
    const last = MARKET_HISTORY[MARKET_HISTORY.length - 1], first = MARKET_HISTORY[0];
    expect(p.lumpSum.points.at(-1)!.nifty50).toBe(Math.round(100000 * last.nifty50 / first.nifty50));
    expect(p.period).toEqual({ from: "2015-16", to: "2024-25", years: 9 });
    const nifty = p.summary.find((s) => s.key === "nifty50")!;
    expect(nifty.cagrPct).toBeGreaterThan(12); expect(nifty.cagrPct).toBeLessThan(14);
  });
  it("compounds FD rates and inflation year by year", () => {
    const fd = p.summary.find((s) => s.key === "fd")!, prices = p.summary.find((s) => s.key === "prices")!;
    expect(fd.lumpSumFinal).toBeGreaterThan(160000); expect(fd.lumpSumFinal).toBeLessThan(180000);
    expect(prices.lumpSumFinal).toBeGreaterThan(145000); expect(prices.lumpSumFinal).toBeLessThan(165000);
  });
  it("adds up SIP instalments and reports the worst year", () => {
    expect(p.sip.invested).toBe(5000 * 12 * 10);
    const gold = p.summary.find((s) => s.key === "gold")!;
    expect(gold.worstYear).toBe("2021-22"); expect(gold.worstYearPct).toBeLessThan(0);
    expect(p.yearly).toHaveLength(9);
  });
});
