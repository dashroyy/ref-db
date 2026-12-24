// A charge whose port changes along its length: slots behind a round bore, a groove, a taper. And one without a port, which burns from its end face.
// The flame moves at right angles to every surface, so a point burns when the web reaches its distance to the nearest gas. The nearest
// gas in a length of the charge that lies `dz` further along is at √(d² + dz²), with d the distance in the plane of the section. Turned round:
// after a web y the port at any station is the union of the fronts of all lengths within reach, each after the web √(y² − dz²). Each of
// those is seen whole from the axis, and so is their union: the exact front of grain.ts takes them all at once. The area grows at a
// fixed station by the perimeter × y/√(y² − dz²), which is the slope of the burning surface, so the burning area needs no differences.
// All lengths with points or slots share their number, so one half sector is enough. Units: mm.
import { burnBack, frontOf, halfSector, lastWeb, partsAt, webTo, type BurnBack, type BurnStep, type Part, type Port } from './grain.ts';

/** One length of the charge, from its front end. `port: null` has no port: the end burner, which is solid all through. */
export interface Length { from: number; to: number; port: Port | null; od?: number; groove?: boolean } // groove: a ring cut into the bore, always one length of the march, because the gas runs straight over it. od: of this length, where the insulation has another thickness
/** A piece that is cast on its own: its lengths, and which of its ends burn. Between two pieces there is gas over the whole bore. */
export interface Piece { from: number; to: number; fore: boolean; aft: boolean; lengths: Length[] }
/** `taper`: web already cut away at the nozzle end, mm, rising in a straight line from 0 at the front (the draught of the core). */
export interface Charge { od: number; length: number; pieces: Piece[]; taper?: number }
export type Cell = NonNullable<BurnBack['cells']>[number];

type Half = ReturnType<typeof halfSector>;
const joined = new WeakMap<Piece, Length[]>();
/** The ports of a piece, each one from end to end. A length is divided where the insulation changes or a place burns early, and nothing of that can be seen in the port: neighbours with the same one count as one. */
const portsOf = (p: Piece) => { let q = joined.get(p); if (!q) { q = []; for (const l of p.lengths) { if (!l.port) continue; const k = q[q.length - 1]; if (k && k.port === l.port && Math.abs(k.to - l.from) < 1e-9) k.to = l.to; else q.push({ ...l }); } joined.set(p, q); } return q; };
const NONE: { perimeter: number; area: number; sweep: number } = { perimeter: 0, area: 0, sweep: 0 }, halves = new WeakMap<Port, Half>();
const halfOf = (p: Port) => { let h = halves.get(p); if (!h) halves.set(p, (h = halfSector(p))); return h; };
const gap = (l: Length, x: number) => (x < l.from ? l.from - x : x > l.to ? x - l.to : 0); // how far a station is from a length
/** The outside of the charge at a station: that of the charge, or of a length with another thickness of insulation. */
export const odAt = (c: Charge, p: Piece, x: number) => { for (const l of p.lengths) if (l.od && x >= l.from - 1e-9 && x <= l.to + 1e-9) return l.od; return c.od; };
const cut = (c: Charge, l: Length, x: number) => ((c.taper ?? 0) * Math.min(l.to, Math.max(l.from, x))) / c.length;
/** Half the angle after which the section of a piece repeats itself. */
export const sectorOf = (p: Piece) => p.lengths.reduce((S, l) => (l.port ? Math.min(S, halfOf(l.port).S) : S), Math.PI);

