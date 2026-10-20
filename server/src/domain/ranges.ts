/** Uncertain costs are carried as ranges rather than a single falsely precise number. */
export interface Range { min: number; max: number }
export const mid = (r: Range) => (r.min + r.max) / 2;
export const addRanges = (...rs: Range[]): Range => rs.reduce((a, r) => ({ min: a.min + r.min, max: a.max + r.max }), { min: 0, max: 0 });
export const scaleRange = (r: Range, f: number): Range => ({ min: r.min * f, max: r.max * f });
export const roundRange = (r: Range): Range => ({ min: Math.round(r.min), max: Math.round(r.max) });
