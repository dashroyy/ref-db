// The whole logo: the emblem of a company with its name, a line of its own under it and what goes with them, for each way in which the name can stand (LAYS in mark.ts).
// Everything becomes layers, so paper, signs, crates, motors and a downloaded file show the same thing. Pure: the page says how wide a text is.
//
//   isNew(mark)            the logo has something that only this file draws. The others stand beside their name as they always did (livery.ts)
//   lockup(q, W, H)        the logo with its name, as large as it can be in a field of W by H
//
// A long low field, such as the side of a motor, has no room for a name round a ring, on a ribbon or under an emblem: there the emblem stands beside the name, as in the
// wide version that every company has of its logo.

import { ARTS } from './signs.ts';
import { BLACK, FACES, LETTERS, PANEL, PAPER, SHAPES, WHITE, blend, contrast, layersOf, lum, onTop, paintsOf, tintOn, type Face, type FaceKey, type Layer, type Mark, type Move } from './mark.ts';

/** `own`: the motor's own name, which stands beside or under that of the company; `ground`: the colour under it; `or`: the lettering of a company that has not chosen one; `wide`: how wide a text is in letters of size 1. */
export interface Setting { name: string; mark: Mark; own?: string; ground: string; or: FaceKey; wide(face: Face, text: string): number }
/** `size`: of the letters of the name. */
export interface Placed { w: number; h: number; all: Layer[]; size: number }
export const isNew = (m: Mark) => !!(m.lay || m.trim || m.tag || m.ink);

