// A key ring out of a logo: a plate with a lug and a hole for the ring, and the logo on it in steps or level with it, as closed solids for a 3D printer. Pure: no page and no canvas.
// It starts from a map of labels: for every small square of the picture, which colour of the logo is seen there (what is painted later lies on top). From that map come the plate,
// the check whether it prints, and the solids. The borders between the labels are followed once and made a little simpler, and every solid is built from those same lines: so the
// solids fit each other without a crack, and no outline is ever cut by another.
//
//   keyRing(art, wish)     the solids, the sizes and the check; null for an empty picture
//   weigh(mesh)            the edges of a solid that are not shared by two triangles, one each way, and its volume
//   thinOf(...)            the thinnest line and the narrowest gap of a map

import { ShapeUtils, Vector2 } from 'three';

/** A picture as labels: 0 where nothing is, and k where the colour `colours[k - 1]` is seen. The colours stand in the order in which they are first painted. */
export interface Art { w: number; h: number; px: Uint8Array; colours: string[] }
export const OUTLINES = { follow: { name: 'Follows the logo' }, round: { name: 'Round' }, tag: { name: 'Rounded tag' } }, LUGS = { top: { name: 'Top' }, left: { name: 'Left' }, corner: { name: 'Corner' } }, SIZES = [40, 50, 60, 80];
export type OutlineKey = keyof typeof OUTLINES; export type LugKey = keyof typeof LUGS;
/** All in mm. `thick`: the plate; `step`: one colour above the next, three layers; `hole`, `wall`: for the ring; `margin`: of the plate round the logo; `line`, `gap`: the least that a nozzle of `nozzle` prints. */
export const RING = { thick: 3, step: 0.6, hole: 4.5, wall: 2, margin: 2, nozzle: 0.4, line: 0.8, gap: 0.5, layer: 0.2 };
/** `size`: the longest side of all of it, lug and all, mm; `plate`: the colour of the plate; `flush`: the logo level with the plate, for a printer with several colours; `thicken`: lines that are too thin grow. */
export interface Wish { size: number; outline: OutlineKey; lug: LugKey; plate: string; flush?: boolean; thicken?: boolean }
/** `v`: x, y, z of the corners, mm; `t`: three corners to a triangle, anticlockwise from outside. */
export interface Mesh { v: number[]; t: number[] }
/** One colour of plastic: from the height `from` to `to`. */
export interface Body extends Mesh { name: string; colour: string; from: number; to: number }
/** `one`: all of it as one solid, where the logo is raised. `size`: length, width and height. `hole`: its middle and its width. `mm`: the side of a square of the map. `check`: the thinnest line and the narrowest gap, Infinity where
 *  nothing is thin. `lines`: the edges that a picture shows, two points each. `sound`: every solid is closed. */
export interface KeyRing { bodies: Body[]; one: Mesh | null; size: [number, number, number]; hole: { x: number; y: number; d: number }; mm: number; check: Thin; grown: boolean; lines: number[]; sound: boolean; triangles: number }
export interface Thin { line: number; gap: number }

/** mm: how far bays of the outline are filled; the room between the hole and the plate; the round corner where the lug meets the plate; the corner of a tag. */
const CLOSE = 3, CLEAR = 0.3, FILLET = 1.5, CORNER = 3;
/** A line is at least this many times as long as it is wide: a sharp tip is none. A solid has at most this many triangles. A region of fewer squares is dust. */
const RUN = 5, MOST = 140_000, DUST = 5;
const NAMES = ['First colour', 'Second colour', 'Third colour', 'Fourth colour', 'Fifth colour', 'Sixth colour'];

// ---- the map ----

/** For every square, the square of its distance to the nearest one that is set. */
function far(set: Uint8Array, W: number, H: number): Float64Array {
  const BIG = 1e12, g = new Float64Array(W * H), n = Math.max(W, H), v = new Int32Array(n), z = new Float64Array(n + 1), f = new Float64Array(n);
  for (let x = 0; x < W; x++) { let d = 1e6; for (let i = x; i < W * H; i += W) { d = set[i] ? 0 : d + 1; g[i] = d; } d = 1e6; for (let i = (H - 1) * W + x; i >= 0; i -= W) { d = set[i] ? 0 : d + 1; if (d < g[i]) g[i] = d; } }
  for (let o = 0; o < W * H; o += W) { // along each row: the lowest of the parabolas that stand on its squares
    for (let x = 0; x < W; x++) { const d = g[o + x]; f[x] = d >= 1e6 ? BIG : d * d; } let k = 0; v[0] = 0; z[0] = -BIG; z[1] = BIG;
    for (let q = 1; q < W; q++) { let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); } k++; v[k] = q; z[k] = s; z[k + 1] = BIG; }
    k = 0; for (let q = 0; q < W; q++) { while (z[k + 1] < q) k++; const p = v[k]; g[o + q] = (q - p) * (q - p) + f[p]; }
  } return g;
}
/** Every square like the one at `at` that can be reached from it over the four sides becomes `to`. Returns how many. */
function flood(a: Uint8Array | Int32Array, W: number, H: number, at: number, to: number, stack: Int32Array): number {
  const from = a[at]; if (from === to) return 0; let n = 0, top = 0; stack[top++] = at; a[at] = to;
  while (top) { const i = stack[--top], x = i % W; n++; if (x > 0 && a[i - 1] === from) { a[i - 1] = to; stack[top++] = i - 1; } if (x < W - 1 && a[i + 1] === from) { a[i + 1] = to; stack[top++] = i + 1; } if (i >= W && a[i - W] === from) { a[i - W] = to; stack[top++] = i - W; } if (i < W * (H - 1) && a[i + W] === from) { a[i + W] = to; stack[top++] = i + W; } } return n;
}
/** All squares whose middle is within `r` of a point become `v`. A square (x, y) reaches from x to x + 1. */
function disc(m: Uint8Array, W: number, H: number, cx: number, cy: number, r: number, v: number) { for (let y = Math.max(0, Math.ceil(cy - r - 0.5)); y <= Math.min(H - 1, Math.floor(cy + r - 0.5)); y++) { const s = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2)); for (let x = Math.max(0, Math.ceil(cx - s - 0.5)); x <= Math.min(W - 1, Math.floor(cx + s - 0.5)); x++) m[y * W + x] = v; } }
/** Is a set square within `r` of a point? */
function touches(m: Uint8Array, W: number, H: number, cx: number, cy: number, r: number) { for (let y = Math.max(0, Math.ceil(cy - r - 0.5)); y <= Math.min(H - 1, Math.floor(cy + r - 0.5)); y++) { const s = Math.sqrt(Math.max(0, r * r - (y + 0.5 - cy) ** 2)); for (let x = Math.max(0, Math.ceil(cx - s - 0.5)); x <= Math.min(W - 1, Math.floor(cx + s - 0.5)); x++) if (m[y * W + x]) return true; } return false; }

