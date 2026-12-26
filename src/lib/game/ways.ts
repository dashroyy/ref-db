// The ways of the people: round what stands there, with bends for corners, and round those who stand in the way. Pure. Metres.
import { bend } from './gait.ts';

export type XZ = readonly [number, number]; export type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
export const far = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]), NEAR = 0.36, ROUND_IT = 0.40; // m that a way keeps from what stands there, and that its corners do
const hits = (a: XZ, b: XZ, r: Rect, e: number) => { let t0 = 0, t1 = 1; for (const k of [0, 1] as const) { const d = b[k] - a[k], lo = r[2 * k] - e - a[k], hi = r[2 * k + 1] + e - a[k]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) return false; continue; } const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } return t0 < t1 - 1e-9; };
export const inside = (p: XZ, r: Rect, e = 0) => p[0] > r[0] - e && p[0] < r[1] + e && p[1] > r[2] - e && p[1] < r[3] + e;
/** How far a point is from a thing, along one of the axes. */
const off = (p: XZ, r: Rect) => Math.max(r[0] - p[0], p[0] - r[1], r[2] - p[1], p[1] - r[3]) - 1e-3;
/** The shortest way round everything, from corner to corner. */
function makeMap(rects: readonly Rect[], ok: (p: XZ) => boolean) {
  const nodes = rects.flatMap((r): XZ[] => [[r[0], r[2]], [r[0], r[3]], [r[1], r[2]], [r[1], r[3]]].map(([x, z], i) => [x + (i < 2 ? -ROUND_IT : ROUND_IT), z + (i % 2 ? ROUND_IT : -ROUND_IT)])).filter((p): p is XZ => ok(p as unknown as XZ) && !rects.some((r) => inside(p, r, NEAR)));
  /** Somebody may stand nearer to a thing than a way passes it: what they stand at does not hold them. */
  const open = (a: XZ, b: XZ) => !rects.some((r) => { const e = Math.min(NEAR, off(a, r), off(b, r)); return hits(a, b, r, Math.max(0.02, e)); }), link = nodes.map((a) => nodes.map((b) => (a !== b && open(a, b) ? far(a, b) : Infinity)));
  return (a: XZ, b: XZ): XZ[] => {
    if (open(a, b)) return [a, b]; const n = nodes.length, d = nodes.map((p) => (open(a, p) ? far(a, p) : Infinity)), from = new Array<number>(n).fill(-1), done = new Array<boolean>(n).fill(false), end = nodes.map((p) => (open(p, b) ? far(p, b) : Infinity));
    for (;;) { let k = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (k < 0 || d[i] < d[k])) k = i; if (k < 0) break; done[k] = true; for (let i = 0; i < n; i++) if (d[k] + link[k][i] < d[i]) { d[i] = d[k] + link[k][i]; from[i] = k; } }
    let k = -1; for (let i = 0; i < n; i++) if (d[i] + end[i] < (k < 0 ? Infinity : d[k] + end[k])) k = i; const out: XZ[] = [b]; for (; k >= 0; k = from[k]) out.unshift(nodes[k]); out.unshift(a); return out;
  };
}
/** `ok`: where a corner may be gone round. `indoors_`: where the walls are open. */
export function makeWays(rects: readonly Rect[], ok: (p: XZ) => boolean, indoors_: (p: XZ) => boolean = () => false) {
  const route = makeMap(rects, ok);
  const clear = (b: XZ[]) => rects.every((o) => { const e = Math.min(0.24, off(b[0], o), off(b[b.length - 1], o)); return !b.some((q, i) => i > 0 && !indoors_(q) && !indoors_(b[i - 1]) && hits(b[i - 1], q, o, Math.max(0.02, e))); });
  /** Corners become bends, as wide as there is room for. */
  const bends = (p: XZ[], r = 0.8): XZ[] => { for (const k of [r, 0.6, 0.35]) { const b = bend(p, k); if (clear(b)) return b; } return bend(p, 0.2); };
  const beside = (a: XZ, b: XZ, p: XZ) => { const x = b[0] - a[0], z = b[1] - a[1], u = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z + 1e-9))); return far([a[0] + u * x, a[1] + u * z], p); };
  /** Round those who stand in the way, on the side that is nearer. */
  const past = (way: XZ[], others: readonly XZ[]): XZ[] => { const p = [...way]; for (let i = 1; i + 1 < p.length; i++) { const o = others.find((e) => far(e, p[i]) < 0.65); if (!o) continue; let least = Infinity, at = p[i]; for (let k = 0; k < 12; k++) { const q: XZ = [o[0] + 0.85 * Math.cos(k * 0.5236), o[1] + 0.85 * Math.sin(k * 0.5236)], long = far(p[i - 1], q) + far(q, p[i + 1]) + 3 * others.reduce((s, e) => s + Math.max(0, 0.65 - Math.min(beside(p[i - 1], q, e), beside(q, p[i + 1], e))), 0); if (long < least && clear([p[i - 1], q, p[i + 1]])) { least = long; at = q; } } p[i] = at; }
    return p.flatMap((b, i) => { if (!i || !others.length) return [b]; const a = p[i - 1], L = far(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, met = others.map((o) => ({ o, u: (o[0] - a[0]) * ux + (o[1] - a[1]) * uz, d: (o[1] - a[1]) * ux - (o[0] - a[0]) * uz })).filter((q) => Math.abs(q.d) < 0.7 && q.u > 0.35 && q.u < L - 0.35).sort((x, y) => x.u - y.u);
    return [...met.flatMap(({ o, d }): XZ[] => { const side = d > 0 ? -0.85 : 0.85; let best: XZ[] = [], most = 0.3; for (const k of [side, -side, 1.5 * side, -1.5 * side]) { const q: XZ = [o[0] - uz * k, o[1] + ux * k]; if (!clear([a, q, b])) continue; const free = Math.min(...others.map((e) => Math.min(beside(a, q, e), beside(q, b, e)))); if (free > most + 0.02) { most = free; best = [q]; } if (free > 0.65) break; } return best; }), b]; }); };
  return { route, clear, bends, past };
}
