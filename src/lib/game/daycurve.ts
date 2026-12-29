// The thrust curve of the day: one curve of thrust for everybody on a date, and a port to be drawn on the drawing board whose thrust follows it. Pure.
//
//   dayPort(date)     the motor whose firing is the curve. Its port has only what the board can hold: whole tenths of a millimetre and of a degree
//   dayStart(date)    the same motor with a round bore, to start from: case, propellant, length and throat are given, and only the port is the player's
//   offBy(a, b)       the result: the mean distance between two curves of thrust, as a share of the mean thrust of the second one
//   sayOff, readDays, putDay   the words of the result, and what the browser keeps of it
//
// No points and no medals. The curve goes with the date of UTC, as the contract of the day does.
import { stream } from './make.ts';
import { SANDBOX, burnBackOf, readDesign, setCorners, sizeThroat } from './contract.ts';
import { STARTS, degOf, handOf, radiiOf, setArms, setRound, shareOf, startFrom } from './handport.ts';
import { portToThroat, type Firing, type MotorDesign } from './motor.ts';

const dayNo = (date: string) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date), at = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; if (!m || new Date(at).toISOString().slice(0, 10) !== date) throw new RangeError(`"${date}" is no date`); return Math.round(at / 864e5); };
const kept = new Map<string, MotorDesign>();
/** One of the shapes of the board, changed in its arms, in every radius and in the angles between, until it burns sensibly. The round one is left to start from. */
export function dayPort(date: string): MotorDesign {
  const had = kept.get(date); if (had) return had; const day = dayNo(date), bench = startFrom(SANDBOX, 'round'), shapes = STARTS.filter((s) => s.key !== 'round'); let best = bench, least = Infinity;
  for (let go = 0; go < 12 && least > 0; go++) {
    const r = stream(day, 1903, go), near = (k: number) => 1 + k * (2 * r() - 1); let d = startFrom(SANDBOX, shapes[Math.floor(r() * shapes.length)].key); const [lo, hi] = radiiOf(d);
    d = setArms(d, handOf(d).arms + Math.floor(3 * r()) - 1); const p = handOf(d), by = near(0.08), last = p.pts.length - 1;
    d = setCorners(d, p.pts.map(([u, q], i): [number, number] => [i && i < last ? shareOf(p, +(degOf(p, u) * near(0.15)).toFixed(1)) : u, Math.min(hi, Math.max(lo, +(q * by * near(0.1)).toFixed(1)))])); if (!p.curve && r() < 0.6) d = setRound(d, 1 + Math.floor(4 * r()));
    const bb = burnBackOf(d); d = sizeThroat(d, +(5.5 + 3 * r()).toFixed(1), bb); const bad = Math.max(0, 1.8 - portToThroat(d, bb)) + 3 * Math.max(0, bb.sliverFraction - 0.25); if (bad < least) { least = bad; best = d; }
  }
  if (kept.size > 8) kept.clear(); kept.set(date, best); return best;
}
/** The motor of the day with a round bore. */
export const dayStart = (date: string): MotorDesign => { const d = dayPort(date); return { ...d, port: startFrom(d, 'round').port }; };

/** Thrust at a time, N: straight between two pictures of a firing, and nothing after the last one. */
const at = (f: Firing, t: number, from: { i: number }) => { const q = f.frames; if (t >= q[q.length - 1].t) return 0; while (from.i < q.length - 2 && q[from.i + 1].t < t) from.i++; const a = q[from.i], b = q[from.i + 1]; return a.F + ((b.F - a.F) * Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)))); };
/** The area between two curves of thrust ÷ the area under the second one, until both are over. 0: the same curve. */
export function offBy(a: Pick<Firing, 'frames'>, b: Pick<Firing, 'frames'>, n = 1200): number {
  const T = Math.max(a.frames[a.frames.length - 1].t, b.frames[b.frames.length - 1].t), i = { i: 0 }, j = { i: 0 }; let gap = 0, all = 0; for (let k = 0; k < n; k++) { const t = ((k + 0.5) * T) / n, y = at(b as Firing, t, j); gap += Math.abs(at(a as Firing, t, i) - y); all += y; } return gap / all;
}
export const pcOff = (off: number) => `${(100 * off).toFixed(1)}%`;
export const sayOff = (off: number) => (off < 0.01 ? 'You could lay one over the other.' : off < 0.03 ? 'Very close.' : off < 0.08 ? 'Close. The rest is in the corners.' : off < 0.2 ? 'The family is right, or nearly.' : 'A long way off. Try another shape to start from.');
/** What a player sends to a friend. The link opens the drawing board on the curve of that day. */
export const dayText = (name: string, date: string, off: number, page: string) => `Thrust curve of ${name}: my port is ${pcOff(off)} off.\nRocket Engineer Simulator 2027, ${page}#curve=${date}`;
/** The date in an address, or null. No day before the first one and none that is still to come. */
export const curveIn = (hash: string, today: string): string | null => { const m = /^#curve=(\d{4}-\d\d-\d\d)$/.exec(hash), d = m && new Date(`${m[1]}T12:00:00Z`); return m && d && !Number.isNaN(+d) && d.toISOString().startsWith(m[1]) && m[1] >= '2026-12-25' && m[1] <= today ? m[1] : null; };

// ---- what the browser keeps: for each date the nearest port so far ----
export const DAYS_KEY = 'refdb-motor-daycurve';
export type Days = Record<string, { off: number; port: unknown }>;
/** What was kept, without what is broken. A port is looked at again when it comes back to the board (bestOf). */
export function readDays(text: string | null): Days {
  try { const v = JSON.parse(text ?? '') as Days; if (!v || typeof v !== 'object' || Array.isArray(v)) return {}; return Object.fromEntries(Object.entries(v).filter(([k, q]) => /^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(q?.off) && q.off >= 0).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 60).map(([k, q]) => [k, { off: q.off, port: q.port }])); } catch { return {}; }
}
/** With this result, if it is the best of its day. */
export const putDay = (days: Days, date: string, off: number, port: unknown): Days => (days[date] && days[date].off <= off ? days : { ...days, [date]: { off, port } });
/** The motor of the day with the port that was kept, or null when it is none that the board can hold. */
export const bestOf = (days: Days, date: string): MotorDesign | null => { const q = days[date], d = q ? readDesign({ ...dayStart(date), port: q.port }) : null; return d?.port.kind === 'drawn' ? d : null; };
export const sayDays = (days: Days, date: string): string => { const n = Object.keys(days).length, b = days[date]; return b ? `Best today ${pcOff(b.off)} off.${n > 1 ? ` ${n} days drawn.` : ''}` : n ? `Not drawn yet today. ${n} ${n === 1 ? 'day' : 'days'} drawn before.` : ''; };