/** The logo with a margin all round, and its bays filled: grown by the margin and more, and then taken back by that more. Null if it stays in pieces. `M`: the margin in squares. */
function around(ink: Uint8Array, w: number, h: number, M: number, mm: number): { m: Uint8Array; W: number; H: number; pad: number } | null {
  for (let C = CLOSE / mm, go = 0; go < 3; go++, C *= 2) {
    const pad = Math.ceil(M + C) + 2, W = w + 2 * pad, H = h + 2 * pad, a = new Uint8Array(W * H), stack = new Int32Array(W * H); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) a[(y + pad) * W + x + pad] = 1;
    const D = far(a, W, H), lim = (M + C) ** 2; for (let i = 0; i < W * H; i++) a[i] = D[i] <= lim ? 0 : 1; const E = far(a, W, H); for (let i = 0; i < W * H; i++) a[i] = E[i] > C * C ? 1 : 0;
    flood(a, W, H, 0, 2, stack); let first = -1, all = 0; for (let i = 0; i < W * H; i++) { a[i] = a[i] === 2 ? 0 : 1; if (a[i]) { all++; if (first < 0) first = i; } } // what the outside does not reach is a hole, and is filled
    if (first >= 0 && flood(a, W, H, first, 3, stack) === all) { for (let i = 0; i < W * H; i++) if (a[i]) a[i] = 1; return { m: a, W, H, pad }; }
  } return null;
}
/** A circle round all of the logo, nearly the smallest: its middle walks towards the point that is farthest, by less each time. */
function circleOf(ink: Uint8Array, w: number, h: number): { x: number; y: number; r: number } {
  const p: number[] = []; for (let y = 0; y < h; y++) { let a = -1, b = -1; for (let x = 0; x < w; x++) if (ink[y * w + x]) { if (a < 0) a = x; b = x; } if (a >= 0) p.push(a, y, a, y + 1, b + 1, y, b + 1, y + 1); }
  let x = w / 2, y = h / 2; const most = () => { let k = 0, d = -1; for (let i = 0; i < p.length; i += 2) { const e = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2; if (e > d) { d = e; k = i; } } return [k, Math.sqrt(d)]; };
  for (let i = 1; i < 400; i++) { const [k] = most(); x += (p[k] - x) / (i + 1); y += (p[k + 1] - y) / (i + 1); } return { x, y, r: most()[1] };
}
/** `m`: the plate with its lug and its hole; `ox`, `oy`: where the corner of the logo is in it; `hx`, `hy`, `rh`: the hole. All in squares. */
interface Plate { m: Uint8Array; W: number; H: number; ox: number; oy: number; hx: number; hy: number; rh: number }
/** The plate for a logo whose squares are `mm` wide. */
function plateOf(ink: Uint8Array, w: number, h: number, mm: number, o: Wish): Plate {
  const M = RING.margin / mm, rh = RING.hole / 2 / mm, ro = rh + RING.wall / mm, room = Math.ceil(2 * ro + (CLEAR + 1) / mm) + 2, F = FILLET / mm, grown = o.outline === 'follow' ? around(ink, w, h, M, mm) : null, c = o.outline === 'round' ? circleOf(ink, w, h) : null;
  const rc = Math.min(CORNER / mm, w / 2 + M, h / 2 + M), box = c ? [c.x - c.r - M, c.y - c.r - M, c.x + c.r + M, c.y + c.r + M] : [-M, -M, w + M, h + M], left = o.lug !== 'top', top = o.lug !== 'left';
  const ox = Math.ceil(-box[0]) + 3 + (left ? room : 0), oy = Math.ceil(-box[1]) + 3 + (top ? room : 0), W = ox + Math.ceil(box[2]) + 3, H = oy + Math.ceil(box[3]) + 3, m = new Uint8Array(W * H);
  let bx0 = W, by0 = H, bx1 = -1, by1 = -1; for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const x = X - ox + 0.5, y = Y - oy + 0.5; let on: boolean; if (grown) { const gx = X - ox + grown.pad, gy = Y - oy + grown.pad; on = gx >= 0 && gy >= 0 && gx < grown.W && gy < grown.H && grown.m[gy * grown.W + gx] === 1; }
    else if (c) on = (x - c.x) ** 2 + (y - c.y) ** 2 <= (c.r + M) ** 2; else { const dx = Math.max(rc - M - x, x - (w + M - rc), 0), dy = Math.max(rc - M - y, y - (h + M - rc), 0); on = x >= -M && x <= w + M && y >= -M && y <= h + M && dx * dx + dy * dy <= rc * rc; }
    if (on) { m[Y * W + X] = 1; if (X < bx0) bx0 = X; if (X > bx1) bx1 = X; if (Y < by0) by0 = Y; if (Y > by1) by1 = Y; }
  }
  // the hole comes from outside towards the plate until it nearly touches it: from above, from the left, or from the corner
  const r = rh + CLEAR / mm, mx = (bx0 + bx1 + 1) / 2, my = (by0 + by1 + 1) / 2, [sx, sy, ex, ey] = o.lug === 'top' ? [mx, by0 - r - 1.5, 0, 1] : o.lug === 'left' ? [bx0 - r - 1.5, my, 1, 0] : [bx0 - r - 1.5, by0 - r - 1.5, Math.SQRT1_2, Math.SQRT1_2]; let t = 0;
  while (t < 2 * (W + H) && !touches(m, W, H, sx + (t + 0.5) * ex, sy + (t + 0.5) * ey, r)) t += 0.5; const hx = sx + t * ex, hy = sy + t * ey; disc(m, W, H, hx, hy, ro, 1);
  // a round corner where the lug meets the plate: what a ball of that size cannot reach from outside is filled. Only near the lug, and only where all that counts is in sight
  const far_ = Math.ceil(ro + 2 * F) + 3, wx = Math.max(0, Math.floor(hx) - far_), wy = Math.max(0, Math.floor(hy) - far_), ww = Math.min(W, Math.floor(hx) + far_ + 1) - wx, wh = Math.min(H, Math.floor(hy) + far_ + 1) - wy, part = new Uint8Array(ww * wh);
  for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) part[y * ww + x] = m[(y + wy) * W + x + wx]; const D = far(part, ww, wh); for (let i = 0; i < ww * wh; i++) part[i] = D[i] <= F * F ? 0 : 1; const E = far(part, ww, wh), in_ = Math.ceil(F) + 1;
  for (let y = in_; y < wh - in_; y++) for (let x = in_; x < ww - in_; x++) if (E[y * ww + x] > F * F) m[(y + wy) * W + x + wx] = 1; disc(m, W, H, hx, hy, rh, 0); return { m, W, H, ox, oy, hx, hy, rh };
}
/** The side of a square of the logo, mm, with which all of it is `size` long: tried on a small copy of the logo, a few times. */
function scaleFor(ink: Uint8Array, w: number, h: number, o: Wish): number {
  const f = Math.max(1, Math.ceil(Math.max(w, h) / 450)), cw = Math.ceil(w / f), ch = Math.ceil(h / f), c = new Uint8Array(cw * ch); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) c[Math.floor(y / f) * cw + Math.floor(x / f)] = 1;
  const long = (u: number) => { const p = plateOf(c, cw, ch, u * f, o), [a, b] = spanOf(p.m, p.W, p.H); return Math.max(a, b) * u * f; }; let u = Math.max(0.2, o.size - 2 * RING.margin - 7) / Math.max(w, h);
  for (let i = 0; i < 7; i++) { const e = long(u); if (Math.abs(e - o.size) < 0.6 * u * f) break; u = Math.max(0.6 * u, u + (o.size - e) / Math.hypot(w, h)); } return u;
}
/** How wide and how high what is set in a map is, in squares. */
function spanOf(m: Uint8Array, W: number, H: number): [number, number] { let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x1 - x0 + 1, y1 - y0 + 1]; }

