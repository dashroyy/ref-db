// Paints a logo as a map of labels without a canvas, for the tests of the key ring (game-keyring.test.ts): filled paths, lines with a width, clips, cuts, and letters from the outlines of the typefaces.
// The page paints the same layers on a canvas; this is close to it, not equal: a line ends round here, and letters stand by the width of their outlines. That is enough to try the solids on real logos.
import { readFileSync } from 'node:fs';
import { pathOf, readFont } from '../src/game/outlines.ts';
import type { Art } from '../src/lib/game/keyring.ts';
import { fieldOf, lockup } from '../src/lib/game/lockup.ts';
import { FACES, type Face, type Layer, type Mark, type Move } from '../src/lib/game/mark.ts';

type Font = Awaited<ReturnType<typeof readFont>>;
const fonts = new Map<string, Font>(), slug = (F: Face) => F.font.toLowerCase().replace(/ /g, '-');
/** The outlines of every typeface of the logos, from the files beside the ones of the page. */
export async function loadFonts() { for (const F of Object.values(FACES)) if (!fonts.has(F.name)) { const s = slug(F), b = readFileSync(`node_modules/@fontsource/${s}/files/${s}-latin-${F.weight}-${F.style}.woff`); fonts.set(F.name, await readFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)); } }
const step = (F: Face, c: string): number => { if (!c.trim()) return 0.25; const o = fonts.get(F.name)!, g = o.glyph(c.codePointAt(0)!); if (!g?.length) return 0.5; let a = Infinity, b = -Infinity; for (const q of g) for (const p of q) { a = Math.min(a, p.x); b = Math.max(b, p.x); } return (b + Math.max(0, a)) / o.up; };
/** How wide a text is in letters of size 1: each letter as wide as its outline, with the same room on both sides. */
export const wide = (F: Face, t: string) => Array.from(t).reduce((s, c) => s + step(F, c), 0);

