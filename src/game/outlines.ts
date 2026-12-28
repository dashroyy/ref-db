// A logo as a file: SVG and PNG with a clear ground. In the SVG the letters are outlines, so it looks the same in every program, with our typefaces or without. The outlines come from the
// .woff files that stand beside the .woff2 ones of the page and are fetched only for this. Where that does not work, the typeface itself goes into the file.
//
//   logoSvg(name, mark, ground)     the text of the file; `ground`: the colour that it is meant for
//   logoPng(name, mark, ground, w)  a picture `w` px wide
// Both are cut to what is drawn, with a small margin.

import { fieldOf, lockup, type Placed } from '../lib/game/lockup.ts';
import { type Face, type Layer, type Mark } from '../lib/game/mark.ts';
import { drawnAs, faceOf, fontsFor, paintAll, ready, widthOf } from './logo.ts';
import { svg } from './dom.ts';

interface Dot { x: number; y: number; on: boolean }
/** `up`: units of an em. `glyph`: the contours of a character, or null if the file does not have it. */
interface Outlines { up: number; glyph(c: number): Dot[][] | null }
interface Source { url: string; woff: boolean; has(c: number): boolean }
/** The files of a typeface, out of the style sheets of the page. */
function filesOf(F: Face): Source[] {
  const out: Source[] = []; for (const sheet of document.styleSheets) { let rules: CSSRuleList; try { rules = sheet.cssRules; } catch { continue; } for (const r of rules) if (r instanceof CSSFontFaceRule) {
    const q = (k: string) => r.style.getPropertyValue(k); if (q('font-family').replace(/["']/g, '') !== F.font || +q('font-weight') !== F.weight || (q('font-style') || 'normal') !== F.style) continue; const spans = [...q('unicode-range').matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)].map((m) => [parseInt(m[1], 16), parseInt(m[2] ?? m[1], 16)]), has = (c: number) => !spans.length || spans.some(([a, b]) => c >= a && c <= b);
    for (const m of q('src').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)\s*format\(\s*["']?(woff2?)["']?\s*\)/g)) out.push({ url: new URL(m[1], sheet.href ?? document.baseURI).href, woff: m[2] === 'woff', has }); } } return out;
}
/** The outlines in a .woff file. */
export async function readFont(buf: ArrayBuffer): Promise<Outlines> {
  const v = new DataView(buf), t: Record<string, DataView> = {}; if (v.getUint32(0) !== 0x774f4646) throw new Error('no woff');
  for (let i = 0; i < v.getUint16(12); i++) { const p = 44 + 20 * i, tag = String.fromCharCode(...new Uint8Array(buf, p, 4)); if (!['head', 'loca', 'glyf', 'cmap'].includes(tag)) continue; const raw = new Uint8Array(buf, v.getUint32(p + 4), v.getUint32(p + 8)), whole = raw.length === v.getUint32(p + 12) ? raw.slice().buffer : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); t[tag] = new DataView(whole); }
  const { head, loca, glyf, cmap } = t, up = head.getUint16(18), long = head.getInt16(50) === 1, at = (g: number) => (long ? loca.getUint32(4 * g) : 2 * loca.getUint16(2 * g)); let sub = 0; for (let i = 0; i < cmap.getUint16(2); i++) { const o = cmap.getUint32(8 + 8 * i); if (cmap.getUint16(o) === 4) sub = o; } if (!sub) throw new Error('no map');
  const index = (c: number) => { const n = cmap.getUint16(sub + 6), end = sub + 14; for (let i = 0; i < n; i += 2) if (c <= cmap.getUint16(end + i)) { const from = cmap.getUint16(end + 2 + n + i), d = cmap.getInt16(end + 2 + 2 * n + i), r = end + 2 + 3 * n + i, off = cmap.getUint16(r); if (c < from) return 0; if (!off) return (c + d) & 0xffff; const g = cmap.getUint16(r + off + 2 * (c - from)); return g ? (g + d) & 0xffff : 0; } return 0; };
  const draw = (g: number, deep = 0): Dot[][] => {
    let p = at(g); if (at(g + 1) === p || deep > 4) return []; const n = glyf.getInt16(p); p += 10; const out: Dot[][] = [], i8 = () => glyf.getInt8(p++), u8 = () => glyf.getUint8(p++), i16 = () => { p += 2; return glyf.getInt16(p - 2); }, u16 = () => { p += 2; return glyf.getUint16(p - 2); };
    if (n < 0) { for (let more = true; more; ) { const f = u16(), part = u16(), dx = f & 1 ? i16() : i8(), dy = f & 1 ? i16() : i8(), two = () => i16() / 16384; let a = 1, b = 0, c = 0, d = 1; if (f & 8) a = d = two(); else if (f & 64) { a = two(); d = two(); } else if (f & 128) { a = two(); b = two(); c = two(); d = two(); } for (const q of draw(part, deep + 1)) out.push(q.map((e) => ({ x: a * e.x + c * e.y + dx, y: b * e.x + d * e.y + dy, on: e.on }))); more = !!(f & 32); } return out; }
    const ends = Array.from({ length: n }, u16), many = ends[n - 1] + 1, skip = u16(); p += skip; const flags: number[] = []; while (flags.length < many) { const f = u8(); flags.push(f); if (f & 8) for (let k = u8(); k; k--) flags.push(f); }
    const line = (small: number, same: number) => { let at_ = 0; return flags.map((f) => (at_ += f & small ? (f & same ? u8() : -u8()) : f & same ? 0 : i16())); }, xs = line(2, 16), ys = line(4, 32); let from = 0; for (const e of ends) { out.push(flags.slice(from, e + 1).map((f, i) => ({ x: xs[from + i], y: ys[from + i], on: !!(f & 1) }))); from = e + 1; } return out;
  };
  return { up, glyph: (c) => { const g = index(c); return g ? draw(g) : null; } };
}
const files = new Map<string, Promise<Outlines | null>>(), outlines = (url: string) => { let f = files.get(url); if (!f) files.set(url, (f = fetch(url).then((r) => r.arrayBuffer()).then(readFont).catch(() => null))); return f; };
/** Contours as a path: size `s` for an em, with the foot of the letter at (x, y). A curve goes on from the middle between two points that are not on it. */
export function pathOf(all: Dot[][], s: number, x: number, y: number): string {
  const at = (q: { x: number; y: number }) => `${+(x + q.x * s).toFixed(3)} ${+(y - q.y * s).toFixed(3)}`, mid = (a: Dot, b: Dot) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  return all.filter((c) => c.length > 1).map((c) => { const k = c.findIndex((q) => q.on), q = k < 0 ? [mid(c[0], c[c.length - 1]), ...c] : [...c.slice(k), ...c.slice(0, k)]; let d = `M${at(q[0])}`; for (let i = 1; i <= q.length; i++) { const a = q[i % q.length]; if (a.on) { if (i < q.length) d += `L${at(a)}`; continue; } const b = q[(i + 1) % q.length]; if (b.on) { d += `Q${at(a)} ${at(b)}`; i++; } else d += `Q${at(a)} ${at(mid(a, b))}`; } return `${d}z`; }).join('');
}
/** Layers with outlines in the place of letters. A character that no file has stays a letter. */
async function outlined(all: Layer[], F: Face): Promise<Layer[]> {
  return Promise.all(all.map(async (l): Promise<Layer> => {
    const q: Layer = { ...l, ...(l.cut ? { cut: await outlined(l.cut, F) } : {}), ...(l.all ? { all: await outlined(l.all, F) } : {}) }; if (l.text === undefined) return q; const face = l.face ?? F, from = filesOf(face).filter((f) => f.woff), chars = Array.from(l.text), s = l.size!, left = l.x - (s * widthOf(face, l.text)) / 2; let d = '';
    for (const [i, c] of chars.entries()) { if (!c.trim()) continue; const code = c.codePointAt(0)!, file = from.find((f) => f.has(code)), o = file && (await outlines(file.url)), g = o?.glyph(code); if (!g) return q; d += pathOf(g, s / o!.up, left + s * (widthOf(face, chars.slice(0, i + 1).join('')) - widthOf(face, c)), l.y); }
    const { text, size, face: _, ...rest } = q; void text; void size; void _; return { ...rest, d, x: 0, y: 0, k: 1 };
  }));
}
/** The part of a logo that is drawn on: x, y, width and height. Letters and symbols do not fill their boxes. */
function inked(q: Placed, F: Face): [number, number, number, number] {
  const k = 600 / Math.max(q.w, q.h), pad = 30, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, W = (c.width = Math.ceil(q.w * k) + 2 * pad), H = (c.height = Math.ceil(q.h * k) + 2 * pad); g.setTransform(k, 0, 0, k, pad, pad); paintAll(g, q.all, F); const px = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[4 * (y * W + x) + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < x0 ? [0, 0, q.w, q.h] : [(x0 - pad) / k, (y0 - pad) / k, (x1 + 1 - x0) / k, (y1 + 1 - y0) / k];
}
const facesIn = (all: Layer[], F: Face): Face[] => all.flatMap((l) => [...(l.text !== undefined ? [l.face ?? F] : []), ...facesIn(l.cut ?? [], F), ...facesIn(l.all ?? [], F)]);
const laid = async (name: string, m: Mark, ground: string, or: 'plain' | 'stencil' = 'plain') => { await ready(fontsFor(name, m)); return lockup({ name, mark: m, ground, or, wide: widthOf }, ...fieldOf(m)); };
export async function logoSvg(name: string, m: Mark, ground: string): Promise<string | null> {
  const q = await laid(name, m, ground); if (!q) return null; const F = faceOf(m), all = await outlined(q.all, F), n = (v: number) => +v.toFixed(2), left = [...new Set(facesIn(all, F))], [x, y, w, h] = inked(q, F), pad = 0.02 * Math.max(w, h), faces = await Promise.all(left.map(async (f) => { const file = filesOf(f).find((s) => !s.woff && s.has(65)); if (!file) return ''; const b = await (await fetch(file.url)).blob(), url = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsDataURL(b); }); return `@font-face{font-family:"${f.font}";font-weight:${f.weight};font-style:${f.style};src:url(${url.replace(/^data:[^;,]*/, 'data:font/woff2')}) format("woff2")}`; }));
  const e = svg('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `${n(x - pad)} ${n(y - pad)} ${n(w + 2 * pad)} ${n(h + 2 * pad)}`, width: n(w + 2 * pad), height: n(h + 2 * pad) }, svg('title', {}, name), ...(faces.some(Boolean) ? [svg('style', {}, faces.join(''))] : []), drawnAs(all, F)); return new XMLSerializer().serializeToString(e);
}
export async function logoPng(name: string, m: Mark, ground: string, wide = 2000): Promise<Blob | null> {
  const q = await laid(name, m, ground); if (!q) return null; const [x, y, w, h] = inked(q, faceOf(m)), pad = 0.02 * Math.max(w, h), k = wide / (w + 2 * pad), c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = wide; c.height = Math.ceil((h + 2 * pad) * k); g.setTransform(k, 0, 0, k, (pad - x) * k, (pad - y) * k); paintAll(g, q.all, faceOf(m)); return new Promise((done) => c.toBlob(done, 'image/png'));
}