/** No two squares of one label touch at a corner only, and four labels never meet in one point: so every border has two clear sides, and at most three borders meet. A label only rises, so this ends. */
function settle(L: Uint8Array, W: number, H: number) {
  const todo: number[] = [], mend = (x: number, y: number): boolean => {
    const i = y * W + x, a = L[i], b = L[i + 1], c = L[i + W], d = L[i + W + 1]; if (a === b && c === d) return false;
    if (a === d && a !== b && a !== c) { if (a > b) L[i + 1] = a; else L[i] = b; return true; } if (b === c && b !== a && b !== d) { if (b > a) L[i] = b; else L[i + 1] = a; return true; }
    if (a !== b && a !== c && a !== d && b !== c && b !== d && c !== d) { const low = Math.min(a, b, c, d); if (a === low) L[i] = b; else if (b === low) L[i + 1] = a; else if (c === low) L[i + W] = d; else L[i + W + 1] = c; return true; } return false;
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) if (mend(x, y)) { todo.push(x, y); while (todo.length) { const v = todo.pop()!, u = todo.pop()!; for (let q = Math.max(0, v - 1); q <= Math.min(H - 2, v + 1); q++) for (let p = Math.max(0, u - 1); p <= Math.min(W - 2, u + 1); p++) if (mend(p, q)) todo.push(p, q); } }
}
/** `id`: for every square the region that it is in, -1 where nothing is; `label`: of each region. A region is all squares of one label that hang together. */
interface Regions { id: Int32Array; label: number[] }
/** The regions of a map, once it is settled and its dust is gone: a region of a few squares gets the label of what is beside it. */
function regionsOf(L: Uint8Array, W: number, H: number): Regions {
  const stack = new Int32Array(W * H); for (let go = 0; ; go++) {
    settle(L, W, H); const id = new Int32Array(W * H).fill(-1), label: number[] = [], dust: number[] = [];
    for (let i = 0; i < W * H; i++) if (L[i] && id[i] < 0) { const k = label.length, l = L[i]; let n = 0, top = 0; stack[top++] = i; id[i] = k; while (top) { const j = stack[--top]; n++; if (L[j - 1] === l && id[j - 1] < 0) { id[j - 1] = k; stack[top++] = j - 1; } if (L[j + 1] === l && id[j + 1] < 0) { id[j + 1] = k; stack[top++] = j + 1; } if (L[j - W] === l && id[j - W] < 0) { id[j - W] = k; stack[top++] = j - W; } if (L[j + W] === l && id[j + W] < 0) { id[j + W] = k; stack[top++] = j + W; } } label.push(l); if (n < DUST) dust.push(k); } // the rim of the map is empty, so no step leaves it
    if (!dust.length || go > 3) return { id, label }; const gone = new Set(dust); for (let i = 0; i < W * H; i++) if (gone.has(id[i])) { for (const q of [i - 1, i + 1, i - W, i + W]) if (id[q] !== id[i]) { L[i] = L[q]; break; } }
  }
}