/** The port at a station x inside a piece after a web y. `ring`: a length whose flat end face has just come to this station; its port counts as it was cast, or not at all. */
export function stationAt(c: Charge, p: Piece, x: number, y: number, ring?: Length, there = true) {
  const parts: Part[] = [], od = odAt(c, p, x); let bore: Part | null = null; for (const l of portsOf(p)) {
    const dz = gap(l, x); if (l === ring ? !there : dz > 0 && dz >= y * (1 - 1e-9)) continue; const e = l === ring ? 0 : dz ? Math.sqrt(y * y - dz * dz) : y;
    for (const q of partsAt(halfOf(l.port!), e + cut(c, l, x))) { if (dz) q.w = y / Math.max(1e-9, e); if (q.arc && !q.x && !q.y && q.a1 === undefined) { if (!bore || q.r > (bore as typeof q).r) bore = q; } else parts.push(q); } // of the round fronts about the axis only the widest shows
  }
  if (bore && !parts.length) { const q = bore as Extract<Part, { arc: true }>, R = od / 2; return q.r >= R ? { ...NONE, area: Math.PI * R * R } : { perimeter: 2 * Math.PI * q.r, area: Math.PI * q.r * q.r, sweep: 2 * Math.PI * q.r * (q.w ?? 1) }; } // round, as most stations are
  if (bore) parts.push(bore); return parts.length ? frontOf(parts, sectorOf(p), od / 2) : NONE;
}
/** The distance from the axis to the burning surface at a station and at each angle, not cut at the case. 0 where the charge is still solid. */
export function radiiAt(c: Charge, p: Piece, x: number, y: number, angles: number[], radii: (port: Port, y: number, angles: number[]) => number[]): number[] {
  const out = angles.map(() => 0); for (const l of portsOf(p)) { const dz = gap(l, x); if (dz > 0 && dz >= y) continue; radii(l.port!, Math.sqrt(y * y - dz * dz) + cut(c, l, x), angles).forEach((r, i) => { if (r > out[i]) out[i] = r; }); } return out;
}
/** The web that burns before the flame is at a place inside a piece: a station x, and a point (u, v) of the section. 0 in the port. */
export function webAt(c: Charge, p: Piece, x: number, u: number, v: number): number {
  let d = Infinity; if (p.fore) d = x - p.from; if (p.aft) d = Math.min(d, p.to - x);
  for (const l of portsOf(p)) d = Math.min(d, Math.hypot(Math.max(0, webOf(l.port!)(u, v) - cut(c, l, x)), gap(l, x))); return Math.max(0, d);
}
const webs = new WeakMap<Port, (x: number, y: number) => number>(), webOf = (p: Port) => { let w = webs.get(p); if (!w) webs.set(p, (w = webTo(p))); return w; };

// Gauss–Legendre points for the stations between two bends. With z = middle + half·sin(φ) the root at an end, where a front just arrives, does no harm.
const G2 = [[-0.5773502692, 1], [0.5773502692, 1]], G5 = [[-0.9061798459, 0.2369268851], [-0.5384693101, 0.4786286705], [0, 0.5688888889], [0.5384693101, 0.4786286705], [0.9061798459, 0.2369268851]];

/** The outermost and the innermost radius of a port as cast, mm. */
const spanOf = (p: Port): [number, number] => (p.kind === 'circular' ? [p.d / 2, p.d / 2] : p.kind === 'star' ? [Math.max(p.tipD, p.valleyD) / 2, Math.min(p.tipD, p.valleyD) / 2] : p.kind === 'slots' ? [Math.max(p.coreD / 2, Math.hypot(p.slotD, p.slotW) / 2), p.coreD / 2] : [0, 0]);
/** How far from its end the front of a length bends: where it has just come, where it meets the case, and where it falls behind the front of another length. */
function reaches(c: Charge, p: Piece, l: Length, y: number): number[] {
  const out = [y], ods = [...new Set([c.od, ...p.lengths.map((k) => k.od ?? c.od)])], at = (r: number, to: number) => { const e = to - r; if (e > 0 && e < y) out.push(Math.sqrt(y * y - e * e)); }, t = c.taper ?? 0;
  for (const r of new Set(spanOf(l.port!))) { for (const o of ods) { at(r + (t * l.from) / c.length, o / 2); if (t) at(r + (t * l.to) / c.length, o / 2); } for (const k of portsOf(p)) if (k !== l) for (const q of new Set(spanOf(k.port!))) at(r, q + y); } return out;
}

const fullOd = (c: Charge, from: number, to: number) => { const m = (from + to) / 2, p = c.pieces.find((q) => m >= q.from && m <= q.to); return p ? odAt(c, p, m) : c.od; };

/** One length of the march: gas volume V, burning area B and the wetted perimeter of the port, between two stations after a web y. */
export function cellAt(c: Charge, from: number, to: number, y: number) {
  const od = fullOd(c, from, to), full = (Math.PI * od * od) / 4; let V = 0, B = 0, wet = 0, left = to - from;
  for (const p of c.pieces) {
    const ports = portsOf(p), f0 = p.from + (p.fore ? y : 0), f1 = p.to - (p.aft ? y : 0), a = Math.max(from, f0), b = Math.min(to, f1);
    if (f0 < f1) for (const [on, f] of [[p.fore, f0], [p.aft, f1]] as const) if (on && f >= from && (f < to || (f === to && to === p.to))) B += full - Math.min(full, stationAt(c, p, f, y).area); // a flat face that burns
    // the flat face at the end of a wider port moves along at the burn rate: the step of the port area there
    if (ports.length > 1) for (const l of ports) for (const [f, mine] of [[l.from - y, l.from - y > from && l.from - y <= to], [l.to + y, l.to + y >= from && l.to + y < to]] as const) if (mine && f > p.from + 1e-9 && f < p.to - 1e-9 && f >= f0 && f <= f1) B += Math.max(0, stationAt(c, p, f, y, l).area - stationAt(c, p, f, y, l, false).area);
    if (!(b > a)) continue; left -= b - a;
    const bends = [a, b], add = (x: number) => { if (x > a + 1e-9 && x < b - 1e-9) bends.push(x); };
    if (ports.length > 1) for (const l of ports) { add(l.from); add(l.to); reaches(c, p, l, y).forEach((s) => { add(l.from - s); add(l.to + s); }); } bends.sort((q, w) => q - w);
    for (let i = 1; i < bends.length; i++) {
      const m = (bends[i] + bends[i - 1]) / 2, h = (bends[i] - bends[i - 1]) / 2; if (h < 1e-9) continue;
      if (ports.length < 2 && !c.taper) { const s = stationAt(c, p, m, y); V += s.area * 2 * h; B += s.sweep * 2 * h; wet += s.perimeter * 2 * h; continue; }
      const own = ports.filter((l) => gap(l, m) < y), flat = !c.taper && own.length <= 1 && (!own.length || gap(own[0], m) === 0); // the same port all the way
      for (const [g, w] of flat ? [[0, 2]] : h < 1.5 ? G2 : G5) { const t = (g * Math.PI) / 2, k = flat ? h * w : h * Math.cos(t) * (Math.PI / 2) * w, s = stationAt(c, p, m + h * Math.sin(t), y); V += s.area * k; B += s.sweep * k; wet += s.perimeter * k; }
    }
  }
  return { V: V + left * full, B, wet };
}

