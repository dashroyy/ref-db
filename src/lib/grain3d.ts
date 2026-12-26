// A charge whose port changes along its length: slots behind a round bore, a groove, a taper. And one without a port, which burns from its end face.
// The flame moves at right angles to every surface, so a point burns when the web reaches its distance to the nearest gas. The nearest
// gas in a length of the charge that lies `dz` further along is at √(d² + dz²), with d the distance in the plane of the section. Turned round:
// after a web y the port at any station is the union of the fronts of all lengths within reach, each after the web √(y² − dz²). Each of
// those is seen whole from the axis, and so is their union: the exact front of grain.ts takes them all at once. The area grows at a
// fixed station by the perimeter × y/√(y² − dz²), which is the slope of the burning surface, so the burning area needs no differences.
// Every port is its own mirror image, so one half sector of it is enough. Ports with one number of points or slots share that sector. Where a port with
// another number is within reach (five arms drawn by hand before seven slots), the station is worked out wedge by wedge, see frontHere(). Units: mm.
import { burnBack, farOf, frontOf, halfSector, lastWeb, nearOf, partsAt, repeatsOf, webTo, type BurnBack, type BurnStep, type Part, type Port } from './grain.ts';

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
/** The largest number that divides all of these. It is how often a section repeats itself that has ports with so many arms in it. 0 without any. */
const shared = (all: number[]) => all.reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }, 0);
/** `S`: half the angle after which the sections of these pieces repeat themselves. `least`: the smallest half sector of a port in them, which is another one where the ports differ in number. `round`: the sections are the same at every angle. */
export const sectorOf = (...pieces: Piece[]): { S: number; least: number; round: boolean } => { const arms = pieces.flatMap((p) => p.lengths.map((l) => repeatsOf(l.port))).filter((n) => n > 1), n = shared(arms); return { S: Math.PI / (n || 1), least: Math.PI / Math.max(1, ...arms), round: !n }; };
const looks = new WeakMap<Piece, number[]>();
/** The angles, in the half sector of a piece, at which the web to the case is measured: 25 in each half sector of every port in it, from axis to axis. */
function anglesIn(p: Piece): number[] {
  let q = looks.get(p); if (q) return q; const { S, round } = sectorOf(p), own = [...new Set(p.lengths.flatMap((l) => (repeatsOf(l.port) > 1 ? [halfOf(l.port!).S] : [])))];
  q = round ? [0] : own.flatMap((s) => { const n = 24 * Math.round(S / s); return Array.from({ length: n + 1 }, (_, k) => (S * k) / n); }); if (own.length > 1) q = q.sort((a, b) => a - b).filter((a, i, all) => !i || a - all[i - 1] > 1e-9); looks.set(p, q); return q;
}
/** The parts of the ports with one half sector S, in that sector. */
interface Own { S: number; parts: Part[] }
const partsOf = (own: Own[], S: number): Part[] => { for (const o of own) if (o.S === S) return o.parts; const parts: Part[] = []; own.push({ S, parts }); return parts; };
/** Between which angles a part can be seen from the axis. A circle round the axis: at all of them. */
const spanAt = (q: Part): [number, number] => { if (q.a1 !== undefined) return [q.a0! - 1e-9, q.a1 + 1e-9]; const { x, y, r } = q as Extract<Part, { arc: true }>, l = Math.hypot(x, y), a = Math.atan2(y, x), w = r < l ? Math.asin(r / l) + 1e-9 : 7; return [a - w, a + w]; };
/** A part turned by the angle f, or mirrored at the axis and then turned. */
function turned(q: Part, f: number, flip: boolean): Part {
  const c = Math.cos(f), s = Math.sin(f), g = flip ? -1 : 1, a0 = q.a1 === undefined ? undefined : flip ? f - q.a1 : q.a0! + f, a1 = q.a1 === undefined ? undefined : flip ? f - q.a0! : q.a1 + f;
  return q.arc ? { arc: true, x: q.x * c - g * q.y * s, y: q.x * s + g * q.y * c, r: q.r, a0, a1, w: q.w } : { arc: false, nx: q.nx * c - g * q.ny * s, ny: q.nx * s + g * q.ny * c, d: q.d, a0: a0!, a1: a1!, w: q.w };
}
/** The front at a station that ports with different numbers of arms reach. Between two axes, of any of them, each port is a slice of its own half sector, turned or mirrored to its place. So it is the exact front of a few parts in each of these wedges, and no port is cut to the sector of another. */
function frontHere(own: Own[], bore: Part | null, R: number, many: boolean) {
  const S = Math.PI / shared(own.map((o) => Math.round(Math.PI / o.S))), axes = own.flatMap((o) => Array.from({ length: Math.round(S / o.S) + 1 }, (_, k) => k * o.S)).sort((a, b) => a - b).filter((a, i, all) => !i || a - all[i - 1] > 1e-9), spans = own.map((o) => o.parts.map(spanAt)), sum = { ...NONE };
  for (let i = 1; i < axes.length; i++) {
    const u = axes[i - 1], w = axes[i] - u, parts: Part[] = []; own.forEach((o, n) => { const k = Math.floor((u + w / 2) / o.S), flip = k % 2 === 1, f = (flip ? k + 1 : k) * o.S - u, a = flip ? f - w : -f; o.parts.forEach((q, j) => { if (spans[n][j][0] < a + w && spans[n][j][1] > a) parts.push(turned(q, f, flip)); }); }); if (bore) parts.push(bore);
    const f = frontOf(parts, w, R, many && parts.length > 12), k = w / S; sum.perimeter += k * f.perimeter; sum.area += k * f.area; sum.sweep += k * f.sweep;
  } return sum;
}