// ---- can it be printed ----

/** For every square of the plate and the logo, the way to the nearest square of another label: so many squares across and down. Found by handing the ways on from square to square, twice over the map. */
function ways(L: Uint8Array, W: number, H: number): { dx: Int16Array; dy: Int16Array; d2: Int32Array } {
  const N = W * H, BIG = 1 << 29, dx = new Int16Array(N), dy = new Int16Array(N), d2 = new Int32Array(N).fill(BIG);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, l = L[i]; if (!l) continue; let u = 0, v = 0; if (L[i - 1] !== l) u = -1; else if (L[i + 1] !== l) u = 1; else if (L[i - W] !== l) v = -1; else if (L[i + W] !== l) v = 1; else if (L[i - W - 1] !== l) u = v = -1; else if (L[i - W + 1] !== l) { u = 1; v = -1; } else if (L[i + W - 1] !== l) { u = -1; v = 1; } else if (L[i + W + 1] !== l) u = v = 1; else continue; dx[i] = u; dy[i] = v; d2[i] = u * u + v * v; }
  const pull = (i: number, j: number, u: number, v: number) => { if (d2[j] < BIG && L[j] === L[i]) { const a = dx[j] + u, b = dy[j] + v, c = a * a + b * b; if (c < d2[i]) { d2[i] = c; dx[i] = a; dy[i] = b; } } };
  for (let y = 1; y < H - 1; y++) { for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!L[i]) continue; pull(i, i - 1, -1, 0); pull(i, i - W, 0, -1); pull(i, i - W - 1, -1, -1); pull(i, i - W + 1, 1, -1); } for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (L[i]) pull(i, i + 1, 1, 0); } }
  for (let y = H - 2; y >= 1; y--) { for (let x = W - 2; x >= 1; x--) { const i = y * W + x; if (!L[i]) continue; pull(i, i + 1, 1, 0); pull(i, i + W, 0, 1); pull(i, i + W + 1, 1, 1); pull(i, i + W - 1, -1, 1); } for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (L[i]) pull(i, i - 1, -1, 0); } }
  return { dx, dy, d2 };
}
/** The thinnest line of the logo and the narrowest gap of the plate between its parts, mm; and with `grow`, the squares along the middle of the lines that are too thin.
 *  A square is in the middle of something where it and the square beside it have their nearest borders on opposite sides: there the thing is as wide as those two borders are apart. What is thin for a length of
 *  several times its width is a line (or a gap); a sharp corner or a tip gets thin too, but only for a short way, and does not count. A dot or a dash that is thin all over counts as it is. */
