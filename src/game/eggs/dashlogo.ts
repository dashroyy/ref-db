// The DashLabs lettering on the test rocket that lies in the grass of the range (eggs/rocket.ts), and on the card that opens when it is found. It is drawn for this alone, by hand, as paths:
// heavy letters that lean forward, filled from pale yellow at the foot through orange to red at the top, and behind their tops a flame as it is painted on the side of a hot rod: a few long
// licks that sweep back, each an S that ends in a point, with drop-shaped gaps between them, yellow where they leave a letter and red at the tip, and one even dark line round everything.
// No typeface is used, there is no frame round it, and nothing of the logo maker is in it: no player can make this one.
// Units: a capital letter is 100 high; x runs along the word, y up from the line that the letters stand on. Nothing here needs a page until it is painted.

/**
 * What can be changed in one place, if the owner asks: how far the letters lean forward (0 upright, 0.25 is 14°), how high the flames stand over the letters (1 as drawn), the dark line round
 * everything (and `shade`, a second one below and behind it: 0 for none), and the colours.
 */
export const DASH_LOOK = {
  lean: 0.25, flames: 1, edge: 4.2, shade: 0, ink: '#190d09',
  /** The fill of the letters, by height: pale yellow at the foot (0), orange, and red at the top of a capital (100). */ fire: [[0, '#fff3a0'], [18, '#ffdc3c'], [53, '#ff9a1c'], [86, '#ee4a16'], [122, '#bd1c12']] as [number, string][],
  /** The fill of a piece of flame, along it: yellow where it leaves its letter (0), orange, and red at its longest tip (1). */ lick: [[0, '#ffe95a'], [0.22, '#ffc42e'], [0.48, '#ff7f1c'], [0.72, '#e23a17'], [1, '#a8140e']] as [number, string][],
  /** The light along the middle of each stroke of a letter, which fades out half way up. */ core: [[0, 'rgba(255,255,236,0.7)'], [38, 'rgba(255,250,200,0.4)'], [77, 'rgba(255,236,150,0)']] as [number, string][],
};
/** The middle line of a stroke of a letter and how wide the stroke is. A stroke that is not closed has the same line a little longer, for the dark line under it, and a little shorter, for the light in its middle. */
export interface DashPart { d: string; w: number; under: string; core: string }
/** A piece of the flame: its outline with the gaps in it, and from where to where its colours run along the word. */
export interface DashFlame { d: string; /** The same a little wider: the dark line round it. */ under: string; from: number; to: number }
const { lean: LEAN, flames: FLAMES, edge: EDGE, shade: DROP, ink: INK } = DASH_LOOK, CAP = 100;
const n = (v: number) => +v.toFixed(1);
/** The same line with both of its ends `by` further out (or, below zero, further in). A stroke ends square, so the dark line under it has to reach past it; a closed line has no ends. */
function longer(d: string, by: number): string {
  if (d.endsWith('Z')) return d; const segs = [...d.matchAll(/([MLHVC])([^MLHVC]*)/g)].map((m) => ({ c: m[1], v: m[2].trim().split(/[\s,]+/).map(Number) })), pts: number[][] = []; let x = 0, y = 0;
  for (const q of segs) { if (q.c === 'H') x = q.v[0]; else if (q.c === 'V') y = q.v[0]; else { x = q.v[q.v.length - 2]; y = q.v[q.v.length - 1]; } pts.push([x, y]); }
  const first = segs[1], a = pts[0], to = first.c === 'C' ? first.v : pts[1], last = segs[segs.length - 1], e = pts[pts.length - 1], from = last.c === 'C' ? last.v.slice(2) : pts[pts.length - 2];
  const step = (at: number[], off: number[]) => { const l = Math.hypot(at[0] - off[0], at[1] - off[1]) || 1; return [(by * (at[0] - off[0])) / l, (by * (at[1] - off[1])) / l]; }, s0 = step(a, to), s1 = step(e, from);
  segs[0].v = [a[0] + s0[0], a[1] + s0[1]]; if (last.c === 'H') last.v = [e[0] + s1[0]]; else if (last.c === 'V') last.v = [e[1] + s1[1]]; else { last.v[last.v.length - 2] += s1[0]; last.v[last.v.length - 1] += s1[1]; }
  return segs.map((q) => q.c + q.v.map(n).join(' ')).join('');
}

