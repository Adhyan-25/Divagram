export const inr = (n: number | null | undefined) => (n === null || n === undefined || Number.isNaN(n) ? "-" : `${n < 0 ? "-" : ""}₹${Math.round(Math.abs(n)).toLocaleString("en-IN")}`);
export const inrRange = (r: { min: number; max: number }) => (Math.round(r.min) === Math.round(r.max) ? inr(r.min) : `${inr(r.min)} to ${inr(r.max)}`);
export const pctFmt = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;
export const months = (n: number | null | undefined) => (n === null || n === undefined ? "-" : `${n.toFixed(1)} months`);
export const dateFmt = (iso: string | null | undefined) => (iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" }) : "-");
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addMonthsISO = (m: number) => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); };
export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}`;

/** ₹2.98 L style for chart axes and compact tables. */
export const lakh = (v: number) => (Math.abs(v) >= 100000 ? `₹${(v / 100000).toFixed(Math.abs(v) >= 1000000 ? 1 : 2)} L` : inr(v));
/** +12.3% / -4.0% */
export const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
