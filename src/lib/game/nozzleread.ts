// Where a picture reads the temperatures of the nozzle. They are solved at 24 places along it, each a row over 60 mm of depth. Between two places a plain mean
// of the two rows is wrong: the back of the insert lies at another depth in each, so the glow of the hot carbon ended in a staircase. Here a depth is counted
// from the edges of the layer that it lies in, no point of a row is mixed with one across that edge, and a row of the insert is never mixed with one of the
// lining beside it. No three.js and no page: tested in node. The shader says the same as `readNozzle`, line for line.
import { DEPTHS, STATIONS } from './heat.ts';
import { coneOf, type MotorDesign } from './motor.ts';
import { nozzlePath } from './outline.ts';
import { oneOf, wallAt } from './nozzlepath.ts';
import { stationsAft } from './nozzleset.ts';
import { at200, sizeOf } from './size.ts';

export const POINTS = 128, DEEP = 0.06; // points along the gas wall; how deep a row goes, m
const PER = (DEPTHS - 1) / DEEP; // steps of a row in a metre

/**
 * Four numbers for each point along the gas wall, from the start of the nozzle to its exit: the radius of the wall and the thickness of what lies before the next material, m; the place among the rows;
 * and, where an end of the insert lies between this point and the next, how far on it is, 0 to 1, or else 0.
 * Then the same count of fours, of which the first 24 hold that thickness in each row. With several nozzles it is one of them.
 */
export function nozzleWay(d: MotorDesign, out = new Float32Array(8 * POINTS)): Float32Array {
  const { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0], o = oneOf(d), k = sizeOf(d), lip = o.path[o.lip][0] * k - 1e-6, ends = [o.throatX - 36 * o.q - 0.1, o.throatX + 24 * o.q + 0.1].map((u) => ((u * k - x0) / (exitX - x0)) * (POINTS - 1)), /* of the insert, as in stationsAft, and 0.1 mm more, or its flat front face would read now one row and now the other */ lining = coneOf(at200(d)).heat, at = (n: number) => stationsAft(d, path, throatX, exitX, n).map((s) => { const i = s.layers.findIndex((l) => l.m === lining); return { carbon: i > 0, t: s.layers.slice(0, Math.max(1, i)).reduce((a, l) => a + l.t, 0) }; });
  const rows = at(STATIONS), first = rows.findIndex((q) => q.carbon), last = first + rows.filter((q) => q.carbon).length - 1; out.fill(0);
  at(POINTS).forEach((q, i) => { const s = i / (POINTS - 1), x = x0 + (exitX - x0) * s; let y = s * (STATIONS - 1); if (first >= 0) y = q.carbon ? Math.min(last, Math.max(first, y)) : x < throatX ? Math.min(Math.max(0, first - 1), y) : Math.max(Math.min(STATIONS - 1, last + 1), y); out.set([(wallAt(path, x) * (x >= lip ? 1 / Math.sqrt(o.n) : 1)) / 1000, q.t / 1000, y, Math.max(0, ...ends.map((e) => (e > i && e <= i + 1 ? e - i : 0)))], 4 * i); });
  rows.forEach((q, j) => { out[4 * (POINTS + j)] = q.t / 1000; }); return out;
}
/** The temperature at a share `s` of the way along the nozzle and a radius `r`, m, from 24 rows of `DEPTHS` values. */
export function readNozzle(rows: ArrayLike<number>, way: ArrayLike<number>, s: number, r: number): number {
  const l = Math.min(1, Math.max(0, s)) * (POINTS - 1), i = Math.min(POINTS - 2, Math.floor(l)), f = l - i, end = way[4 * i + 3], g = end > 0 ? +(f >= end) : f, w = [f, g, g].map((v, k) => way[4 * i + k] + v * (way[4 * i + 4 + k] - way[4 * i + k])), d = r - w[0], j = Math.min(STATIONS - 2, Math.floor(w[2])), a = way[4 * (POINTS + j)], b = way[4 * (POINTS + j + 1)];
  const row = (n: number, deep: number, own: number) => { const e = own * PER, q = deep * PER, c = Math.min(DEPTHS - 1, Math.max(0, q < e ? Math.min(q, Math.floor(e)) : Math.max(q, Math.ceil(e)))), m = Math.min(DEPTHS - 2, Math.floor(c)); return rows[n * DEPTHS + m] + (c - m) * (rows[n * DEPTHS + m + 1] - rows[n * DEPTHS + m]); };
  const p = row(j, d < w[1] ? (d * a) / Math.max(w[1], 1e-4) : d - w[1] + a, a), q = row(j + 1, d < w[1] ? (d * b) / Math.max(w[1], 1e-4) : d - w[1] + b, b); return p + (w[2] - j) * (q - p);
}
/** GLSL: the same for a point p of the motor (m, in the axes of the motor), now and the hottest so far. It needs uAx and uSoak, and has one return, or Direct3D warns. */
export const NOZZLE_GLSL = /* glsl */ `uniform sampler2D uNoz, uPath;
vec2 placeF(int n, float deep, float own){ float e = own * ${PER.toFixed(1)}, q = deep * ${PER.toFixed(1)}, c = clamp(q < e ? min(q, floor(e)) : max(q, ceil(e)), 0.0, ${DEPTHS - 1}.0); int m = min(int(c), ${DEPTHS - 2}); return mix(texelFetch(uNoz, ivec2(m, n), 0).rg, texelFetch(uNoz, ivec2(m + 1, n), 0).rg, c - float(m)); }
vec2 nozF(vec3 p){ vec2 T = vec2(uSoak); if (p.x >= 0.0) { float l = clamp((p.x - uAx.y) / (uAx.z - uAx.y), 0.0, 1.0) * ${POINTS - 1}.0; int i = min(int(l), ${POINTS - 2}); float f = l - float(i); vec4 a = texelFetch(uPath, ivec2(i, 0), 0); vec3 w = mix(a.rgb, texelFetch(uPath, ivec2(i + 1, 0), 0).rgb, vec3(f, vec2(a.a > 0.0 ? step(a.a, f) : f)));
  float d = length(p.yz) - w.x; int j = min(int(w.z), ${STATIONS - 2}); vec2 own = vec2(texelFetch(uPath, ivec2(j, 1), 0).r, texelFetch(uPath, ivec2(j + 1, 1), 0).r), deep = d < w.y ? d * own / max(w.y, 1e-4) : d - w.y + own;
  T = mix(placeF(j, deep.x, own.x), placeF(j + 1, deep.y, own.y), w.z - float(j)); } return T; }`;