export function thinOf(L: Uint8Array, R: Regions, W: number, H: number, mm: number, grow = false): Thin & { seeds: number[] } {
  const { dx, dy, d2 } = ways(L, W, H), cap = Math.ceil(1.6 / mm), dcap = (cap / 2 + 2) ** 2, wide = new Float32Array(W * H), deep = new Int32Array(R.label.length), bins: number[][] = Array.from({ length: cap + 1 }, () => []);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, l = L[i]; if (!l) continue; const d = d2[i], k = R.id[i]; if (d > deep[k]) deep[k] = d; if (d > dcap) continue;
    for (const [u, v] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const j = i + v * W + u; if (L[j] !== l) continue; const e = d2[j], dot = dx[i] * dx[j] + dy[i] * dy[j]; if (dot >= 0 || 4 * dot * dot < d * e) continue; const p = e > d ? j : i, s = Math.hypot(dx[i] - dx[j] - u, dy[i] - dy[j] - v) - 1; if (s > wide[p]) wide[p] = s; } // their nearest borders lie in opposite directions, or nearly: at 120° or more
  }
  const N = W * H, at = new Int32Array(N).fill(-1), list: number[] = []; for (let i = 0; i < N; i++) if (wide[i] > 0 && wide[i] <= cap) { bins[Math.max(1, Math.round(wide[i]))].push(i); }
  // a dot, a dash, a thin ring, a small letter: thin all over. It is as wide as its widest place
  const most = new Float32Array(R.label.length); for (let i = 0; i < N; i++) if (wide[i] > most[R.id[i]]) most[R.id[i]] = wide[i]; let line = Infinity, gap = Infinity; const small = R.label.map((l, k) => { if (deep[k] > dcap) return Infinity; const s = most[k] || 2 * Math.sqrt(deep[k]) - 1; if (l === 1) gap = Math.min(gap, s); else line = Math.min(line, s); return s; });
  // the rest: thin squares that hang together, the thinnest first, until a run of them is long enough for its width
  const up: number[] = [], size: number[] = [], long: boolean[] = [], find = (a: number): number => { while (up[a] !== a) { up[a] = up[up[a]]; a = up[a]; } return a; }, seeds: number[] = [], limit = RING.line / mm;
  for (let b = 1; b <= cap; b++) {
    for (const i of bins[b]) { const me = list.length; at[i] = me; list.push(i); up.push(me); size.push(1); long.push(false); const l = L[i]; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const j = i + v * W + u; if (j < 0 || j >= N || at[j] < 0 || j === i || L[j] !== l) continue; const p = find(at[j]), q = find(me); if (p !== q) { up[p] = q; size[q] += size[p]; long[q] ||= long[p]; } } }
    for (const i of bins[b]) { const r = find(at[i]); if (size[r] >= RUN * b) { long[r] = true; if (L[i] === 1) gap = Math.min(gap, b); else line = Math.min(line, b); } }
    if (grow && b === Math.floor(limit - 0.5)) for (let k = 0; k < list.length; k++) if (L[list[k]] > 1 && long[find(k)]) seeds.push(list[k]); // all that is a line and thinner than the least: taken once, when the last of them is in
  }
  if (grow) for (let i = 0; i < N; i++) if (L[i] > 1 && small[R.id[i]] < limit - 0.5 && (wide[i] > 0 ? at[i] >= 0 : d2[i] === deep[R.id[i]])) seeds.push(i);
  return { line: line * mm, gap: gap * mm, seeds };
}
/** Thin lines grow: round every square along their middle, all that is lower becomes theirs. What stands higher stays. `r`: half the least width, in squares. */
function thicken(L: Uint8Array, W: number, H: number, seeds: number[], r: number) { const was = seeds.map((i) => L[i]); seeds.forEach((i, k) => { const cx = i % W, cy = (i - cx) / W, l = was[k]; for (let y = Math.max(1, Math.ceil(cy - r)); y <= Math.min(H - 2, Math.floor(cy + r)); y++) { const s = Math.floor(Math.sqrt(r * r - (y - cy) ** 2)); for (let x = Math.max(1, cx - s); x <= Math.min(W - 2, cx + s); x++) { const j = y * W + x; if (L[j] && L[j] < l) L[j] = l; } } }); }

// ---- the borders ----

/** A border between two regions, from one point where three meet to the next, or a ring. `a`, `b`: the regions on its left and on its right as one looks along it, -1 for none; `s`, `e`: its ends as points of the grid, -1 for a ring;
 *  `raw`: the corners of the squares that it follows; `p`: its points when it is made simpler, a ring without its first point again. */
