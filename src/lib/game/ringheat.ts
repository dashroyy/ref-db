// The heat that the nozzle and the aft closure store in the burn and send into the end of the case afterwards. bondOf (heat.ts) has the end of the case behind its own insulation alone; this is the part that comes the other way.
// Checked against an independent program for the whole joint in two dimensions (ringheat.test): over 133 motors below 260 °C the hottest place of the case beyond the charge is 12 °C off (rms), from 24 °C too cold to 42 °C too hot. Above 260 °C it reads hotter than that program, by up to 118 °C. Pure: no DOM.
//
//   ringOf(d, f, line)   the hottest that the ring at the end of the case gets, and when. `line`: the end of the case behind its insulation, out of bondOf. `keep`: gets the ring moment by moment, for a picture
import { COOL, H_AIR, STATIONS, emitsOf, gasIn, intoMetal, steps, type Spot } from './heat.ts';
import { caseRi, closureOf, metalOf, type Firing, type MotorDesign } from './motor.ts';
import type { Pt } from './nozzlepath.ts';
import { jointOf } from './nozzleset.ts';
import { nozzlePath, nozzleStations, solidsOf, volumeOfPiece } from './outline.ts';
import { sizeOf } from './size.ts';

/**
 * The closure and the thick end of the case heat up as one piece. Its hottest place is not as hot as that piece would be: 0.91 of the rise, because the heat comes in at the throat and the ring is at the edge. With a blast tube the nozzle
 * stands far off at the end of a thin tube, and its heat never gets here. What counts then is the funnel in front of the tube, which is at the ring itself, and the ring gets hotter than the whole piece: 1.18. Both shares are fitted to the two-dimensional program.
 * `AREA`: what gives heat to the air, in circles of the closure's own size. `END`: how much of the case counts as its thick end, mm of a 200 mm motor.
 */
const SHARE = { nozzle: 0.91, tube: 1.18 }, AREA = 2.2, END = 20, SIGMA = 5.67e-8, AFTER = 70, GLUE = 900; // GLUE: s in which the case beside the ring cools, of a 200 mm motor
export interface Ring { peak: number; when: number; end: number } // °C, s from ignition, and °C when the burn ends

/** A closed outline, less what lies behind x. */
function before(o: Pt[], x: number): Pt[] { const out: Pt[] = []; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; if (a[0] <= x) out.push(a); if (a[0] <= x !== b[0] <= x) out.push([x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]); }); return out; }

export function ringOf(d: MotorDesign, f: Firing, line: Pick<Spot, 'peak' | 'when'>, keep?: [s: number, T: number][]): Ring {
  const k = sizeOf(d), walls = nozzleStations(d), { path, exitX } = nozzlePath(d), step = (exitX - path[0][0]) / (STATIONS - 1), gas = gasIn(d, f), metal = metalOf(d), stuff = closureOf(d).heat, top = (d.caseOd / 2 + jointOf(d).fw * k) / 1000, emits = emitsOf(d, 'closure');
  // the walls with metal behind them: in front of the insert, the insert, and the cone. A blast tube is one of the first kind, with thin metal
  const held = walls.map((_, i) => i).filter((i) => walls[i].layers.length > 1), insert = held.filter((i) => walls[i].layers.length > 2), thin = d.tubeL ? walls.findIndex((q, i) => i < insert[0] && q.layers[1].t < 0.6 * walls[0].layers[1].t) : -1, tube = thin > 0;
  const groups = tube ? [held.filter((i) => i < thin)] : [held.filter((i) => i < insert[0]), insert, held.filter((i) => i > insert[insert.length - 1])], cut = tube ? (path[0][0] + (thin - 0.5) * step) / k : Infinity;
  let C = 0; for (const s of solidsOf(d)) if (s.part === 'closure' || (s.part === 'case' && s.stuff === 'closure' && s.outline.every(([x]) => x > 0))) C += volumeOfPiece(tube ? { ...s, outline: before(s.outline, cut) } : s) * k ** 3 * 1e-9 * stuff.rho * stuff.cp; // J/K
  if (metal.look !== 'wound') C += Math.PI * (top ** 2 - (caseRi(d) / 1000) ** 2) * (END / 1000) * k * metal.heat.rho * metal.heat.cp;
  const last = Math.max(2 * COOL, 2500 * k * k), times = [...steps({ before: 0, burn: 90, empty: 8, cool: 0 }, 0, gas, gas.end), ...Array.from({ length: AFTER }, (_, i) => gas.off + last * ((i + 1) / AFTER) ** 2.2)].filter((t, i, q) => !i || t > q[i - 1]), solve = intoMetal(d, f, times), q = new Float64Array(times.length);
  // five walls are solved and not all: three in front of the insert, where the wall changes most, and the middle one of the two other parts. Those between have a value between
  groups.forEach((g, j) => { if (!g.length) return; const n = g.length - 1, own = [...new Set((tube ? g.map((_, i) => i / (n || 1)) : j ? [0.5] : [0, 0.33, 1]).map((u) => Math.round(u * n)))], all = own.map((i) => solve(walls[g[i]])); g.forEach((_, i) => { let b = own.findIndex((v) => v >= i); if (b < 0) b = own.length - 1; const a = b && own[b] > i ? b - 1 : b, u = a === b ? 0 : (i - own[a]) / (own[b] - own[a]); for (let s = 0; s < q.length; s++) q[s] += ((1 - u) * all[a][s] + u * all[b][s]) * step; }); });
  const pipe = tube ? walls[thin] : null, w = d.wall / 1000, { k: kc, rho, cp } = metal.heat, A = AREA * Math.PI * top ** 2, share = tube ? SHARE.tube : SHARE.nozzle, film = (T: number) => H_AIR + emits(T) * SIGMA * ((T + 273) ** 2 + 293 ** 2) * (T + 566), fin = (r: number, t: number, m: number, c: number, h: number, s: number) => 2 * Math.PI * r * Math.sqrt(m * t * (h + (c * t) / Math.max(s, 1))); // a long thin wall that leads heat away: W/K, for the depth that the heat has come by then
  let T = f.tempC, Tp = f.tempC, peak = T, when = 0, end = T; const got = pipe ? solve(pipe).map((v) => v * 1000) : null, rp = pipe ? (pipe.r! + pipe.layers[0].t) / 1000 : 0, tp = pipe ? pipe.layers[1].t / 1000 : 0; // J for each m of the tube
  for (let s = 1; s < times.length; s++) {
    const t = times[s], dt = t - times[s - 1], h = film(T), G = fin(d.caseOd / 2000, w, kc, rho * cp, h, t), by = line.peak - 20, side = 20 + by * (t < line.when ? t / Math.max(line.when, 1) : Math.exp((line.when - t) / (GLUE * k))); let on = 0; // `side`: the case in front of the ring, behind its own insulation
    if (got) { const c = (2 * Math.PI * rp * tp * stuff.rho * stuff.cp) / dt, a = film(Tp) * 2 * Math.PI * (rp + tp); Tp = (c * Tp + (got[s] - got[s - 1]) / dt + a * 20) / (c + a); on = fin(rp, tp, stuff.k, stuff.rho * stuff.cp, h, t); }
    T = ((C / dt) * T + (q[s] - q[s - 1]) / dt + h * A * 20 + G * side + on * Tp) / (C / dt + h * A + G + on); keep?.push([t, 20 + share * (T - 20)]); if (t <= gas.end + 1e-9) end = T; if (T > peak) { peak = T; when = t; }
  }
  const said = (v: number) => 20 + share * (v - 20); return { peak: said(peak), when, end: said(end) };
}