/** The web at which the last propellant between two stations goes. */
function lastOf(c: Charge, from: number, to: number) {
  const R = fullOd(c, from, to) / 2; let most = 0; for (const p of c.pieces) {
    const a = Math.max(from, p.from), b = Math.min(to, p.to), S = sectorOf(p), n = S === Math.PI ? 0 : 24; if (!(b > a)) continue;
    for (let i = 0; i <= 4; i++) { const x = a + ((b - a) * i) / 4, at = (t: number) => webAt(c, p, x, R * Math.cos(t), R * Math.sin(t)); let k = 0, best = at(0); for (let q = 1; q <= n; q++) { const v = at((S * q) / n); if (v > best) { best = v; k = q; } }
      if (n) { let lo = (S * Math.max(0, k - 1)) / n, hi = (S * Math.min(n, k + 1)) / n; for (let q = 0; q < 16; q++) { const u = 0.381966 * (hi - lo); if (at(lo + u) < at(hi - u)) lo += u; else hi -= u; } best = Math.max(best, at((lo + hi) / 2)); } most = Math.max(most, best); }
  } return most;
}

/** How many lengths the march takes, and where they lie: every length of the charge has at least one of its own. */
export function cellsOf(c: Charge, count = 12): [from: number, to: number, piece: number, length: number][] {
  return c.pieces.flatMap((p, i) => p.lengths.flatMap((l, q) => { const n = l.groove ? 1 : Math.max(1, Math.round((count * (l.to - l.from)) / c.length)); return Array.from({ length: n }, (_, k): [number, number, number, number] => [l.from + ((l.to - l.from) * k) / n, l.from + ((l.to - l.from) * (k + 1)) / n, i, 100 * i + q]); }));
}

/**
 * The burn-back of a charge of several lengths, as burnBack() gives it for one, and with a burn-back for each length of the march in `cells`.
 * `web`: the flame has come to the case in every length (for one shape: everywhere at once), or nine tenths of the charge have burned, whichever is first.
 * So a step down after a boost counts, and the thin last end of a tapered charge does not. An end burner has no case beside its face: its web is its length.
 */
