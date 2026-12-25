// The wall of a nozzle that the player draws: the way in to the throat, the round of the throat in front and behind, and points on the wall down to the lip. Only geometry, so that
// nozzlepath.ts, the flow solver and the drawing board can all start from here. The points are shares of the length and of the step from the throat to the exit. So another throat, exit or
// case keeps the angles of the wall, and with them most of what the shape does to the gas.

export interface Profile {
  deg: number; // half-angle of the way in, in front of the throat, degrees
  in: number; out: number; // radius of the wall in front of the throat and behind it ÷ radius of the throat
  len: number; // throat to lip ÷ length of a straight cone of 15 degrees, as `contour`
  pts: [along: number, out: number][]; // the points between the throat and the lip, 0 to 1 both ways. The lip is the last point, [1, 1], and is not in the list
  curve?: boolean; // a smooth line through the points, or straight pieces
}
const RAD = Math.PI / 180, T15 = Math.tan(15 * RAD);
/** The length of a straight cone of 15 degrees with the usual arc of 0.382 throat radii behind the throat. */
export const cone15 = (rt: number, re: number) => (re - rt + 0.382 * rt * (1 / Math.cos(15 * RAD) - 1)) / T15;

/** The wall behind the throat. x from the throat, in the unit of rt and re. `arc`: its radius, and where it ends. `knots`: that end, the points and the lip. */
export interface Wall { len: number; arc: { r: number; x: number }; knots: [x: number, r: number][]; slopes: [before: number, after: number][]; wall(x: number): number; slope(x: number): number }
/** The slope at the first of three points of the parabola through them, from the slopes of the two pieces, and never more than 1.6 times the first. */
const endSlope = (a: number, b: number, h: number, g: number) => Math.min(1.6 * a, Math.max(0, a + ((a - b) * h) / (h + g)));
export function wallOf(p: Pick<Profile, 'out' | 'pts' | 'curve'>, rt: number, re: number, len: number): Wall {
  const rd = p.out * rt, P: [number, number][] = [...p.pts.map(([u, w]): [number, number] => [u * len, rt + w * (re - rt)]), [len, re]], foot = (a: number): [number, number] => [rd * Math.sin(a), rt + rd * (1 - Math.cos(a))], touch = ([x, r]: [number, number]) => { const D = rd + rt - r, far = Math.hypot(x, D); return far > 1.0001 * rd ? Math.max(0, Math.asin(rd / far) - Math.atan2(D, x)) : NaN; }; // the angle of the line from a point that touches the arc
  while (P.length > 1 && !(foot(touch(P[0]))[0] < P[0][0] - 1e-3 * rt)) P.shift(); // a point that lies in the arc of the throat, as after a change to a very small exit, does not count
  const n = P.length, [x1, r1] = P[0]; let a = touch(P[0]); if (!(foot(a)[0] < x1 - 1e-6 * rt)) a = Math.atan(Math.max(0, re - rt) / len);
  if (p.curve && n > 1) { // here the arc goes over into a parabola through the first two points, and both have one slope
    const off = (q: number) => { const [x, r] = foot(q), h = x1 - x, g = P[1][0] - x1; return h > 1e-9 ? endSlope((r1 - r) / h, (P[1][1] - r1) / g, h, g) - Math.tan(q) : -1; };
    let lo = 0, hi = Math.min(1.3, 1.6 * a + 0.1); for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (off(m) > 0) lo = m; else hi = m; } a = (lo + hi) / 2;
  }
  const K = [foot(a), ...P], arc = { r: rd, x: K[0][0] }, h = P.map(([x], i) => x - K[i][0]), s = P.map(([, r], i) => (r - K[i][1]) / h[i]); let slopes: [number, number][];
  if (!p.curve) slopes = K.map((_, i) => [s[Math.max(0, i - 1)], s[Math.min(n - 1, i)]]);
  else { // a cubic spline: slope and curvature run on through every point. Where it would swing past a point its slope is held to three times the flatter piece beside it, so that the wall never comes back (Hyman 1983)
    const m = new Array<number>(n + 1), c = new Array<number>(n + 1).fill(0), d = new Array<number>(n + 1).fill(0); m[0] = d[0] = Math.tan(a); const last = n > 1 ? endSlope(s[n - 1], s[n - 2], h[n - 1], h[n - 2]) : s[0];
    for (let i = 1; i < n; i++) { const l = h[i], q = h[i - 1], b = 2 * (l + q) - l * c[i - 1]; c[i] = q / b; d[i] = (3 * (l * s[i - 1] + q * s[i]) - l * d[i - 1]) / b; } m[n] = last; for (let i = n - 1; i > 0; i--) m[i] = d[i] - c[i] * m[i + 1];
    for (let i = 0; i <= n; i++) m[i] = Math.max(0, Math.min(m[i], 3 * Math.min(s[Math.max(0, i - 1)], s[Math.min(n - 1, i)]))); m[0] = Math.tan(a); slopes = m.map((v): [number, number] => [v, v]);
  }
  const at = (x: number) => { let i = 0; while (i < n - 1 && x > K[i + 1][0]) i++; return i; };
  return {
    len, arc, knots: K, slopes,
    wall(x) { if (x <= arc.x) return rt + rd - Math.sqrt(Math.max(0, rd * rd - x * x)); const i = at(x), l = h[i], t = Math.min(1, (x - K[i][0]) / l), u = 1 - t; if (!p.curve) return K[i][1] + s[i] * t * l; return u * u * (1 + 2 * t) * K[i][1] + t * t * (3 - 2 * t) * K[i + 1][1] + t * u * l * (u * slopes[i][1] - t * slopes[i + 1][0]); },
    slope(x) { if (x <= arc.x) return x / Math.sqrt(Math.max(1e-12, rd * rd - x * x)); const i = at(x), l = h[i], t = Math.min(1, (x - K[i][0]) / l), u = 1 - t; if (!p.curve) return s[i]; return 6 * t * u * s[i] + u * (1 - 3 * t) * slopes[i][1] + t * (3 * t - 2) * slopes[i + 1][0]; },
  };
}
/** The wall in front of the throat, x below 0: an arc, then a straight cone. `end`: where the one goes over into the other. */
export function wayIn(p: Pick<Profile, 'deg' | 'in'>, rt: number) {
  const a = p.deg * RAD, R = p.in * rt, x = -R * Math.sin(a), r = rt + R * (1 - Math.cos(a)), tan = Math.tan(a); return { end: x, wall: (q: number) => (q >= x ? rt + R - Math.sqrt(Math.max(0, R * R - q * q)) : r + (x - q) * tan), at: (radius: number) => x - (radius - r) / tan };
}

