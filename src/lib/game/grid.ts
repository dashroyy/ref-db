// What holds propellant that stands free in the gas: a grid behind it, against which the gas presses it, and a lighter spider in front of it. A ring stands under the middle of the wall of each stick, where its
// last propellant burns, so the stick is held to the end and its bore stays open. Short bars join the rings and a hoop at the insulation. Under a rod lies a small disc on four arms.
// The sizes are game values, chosen so that the parts are simple and the gas gets through; how strong the grid is and how hot it gets is not calculated. openOf() says how much of the port it leaves open.
// Units: mm of a 200 mm case, x along the axis from the middle of the charge with the nozzle at +x. No DOM and no three.js.
import { frontAt, sticksAt, webTo } from '../grain.ts';
import { endsOf, entranceOf, grainOd, type MotorDesign } from './motor.ts';
import { bodiesOf, chord, gapsIn, gasOf, isLoose } from './free.ts';
import { at200, sizeOf } from './size.ts';
import type { Pt } from './nozzlepath.ts';

/** A flat bar on edge along a radius: at the angle th from the top, between two distances from the axis. */
export interface Bar { th: number; from: number; to: number }
/** One of the two holders. `rings`: bodies of revolution, `n` of them on a circle of radius `at`, or one on the axis. `x0`, `x1`: from where to where it reaches along the axis, and `b0`, `b1` its bars. */
export interface Holder { end: 'front' | 'aft'; x0: number; x1: number; b0: number; b1: number; wide: number; rings: { outline: Pt[]; n?: number; at?: number }[]; bars: Bar[]; hoop: [inside: number, outside: number] }

const ease = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); }, held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const GAP = 0.3, LAP = 0.7; // between the charge and its holder, and beside the insulation; and how far a bar reaches into the ring that it is joined to
/** Sizes of the two holders, mm: how deep, the depth and the width of the hoop, the width of a ring under a stick and that of a bar. */
const SIZE = { aft: { deep: 12, hoop: 6, rim: 2.4, seat: 2.6, bar: 3.6, edge: 0.6 }, front: { deep: 5, hoop: 4, rim: 2, seat: 2, bar: 2.8, edge: 0.4 } };

