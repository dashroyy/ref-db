// The heat that the nozzle and the aft closure store in the burn and send into the end of the case afterwards. bondOf (heat.ts) has the end of the case behind its own insulation alone; this is the part that comes the other way.
// Checked against two independent programs for the whole joint in two dimensions (ringheat.test). The first, over 133 motors below 260 °C: 12 °C off (rms), from 24 °C too cold to 42 °C too hot. The second, written from nothing for the check of version 9, agrees with the first to 10 °C;
// over 110 other motors, with every material: 19 °C off, from 25 °C too cold to 60 °C too hot. Above 260 °C it is off by more, and mostly too hot; a long burn through a throat that hardly wears can read 30 °C too cold. A nozzle of graphite or carbon-carbon (bareNozzle): 44 °C off over 84 motors. Pure: no DOM.
//
//   ringOf(d, f, line)   the hottest that the ring at the end of the case gets, and when. `line`: the end of the case behind its insulation, out of bondOf. `keep`: gets the ring moment by moment, for a picture
import { COOL, H_AIR, H_STILL, STATIONS, emitsOf, filmIn, gasIn, intoMetal, steps, type Spot } from './heat.ts';
import { caseRi, closureOf, coneOf, metalOf, propOf, type Firing, type MotorDesign } from './motor.ts';
import type { Pt } from './nozzlepath.ts';
import { jointOf } from './nozzleset.ts';
import { nozzlePath, nozzleStations, solidsOf, volumeOfPiece } from './outline.ts';
import { sizeOf } from './size.ts';

/**
 * The closure and the thick end of the case heat up as one piece. Its hottest place is not as hot as that piece would be: 0.91 of the rise, because the heat comes in at the throat and the ring is at the edge. With a blast tube the nozzle
 * stands far off at the end of a thin tube, and its heat never gets here. What counts then is the funnel in front of the tube, which is at the ring itself, and the ring gets hotter than the whole piece: 1.18. Both shares are fitted to the two-dimensional program.
 * A closure of titanium leads heat so badly that much of it has gone to the air before it is at the edge: 0.65 (30 motors, 12 °C off; with 0.91 all of them read 10 to 108 °C too hot). `bare`: a nozzle that insulates nothing, see bareNozzle; with a blast tube `bareTube`, which only 4 motors were there to fit. `SPREAD`, `NEAR`: how well the closure
 * of such a motor leads the heat away from the nozzle, as so many times its conductivity × its diameter, and the share of it that is as hot as the nozzle there.
 * `AREA`: what gives heat to the air, in circles of the closure's own size. `END`: how much of the case counts as its thick end, mm of a 200 mm motor.
 */
const SHARE = { nozzle: 0.91, tube: 1.18, titanium: 0.65, bare: 1.25, bareTube: 1.35 }, SPREAD = 3, NEAR = 0.2, AREA = 2.2, END = 20, SIGMA = 5.67e-8, AFTER = 70, GLUE = 900; // GLUE: s in which the case beside the ring cools, of a 200 mm motor
export interface Ring { peak: number; when: number; end: number } // °C, s from ignition, and °C when the burn ends

/** A closed outline, less what lies behind x. */
function before(o: Pt[], x: number): Pt[] { const out: Pt[] = []; o.forEach((a, i) => { const b = o[(i + 1) % o.length]; if (a[0] <= x) out.push(a); if (a[0] <= x !== b[0] <= x) out.push([x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]); }); return out; }

/**
 * A nozzle of graphite or carbon-carbon from end to end insulates nothing, so one wall after the other (intoMetal) is no picture of it: the thin metal behind each wall is as hot as the wall at once and takes no more, where the heat really spreads into the whole closure;
 * and the cone behind the closure, which has no metal of its own, holds heat too and leads it back. One wall after the other passed 14 of 84 such motors that the field has over 250 °C, by up to 117 °C; this passes 3, by up to 51 °C. Here every place of the nozzle is a piece with one temperature: the gas heats it, it
 * leads heat to the pieces beside it, and to the closure as far as that reaches (`to`: the first place behind it where a blast tube begins). Used twice for each step: (dt, t) → the W/K to the closure and the W that come whatever its temperature, and (0, T) → the closure is at T now.
 */