const by = (a: Move, b?: Move): Move => (b ? [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]] : a);
interface Line { p: number[]; closed: boolean }
/** A path as lines of points, moved by `m`: curves and arcs in short straight pieces. */
export function shapes(d: string, m: Move): Line[] {
  const out: Line[] = [], k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), NUM = /[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/y; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, cur: number[] | null = null, was = '';
  const gap = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; }, num = () => { gap(); NUM.lastIndex = i; const q = NUM.exec(d); if (!q) throw new Error(`no number at ${i} in ${d.slice(0, 80)}`); i = NUM.lastIndex; return parseFloat(q[0]); }, flag = () => { gap(); return d[i++] === '1'; }, more = () => { gap(); return i < d.length && /[-+.\d]/.test(d[i]); };
  const to = (u: number, v: number) => { cur ??= (out[out.push({ p: [], closed: false }) - 1].p); if (!cur.length) cur.push(m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]); cur.push(m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]); x = u; y = v; };
  const bend = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => { const x0 = x, y0 = y, n = Math.max(4, Math.min(48, Math.ceil(((Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)) * k) / 2.5))); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; to(s * s * s * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t * t * t * x3, s * s * s * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t * t * t * y3); } };
  const arc = (rx: number, ry: number, rot: number, big: boolean, sweep: boolean, x2: number, y2: number) => {
    const x1 = x, y1 = y; if ((x1 === x2 && y1 === y2) || !rx || !ry) return to(x2, y2); rx = Math.abs(rx); ry = Math.abs(ry); const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180), ux = (c * (x1 - x2)) / 2 + (s * (y1 - y2)) / 2, uy = (-s * (x1 - x2)) / 2 + (c * (y1 - y2)) / 2, l = (ux * ux) / (rx * rx) + (uy * uy) / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * uy * uy - ry * ry * ux * ux) / (rx * rx * uy * uy + ry * ry * ux * ux))) * (big === sweep ? -1 : 1), ex = (q * rx * uy) / ry, ey = (-q * ry * ux) / rx, mx = c * ex - s * ey + (x1 + x2) / 2, my = s * ex + c * ey + (y1 + y2) / 2, a0 = Math.atan2((uy - ey) / ry, (ux - ex) / rx); let da = Math.atan2((-uy - ey) / ry, (-ux - ex) / rx) - a0; if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
    const n = Math.max(6, Math.min(96, Math.ceil((Math.abs(da) * Math.max(rx, ry) * k) / 2.5))); for (let j = 1; j < n; j++) { const a = a0 + (da * j) / n; to(mx + c * rx * Math.cos(a) - s * ry * Math.sin(a), my + s * rx * Math.cos(a) + c * ry * Math.sin(a)); } to(x2, y2);
  };
  while ((gap(), i < d.length)) {
    let cmd = d[i]; if (/[a-zA-Z]/.test(cmd)) i++; else cmd = was === 'M' ? 'L' : was === 'm' ? 'l' : was; const C = cmd.toUpperCase(), rel = cmd !== C, ox = rel ? x : 0, oy = rel ? y : 0; if (C !== 'Z' && !more()) throw new Error(`${cmd} without numbers in ${d.slice(0, 80)}`);
    if (C === 'Z') { if (cur) out[out.length - 1].closed = true; cur = null; x = sx; y = sy; } else if (C === 'M') { x = ox + num(); y = oy + num(); sx = x; sy = y; cur = null; } else if (C === 'L') to(ox + num(), oy + num()); else if (C === 'H') to(ox + num(), y); else if (C === 'V') to(x, oy + num());
    else if (C === 'C') { const a = num(), b = num(), e = num(), f = num(), g = num(), h = num(); cx = ox + e; cy = oy + f; bend(ox + a, oy + b, cx, cy, ox + g, oy + h); } else if (C === 'S') { const rx = 'CS'.includes(was.toUpperCase()) ? 2 * x - cx : x, ry = 'CS'.includes(was.toUpperCase()) ? 2 * y - cy : y, e = num(), f = num(), g = num(), h = num(); cx = ox + e; cy = oy + f; bend(rx, ry, cx, cy, ox + g, oy + h); }
    else if (C === 'Q') { const a = ox + num(), b = oy + num(), g = ox + num(), h = oy + num(); cx = a; cy = b; bend(x + (2 * (a - x)) / 3, y + (2 * (b - y)) / 3, g + (2 * (a - g)) / 3, h + (2 * (b - h)) / 3, g, h); } else if (C === 'T') { const a = 'QT'.includes(was.toUpperCase()) ? 2 * x - cx : x, b = 'QT'.includes(was.toUpperCase()) ? 2 * y - cy : y, g = ox + num(), h = oy + num(); cx = a; cy = b; bend(x + (2 * (a - x)) / 3, y + (2 * (b - y)) / 3, g + (2 * (a - g)) / 3, h + (2 * (b - h)) / 3, g, h); }
    else if (C === 'A') { const rx = num(), ry = num(), rot = num(), big = flag(), sweep = flag(); arc(rx, ry, rot, big, sweep, ox + num(), oy + num()); } else throw new Error(`an unknown command ${cmd}`); was = cmd;
  } return out;
}
/** The squares inside lines of points: a point is inside where the lines wind round it. */
function inside(all: Line[], W: number, H: number): Uint8Array {
  const out = new Uint8Array(W * H), rows: number[][] = Array.from({ length: H }, () => []);
  for (const { p } of all) for (let i = 0, n = p.length / 2; i < n; i++) { const x1 = p[2 * i], y1 = p[2 * i + 1], x2 = p[2 * ((i + 1) % n)], y2 = p[2 * ((i + 1) % n) + 1]; if (y1 === y2) continue; const lo = Math.min(y1, y2), hi = Math.max(y1, y2); for (let y = Math.max(0, Math.ceil(lo - 0.5)); y <= Math.min(H - 1, Math.ceil(hi - 0.5) - 1); y++) rows[y].push(x1 + ((y + 0.5 - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1); }
  rows.forEach((r, y) => { const at = Array.from({ length: r.length / 2 }, (_, i) => i).sort((a, b) => r[2 * a] - r[2 * b]); let turns = 0; for (let i = 0; i + 1 < at.length; i++) { turns += r[2 * at[i] + 1]; if (turns) for (let x = Math.max(0, Math.ceil(r[2 * at[i]] - 0.5)); x <= Math.min(W - 1, Math.ceil(r[2 * at[i + 1]] - 0.5) - 1); x++) out[y * W + x] = 1; } }); return out;
}
/** The squares within `r` of lines of points. `dash`: so much drawn and so much left out, again and again. */
function along(all: Line[], r: number, W: number, H: number, dash?: [number, number]): Uint8Array {
  const out = new Uint8Array(W * H), piece = (ax: number, ay: number, bx: number, by_: number) => { const ux = bx - ax, uy = by_ - ay, l2 = ux * ux + uy * uy; for (let y = Math.max(0, Math.floor(Math.min(ay, by_) - r)); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by_) + r)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r)); x++) { const t = l2 ? Math.max(0, Math.min(1, ((x + 0.5 - ax) * ux + (y + 0.5 - ay) * uy) / l2)) : 0; if ((x + 0.5 - ax - t * ux) ** 2 + (y + 0.5 - ay - t * uy) ** 2 <= r * r) out[y * W + x] = 1; } };
  for (const { p, closed } of all) { const n = p.length / 2; let on = true, left = dash ? dash[0] : Infinity; for (let i = 0; i < (closed ? n : n - 1); i++) {
    let ax = p[2 * i], ay = p[2 * i + 1]; const bx = p[2 * ((i + 1) % n)], by_ = p[2 * ((i + 1) % n) + 1]; let l = Math.hypot(bx - ax, by_ - ay);
    while (dash && l >= left) { const t = left / (l || 1), mx = ax + t * (bx - ax), my = ay + t * (by_ - ay); if (on) piece(ax, ay, mx, my); ax = mx; ay = my; l -= left; on = !on; left = on ? dash[0] : dash[1]; if (on && !dash[0]) { piece(ax, ay, ax, ay); on = false; left = dash[1]; } } if (on) piece(ax, ay, bx, by_); left -= l; } } return out;
}