// ---- what a drawn wall may be ----
/** The points between the throat and the lip: at least and at most. With the lip they are three to six. NEAR: the least step between two along the wall, as a share of its length. */
export const POINTS_LEAST = 2, POINTS_MOST = 5, NEAR = 0.03;
/** The ranges of its sizes. Game values, and as far as the flow solver has been checked. */
export const SPAN = { deg: [15, 60], in: [0.5, 3], out: [0.3, 1.5], len: [0.5, 1.6] } as const;
/** How steep the wall may stand anywhere, degrees, and how far it has to open right behind the throat: there the calculation starts. */
export const STEEP = 45, OPENS = 8.5;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), r4 = (v: number) => +v.toFixed(4), num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A drawn wall from anywhere, with every number in its range, the points in their order, and none of them nearer to the axis than the one before. Null if there are too few. The same object again where nothing has to change. */
export function soundProfile(v: unknown): Profile | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; if (!Array.isArray(o.pts)) return null; const P = (o.pts as unknown[]).filter((q): q is [number, number] => Array.isArray(q) && num(q[0]) && num(q[1])).slice(0, POINTS_MOST).map(([u, w]): [number, number] => [u, w]).sort((a, b) => a[0] - b[0]), n = P.length; if (n < POINTS_LEAST) return null;
  const pts: [number, number][] = []; P.forEach(([u, w], i) => { const [a, b] = i ? pts[i - 1] : [0, 0]; pts.push([r4(clamp(u, a + NEAR, 1 - (n - i) * NEAR)), r4(clamp(w, b, 1))]); }); const of = (key: keyof typeof SPAN, was: number) => { const [lo, hi] = SPAN[key]; return r4(clamp(num(o[key]) ? (o[key] as number) : was, lo, hi)); };
  const p: Profile = { deg: of('deg', 42), in: of('in', 2), out: of('out', 0.382), len: of('len', 1), pts, ...(o.curve === true ? { curve: true } : {}) }; return JSON.stringify(p) === JSON.stringify(v) ? (v as Profile) : p;
}
/** The steepest place of a wall behind the round of the throat, degrees, and the piece that it is on: 0 for the one at the throat. `first`: at how many degrees the first piece starts. */
export function steepOf(w: Pick<Wall, 'knots' | 'slopes' | 'slope'>): { steep: number; at: number; first: number } {
  const D = 180 / Math.PI; let steep = 0, at = 0; w.knots.slice(0, -1).forEach(([x], i) => { const l = w.knots[i + 1][0] - x; for (let j = 0; j <= 12; j++) { const a = Math.atan(w.slope(x + 1e-6 * l + (l * j * 0.999999) / 12)) * D; if (a > steep) { steep = a; at = i; } } }); return { steep, at, first: Math.atan(w.slopes[0][1]) * D };
}