/** A piece with its corner at (0, 0), in units of its own. `s`: the size of its letters; `like`: how much it is liked against the others, 1 is normal. */
interface Piece { w: number; h: number; all: Layer[]; s: number; like: number }
/** The contrast that small letters need. */
const SMALL = 4.5, LEAD = 1.06, S = 10, at = { x: 0, y: 0, k: 1 }, put = (p: { all: Layer[] }, x: number, y: number, k = 1): Layer => ({ ...at, all: p.all, m: [k, 0, 0, k, x, y] }), tall = (F: Face) => F.cap * S, shape = (d: string, look: Partial<Layer>): Layer => ({ ...at, d, ...look }), bar = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
const splits = (name: string): string[][] => { const w = name.split(' '); return [[name], ...w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')])]; };
/** Letters, one by one with room between them. */
const spread = (text: string, F: Face, s: number, gap: number, wide: Setting['wide']) => { const all = Array.from(text), out: { c: string; mid: number }[] = []; all.forEach((c, i) => { out.push({ c, mid: s * (wide(F, all.slice(0, i + 1).join('')) - wide(F, c) / 2) + i * gap }); }); return { out, w: s * wide(F, text) + (all.length - 1) * gap }; };
/** Letters along a circle round (0, 0). `r`: of their feet; `mid`: the angle of their middle from the top; `down`: they stand on its lower half and are read from inside. */
const onArc = (text: string, F: Face, s: number, gap: number, r: number, down: boolean, fill: string, wide: Setting['wide']) => { const q = spread(text, F, s, gap, wide), way = down ? -1 : 1, rm = r + (way * F.cap * s) / 2; return { all: q.out.filter((l) => l.c.trim()).map((l): Layer => { const a = (way * (l.mid - q.w / 2)) / rm, c = Math.cos(a), n = Math.sin(a); return { text: l.c, size: s, x: 0, y: 0, k: 1, fill, face: F, m: [c, n, -n, c, way * r * n, -way * r * c] }; }), angle: q.w / rm }; };

/** The colours of the letters: of the first word, and of the others. */
function inksOf(m: Mark, ground: string): [string, string] { const [A, B] = paintsOf(m), plain = onTop(ground, LETTERS), a = tintOn(A, ground, LETTERS), b = tintOn(B ?? A, ground, LETTERS); return m.ink === 'one' ? [a, a] : m.ink === 'two' ? [b, b] : m.ink === 'both' ? [a, B === undefined ? plain : b] : [plain, plain]; }

/** The name in rows, with what stands under it. */
function block(q: Setting, rows: string[], F: Face, [first, rest]: [string, string], middle: boolean, symbol?: { side: number; all: Layer[]; art: boolean }): Piece {
  const m = q.mark, c = tall(F), all: Layer[] = [], O = /[\p{L}\p{N}]([oOοΟоО])[\p{L}\p{N}]|([oOοΟоО])/u; let left = !!symbol;
  const line = (t: string, i: number) => { // a row of words, and in one of them the symbol
    const hit = left ? O.exec(t) : null, where = hit ? hit.index + (hit[1] ? 1 : 0) : left && i === rows.length - 1 ? (rows.length < 2 && t.includes(' ') ? t.indexOf(' ') : 0) : -1; if (where < 0) return { t, a: '', b: t, sym: 0, w: S * q.wide(F, t) }; left = false;
    const a = t.slice(0, where), b = t.slice(where + (hit ? 1 : t[where] === ' ' ? 1 : 0)), gap = (hit ? 0.07 : 0.24) * S, side = symbol!.side; return { t, a, b, sym: side, w: S * (q.wide(F, a) + q.wide(F, b)) + side + (a ? gap : 0) + gap, gap }; };
  const made = rows.map(line), w = Math.max(24, ...made.map((r) => r.w)), low = m.caps || symbol ? 0 : /[gjpqy,ç]/.test(rows.at(-1)!) ? 0.2 * S : 0; let y = c, words = 0;
  made.forEach((r, i) => {
    if (i) y += LEAD * S; let x = middle ? (w - r.w) / 2 : 0; const say = (t: string, x0: number) => { // each word has its colour, and the places are those of the whole row
      if (first === rest) { if (t) all.push({ text: t, size: S, x: x0 + (S * q.wide(F, t)) / 2, y, k: 1, fill: first, face: F }); return; } let from = 0; for (const word of (t.match(/[^ ]* |[^ ]+$/g) ?? [])) { const a = S * q.wide(F, t.slice(0, from)), n = word.trim(); if (n) all.push({ text: n, size: S, x: x0 + a + (S * q.wide(F, n)) / 2, y, k: 1, fill: words ? rest : first, face: F }); from += word.length; if (word.endsWith(' ')) words++; } };
    if (!r.sym) { say(r.t, x); if (first !== rest && !words) words++; return; } say(r.a, x); x += S * q.wide(F, r.a) + (r.a ? r.gap! : 0); all.push({ ...at, all: symbol!.all, m: [r.sym / 36, 0, 0, r.sym / 36, x, y - c / 2 - r.sym / 2] }); say(r.b, x + r.sym + r.gap!);
  });
  let h = y; const trim = m.trim, lone = trim === 'ends' && !!m.tag, ink = first, tag2 = tintOn(first === rest ? paintsOf(m)[1] ?? paintsOf(m)[0] : rest, q.ground, SMALL), under = first === rest ? tintOn(paintsOf(m)[1] ?? paintsOf(m)[0], q.ground, 1.9) : rest;
  if (trim && !lone) { // a line of some kind, as long as the name
    h += low + 0.3 * S; const n = Math.max(3, Math.round(w / 3.1)), st = w / n; const slant = (k: number, h0: number) => `M${k * st} ${h + h0}L${k * st + 0.34 * st + 0} ${h}h${0.5 * st}L${k * st + 0.5 * st} ${h + h0}z`;
    if (trim === 'rule') { all.push(shape(bar(0, h, w, 0.7), { fill: under })); h += 0.7; } if (trim === 'twin') { all.push(shape(bar(0, h, w, 1.1) + bar(0, h + 1.9, w, 0.4), { fill: under })); h += 2.3; } if (trim === 'stripes') { all.push(shape(bar(0, h, w, 1.5) + bar(0, h + 2.2, w, 1) + bar(0, h + 3.9, w, 0.5), { fill: under })); h += 4.4; }
    if (trim === 'hazard') { all.push(shape(Array.from({ length: n }, (_, k) => slant(k, 2.4)).join(''), { fill: under })); h += 2.4; } if (trim === 'chevrons') { all.push(shape(Array.from({ length: n }, (_, k) => `M${k * st} ${h}h${0.42 * st}l${0.5 * st} 1.3-${0.5 * st} 1.3h-${0.42 * st}l${0.5 * st}-1.3z`).join(''), { fill: under })); h += 2.6; }
    if (trim === 'ends') { all.push(shape(`${bar(0, h + 0.65, 0.5 * w - 2.4, 0.6)}${bar(0.5 * w + 2.4, h + 0.65, 0.5 * w - 2.4, 0.6)}M${0.5 * w} ${h - 0.35}l1.3 1.3-1.3 1.3-1.3-1.3z`, { fill: under })); h += 1.9; }
  }
  if (m.tag) { // small capitals, set so that they are as long as the name if that is near what they are
    const T = FACES.plain, tag = m.tag.toLocaleUpperCase('en'), n = Array.from(tag).length; let s = 0.4 * S, gap = 0.16 * s; const long = () => s * q.wide(T, tag) + (n - 1) * gap, most = lone ? 0.72 * w : w; if (long() > most) { const k = most / long(); s *= k; gap *= k; } else if (!lone && n > 3) { const more = gap + (most - long()) / (n - 1); gap = more <= 0.62 * s ? more : 0.3 * s; }
    const l = spread(tag, T, s, gap, q.wide), x = middle || lone ? (w - l.w) / 2 : 0; h += (trim && !lone ? 0.24 : 0.3) * S + (trim && !lone ? 0 : low) + T.cap * s; for (const e of l.out) if (e.c.trim()) all.push({ text: e.c, size: s, x: x + e.mid, y: h, k: 1, fill: trim ? ink : tag2, face: T }); if (lone) for (const [a, b] of [[0, x - 0.2 * S], [x + l.w + 0.2 * S, w]]) all.push(shape(bar(a, h - 0.4 * T.cap * s - 0.3, b - a, 0.6), { fill: under }));
  }
  if (q.own) { const T = FACES.stencil, s = Math.min(0.52 * S, w / q.wide(T, q.own)); h += 0.42 * S + (m.tag || trim ? 0 : low) + T.cap * s; all.push({ text: q.own, size: s, x: middle ? w / 2 : (s * q.wide(T, q.own)) / 2, y: h, k: 1, fill: onTop(q.ground, LETTERS), face: T }); }
  return { w, h, all, s: S, like: rows.length > 1 ? 0.9 : 1 };
}

/** The emblem alone. What has no frame does not fill its box, so there the box is drawn round it: round letters by their width and height for size 1. `up`: the name comes under it, and not beside it. */
function emblem(m: Mark, ground: string, up: boolean): Piece {
  const all = layersOf(m, ground), F = FACES[m.face ?? 'plain'], n = Array.from(m.text).length; if (m.shape !== 'bare' || (m.art && !m.art2 && !m.size && !m.turn && !m.dx && !m.dy)) return { w: 36, h: 36, all, s: S, like: 1 };
  if (m.art || m.art2 || m.turn || n !== 2) { // a symbol, one letter, or two things: the box round all of it
    const { a } = SHAPES.bare, z = Math.min(16, 20 / F.pair) * SHAPES.bare.k * (n === 1 ? 1.25 : 1), [u, v] = m.art ? [a / 2, a / 2] : [((n === 1 ? 0.62 : 1.05) * F.pair * z) / 2, (1.06 * F.cap * z) / 2], at2 = m.low ? 1 : -1, k = ((m.art2 ? 0.74 : 1) * (m.size ?? 100)) / 100, r = ((m.turn ?? 0) * Math.PI) / 180, c = Math.abs(Math.cos(r)) * k, s = Math.abs(Math.sin(r)) * k, X = 18 + (m.dx ?? 0), Y = 18 + (m.dy ?? 0) - (m.art2 ? at2 * 0.14 * a : 0), hx = u * c + v * s, hy = u * s + v * c, e = m.art2 ? 0.17 * a : 0, Y2 = 18 + at2 * 0.36 * a;
    if (!m.art2) { const dx = Math.abs(X - 18), dy = Math.abs(Y - 18), x0 = 18 - hx - dx, y0 = 18 - hy - dy; return { w: 2 * hx + (up ? 2 : 1) * dx, h: 2 * hy + (up ? 1 : 2) * dy, all: [put({ all }, -x0, -y0)], s: S, like: 1 }; } // moved, it comes nearer to the name or goes away from it
    const x0 = Math.min(X - hx, 18 - e), x1 = Math.max(X + hx, 18 + e), y0 = Math.min(Y - hy, Y2 - e), y1 = Math.max(Y + hy, Y2 + e); return { w: x1 - x0, h: y1 - y0, all: [put({ all }, -x0, -y0)], s: S, like: 1 };
  }
  const c = F.cap, [w, h] = m.duo === 'lock' ? [0.98, 1.22 * c + 0.34] : m.duo === 'stack' ? [0.52, 1.88 * c + 0.14] : m.duo === 'step' ? [0.98, 1.3 * c] : m.duo === 'join' ? [1.02, 1.16 * c] : [1.05, 1.06 * c], k = 1.6 * Math.min(16, 20 / F.pair) * ((m.size ?? 100) / 100), W = w * F.pair * k, H = h * k; return { w: W, h: H, all: [put({ all }, W / 2 - 18 - (m.dx ?? 0), H / 2 - 18 - (m.dy ?? 0))], s: S, like: 1 };
}
/** One piece beside another, or over it, with their middles in line. */
const beside = (a: Piece, b: Piece, gap: number): Piece => { const h = Math.max(a.h, b.h); return { w: a.w + gap + b.w, h, all: [put(a, 0, (h - a.h) / 2), put(b, a.w + gap, (h - b.h) / 2)], s: b.s, like: a.like * b.like }; };
const over = (a: Piece, b: Piece, gap: number): Piece => { const w = Math.max(a.w, b.w); return { w, h: a.h + gap + b.h, all: [put(a, (w - a.w) / 2, 0), put(b, (w - b.w) / 2, a.h + gap)], s: b.s, like: a.like * b.like }; };
const scaled = (p: Piece, k: number): Piece => ({ w: p.w * k, h: p.h * k, all: [put(p, 0, 0, k)], s: p.s * k, like: p.like });

const beveled = (w: number, h: number, c: number) => `M${c} 0H${w - c}L${w} ${c}V${h - c}L${w - c} ${h}H${c}L0 ${h - c}V${c}z`, rounded = (w: number, h: number, r: number) => `M${r} 0H${w - r}a${r} ${r} 0 0 1 ${r} ${r}V${h - r}a${r} ${r} 0 0 1-${r} ${r}H${r}a${r} ${r} 0 0 1-${r}-${r}V${r}a${r} ${r} 0 0 1 ${r}-${r}z`;
/** A frame that is stretched round a whole name, with the room that its ends need. */
function sign(m: Mark, w: number, h: number): string {
  switch (m.shape) {
    case 'round': case 'arch': case 'crest': case 'shield': return rounded(w, h, 0.2 * h); case 'disc': case 'seal': return rounded(w, h, h / 2); case 'speed': return `M${0.28 * h} 0H${w}L${w - 0.28 * h} ${h}H0z`; case 'flag': return `M0 0H${w}L${w - 0.3 * h} ${h / 2}L${w} ${h}H0z`; case 'pennant': case 'home': case 'nose': return `M0 0H${w - 0.4 * h}L${w} ${h / 2}L${w - 0.4 * h} ${h}H0z`;
    case 'hex': case 'bolt': case 'diamond': case 'triangle': return `M${0.36 * h} 0H${w - 0.36 * h}L${w} ${h / 2}L${w - 0.36 * h} ${h}H${0.36 * h}L0 ${h / 2}z`; case 'octagon': case 'gear': return beveled(w, h, 0.2 * h); default: return bar(0, 0, w, h);
  }
}
const ENDS: Partial<Record<Mark['shape'], [number, number]>> = { disc: [0.16, 0.24], seal: [0.16, 0.24], speed: [0.24, 0.3], flag: [0, 0.3], pennant: [0, 0.3], home: [0, 0.3], nose: [0, 0.3], hex: [0.24, 0.3], bolt: [0.24, 0.3], diamond: [0.24, 0.3], triangle: [0.24, 0.3] };
/** The name on a plate of the first colour, with the symbol on it, or in a field of the second colour at its left end. */
function plate(q: Setting, rows: string[], F: Face): Piece {
  const m = q.mark, [A, two] = paintsOf(m), B = two ?? WHITE, fill = m.fill ?? 'line', apart = contrast(A, B) >= 2.4, open = fill === 'line', cell = ['halves', 'quarters', 'base', 'edge'].includes(fill), end = ['slant', 'sash', 'stripes', 'chevron'].includes(fill), ground = open ? q.ground : A, top = open ? (m.hex ? tintOn(A, ground, 2.8) : tintOn(A, ground, LETTERS)) : apart && !cell && two !== undefined && m.ink !== 'one' && contrast(A, B) >= LETTERS ? B : onTop(A, LETTERS);
  const inner: Setting = { ...q, own: undefined, ground, mark: { ...m, hex2: top, two: 363 } }, b = block(inner, rows, F, [top, top], false), pad = 0.62 * S, h = b.h + 2 * pad, [l0, r0] = ENDS[m.shape] ?? [0, 0], tone = cell ? (apart ? A : onTop(B)) : top, side = Math.min(0.92 * h, 2.3 * S), bare = layersOf({ ...m, shape: 'bare', fill: 'solid', hex: tone, hex2: undefined, two: undefined, rim: undefined }, cell ? B : ground).map((l) => ({ ...l, ...(l.fill && l.fill !== 'none' ? { fill: tone } : {}) }));
  const x0 = l0 * h, cw = cell ? side + 0.9 * pad + x0 : 0, x1 = (cell ? cw + 0.9 * pad : 0.9 * pad + x0 + side + 0.55 * pad), tail = end ? 1.1 * h : 0, w = x1 + b.w + pad + tail + r0 * h, d = sign(m, w, h), all: Layer[] = [];
  if (open) all.push(shape(d, { line: top, wide: m.thick === 'fine' ? 0.6 : m.thick === 'bold' ? 1.8 : 1.1 })); else { all.push(shape(d, { fill: A })); if (cell) all.push(shape(bar(-1, -1, cw + 1, h + 2), { fill: B, clip: d })); if (end) all.push(shape([0, 1, 2].map((i) => `M${w - (0.62 - 0.3 * i) * h - r0 * h * 0.6} ${h}l${0.36 * h}-${h}h${(0.2 - 0.05 * i) * h}l-${0.36 * h} ${h}z`).join(''), { fill: two === undefined ? blend(A, WHITE, 0.35) : B, clip: d })); if (contrast(A, q.ground) < 1.4 || (cell && contrast(B, q.ground) < 1.4)) all.push(shape(d, { line: contrast(A, q.ground) < 1.4 ? tintOn(A, q.ground, 2.8) : A, wide: 0.8 })); }
  if (fill === 'ring' || m.rim) { const k = 1 - 1.5 / h, kx = 1 - 1.5 / w; all.push({ ...at, all: [shape(d, { line: top, wide: 0.5, ...(m.rim === 'stitch' ? { dash: [1.6, 1.1] as [number, number] } : m.rim === 'studs' ? { wide: 0.9, dash: [0, 2.6] as [number, number], round: true as const } : {}) })], m: [kx, 0, 0, k, (w * (1 - kx)) / 2, (h * (1 - k)) / 2] }); }
  all.push({ ...at, all: bare, m: [side / 36, 0, 0, side / 36, cell ? x0 + (cw - x0 - side) / 2 : x0 + 0.9 * pad, (h - side) / 2] }, put(b, x1, pad)); return { w, h, all, s: S, like: b.like };
}

/** How far a frame reaches from its middle at least, of 18. What is not in the list becomes a circle. */
const ROUND: Partial<Record<Mark['shape'], number>> = { seal: 15.4, gear: 13.4, octagon: 17, hex: 15.8, bolt: 14.8 };
/** The name round a ring, the line of the player's own at its foot, and the emblem in the middle. 100 across. */
function ring(q: Setting, F: Face): Piece {
  const m = q.mark, [A, two] = paintsOf(m), B = two ?? WHITE, open = (m.fill ?? 'line') === 'line', line = m.hex ? tintOn(A, q.ground, 2.8) : tintOn(A, q.ground, LETTERS), top = open ? line : contrast(A, B) >= LETTERS ? B : onTop(A, LETTERS), wt = m.thick === 'fine' ? 0.55 : m.thick === 'bold' ? 1.6 : 1, reach = ROUND[m.shape], outer = m.rim === 'line' || m.rim === 'heavy', k = outer ? 0.91 : 1, R = reach ? (49 * k * reach) / 18 : 49 * k, sewn = m.rim === 'stitch' || m.rim === 'studs' ? 3.4 : 0, r1 = R - sewn, bw = (m.tag ? 0.3 : 0.32) * r1, r0 = r1 - bw, all: Layer[] = [], C = 50;
  const circle = (r: number) => `M${C - r} ${C}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, d = reach ? SHAPES[m.shape].d : circle(49 * k), big = (look: Partial<Layer>, z = 1): Layer => (reach ? { d, x: C - 18 * z * k * (49 / 18), y: C - 18 * z * k * (49 / 18), k: z * k * (49 / 18), ...look } : { d, x: C * (1 - z), y: C * (1 - z), k: z, ...look });
  if (outer) all.push(big({ line, wide: (m.rim === 'heavy' ? 3 : 1.3) * wt }, 0.985 / k)); if (open) all.push(big({ line, wide: 1.8 * wt })); else { all.push(big({ fill: A })); if (contrast(A, q.ground) < 1.4) all.push(big({ line, wide: 1 })); }
  if (sewn) all.push(shape(circle(R - 1.9), m.rim === 'stitch' ? { line: top, wide: 1.1, dash: [3, 1.9] } : { line: top, wide: 1.9, dash: [0, 5.2], round: true }));
  const upper = m.caps === true, name = upper ? q.name.toLocaleUpperCase('en') : q.name, hangs = !upper && /[gjpqy,ç]/.test(name), c0 = (hangs ? 0.45 : 0.5) * bw, rm = r1 - bw / 2, T = FACES.plain, tag = m.tag?.toLocaleUpperCase('en') ?? ''; let ts = (0.4 * bw) / T.cap, tg = 0.12 * ts, arc = 0; const tw = () => (tag ? (ts * q.wide(T, tag) + (Array.from(tag).length - 1) * tg) / rm : 0); if (tw() > 2.1) { const z = 2.1 / tw(); ts *= z; tg *= z; } arc = tw();
  const room = 2 * Math.PI - arc - (tag ? 0.75 : 0.95), n = Array.from(name).length; let s = c0 / F.cap; const nat = s * q.wide(F, name); let gap = 0.05 * s; if (nat + (n - 1) * gap > room * rm) { s *= (room * rm) / (nat + (n - 1) * gap); gap = 0.05 * s; } else if (n > 1) gap = Math.min((upper ? 0.34 : 0.12) * s, gap + (0.86 * room * rm - nat - (n - 1) * gap) / (n - 1)); gap = Math.max(0, gap);
  const cap = F.cap * s, words = onArc(name, F, s, gap, rm - cap / 2 + (hangs ? 0.09 * s : 0), false, top, q.wide), foot = tag ? onArc(tag, T, ts, tg, rm + (T.cap * ts) / 2, true, top, q.wide) : null, move: Move = [1, 0, 0, 1, C, C]; all.push({ ...at, all: words.all, m: move }); if (foot) all.push({ ...at, all: foot.all, m: move });
  const free = 2 * Math.PI - words.angle - (foot?.angle ?? 0), between = foot ? [words.angle / 2 + free / 4, -words.angle / 2 - free / 4] : [Math.PI], z = Math.min(m.art2 ? 0.66 * bw : 0.2 * bw, 0.42 * (foot ? free / 2 : free) * rm); // a sign between the two texts, or at the foot
  for (const a of free * rm > 6 ? between : []) { const x = C + rm * Math.sin(a), y = C - rm * Math.cos(a); all.push(m.art2 ? { d: ARTS[m.art2].d, x: x - z / 2, y: y - z / 2, k: z / 256, fill: top } : shape(`M${x - z / 2} ${y}a${z / 2} ${z / 2} 0 1 0 ${z} 0a${z / 2} ${z / 2} 0 1 0-${z} 0z`, { fill: top })); }
  const inside = 0.985 * r0, disc = layersOf({ ...m, shape: 'disc', rim: undefined, art2: undefined, low: undefined, fill: open ? 'solid' : m.fill, ...(m.fill === 'ring' ? { size: 0.86 * (m.size ?? 100) } : {}) }, open ? q.ground : A); all.push({ ...at, all: disc, m: [inside / 17, 0, 0, inside / 17, C - (18 * inside) / 17, C - (18 * inside) / 17] }); if (!open) all.push(shape(circle(r0), { line: top, wide: 1.1 * wt }));
  return { w: 100, h: 100, all, s, like: 1 };
}

/** The emblem with the name on a ribbon across its foot. The ribbon hangs a little, and its ends are folded back. */
function ribbon(q: Setting, F: Face, e: number): Piece {
  const m = q.mark, [A, two] = paintsOf(m), B = two ?? WHITE, seen = (c: string) => contrast(c, q.ground) >= 1.6, cloth = two !== undefined && seen(B) && contrast(A, B) >= 1.6 ? B : A, dark = blend(cloth, lum(cloth) < 0.03 ? WHITE : BLACK, 0.42), ink = contrast(cloth === B ? A : B, cloth) >= LETTERS ? (cloth === B ? A : B) : onTop(cloth, LETTERS), name = m.caps ? q.name.toLocaleUpperCase('en') : q.name, gap = m.caps ? 0.07 * S : 0;
  const c = tall(F), bh = 2 * c, tw = S * q.wide(F, name) + (Array.from(name).length - 1) * gap, len = tw + 1.7 * S, R = Math.max(1.75 * len, 40), half = len / 2 / R, P = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(2)} ${(r * Math.cos(a)).toFixed(2)}`, r0 = R - bh / 2, r1 = R + bh / 2, tail = (1.35 * c) / R, dn = 0.42 * bh; // it hangs from a centre above it, so both ends are up
  const face = `M${P(r0, -half)}A${r0} ${r0} 0 0 0 ${P(r0, half)}L${P(r1, half)}A${r1} ${r1} 0 0 1 ${P(r1, -half)}z`, end = (w: number) => { const i = w * (half - 0.7 * tail), o = w * (half + tail), mid = w * (half + 0.45 * tail); return `M${P(r0 + dn, i)}L${P(r0 + dn, o)}L${P(R + dn, mid)}L${P(r1 + dn, o)}L${P(r1 + dn, i)}z`; }, fold = (w: number) => `M${P(r1, w * half)}L${P(r1, w * (half - 0.7 * tail))}L${P(r1 + dn, w * (half - 0.7 * tail))}z`;
  const wide = 2 * (r1 + dn) * Math.sin(half + tail) + 1, low = r1 + dn, words = onArc(name, F, S, gap, R + c / 2, true, ink, q.wide), w = Math.max(wide, e), cx = w / 2, dip = e * 0.8, oy = dip - r0; // the face of the ribbon begins at four fifths of the emblem
  const gapped: Layer[] = [shape(face, { fill: '#000', line: '#000', wide: 2.2 })], band: Layer[] = [shape(end(1) + end(-1), { fill: blend(cloth, dark, 0.45) }), shape(fold(1) + fold(-1), { fill: dark }), shape(face, { fill: cloth }), ...words.all], move: Move = [1, 0, 0, 1, cx, oy], all: Layer[] = [{ ...at, all: [put({ all: layersOf({ ...m, dy: (m.dy ?? 0) - 2.6, size: 0.86 * (m.size ?? 100) }, q.ground) }, cx - e / 2, 0, e / 36)], cut: [{ ...at, all: gapped, m: move }] }, { ...at, all: band, m: move }]; let h = oy + low;
  if (m.tag) { const T = FACES.plain, t = m.tag.toLocaleUpperCase('en'), pair = t.split(' '), ink2 = tintOn(paintsOf(m)[0], q.ground, SMALL), flank = pair.length === 2 && pair.every((x) => Array.from(x).length <= 5) && (w - e) / 2 > 1.5 * S; if (flank) for (const s of [-1, 1]) all.push({ text: pair[s < 0 ? 0 : 1], size: 0.8 * S, x: cx + s * (e / 2 + Math.min((w - e) / 4, 1.7 * S)), y: 0.42 * e, k: 1, fill: ink2, face: T }); /* a date stands on both sides, half and half */ else { const s = 0.62 * S, l = spread(t, T, s, 0.2 * s, q.wide), z = Math.min(1, (0.9 * w) / l.w); h += 0.45 * S + T.cap * s; for (const x of l.out) if (x.c.trim()) all.push({ text: x.c, size: s * z, x: cx + (x.mid - l.w / 2) * z, y: h, k: 1, fill: ink2, face: T }); } }
  return { w, h, all, s: S, like: 1 };
}

/** What is wrong with the colours of a logo, in plain words, or nothing. A colour that is lost on a ground is drawn lighter or darker there, so the logo is never lost, but then it is not quite the colour that was chosen. */
export function troubles(m: Mark): string[] {
  const [A, B] = paintsOf(m), out: string[] = [], word = m.lay === 'plate' || m.lay === 'ring' || m.lay === 'banner', ink = m.ink && !word ? (m.ink === 'two' ? B ?? A : A) : null; if (B && contrast(A, B) < 1.6) out.push('The two colours are nearly alike, so one can hardly be seen on the other. Take one that is much lighter or darker.');
  if (ink) { const lost = [contrast(ink, PAPER) < LETTERS ? 'light paper' : '', contrast(ink, PANEL) < LETTERS ? 'a dark ground' : ''].filter(Boolean); if (lost.length) out.push(`In this colour the name cannot be read on ${lost.join(' or ')}, so it is drawn ${lost[0] === 'light paper' ? 'darker' : 'lighter'} there.`); } return out;
}
/** The field in which a logo is drawn when nothing else limits it: width and height. */
export const fieldOf = (m: Mark): [number, number] => (m.lay === 'ring' ? [1000, 1000] : m.lay === 'above' ? [1000, 760] : m.lay === 'banner' ? [1200, 800] : m.lay ? [1400, 700] : [1400, 480]);

/** The motor's own name, for a logo that has no row for it. */
const label = (q: Setting, s: number): Piece => { const T = FACES.stencil; return { w: s * q.wide(T, q.own!), h: T.cap * s, all: [{ text: q.own!, size: s, x: (s * q.wide(T, q.own!)) / 2, y: T.cap * s, k: 1, fill: onTop(q.ground, LETTERS), face: T }], s, like: 1 }; };

/** The logo with its name in a field of `W` by `H`: the one of its forms that has the largest letters there. Null where there is nothing to write. */
export function lockup(q: Setting, W: number, H: number): Placed | null {
  if ((!q.name && !q.own) || !(W > 0) || !(H > 0)) return null; if (!q.name) { const p = label(q, S), k = Math.min(W / p.w, H / p.h); return { w: p.w * k, h: p.h * k, all: [put(p, 0, 0, k)], size: S * k }; }
  const m = q.mark, F = FACES[m.face ?? q.or], say = m.caps ? q.name.toLocaleUpperCase('en') : q.name, inks = inksOf(m, q.ground), long = W / H > 2.6, lay = long && (m.lay === 'above' || m.lay === 'ring' || m.lay === 'banner') ? undefined : m.lay, forms: Piece[] = [];
  const own = (p: Piece) => { if (!q.own) return void forms.push(p); const s = 0.52 * p.s; forms.push(over(p, label(q, Math.max(s, 0.05 * p.w)), 0.5 * S), { ...beside(p, label(q, Math.max(1.2 * s, 0.24 * p.h)), 0.14 * p.h), like: 0.9 * p.like }); };
  if (lay === 'ring') own(ring(q, F)); else if (lay === 'banner') for (const e of [3.4, 4.2, 5.2, 6.6]) own({ ...ribbon(q, F, e * S), like: e ** 0.45 }); else if (lay === 'plate') for (const rows of splits(say)) own(plate(q, rows, F)); else if (lay === 'word') for (const rows of splits(say)) forms.push(block(q, rows, F, inks, W / H < 2));
  else if (lay === 'within') { const up = q.name.toLocaleUpperCase('en'), side = tall(F) * (m.shape === 'bare' ? 1.34 : 1.16); for (const rows of splits(up)) forms.push(block(q, rows, F, inks, W / H < 2, { side, all: layersOf(m, q.ground), art: !!m.art })); }
  else for (const rows of splits(say)) for (const up of lay === 'above' ? [true] : W / H < 1.15 ? [false, true] : [false]) { const b = block(q, rows, F, inks, up); for (const r of up ? [1.3, 1.7, 2.2, 2.8, 3.5] : [1, 1.25, 1.6, 2]) { const e0 = emblem(m, q.ground, up), e = scaled(e0, (r * (m.shape === 'bare' ? (m.size ?? 100) / 100 : 1) * Math.max(b.h, tall(F) * 1.3)) / Math.max(e0.h, 0.6 * e0.w)), p = up ? over(e, b, 0.34 * S) : beside(e, b, 0.24 * Math.min(e.h, 1.2 * e.w, 4 * S)); forms.push({ ...p, s: S, like: b.like * r ** (up ? 0.55 : 0.4) * (up && lay !== 'above' ? 0.75 : 1) }); } }
  let best: Placed | null = null, most = 0; for (const p of forms) { const k = Math.min(W / p.w, H / p.h), v = k * p.s * p.like; if (v > most) { most = v; best = { w: p.w * k, h: p.h * k, all: [put(p, 0, 0, k)], size: p.s * k }; } } return best;
}