function bareNozzle(d: MotorDesign, f: Firing, walls: ReturnType<typeof nozzleStations>, to: number, step: number) {
  const n = walls.length, film = filmIn(d, f), hot = propOf(d).tFlame - 273, emits = emitsOf(d, 'cone'), L = step / 1000, P = walls.map((q, i) => {
    const r = q.r! / 1000, own = i < to && q.layers.length > 1, in_ = own ? q.layers.slice(0, -1) : q.layers; let C = 0, K = 0, R = 0, x = r; for (const l of in_) { const t = l.t / 1000, A = Math.PI * ((x + t) ** 2 - x ** 2); C += A * L * l.m.rho * l.m.cp; K += (A * l.m.k) / L; R += t / l.m.k / (2 * Math.PI * (x + t / 2) * L); x += t; }
    const m = q.layers[q.layers.length - 1], half = R / 2; if (own) R = R / 2 + m.t / 2000 / m.m.k / (2 * Math.PI * (x + m.t / 4000) * L); return { h: film(q), C, K, half, U: own ? 1 / R : 0, gas: 2 * Math.PI * r * L, air: own ? 0 : 2 * Math.PI * x * L };
  });
  const T = new Float64Array(n).fill(f.tempC), a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n); // after a step T = a + b × the closure
  return (dt: number, t: number): [number, number] => {
    if (!dt) { for (let i = 0; i < n; i++) T[i] = a[i] + b[i] * t; return [0, 0]; } let G = 0, Q = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i], h = p.h(t), on = 1 / (1 / (p.gas * (h > 0 ? h : H_STILL)) + p.half), air = p.air ? p.air * (H_AIR + emits(T[i]) * SIGMA * ((T[i] + 273) ** 2 + 293 ** 2) * (T[i] + 566)) : 0, w = i ? (2 * p.K * P[i - 1].K) / (p.K + P[i - 1].K) : 0, e = i < n - 1 ? (2 * p.K * P[i + 1].K) / (p.K + P[i + 1].K) : 0;
      const D = p.C / dt + on + air + p.U + w + e - w * (i ? c[i - 1] : 0); c[i] = e / D; a[i] = ((p.C / dt) * T[i] + on * (h > 0 ? hot : 20) + air * 20 + w * (i ? a[i - 1] : 0)) / D; b[i] = (p.U + w * (i ? b[i - 1] : 0)) / D;
    }
    for (let i = n - 2; i >= 0; i--) { a[i] += c[i] * a[i + 1]; b[i] += c[i] * b[i + 1]; } for (let i = 0; i < n; i++) { G += P[i].U * (1 - b[i]); Q += P[i].U * a[i]; } return [G, Q];
  };
}
export function ringOf(d: MotorDesign, f: Firing, line: Pick<Spot, 'peak' | 'when'>, keep?: [s: number, T: number][]): Ring {
  const k = sizeOf(d), walls = nozzleStations(d), { path, exitX } = nozzlePath(d), step = (exitX - path[0][0]) / (STATIONS - 1), gas = gasIn(d, f), metal = metalOf(d), stuff = closureOf(d).heat, top = (d.caseOd / 2 + jointOf(d).fw * k) / 1000, emits = emitsOf(d, 'closure');
  // the walls with metal behind them: in front of the insert, the insert, and the cone. A blast tube is one of the first kind, with thin metal
  const held = walls.map((_, i) => i).filter((i) => walls[i].layers.length > 1), insert = held.filter((i) => walls[i].layers.length > 2), thin = d.tubeL ? walls.findIndex((q, i) => i < insert[0] && q.layers[1].t < 0.6 * walls[0].layers[1].t) : -1, tube = thin > 0;
  const groups = tube ? [held.filter((i) => i < thin)] : [held.filter((i) => i < insert[0]), insert, held.filter((i) => i > insert[insert.length - 1])], cut = tube ? (path[0][0] + (thin - 0.5) * step) / k : Infinity;
  let C = 0; for (const s of solidsOf(d)) if (s.part === 'closure' || (s.part === 'case' && s.stuff === 'closure' && s.outline.every(([x]) => x > 0))) C += volumeOfPiece(tube ? { ...s, outline: before(s.outline, cut) } : s) * k ** 3 * 1e-9 * stuff.rho * stuff.cp; // J/K
  if (metal.look !== 'wound') C += Math.PI * (top ** 2 - (caseRi(d) / 1000) ** 2) * (END / 1000) * k * metal.heat.rho * metal.heat.cp;
  const last = Math.max(2 * COOL, 2500 * k * k), times = [...steps({ before: 0, burn: 90, empty: 8, cool: 0 }, 0, gas, gas.end), ...Array.from({ length: AFTER }, (_, i) => gas.off + last * ((i + 1) / AFTER) ** 2.2)].filter((t, i, q) => !i || t > q[i - 1]), solve = intoMetal(d, f, times), q = new Float64Array(times.length);
  // five walls are solved and not all: three in front of the insert, where the wall changes most, and the middle one of the two other parts. Those between have a value between
  const open = coneOf(d).heat.k > 10 ? bareNozzle(d, f, walls, tube ? thin : walls.length, step) : null;
  if (!open) groups.forEach((g, j) => { if (!g.length) return; const n = g.length - 1, own = [...new Set((tube ? g.map((_, i) => i / (n || 1)) : j ? [0.5] : [0, 0.33, 1]).map((u) => Math.round(u * n)))], all = own.map((i) => solve(walls[g[i]])); g.forEach((_, i) => { let b = own.findIndex((v) => v >= i); if (b < 0) b = own.length - 1; const a = b && own[b] > i ? b - 1 : b, u = a === b ? 0 : (i - own[a]) / (own[b] - own[a]); for (let s = 0; s < q.length; s++) q[s] += ((1 - u) * all[a][s] + u * all[b][s]) * step; }); });
  const pipe = tube && !open ? walls[thin] : null, w = d.wall / 1000, { k: kc, rho, cp } = metal.heat, A = AREA * Math.PI * top ** 2, share = open ? (tube ? SHARE.bareTube : SHARE.bare) : tube ? SHARE.tube : stuff.k < 10 ? SHARE.titanium : SHARE.nozzle, film = (T: number) => H_AIR + emits(T) * SIGMA * ((T + 273) ** 2 + 293 ** 2) * (T + 566), fin = (r: number, t: number, m: number, c: number, h: number, s: number) => 2 * Math.PI * r * Math.sqrt(m * t * (h + (c * t) / Math.max(s, 1))); // a long thin wall that leads heat away: W/K, for the depth that the heat has come by then
  const spread = SPREAD * stuff.k * 0.2 * k, near = NEAR * C; // W/K and J/K
  let out = 0, into = 0, Tn = f.tempC, kn = 0, T = f.tempC, Tp = f.tempC, peak = T, when = 0, end = T; const got = pipe ? solve(pipe).map((v) => v * 1000) : null, rp = pipe ? (pipe.r! + pipe.layers[0].t) / 1000 : 0, tp = pipe ? pipe.layers[1].t / 1000 : 0; // J for each m of the tube
  for (let s = 1; s < times.length; s++) {
    const t = times[s], dt = t - times[s - 1], h = film(T), G = fin(d.caseOd / 2000, w, kc, rho * cp, h, t), by = line.peak - 20, side = 20 + by * (t < line.when ? t / Math.max(line.when, 1) : Math.exp((line.when - t) / (GLUE * k))); let on = 0, C2 = C; if (open) { const [g, c] = open(dt, (t + times[s - 1]) / 2), D = near / dt + g + spread; C2 = C - near; Tn = ((near / dt) * Tn + c) / D; into = spread * Tn; out = spread - spread ** 2 / D; kn = spread / D; } else into = (q[s] - q[s - 1]) / dt; // `side`: the case in front of the ring, behind its own insulation
    if (got) { const c = (2 * Math.PI * rp * tp * stuff.rho * stuff.cp) / dt, a = film(Tp) * 2 * Math.PI * (rp + tp); Tp = (c * Tp + (got[s] - got[s - 1]) / dt + a * 20) / (c + a); on = fin(rp, tp, stuff.k, stuff.rho * stuff.cp, h, t); }
    T = ((C2 / dt) * T + into + h * A * 20 + G * side + on * Tp) / (C2 / dt + h * A + G + on + out); if (open) { Tn += kn * T; open(0, Tn); } keep?.push([t, 20 + share * (T - 20)]); if (t <= gas.end + 1e-9) end = T; if (T > peak) { peak = T; when = t; }
  }
  const said = (v: number) => 20 + share * (v - 20); return { peak: said(peak), when, end: said(end) };
}