/** The port at a station x inside a piece after a web y. `ring`: a length whose flat end face has just come to this station; its port counts as it was cast, or not at all. */
export function stationAt(c: Charge, p: Piece, x: number, y: number, ring?: Length, there = true) {
  const own: Own[] = [], od = odAt(c, p, x); let bore: Part | null = null; for (const l of portsOf(p)) {
    const dz = gap(l, x); if (l === ring ? !there : dz > 0 && dz >= y * (1 - 1e-9)) continue; const e = l === ring ? 0 : dz ? Math.sqrt(y * y - dz * dz) : y, half = halfOf(l.port!); let parts: Part[] | null = null;
    for (const q of partsAt(half, e + cut(c, l, x))) { if (dz) q.w = y / Math.max(1e-9, e); if (q.arc && !q.x && !q.y && q.a1 === undefined) { if (!bore || q.r > (bore as typeof q).r) bore = q; } else (parts ??= partsOf(own, half.S)).push(q); } // of the round fronts about the axis only the widest shows
  }
  if (bore && !own.length) { const q = bore as Extract<Part, { arc: true }>, R = od / 2; return q.r >= R ? { ...NONE, area: Math.PI * R * R } : { perimeter: 2 * Math.PI * q.r, area: Math.PI * q.r * q.r, sweep: 2 * Math.PI * q.r * (q.w ?? 1) }; } // round, as most stations are
  if (!own.length) return NONE; const many = p.lengths.some((l) => l.port?.kind === 'drawn'); if (own.length > 1) return frontHere(own, bore, od / 2, many);
  const [{ S, parts }] = own; if (bore) parts.push(bore); return frontOf(parts, S, od / 2, many);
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
const spanOf = (p: Port): [number, number] => [farOf(p), nearOf(p)];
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
    const a = Math.max(from, p.from), b = Math.min(to, p.to), look = anglesIn(p), n = look.length - 1; if (!(b > a)) continue;
    for (let i = 0; i <= 4; i++) { const x = a + ((b - a) * i) / 4, at = (t: number) => webAt(c, p, x, R * Math.cos(t), R * Math.sin(t)), all = look.map(at), top = Math.max(...all); let best = top, tops = [all.indexOf(top)];
      // ports with different numbers leave a ridge between many pairs of axes, each of another height: every one that could be the highest is climbed
      if (n > 24) tops = all.flatMap((v, k) => (v >= (all[k - 1] ?? 0) && v >= (all[k + 1] ?? 0) && v > top - R * (look[Math.min(n, k + 1)] - look[Math.max(0, k - 1)]) ? [k] : []));
      if (n) for (const k of tops) { let lo = look[Math.max(0, k - 1)], hi = look[Math.min(n, k + 1)]; for (let q = 0; q < 16; q++) { const u = 0.381966 * (hi - lo); if (at(lo + u) < at(hi - u)) lo += u; else hi -= u; } best = Math.max(best, at((lo + hi) / 2)); } most = Math.max(most, best); }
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
  const R = c.od / 2, spots = cellsOf(c, count), touch = spots.map(([a, b, i]) => { const p = c.pieces[i], R = fullOd(c, a, b) / 2; let w = Infinity; for (const x of [a, (a + b) / 2, b]) for (const t of anglesIn(p)) w = Math.min(w, webAt(c, p, x, R * Math.cos(t), R * Math.sin(t))); return w; });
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