/** Layers as labels, painted from back to front. `label`: the number of a colour. */
function paint(all: Layer[], m: Move, to: Uint8Array, W: number, H: number, F: Face, label: (colour: string) => number) {
  for (const l of all) {
    const a = by(m, l.m), b = by(a, l.t), own = l.clip || l.cut ? new Uint8Array(W * H) : to, put = (mask: Uint8Array, v: number) => { for (let i = 0; i < W * H; i++) if (mask[i]) own[i] = v; };
    if (l.all) paint(l.all, b, own, W, H, F, label); else {
      const at = by(b, [l.k, 0, 0, l.k, l.x, l.y]), k = Math.sqrt(Math.abs(b[0] * b[3] - b[1] * b[2])); let lines: Line[];
      if (l.d !== undefined) lines = shapes(l.d, at); else { const face = l.face ?? F, o = fonts.get(face.name)!, s = l.size!, chars = Array.from(l.text!), left = -(s * wide(face, l.text!)) / 2; lines = chars.flatMap((c, i) => { const g = c.trim() ? o.glyph(c.codePointAt(0)!) : null; return g?.length ? shapes(pathOf(g, s / o.up, left + s * (wide(face, chars.slice(0, i + 1).join('')) - wide(face, c)), 0), at) : []; }); }
      if (l.fill && l.fill !== 'none') put(inside(lines, W, H), label(l.fill)); if (l.line) put(along(lines, ((l.wide ?? 1) * k) / 2, W, H, l.dash && [l.dash[0] * k, l.dash[1] * k]), label(l.line));
    }
    if (l.cut) { const hole = new Uint8Array(W * H); paint(l.cut, b, hole, W, H, F, () => 1); for (let i = 0; i < W * H; i++) if (hole[i]) own[i] = 0; } if (l.clip) { const keep = inside(shapes(l.clip, a), W, H); for (let i = 0; i < W * H; i++) if (!keep[i]) own[i] = 0; }
    if (own !== to) for (let i = 0; i < W * H; i++) if (own[i]) to[i] = own[i];
  }
}
/** A logo with its name as a map of labels, `long` squares on its longer side, with a rim of nothing round it. */
export function artOf(name: string, mark: Mark, ground: string, long = 600): Art {
  const q = lockup({ name, mark, ground, or: 'plain', wide }, ...fieldOf(mark))!, k = long / Math.max(q.w, q.h), pad = Math.ceil(0.05 * long), W = Math.ceil(q.w * k) + 2 * pad, H = Math.ceil(q.h * k) + 2 * pad, px = new Uint8Array(W * H), colours: string[] = [];
  paint(q.all, [k, 0, 0, k, pad, pad], px, W, H, FACES[mark.face ?? 'plain'], (c) => { let i = colours.indexOf(c); if (i < 0) i = colours.push(c) - 1; return i + 1; }); return { w: W, h: H, px, colours };
}
/** Shapes of our own as a map: each a path and the label that it gets, the later over the earlier. A label of 0 takes away. `wide`: a line of that width along the path, in place of what is inside it. */
export function drawn(W: number, H: number, all: { d: string; v: number; wide?: number }[], colours = ['#1c2d63', '#f3f1ea', '#b4251c']): Art { const px = new Uint8Array(W * H); for (const s of all) { const lines = shapes(s.d, [1, 0, 0, 1, 0, 0]), m = s.wide ? along(lines, s.wide / 2, W, H) : inside(lines, W, H); for (let i = 0; i < W * H; i++) if (m[i]) px[i] = s.v; } return { w: W, h: H, px, colours }; }
/** Letters as a path, for a map of our own: their left end at x, their foot at y, `size` high for an em. */
export function lettersPath(text: string, face: Face, size: number, x: number, y: number): string { const o = fonts.get(face.name)!; let d = '', at = x; for (const c of Array.from(text)) { const g = c.trim() ? o.glyph(c.codePointAt(0)!) : null; if (g?.length) d += pathOf(g, size / o.up, at, y); at += size * step(face, c); } return d; }