/** The two holders of a design, the front one first; none for a charge that is bonded to its case. `least`: no wall is thinner than this, for a printer. */
export function holdersOf(real: MotorDesign, least = 0): Holder[] {
  if (!isLoose(real)) return []; const d = at200(real), p = d.port, L = d.grainLength / 2, R = grainOd(d) / 2, start = entranceOf(d)[0][1], drop = { aft: R - start, front: endsOf(d) - d.insulation };
  return (['front', 'aft'] as const).map((end): Holder => {
    const s = SIZE[end], way = end === 'aft' ? 1 : -1, wall = (g: number) => R - Math.max(0, drop[end]) * ease((g - 1) / 22); // the inside of the insulation beside the charge, `g` away from it, as in solidsOf()
    let deep = s.deep; while (deep > 4 && wall(GAP + deep) < R - 3.2) deep -= 0.5; if (end === 'aft' && d.submerged) deep = Math.min(deep, 66 - 200 * d.submerged - GAP - 2); // clear of the insulation where it closes in, and of the lip of a nozzle that reaches into the case
    // the hoop is thinner where the sticks leave little room beside them, because there it would stand in the way of the gas
    const bodies = bodiesOf(d), q = bodies[bodies.length - 1], ring = Math.hypot(q.y, q.z), beside = p.kind === 'sticks' ? R - ring - q.r : 9, tw = q.r - q.b, w = Math.min(Math.max(least, Math.min(s.seat, 0.45 * tw)), 0.9 * tw), c = (q.r + q.b) / 2, under = () => Math.min(c + w / 2, wall(GAP + deep) - GAP - ring); // tw, w, c: the wall of a stick, and the width and the middle of the ring under it. under: its outside, clear of the insulation
    if (p.kind === 'sticks') while (deep > 2 && under() - (c - w / 2) < Math.max(least, w / 2)) deep -= 0.5; // where the insulation closes in right behind a thin stick, a shallow ring and not a sliver of one
    const rim = Math.max(least, held(beside + 1.2, 1.6, s.rim)), low = Math.min(deep, s.hoop), X = (g: number) => way * (L + g), box = (a: number, b: number, r0: number, r1: number, slant = r1): Pt[] => [[X(a), r0], [X(b), r0], [X(b), slant], [X(a), r1]];
    const Ro = wall(GAP) - GAP, Rb = wall(GAP + low) - GAP, Rin = Math.min(Ro, Rb) - rim, rings: Holder['rings'] = [{ outline: box(GAP, GAP + low, Rin, Ro, Rb) }], bars: Bar[] = [], wide = Math.max(least, s.bar);
    if (p.kind === 'sticks') {
      const r0 = c - w / 2, r1 = under(), n = p.sticks === 7 ? 6 : p.sticks, seat = box(GAP, GAP + deep, r0, r1);
      if (n < 2) { rings.push({ outline: seat }); if (Rin > r1) for (let i = 0; i < 4; i++) bars.push({ th: (i * Math.PI) / 2, from: r1, to: Rin }); }
      else {
        const hub = p.sticks === 7 ? r1 : held((ring - q.r) / 2, Math.max(3, 0.6 * least), 8); rings.push({ outline: seat, n, at: ring }, { outline: p.sticks === 7 ? seat : box(GAP, GAP + deep, 0, hub) });
        for (let i = 0; i < n; i++) { const th = (2 * Math.PI * i) / n; if (ring - r1 > hub) bars.push({ th, from: hub, to: ring - r1 }); if (Rin > ring + r1) bars.push({ th, from: ring + r1, to: Rin }); }
      }
    } else { const hub = held(0.35 * q.r, 4, 11); rings.push({ outline: box(GAP, GAP + deep, 0, hub) }); for (let i = 0; i < 4; i++) bars.push({ th: (i * Math.PI) / 2, from: hub, to: Rin }); }
    const [b0, b1] = [X(GAP + s.edge), X(GAP + deep - s.edge)].sort((a, b) => a - b); return { end, x0: Math.min(X(GAP), X(GAP + deep)), x1: Math.max(X(GAP), X(GAP + deep)), b0, b1, wide, rings, bars, hoop: [Rin, Ro] };
  });
}
/** A bar as it is drawn: it reaches a little into the rings at its two ends, so that no gap shows. */
export const lapped = (b: Bar): [number, number] => [Math.max(0, b.from - LAP), b.to + LAP];
/** The bars that a cut upward through the axis goes through lengthwise, as rectangles: from and to along the axis, and from and to away from it. Flat pictures turn them into the plane below the axis too. */
export const barsUp = (h: Holder): [x0: number, x1: number, r0: number, r1: number][] => h.bars.filter((b) => Math.abs(Math.sin(b.th / 2)) < 1e-6).map((b) => [h.b0, h.b1, b.from, b.to]);
/** The metal of a holder on the half plane from the axis at the angle `th`: from which radius to which. The plane goes through the middle of a bar, or past it. */
export function metalAt(h: Holder, th: number): [number, number][] {
  const all = [...h.rings.flatMap((r) => { const [r0, r1] = [r.outline[0][1], Math.max(r.outline[2][1], r.outline[3][1])]; return Array.from({ length: r.n ?? 1 }, (_, i) => { const a = r.n ? (2 * Math.PI * i) / r.n : 0; return chord({ y: (r.at ?? 0) * Math.cos(a), z: (r.at ?? 0) * Math.sin(a) }, r0, r1, th); }).flat(); }), ...h.bars.filter((b) => Math.abs(Math.sin((b.th - th) / 2)) < 1e-6).map((b): [number, number] => [b.from, b.to])].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = []; for (const [a, b] of all) { const l = out[out.length - 1]; if (l && a <= l[1] + 1e-6) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out;
}
/** The ways of the gas on the upright plane through the axis after a web y, mm in the real size: between the bodies of the charge, and through the openings of the two holders. x from and to, then y from and to; the way on the axis is one piece. */
export function waysOf(real: MotorDesign, y: number): [x0: number, x1: number, y0: number, y1: number][] {
  if (!isLoose(real)) return []; const k = sizeOf(real), L = real.grainLength / 2, hold = holdersOf(real), half = (th: number) => [...gasOf(real, y, th), ...hold.flatMap((h) => gapsIn(metalAt(h, th), h.hoop[0]).map(([r0, r1]) => ({ x0: h.end === 'front' ? h.x0 * k : L, x1: h.end === 'front' ? -L : h.x1 * k, r0: r0 * k, r1: r1 * k })))];
  const up = half(0), down = half(Math.PI), out: [number, number, number, number][] = []; for (const q of up) { const twin = q.r0 < 1e-6 ? down.findIndex((p) => p.r0 < 1e-6 && Math.abs(p.x0 - q.x0) + Math.abs(p.x1 - q.x1) < 1e-6) : -1; out.push([q.x0, q.x1, twin < 0 ? q.r0 : -down.splice(twin, 1)[0].r1, q.r1]); }
  return [...out, ...down.map((q): [number, number, number, number] => [q.x0, q.x1, -q.r1, -q.r0])];
}
/** The volume of the bars of a holder, mm³. The rings are bodies of revolution, and are weighed with the others. */
export const barsVolume = (h: Holder) => h.bars.reduce((s, b) => s + (b.to - b.from) * h.wide * (h.b1 - h.b0), 0);

/** The port at ignition, what of it the grid behind the charge leaves open, and the throat, mm² in the real size; and open ÷ throat. The port only gets larger as the charge burns, so ignition is the tightest moment. */
export interface Open { port: number; open: number; throat: number; ratio: number }
const seen = new Map<string, Open>();
export function openOf(real: MotorDesign): Open | null {
  if (!isLoose(real)) return null; const d = at200(real), key = JSON.stringify([d.port, d.insulation, d.wall, d.endInsulation, d.aftInsulation, d.dome, d.domeWall, d.submerged, d.nozzles, d.throatD, d.exitD, d.tubeL, d.tubeA, real.caseOd]), was = seen.get(key); if (was) return was;
  // the holder repeats itself after every bar, and each part is its own mirror image: so half of one is enough. Points in the middle of equal cells
  const h = holdersOf(d)[1], p = d.port, R = grainOd(d) / 2, web = webTo(p, R), m = p.kind === 'sticks' && p.sticks > 1 ? (p.sticks === 7 ? 6 : p.sticks) : 4, S = Math.PI / m, NR = 160, NA = Math.max(24, Math.round(240 / m)); let shut = 0; // the part of the port that lies behind metal
  const at = p.kind === 'sticks' ? sticksAt(p, R) : [], seats = h.rings.slice(1).map((r) => ({ n: r.n, r0: r.outline[0][1], r1: r.outline[3][1] }));
  for (let i = 0; i < NR; i++) { const r = (R * (i + 0.5)) / NR; for (let j = 0; j < NA; j++) {
    const a = (S * (j + 0.5)) / NA, x = r * Math.cos(a), y = r * Math.sin(a); if (web(x, y) > 0) continue;
    if (r > h.hoop[0] || (y < h.wide / 2 && h.bars.some((b) => b.th === 0 && x > b.from && x < b.to)) || seats.some((s) => (s.n ? at.some(([u, v]) => Math.hypot(u, v) > 1e-6 && Math.hypot(x - u, y - v) > s.r0 && Math.hypot(x - u, y - v) < s.r1) : r > s.r0 && r < s.r1))) shut += r;
  } }
  const cell = 2 * m * (R / NR) * (S / NA) * sizeOf(real) ** 2, throat = (Math.PI / 4) * real.throatD ** 2, port = frontAt(p, 0, R).area * sizeOf(real) ** 2, open = Math.max(0, port - shut * cell), out: Open = { port, open, throat, ratio: open / throat }; if (seen.size > 60) seen.clear(); seen.set(key, out); return out;
}