interface Chain { a: number; b: number; s: number; e: number; raw: number[]; p: number[]; ring: boolean; fine: number }
function chainsOf(L: Uint8Array, id: Int32Array, W: number, H: number): Chain[] {
  // for every corner of the grid, the borders that leave it: to the right, down, to the left and up
  const V = W + 1, em = new Uint8Array(V * (H + 1)), gone = new Uint8Array(V * (H + 1)), out: Chain[] = [], DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], COUNT = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) { const i = y * W + x, nw = L[i - W - 1], ne = L[i - W], sw = L[i - 1], se = L[i]; em[y * V + x] = (ne !== se ? 1 : 0) | (sw !== se ? 2 : 0) | (nw !== sw ? 4 : 0) | (nw !== ne ? 8 : 0); }
  const walk = (x0: number, y0: number, d0: number, open: boolean) => {
    const i = y0 * W + x0, li = [i - W, i, i - 1, i - W - 1][d0], ri = [i, i - 1, i - W - 1, i - W][d0], raw = [x0, y0]; let x = x0, y = y0, d = d0; // the squares on the left and on the right of the first step
    for (;;) { gone[y * V + x] |= 1 << d; x += DX[d]; y += DY[d]; gone[y * V + x] |= 1 << ((d + 2) % 4); raw.push(x, y); const e = em[y * V + x]; if ((x === x0 && y === y0) || (open && COUNT[e] !== 2)) break; const back = (d + 2) % 4; d = e & 1 && back !== 0 ? 0 : e & 2 && back !== 1 ? 1 : e & 4 && back !== 2 ? 2 : 3; }
    out.push({ a: id[li], b: id[ri], s: open ? y0 * V + x0 : -1, e: open ? y * V + x : -1, raw, p: [], ring: !open, fine: 0 });
  };
  for (const open of [true, false]) for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) { const e = em[y * V + x]; if (!e || (open && COUNT[e] < 3)) continue; for (let d = 0; d < 4; d++) if (e & (1 << d) && !(gone[y * V + x] & (1 << d))) walk(x, y, d, open); } return out;
}
/** A border with fewer points: first through the middles of its steps, which takes the stairs out of a slanting line, then without the points that lie within `eps` of the line through their neighbours. x, y of each. */
function simpler(c: Chain, eps: number): number[] {
  const r = c.raw, n = r.length / 2 - 1, q: number[] = c.ring ? [] : [r[0], r[1]]; for (let i = 0; i < n; i++) q.push((r[2 * i] + r[2 * i + 2]) / 2, (r[2 * i + 1] + r[2 * i + 3]) / 2); if (!c.ring) q.push(r[2 * n], r[2 * n + 1]); const m = q.length / 2;
  if (!(eps > 0) || m < 3) return q; const keep = new Uint8Array(m + 1), X = (i: number) => q[2 * (i % m)], Y = (i: number) => q[2 * (i % m) + 1];
  const cut = (a: number, b: number) => { const todo = [a, b]; while (todo.length) { const e = todo.pop()!, s = todo.pop()!; let far_ = -1, at = -1; const ux = X(e) - X(s), uy = Y(e) - Y(s), l = Math.hypot(ux, uy) || 1; for (let i = s + 1; i < e; i++) { const d = Math.abs(ux * (Y(i) - Y(s)) - uy * (X(i) - X(s))) / l; if (d > far_) { far_ = d; at = i; } } if (far_ > eps) { keep[at] = 1; todo.push(s, at, at, e); } } };
  if (c.ring) { let far_ = -1, at = 1; for (let i = 1; i < m; i++) { const d = (X(i) - X(0)) ** 2 + (Y(i) - Y(0)) ** 2; if (d > far_) { far_ = d; at = i; } } keep[0] = keep[at] = 1; cut(0, at); cut(at, m); } else { keep[0] = keep[m - 1] = 1; cut(0, m - 1); }
  const out: number[] = []; for (let i = 0; i < m; i++) if (keep[i]) out.push(q[2 * i], q[2 * i + 1]); return c.ring && out.length < 6 ? simpler(c, eps / 2 > 0.05 ? eps / 2 : 0) : out;
}
/** A tiny push that is always the same for the same point: so that no three points lie on one line exactly, which the cutting into triangles cannot bear. In squares. */
const JIG = 0.04, jig = (x: number, y: number, k: number) => { let h = Math.imul(Math.round(2 * x) + 7919 * k, 73856093) ^ Math.imul(Math.round(2 * y) + 104729 * k, 19349663); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15; return [x + (((h & 0xffff) / 0xffff) - 0.5) * JIG, y + ((((h >>> 16) & 0xffff) / 0xffff) - 0.5) * JIG]; };
const EPS = [0.5, 0.25, 0.12, 0];
/** The points of all borders, each border as simple as it can be without touching another: x and y of every point, in squares. `rough`: more than 1 for fewer points. */
function lay(chains: Chain[], W: number, H: number, rough: number, seed: number): { X: number[]; Y: number[] } {
  const V = W + 1; for (const c of chains) c.fine = 0; for (let round = 0; ; round++) {
    const X: number[] = [], Y: number[] = [], ends = new Map<number, number>(), add = (x: number, y: number) => { const [u, v] = jig(x, y, seed); X.push(u); Y.push(v); return X.length - 1; }, end = (g: number) => { let k = ends.get(g); if (k === undefined) ends.set(g, (k = add(g % V, Math.floor(g / V)))); return k; };
    for (const c of chains) { const q = simpler(c, EPS[c.fine] * rough); c.p = []; if (c.ring) for (let i = 0; i < q.length; i += 2) c.p.push(add(q[i], q[i + 1])); else { c.p.push(end(c.s)); for (let i = 2; i < q.length - 2; i += 2) c.p.push(add(q[i], q[i + 1])); c.p.push(end(c.e)); } }
    if (round > 3) return { X, Y }; const bad = clash(chains, X, Y, W, H); if (!bad.size) return { X, Y }; for (const k of bad) chains[k].fine = Math.min(EPS.length - 1, chains[k].fine + 1);
  }
}
/** The borders that touch or cross another one, or themselves. */
function clash(chains: Chain[], X: number[], Y: number[], W: number, H: number): Set<number> {
  const C = 16, cols = Math.ceil(W / C) + 2, cells = new Map<number, number[]>(), sa: number[] = [], sb: number[] = [], sc: number[] = [], bad = new Set<number>();
  chains.forEach((c, k) => { const n = c.p.length; for (let i = 0; i < (c.ring ? n : n - 1); i++) { const a = c.p[i], b = c.p[(i + 1) % n], s = sa.length; sa.push(a); sb.push(b); sc.push(k); for (let y = Math.floor(Math.min(Y[a], Y[b]) / C); y <= Math.floor(Math.max(Y[a], Y[b]) / C); y++) for (let x = Math.floor(Math.min(X[a], X[b]) / C); x <= Math.floor(Math.max(X[a], X[b]) / C); x++) { const key = y * cols + x, l = cells.get(key); if (l) l.push(s); else cells.set(key, [s]); } } });
  const side = (a: number, b: number, c: number) => (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a]);
  const hit = (i: number, j: number) => {
    const a = sa[i], b = sb[i], c = sa[j], d = sb[j]; if (a === c || a === d || b === c || b === d) { const p = a === c || a === d ? a : b, u = p === a ? b : a, v = p === c ? d : c; if (u === v) return true; const s = side(p, u, v), l = Math.hypot(X[u] - X[p], Y[u] - Y[p]) * Math.hypot(X[v] - X[p], Y[v] - Y[p]); return Math.abs(s) < 1e-6 * l && (X[u] - X[p]) * (X[v] - X[p]) + (Y[u] - Y[p]) * (Y[v] - Y[p]) > 0; } // two that share an end may not lie along each other
    if (Math.max(X[a], X[b]) < Math.min(X[c], X[d]) || Math.max(X[c], X[d]) < Math.min(X[a], X[b]) || Math.max(Y[a], Y[b]) < Math.min(Y[c], Y[d]) || Math.max(Y[c], Y[d]) < Math.min(Y[a], Y[b])) return false; return side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0;
  };
  for (const l of cells.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (hit(l[i], l[j])) { bad.add(sc[l[i]]); bad.add(sc[l[j]]); } return bad;
}

// ---- the solids ----