export function burnBack3(c: Charge, count = 12, n1 = 96): BurnBack {
  const R = c.od / 2, spots = cellsOf(c, count), touch = spots.map(([a, b, i]) => { const p = c.pieces[i], R = fullOd(c, a, b) / 2; let w = Infinity; const S = sectorOf(p), n = S === Math.PI ? 0 : 24; for (const x of [a, (a + b) / 2, b]) for (let k = 0; k <= n; k++) { const t = n ? (S * k) / n : 0; w = Math.min(w, webAt(c, p, x, R * Math.cos(t), R * Math.sin(t))); } return w; });
  const last = spots.map(([a, b]) => lastOf(c, a, b)), burnout = Math.max(...last);
  // Webs at which something ends: a length touches the case or has burned out, or a flat face goes from one length of the march into the next. Even steps up to the first length that has gone, longer ones after it
  const firstGone = Math.min(...last.filter((v, i) => touch[i] < v - 1e-6 || v > 0)), faces = spots.flatMap(([a, b, i]) => { const p = c.pieces[i]; return [a, b].flatMap((x) => [...(p.fore ? [x - p.from] : []), ...(p.aft ? [p.to - x] : []), ...(portsOf(p).length > 1 ? portsOf(p).map((l) => gap(l, x)) : [])]); }), tidy = (a: number[]) => [...new Set(a.filter((v) => v > 1e-6 && v < burnout).map((v) => +v.toFixed(4)))], soft = tidy(faces), marks = tidy([...touch, ...last]).filter((m) => !soft.some((f) => Math.abs(f - m) < 1e-3)), ramp = 0.003 * R; let ys: number[] = [];
  const main = Math.min(burnout, Math.max(firstGone, Math.max(...c.pieces.flatMap((p) => portsOf(p).map((l) => Math.min(burnout, lastWeb(l.port!, R)))), 0)) || burnout);
  for (let i = 0; i < n1; i++) ys.push((main * i) / n1); const by = main / n1, wide = Math.max(by, (burnout - main) / 60); for (let y = main, s = by; y < burnout; y += s, s = Math.min(wide, s * 1.12)) ys.push(y);
  // A face goes over from one length into the next little by little, because their clocks differ a little; at a contact with the case the step is sharp
  ys = ys.filter((y) => !y || !soft.some((m) => Math.abs(y - m) < ramp)); for (const m of soft) if (m > ramp) ys.push(m - ramp, Math.min(burnout, m + ramp)); for (const m of marks) ys.push(m * (1 - 1e-7), m * (1 + 1e-7)); ys.push(burnout * (1 - 1e-7), burnout); ys.sort((a, b) => a - b);
  const Y = ys.filter((y, i) => !i || y > ys[i - 1] + 1e-9 * burnout);
  // Segments of one shape burn alike, so only the first of them is worked out. Not with a draught: there each one has a core of its own
  const known = new Map<string, Cell>(), like = c.pieces.map((p) => (c.taper ? '' : JSON.stringify([p.fore, p.aft, p.lengths.map((l) => [(l.from - p.from).toFixed(6), (l.to - p.from).toFixed(6), l.port, l.od, l.groove])])));
  const cells: Cell[] = spots.map(([from, to, piece, length], j) => {
    const id = like[piece] && `${like[piece]}|${(from - c.pieces[piece].from).toFixed(6)}`, twin = known.get(id); if (id && twin) return { ...twin, from, to, piece, length };
    const len = to - from, full = Math.PI * (fullOd(c, from, to) / 2) ** 2, steps: BurnStep[] = []; for (const y of Y) { const q = cellAt(c, from, to, y), done = y >= last[j]; steps.push({ y, perimeter: done ? 0 : q.wet / len, portArea: done ? full : q.V / len, burnArea: done ? 0 : q.B }); if (done) break; }
    const V0 = cellAt(c, from, to, 0).V, prop = full * len - V0; let sum = 0; for (let i = 1; i < steps.length; i++) sum += ((steps[i].burnArea + steps[i - 1].burnArea) / 2) * (steps[i].y - steps[i - 1].y);
    if (sum > 0) for (const s of steps) s.burnArea *= prop / sum; // the sum over the steps is the volume to the last digit; the change is below a thousandth
    const cell: Cell = { steps, web: Math.min(touch[j], last[j]), burnout: last[j], caseArea: full, portArea0: V0 / len, propVolume: prop, volumetricLoading: prop / (full * len), sliverFraction: 0, map: null, from, to, piece, length, groove: c.pieces[piece].lengths[length % 100].groove, cast: sum > 0 ? prop / sum : 1 }; if (id) known.set(id, cell); return cell;
  });
  const steps = Y.map((y, i): BurnStep => { let burnArea = 0, V = 0, wet = 0; for (const q of cells) { const s = q.steps[Math.min(i, q.steps.length - 1)], l = q.to - q.from; burnArea += i < q.steps.length ? s.burnArea : 0; V += s.portArea * l; wet += (i < q.steps.length ? s.perimeter : 0) * l; } return { y, perimeter: wet / c.length, portArea: V / c.length, burnArea }; });
  const full = cells.reduce((s, q) => s + q.caseArea * (q.to - q.from), 0) / c.length, propVolume = cells.reduce((s, q) => s + q.propVolume, 0), all = Math.max(...cells.map((q) => q.web));
  let gone = 0, web = 0; for (let i = 1; i < steps.length && steps[i].y <= all + 1e-9; i++) { if (gone < 0.9 * propVolume) web = steps[i].y; gone += ((steps[i].burnArea + steps[i - 1].burnArea) / 2) * (steps[i].y - steps[i - 1].y); } // a level trace is judged up to here
  if (!c.pieces.some((p) => portsOf(p).length)) web = burnout;
  const bb: BurnBack = { steps, web, burnout, caseArea: full, portArea0: steps[0].portArea, propVolume, volumetricLoading: propVolume / (full * c.length), sliverFraction: Math.max(0, 1 - gone / propVolume), map: null, cells, pace: [[0, main / 80], [main, Math.min(2 * main / 80, wide)], [main + 0.6 * R, Math.max(main / 80, 1.5 * wide)]] };
  return bb;
}
export { burnBack };