const W = 22, S = 19; // the strokes of the letters, and those of the two letters s, which have three of them above each other
/** The letters: how wide each is with the room after it, and the middle lines of its strokes. */
const ESS = 'M57 57C51 63.5 43 66.5 34 66.5C21 66.5 12 61 12 52.5C12 43.5 22 40.5 33 38C44 35.5 54 32.5 54 23.5C54 15 45 9.5 32 9.5C22 9.5 14 13 9 19.5', AY = 'M61 11V65H38C20 65 11 53 11 38C11 23 20 11 38 11Z';
const LETTERS: { wide: number; lines: [d: string, w: number][] }[] = [
  { wide: 87, lines: [['M11 11V89H36C62 89 69 68 69 50C69 32 62 11 36 11Z', W]] }, // D, from 0
  { wide: 79, lines: [[AY, W]] }, // a, from 87
  { wide: 72, lines: [[ESS, S]] }, // s, from 166
  { wide: 77, lines: [['M11 0V100', W], ['M11 46C11 58 20 65 36 65C52 65 59 56 59 44V0', W]] }, // h, from 238
  { wide: 68, lines: [['M11 100V11H61', W]] }, // L, from 315
  { wide: 79, lines: [[AY, W]] }, // a, from 383
  { wide: 79, lines: [['M11 100V11H34C52 11 61 23 61 38C61 53 52 65 34 65H11', W]] }, // b, from 462
  { wide: 66, lines: [[ESS, S]] }, // s, from 541 to 607
];
/** Moves a path along the word. Its commands are M, L, H, V, C and Z with absolute places, so only the x of each pair moves. */
const moved = (d: string, by: number) => d.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (_, c: string, rest: string) => { const v = rest.trim().split(/[\s,]+/).filter(Boolean).map(Number); return c + (c === 'V' ? v : c === 'H' ? v.map((x) => n(x + by)) : v.map((x, i) => (i % 2 ? x : n(x + by)))).join(' '); });