/** Everything of a map that the solids are made of. `tris`: for each region its face, cut into triangles, three points each, anticlockwise. `at`: for a point where three borders meet, the regions round it. */
interface Net { X: number[]; Y: number[]; chains: Chain[]; tris: number[][]; at: Map<number, number[]>; whole: boolean }
function netOf(chains: Chain[], regions: number, W: number, H: number, rough: number, seed: number, to: (x: number, y: number) => [number, number]): Net {
  const laid = lay(chains, W, H, rough, seed), X: number[] = [], Y: number[] = []; laid.X.forEach((x, i) => { const [u, v] = to(x, laid.Y[i]); X.push(u); Y.push(v); });
  // the outlines of each region, with the region on the left: its borders one after the other
  const arcs: { c: Chain; back: boolean }[][] = Array.from({ length: regions }, () => []), at = new Map<number, number[]>(); for (const c of chains) { if (c.a >= 0) arcs[c.a].push({ c, back: false }); if (c.b >= 0) arcs[c.b].push({ c, back: true }); if (!c.ring) for (const g of [c.s, c.e]) { const l = at.get(g) ?? []; for (const r of [c.a, c.b]) if (!l.includes(r)) l.push(r); at.set(g, l); } }
  let whole = true; const tris = arcs.map((list) => {
    const from = new Map<number, number>(), rings: number[][] = [], used = new Uint8Array(list.length); list.forEach((q, i) => { if (!q.c.ring) from.set(q.back ? q.c.e : q.c.s, i); });
    list.forEach((q, i) => { if (used[i]) return; const ring: number[] = []; for (let k = i; !used[k]; ) { used[k] = 1; const { c, back } = list[k], p = back ? [...c.p].reverse() : c.p; if (c.ring) { ring.push(...p); break; } ring.push(...p.slice(0, -1)); const next = from.get(back ? c.s : c.e); if (next === undefined) { whole = false; break; } k = next; } if (ring.length > 2) rings.push(ring); else whole = false; });
    if (!rings.length) { whole = false; return []; } const area = (r: number[]) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + X[p] * Y[q] - X[q] * Y[p]; }, 0) / 2; rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))); // the largest is the outside, the others are holes
    const all = rings.flat(), faces = ShapeUtils.triangulateShape(rings[0].map((p) => new Vector2(X[p], Y[p])), rings.slice(1).map((r) => r.map((p) => new Vector2(X[p], Y[p])))), out: number[] = []; if (faces.length !== all.length + 2 * (rings.length - 1) - 2) whole = false;
    let sum = 0; for (const [a, b, c] of faces) sum += (X[all[b]] - X[all[a]]) * (Y[all[c]] - Y[all[a]]) - (X[all[c]] - X[all[a]]) * (Y[all[b]] - Y[all[a]]); for (const [a, b, c] of faces) out.push(all[a], sum > 0 ? all[b] : all[c], sum > 0 ? all[c] : all[b]); return out;
  });
  return { X, Y, chains, tris, at, whole };
}
/** A solid: over each region from one height to another, or nothing. Faces above and below, and a wall along every border where one side is solid and the other is not. Where three borders meet, the walls share the corners
 *  of all three, so that every edge has two triangles. */
function solidOf(net: Net, span: (region: number) => readonly [number, number] | null): Mesh {
  const { X, Y, chains, tris } = net, spans = tris.map((_, r) => span(r)), zs = [...new Set(spans.flatMap((s) => (s ? [s[0], s[1]] : [])))].sort((a, b) => a - b), nz = zs.length, ids = new Int32Array(X.length * nz).fill(-1), v: number[] = [], t: number[] = [];
  const lvl = (z: number) => zs.indexOf(z), pt = (p: number, k: number) => { let i = ids[p * nz + k]; if (i < 0) { i = ids[p * nz + k] = v.length / 3; v.push(X[p], Y[p], zs[k]); } return i; };
  tris.forEach((f, r) => { const s = spans[r]; if (!s) return; const lo = lvl(s[0]), hi = lvl(s[1]); for (let i = 0; i < f.length; i += 3) { t.push(pt(f[i], hi), pt(f[i + 1], hi), pt(f[i + 2], hi), pt(f[i], lo), pt(f[i + 2], lo), pt(f[i + 1], lo)); } });
  const cuts = new Map<number, number[]>(), cutsAt = (g: number) => { let l = cuts.get(g); if (!l) cuts.set(g, (l = [...new Set((net.at.get(g) ?? []).flatMap((r) => (r >= 0 && spans[r] ? [lvl(spans[r]![0]), lvl(spans[r]![1])] : [])))].sort((a, b) => a - b))); return l; };
  for (const c of chains) {
    const A = c.a >= 0 ? spans[c.a] : null, B = c.b >= 0 ? spans[c.b] : null, marks = [...new Set([...(A ?? []), ...(B ?? [])])].sort((a, b) => a - b), n = c.p.length, last = c.ring ? n : n - 1;
    for (let m = 0; m + 1 < marks.length; m++) {
      const z1 = marks[m], z2 = marks[m + 1], inA = !!A && A[0] <= z1 && z2 <= A[1], inB = !!B && B[0] <= z1 && z2 <= B[1]; if (inA === inB) continue; const k1 = lvl(z1), k2 = lvl(z2);
      for (let i = 0; i < last; i++) {
        let p = c.p[i], q = c.p[(i + 1) % n], mp = !c.ring && i === 0 ? cutsAt(c.s).filter((k) => k > k1 && k < k2) : [], mq = !c.ring && i === last - 1 ? cutsAt(c.e).filter((k) => k > k1 && k < k2) : []; if (!inA) { [p, q] = [q, p]; [mp, mq] = [mq, mp]; } // seen from outside, the solid is behind the wall: p is on the left
        const bl = pt(p, k1), tr = pt(q, k2), right = [pt(q, k1), ...mq.map((k) => pt(q, k)), tr], left = [pt(p, k2), ...mp.reverse().map((k) => pt(p, k)), bl]; for (let j = 0; j + 1 < right.length; j++) t.push(bl, right[j], right[j + 1]); for (let j = 0; j + 1 < left.length; j++) t.push(tr, left[j], left[j + 1]);
      }
    }
  } return { v, t };
}
/** The edges of a solid that are not shared by exactly two triangles, one in each direction, and its volume: 0 and more than 0 for a solid that is closed, with its faces outward. */
export function weigh({ v, t }: Mesh): { open: number; volume: number } {
  const e = new Map<number, number>(), n = v.length / 3; let volume = 0;
  for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [3 * t[i], 3 * t[i + 1], 3 * t[i + 2]]; volume += (v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) + v[a + 1] * (v[b + 2] * v[c] - v[b] * v[c + 2]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c])) / 6; for (let k = 0; k < 3; k++) { const p = t[i + k], q = t[i + ((k + 1) % 3)], key = p < q ? p * n + q : q * n + p; e.set(key, (e.get(key) ?? 0) + (p < q ? 1 : 1000)); } }
  let open = 0; for (const c of e.values()) if (c !== 1001) open++; return { open, volume };
}

/** The key ring of a logo. */
export function keyRing(art: Art, o: Wish): KeyRing | null {
  let x0 = art.w, y0 = art.h, x1 = -1, y1 = -1; for (let y = 0; y < art.h; y++) for (let x = 0; x < art.w; x++) if (art.px[y * art.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, ink = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) ink[y * w + x] = art.px[(y + y0) * art.w + x + x0];
  const mm = scaleFor(ink, w, h, o), P = plateOf(ink, w, h, mm, o), { W, H } = P, L = P.m; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) L[(y + P.oy) * W + x + P.ox] = ink[y * w + x] + 1; // 0: nothing, 1: the plate, from 2: the colours
  let R = regionsOf(L, W, H), grown = false; if (o.thicken) { const { seeds } = thinOf(L, R, W, H, mm, true); if (seeds.length) { thicken(L, W, H, seeds, RING.line / mm / 2 + 0.5); R = regionsOf(L, W, H); grown = true; } }
  const { line, gap } = thinOf(L, R, W, H, mm), chains = chainsOf(L, R.id, W, H), used = [...new Set(R.label)].filter((l) => l > 1).sort((a, b) => a - b), rank = (l: number) => used.indexOf(l);
  // in millimetres, the right way up, with a corner of the box at 0. The last hair of the length comes from a stretch of all of it
  let ax = W, ay = H, bx = 0, by = 0; for (const c of chains) if (c.a < 0 || c.b < 0) for (let i = 0; i < c.raw.length; i += 2) { ax = Math.min(ax, c.raw[i]); bx = Math.max(bx, c.raw[i]); ay = Math.min(ay, c.raw[i + 1]); by = Math.max(by, c.raw[i + 1]); }
  const k = (o.size / (Math.max(bx - ax, by - ay) * mm)) * mm, to = (x: number, y: number): [number, number] => [(x - ax) * k, (by - y) * k], T = RING.thick, S = RING.step, top = (l: number) => (o.flush ? T : T + S * (rank(l) + 1));
  let best: { net: Net; bodies: Body[]; one: Mesh | null; n: number; sound: boolean } | null = null;
  for (let go = 0, rough = 1, seed = 0; go < 5; go++) { // rougher while there are too many triangles; with other pushes, if a face could not be cut
    const net = netOf(chains, R.label.length, W, H, rough, seed, to), plate = solidOf(net, (r) => (o.flush && R.label[r] > 1 ? [0, T - S] : [0, T])), bodies: Body[] = [{ ...plate, name: 'Plate', colour: o.plate, from: 0, to: T }];
    used.forEach((l, i) => bodies.push({ ...solidOf(net, (r) => (R.label[r] === l ? [o.flush ? T - S : T, top(l)] : null)), name: NAMES[i] ?? `Colour ${i + 1}`, colour: art.colours[l - 2] ?? '#808080', from: o.flush ? T - S : T + S * i, to: top(l) }));
    const one = o.flush ? null : solidOf(net, (r) => [0, R.label[r] > 1 ? top(R.label[r]) : T]), n = Math.max(one ? one.t.length / 3 : 0, bodies.reduce((s, b) => s + b.t.length / 3, 0)), sound = net.whole && [...bodies, ...(one ? [one] : [])].every((m) => { const q = weigh(m); return q.open === 0 && q.volume > 0; });
    if (!best || (sound && !best.sound) || (sound === best.sound && n < best.n)) best = { net, bodies, one, n, sound }; if (sound && n <= MOST) break; if (sound) rough *= 1.8; else seed++;
  }
  const { net, bodies, one, n, sound } = best!, lines: number[] = [], high = (r: number) => (r < 0 ? -1 : R.label[r] > 1 ? top(R.label[r]) : T);
  for (const c of net.chains) { const za = high(c.a), zb = high(c.b), z = Math.max(za, zb), m = c.p.length; for (let i = 0; i < (c.ring ? m : m - 1); i++) { const p = c.p[i], q = c.p[(i + 1) % m]; lines.push(net.X[p], net.Y[p], z, net.X[q], net.Y[q], z); if (za < 0 || zb < 0) lines.push(net.X[p], net.Y[p], 0, net.X[q], net.Y[q], 0); } }
  const [hx, hy] = to(P.hx, P.hy); return { bodies, one, size: [(bx - ax) * k, (by - ay) * k, Math.max(...bodies.map((b) => b.to))], hole: { x: hx, y: hy, d: 2 * P.rh * k }, mm: k, check: { line, gap }, grown, lines, sound, triangles: n };
}