// ---- the flame ----
// It lies behind the tops of the letters, in pieces. A piece leaves the top of a letter and sweeps back in two licks: a high one that rises over the letters, dips and ends in a point that
// rises again, and a low one that lies on the small letters. Where the high one comes down on the low one the two close a long gap, the shape of a drop, as on the side of a hot rod.
// A lick is given by the line of its middle, from inside its letter to its tip (it is drawn smoothly through the points), and by half its width at the root; it grows thinner to a point.
type P = readonly [number, number];
const SMALL = 76; // the top of the small letters: what a lick has above that is flame, and `flames` stretches it
/** The pieces, from the back of the word to its front; a later one lies over an earlier one. */
const PIECES: readonly (readonly (readonly [half: number, ...line: P[]])[])[] = [
  [[11, [20, 84], [9, 106], [-10, 117], [-32, 114], [-50, 108], [-68, 115]], [7.5, [40, 84], [20, 91], [0, 94], [-18, 95], [-36, 101]]], // on the D, off its top
  [[12, [327, 84], [315, 107], [296, 119], [270, 120], [244, 113], [218, 100], [194, 92], [170, 97], [148, 113]], [7.5, [324, 79], [300, 79], [270, 79], [236, 79], [210, 80], [188, 83], [166, 89]]], // on the L, over the h and the s
  [[12, [474, 84], [462, 107], [444, 119], [420, 119], [398, 108], [380, 97], [362, 99], [342, 114]], [7.5, [472, 79], [450, 79], [426, 79], [404, 81], [384, 88]]], // on the b, over the second a
  [[12, [580, 60], [574, 92], [560, 112], [541, 119], [523, 113], [507, 104], [488, 115]], [7.5, [578, 64], [564, 78], [544, 80], [524, 79], [498, 87]]], // at the front, behind the last s
];
const BEYOND = 2.4; // how far the dark line reaches past the point of a lick, in its own widths: it ends in a point too
/** A lick as two shapes: itself, and the same a little wider and longer, which is the dark line round it. Each is both sides of the lick, from the root to the point and back. */
function lick([half, ...line]: (typeof PIECES)[number][number]): { d: string; under: string } {
  const pts = line.map(([x, y]): [number, number] => [x, y > SMALL ? SMALL + (y - SMALL) * FLAMES : y]), q = [pts[0], ...pts, pts[pts.length - 1]], mid: [number, number][] = [], PER = 10;
  for (let i = 1; i + 2 < q.length; i++) for (let j = 0; j < PER; j++) { const t = j / PER, [a, e, c, d] = [q[i - 1], q[i], q[i + 1], q[i + 2]], at = (k: 0 | 1) => 0.5 * (2 * e[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * e[k] + 4 * c[k] - d[k]) * t * t + (3 * e[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); mid.push([at(0), at(1)]); }
  mid.push(pts[pts.length - 1]); const far = [0]; for (let i = 1; i < mid.length; i++) far.push(far[i - 1] + Math.hypot(mid[i][0] - mid[i - 1][0], mid[i][1] - mid[i - 1][1]));
  const long = far[far.length - 1], m = mid.length, out = BEYOND * EDGE, way = [mid[m - 1][0] - mid[m - 3][0], mid[m - 1][1] - mid[m - 3][1]], wl = Math.hypot(way[0], way[1]) || 1; for (const k of [0.34, 0.67, 1]) { mid.push([mid[m - 1][0] + (way[0] / wl) * out * k, mid[m - 1][1] + (way[1] / wl) * out * k]); far.push(long + out * k); }
  /** Half the width of the lick at a place along it: full at the root, and thinner and thinner to its point. */
  const wide = (at: number) => (at >= long ? 0 : half * (1 - at / long) ** 0.75 * (1 + 0.55 * (at / long))), side = (w: (at: number) => number, n_: number) => { const up: string[] = [], down: string[] = []; for (let i = 0; i < n_; i++) { const a = mid[Math.max(0, i - 1)], e = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, h = w(far[i]), nx = (-(e[1] - a[1]) / l) * h, ny = ((e[0] - a[0]) / l) * h; up.push(`${n(mid[i][0] + nx)} ${n(mid[i][1] + ny)}`); down.push(`${n(mid[i][0] - nx)} ${n(mid[i][1] - ny)}`); } return `M${up.join('L')}L${down.reverse().slice(1).join('L')}Z`; };
  const turn = long - 2 * EDGE, cone = (wide(turn) + EDGE) / (long + out - turn); // from here the dark line runs straight to its own point
  return { d: side(wide, m), under: side((at) => (at < turn ? wide(at) + EDGE : Math.max(0, long + out - at) * cone), mid.length) };
}
function flame(licks: (typeof PIECES)[number]): DashFlame { const all = licks.map(lick); return { d: all.map((l) => l.d).join(''), under: all.map((l) => l.under).join(''), from: Math.max(...licks.map((l) => (l[1] as P)[0])), to: Math.min(...licks.map((l) => (l[l.length - 1] as P)[0])) }; }

const TOP = Math.max(CAP, ...PIECES.flat().flatMap(([half, ...line]) => line.map(([, y]) => (y > SMALL ? SMALL + (y - SMALL) * FLAMES : y) + 0.5 * half))), LEFT = Math.max(0, ...PIECES.flat().flatMap(([, ...line]) => line.map(([x]) => -x))); // the highest tip, and how far a tip lies behind the first letter
let made: { parts: DashPart[]; flames: DashFlame[]; w: number; h: number; x0: number; y0: number } | null = null;
/** The letters and the flame, with the size of the box that holds them (in the same units, leaning included) and where the foot of the first letter stands in that box. */
export function dashParts() {
  if (made) return made; const parts: DashPart[] = []; let x = 0;
  for (const l of LETTERS) { for (const [line, w] of l.lines) { const d = moved(line, x); parts.push({ d, w, under: longer(d, EDGE), core: longer(d, -7) }); } x += l.wide; }
  const left = LEFT + EDGE + 4, foot = EDGE + DROP + 3, head = EDGE + 3; return (made = { parts, flames: PIECES.map(flame), w: left + x + LEAN * TOP + EDGE + 4, h: TOP + head + foot, x0: left, y0: TOP + head });
}
/** The stops of a ramp of colours by height, from the foot of the letters to the highest stop. */
const byHeight = (all: [number, string][]): [number, string][] => { const top = all[all.length - 1][0]; return all.map(([y, c]) => [y / top, c]); }, topOf = (all: [number, string][]) => all[all.length - 1][0];

/** The lettering as an SVG: it fills the width that its box on the page gives it. */
export function dashSvg(label = 'DashLabs'): string {
  const { parts, flames, w, h, x0, y0 } = dashParts(), L = DASH_LOOK, stops = (s: [number, string][]) => s.map(([o, c]) => `<stop offset="${n(100 * o)}%" stop-color="${c}"/>`).join(''), ramp = (id: string, s: [number, string][], x1: number, y1: number, x2: number, y2: number) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(x1)}" y1="${y1}" x2="${n(x2)}" y2="${y2}">${stops(s)}</linearGradient>`;
  const under = (dx: number) => `<g stroke="${INK}"${dx ? ` transform="translate(${dx} ${-dx})"` : ''}>${parts.map((p) => `<path d="${p.under}" stroke-width="${n(p.w + 2 * EDGE)}"/>`).join('')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" role="img" aria-label="${label}"><defs>${ramp('dash-fire', byHeight(L.fire), 0, 0, 0, topOf(L.fire))}${ramp('dash-core', byHeight(L.core), 0, 0, 0, topOf(L.core))}${flames.map((f, i) => ramp(`dash-lick-${i}`, L.lick, f.from, 0, f.to, 0)).join('')}</defs><g transform="matrix(1 0 ${LEAN} -1 ${n(x0)} ${n(y0)})" fill="none">`
    + `<g stroke="none">${flames.map((f, i) => `<path d="${f.under}" fill="${INK}"/><path d="${f.d}" fill="url(#dash-lick-${i})"/>`).join('')}</g>`
    + `<g stroke-linejoin="miter" stroke-miterlimit="3">${DROP ? under(DROP) : ''}${under(0)}<g stroke="url(#dash-fire)">${parts.map((p) => `<path d="${p.d}" stroke-width="${p.w}"/>`).join('')}</g><g stroke="url(#dash-core)">${parts.map((p) => `<path d="${p.core}" stroke-width="${n(0.22 * p.w)}"/>`).join('')}</g></g></g></svg>`;
}

/** Paints it on a canvas `wide` px wide, with the top left corner of its box at (x, y). Returns the height that it takes, px. */
export function paintDash(g: CanvasRenderingContext2D, x: number, y: number, wide: number): number {
  const { parts, flames, w, h, x0, y0 } = dashParts(), L = DASH_LOOK, k = wide / w, ramp = (s: [number, string][], x1: number, y1: number, x2: number, y2: number) => { const r = g.createLinearGradient(x1, y1, x2, y2); for (const [o, c] of s) r.addColorStop(o, c); return r; };
  g.save(); g.transform(k, 0, 0, k, x, y); g.transform(1, 0, LEAN, -1, x0, y0);
  for (const f of flames) { g.fillStyle = INK; g.fill(new Path2D(f.under)); g.fillStyle = ramp(L.lick, f.from, 0, f.to, 0); g.fill(new Path2D(f.d)); }
  g.lineJoin = 'miter'; g.miterLimit = 3; g.strokeStyle = INK; for (const drop of DROP ? [DROP, 0] : [0]) { g.save(); g.translate(drop, -drop); for (const p of parts) { g.lineWidth = p.w + 2 * EDGE; g.stroke(new Path2D(p.under)); } g.restore(); }
  g.strokeStyle = ramp(byHeight(L.fire), 0, 0, 0, topOf(L.fire)); for (const p of parts) { g.lineWidth = p.w; g.stroke(new Path2D(p.d)); }
  g.strokeStyle = ramp(byHeight(L.core), 0, 0, 0, topOf(L.core)); for (const p of parts) { g.lineWidth = 0.22 * p.w; g.stroke(new Path2D(p.core)); }
  g.restore(); return h * k;
}
