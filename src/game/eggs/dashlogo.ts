// The DashLabs lettering on the test rocket that lies in the grass of the range (props/wreck.ts), and on the card that opens when it is found. It is drawn for this alone, by hand, as paths:
// heavy letters that lean forward, with tongues of flame that rise off their tops and trail back, filled from pale yellow at the foot through orange to deep red at the tips, inside a dark edge
// that reads on white paint. No typeface is used, there is no frame round it, and nothing of the logo maker is in it: no player can make this one.
// Units: a capital letter is 100 high; x runs along the word, y up from the line that the letters stand on. Nothing here needs a page until it is painted.

/** The middle line of a stroke and how wide the stroke is, or (w = 0) a closed shape that is filled. `e`: its dark edge, if that is not the usual one. */
export interface DashPart { d: string; w: number; e?: number; /** The light heart of a flame: no edge, and a paler fill. */ heart?: true; /** A stroke that is not closed: the same line a little longer, for the dark edge under it, and a little shorter, for the light in its middle. */ under?: string; core?: string }
const LEAN = 0.25, EDGE = 5, DROP = 3.2, TOP = 160; // how far a point leans forward for each unit of height; the dark edge; how far its shade lies below and behind; the height of the highest flame
const n = (v: number) => +v.toFixed(1);
/**
 * A tongue of flame that stands on the top of a letter at (x, y): `w` wide at its foot, `h` high, with its tip `back` behind its foot. Its front runs up and then over to the tip; its back
 * is hollow under the tip and full above the foot, as a flame is that the wind lays over. `round`: its foot is round and stands free, for the light heart of a larger flame.
 */
const tongue = (x: number, y: number, w: number, h: number, back: number, round = false): DashPart => { const a = x - w / 2, b = x + w / 2, tx = x - back, ty = y + h, foot = round ? `M${n(a)} ${n(y)}C${n(a)} ${n(y - 0.7 * w)} ${n(b)} ${n(y - 0.7 * w)} ${n(b)} ${n(y)}` : `M${n(a)} ${n(y - 8)}L${n(b)} ${n(y - 8)}L${n(b)} ${n(y)}`;
  return { w: 0, d: `${foot}C${n(b + 0.3 * w)} ${n(y + 0.46 * h)} ${n(tx + 0.78 * back)} ${n(y + 0.9 * h)} ${n(tx)} ${n(ty)}C${n(tx + 0.5 * back)} ${n(y + 0.8 * h)} ${n(a - 0.55 * w)} ${n(y + 0.38 * h)} ${n(a)} ${n(y)}Z` }; };
/** A streak of flame that trails behind the first letter from (0, y): `t` thick at its root, `l` long, and rising by `up` to its tip. */
const streak = (y: number, t: number, l: number, up: number): DashPart => ({ w: 0, d: `M7 ${n(y - t / 2)}L7 ${n(y + t / 2)}L0 ${n(y + t / 2)}C${n(-0.34 * l)} ${n(y + t / 2 + 0.02 * l)} ${n(-0.7 * l)} ${n(y + 0.5 * up + 0.07 * l)} ${n(-l)} ${n(y + up)}C${n(-0.66 * l)} ${n(y + 0.4 * up - 0.02 * l)} ${n(-0.3 * l)} ${n(y - t / 2 - 0.05 * l)} 0 ${n(y - t / 2)}Z` });
/** A spark that has come off a flame: a small drop with its point to the back. */
const spark = (x: number, y: number, s: number): DashPart => ({ w: 0, e: 2.2, d: `M${n(x + s)} ${n(y)}C${n(x + s)} ${n(y + 0.9 * s)} ${n(x - 0.8 * s)} ${n(y + 1.1 * s)} ${n(x - 3.4 * s)} ${n(y + 1.3 * s)}C${n(x - 1.4 * s)} ${n(y + 0.1 * s)} ${n(x - 0.4 * s)} ${n(y - 0.9 * s)} ${n(x + s)} ${n(y)}Z` });
/** The same line with both of its ends `by` further out (or, below zero, further in). A stroke ends square, so the dark edge under it has to reach past it; a closed line has no ends. */
function longer(d: string, by: number): string {
  if (d.endsWith('Z')) return d; const segs = [...d.matchAll(/([MLHVC])([^MLHVC]*)/g)].map((m) => ({ c: m[1], v: m[2].trim().split(/[\s,]+/).map(Number) })), pts: number[][] = []; let x = 0, y = 0;
  for (const q of segs) { if (q.c === 'H') x = q.v[0]; else if (q.c === 'V') y = q.v[0]; else { x = q.v[q.v.length - 2]; y = q.v[q.v.length - 1]; } pts.push([x, y]); }
  const first = segs[1], a = pts[0], to = first.c === 'C' ? first.v : pts[1], last = segs[segs.length - 1], e = pts[pts.length - 1], from = last.c === 'C' ? last.v.slice(2) : pts[pts.length - 2];
  const step = (at: number[], off: number[]) => { const l = Math.hypot(at[0] - off[0], at[1] - off[1]) || 1; return [(by * (at[0] - off[0])) / l, (by * (at[1] - off[1])) / l]; }, s0 = step(a, to), s1 = step(e, from);
  segs[0].v = [a[0] + s0[0], a[1] + s0[1]]; if (last.c === 'H') last.v = [e[0] + s1[0]]; else if (last.c === 'V') last.v = [e[1] + s1[1]]; else { last.v[last.v.length - 2] += s1[0]; last.v[last.v.length - 1] += s1[1]; }
  return segs.map((q) => q.c + q.v.map(n).join(' ')).join('');
}

const W = 22, S = 19; // the strokes of the letters, and those of the two letters s, which have three of them above each other
/** The letters: how wide each is with the room after it, the middle lines of its strokes, and the flames on its top as [x, y, wide, high, back]. */
const ESS = 'M57 57C51 63.5 43 66.5 34 66.5C21 66.5 12 61 12 52.5C12 43.5 22 40.5 33 38C44 35.5 54 32.5 54 23.5C54 15 45 9.5 32 9.5C22 9.5 14 13 9 19.5', AY = 'M61 11V65H38C20 65 11 53 11 38C11 23 20 11 38 11Z';
const LETTERS: { wide: number; lines: [d: string, w: number][]; fire: [number, number, number, number, number][] }[] = [
  { wide: 87, lines: [['M11 11V89H36C62 89 69 68 69 50C69 32 62 11 36 11Z', W]], fire: [[13, 100, 24, 58, 66], [35, 100, 22, 36, 40], [54, 97, 18, 21, 25]] }, // D
  { wide: 79, lines: [[AY, W]], fire: [[29, 76, 24, 27, 30], [51, 76, 24, 44, 48], [66, 76, 12, 16, 17]] }, // a
  { wide: 72, lines: [[ESS, S]], fire: [[25, 75, 22, 24, 26], [42, 75, 20, 37, 40]] }, // s
  { wide: 77, lines: [['M11 0V100', W], ['M11 46C11 58 20 65 36 65C52 65 59 56 59 44V0', W]], fire: [[11, 100, 22, 60, 64], [37, 76, 22, 25, 27], [54, 73, 16, 14, 16]] }, // h
  { wide: 68, lines: [['M11 100V11H61', W]], fire: [[11, 100, 22, 45, 48]] }, // L
  { wide: 79, lines: [[AY, W]], fire: [[29, 76, 24, 24, 26], [51, 76, 24, 39, 42], [66, 76, 12, 14, 15]] }, // a
  { wide: 79, lines: [['M11 100V11H34C52 11 61 23 61 38C61 53 52 65 34 65H11', W]], fire: [[11, 100, 22, 54, 58], [37, 76, 22, 29, 31], [53, 73, 16, 16, 17]] }, // b
  { wide: 66, lines: [[ESS, S]], fire: [[25, 75, 22, 33, 35], [42, 75, 20, 22, 24]] }, // s
];
/** Moves a path along the word. Its commands are M, L, H, V, C and Z with absolute places, so only the x of each pair moves. */
const moved = (d: string, by: number) => d.replace(/([MLHVCZ])([^MLHVCZ]*)/g, (_, c: string, rest: string) => { const v = rest.trim().split(/[\s,]+/).filter(Boolean).map(Number); return c + (c === 'V' ? v : c === 'H' ? v.map((x) => n(x + by)) : v.map((x, i) => (i % 2 ? x : n(x + by)))).join(' '); });

let made: { parts: DashPart[]; w: number; h: number; x0: number; y0: number } | null = null;
/** All the parts of the lettering, with the size of the box that holds it (in the same units, leaning included) and where the foot of the first letter stands in that box. */
export function dashParts() {
  if (made) return made; const parts: DashPart[] = [streak(79, 16, 84, 12), streak(51, 18, 118, 7), streak(24, 15, 70, 3), spark(-104, 100, 2.6), spark(-136, 64, 2.2), spark(-90, 31, 2)]; let x = 0;
  for (const l of LETTERS) { for (const [line, w] of l.lines) { const d = moved(line, x); parts.push({ d, w, under: longer(d, EDGE), core: longer(d, -7) }); } for (const [fx, fy, fw, fh, back] of l.fire) parts.push(tongue(x + fx, fy, fw, fh, back)); x += l.wide; }
  x = 0; for (const l of LETTERS) { for (const [fx, fy, fw, fh, back] of l.fire) if (fh > 22) parts.push({ ...tongue(x + fx - 0.04 * fw, fy + 0.14 * fh, 0.3 * fw, 0.6 * fh, 0.66 * back, true), heart: true }); x += l.wide; }
  parts.push(spark(118, 136, 2.2), spark(296, 152, 2.4), spark(486, 146, 2));
  const left = 140, foot = 12, wide = left + x - 7 + LEAN * TOP + 10; return (made = { parts, w: wide, h: TOP + foot + 4, x0: left, y0: TOP + 4 });
}
const INK = '#190d09', FIRE: [at: number, colour: string][] = [[0, '#fff3a0'], [0.11, '#ffdc3c'], [0.33, '#ff9a1c'], [0.54, '#ee4a16'], [0.76, '#bd1c12'], [1, '#7d0c0b']], HEART: [number, string][] = [[0.45, '#ffe04e'], [0.6, '#ffb42c'], [0.76, '#ff7c1e'], [0.95, '#ea4a1a']], CORE: [number, string][] = [[0, 'rgba(255,255,236,0.7)'], [0.24, 'rgba(255,250,200,0.4)'], [0.48, 'rgba(255,236,150,0)']];

/** The lettering as an SVG: it fills the width that its box on the page gives it. */
export function dashSvg(label = 'DashLabs'): string {
  const { parts, w, h, x0, y0 } = dashParts(), stops = (s: [number, string][]) => s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join(''), ramp = (id: string, s: [number, string][]) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${TOP}">${stops(s)}</linearGradient>`;
  const hard = parts.filter((p) => !p.heart), edged = (p: DashPart) => (p.w ? `stroke-width="${p.w + 2 * (p.e ?? EDGE)}"` : `fill="${INK}" stroke-width="${2 * (p.e ?? EDGE)}"`), draw = (look: (p: DashPart) => string, of = hard, line = (p: DashPart) => p.d) => of.map((p) => `<path d="${line(p)}" ${look(p)}/>`).join(''), under = (p: DashPart) => p.under ?? p.d, lean = `matrix(1 0 ${LEAN} -1 ${x0} ${y0})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" role="img" aria-label="${label}"><defs>${ramp('dash-fire', FIRE)}${ramp('dash-heart', HEART)}${ramp('dash-core', CORE)}</defs><g transform="${lean}" fill="none" stroke-linejoin="miter" stroke-miterlimit="3">`
    + `<g transform="translate(${DROP} ${-DROP})" stroke="${INK}">${draw(edged, hard, under)}</g><g stroke="${INK}">${draw(edged, hard, under)}</g>`
    + `<g>${draw((p) => (p.w ? `stroke="url(#dash-fire)" stroke-width="${p.w}"` : 'fill="url(#dash-fire)"'))}</g><g>${draw(() => 'fill="url(#dash-heart)"', parts.filter((p) => p.heart))}</g><g>${draw((p) => `stroke="url(#dash-core)" stroke-width="${n(0.22 * p.w)}"`, parts.filter((p) => p.w), (p) => p.core ?? p.d)}</g></g></svg>`;
}

/** Paints it on a canvas `wide` px wide, with the top left corner of its box at (x, y). Returns the height that it takes, px. */
export function paintDash(g: CanvasRenderingContext2D, x: number, y: number, wide: number): number {
  const { parts, w, h, x0, y0 } = dashParts(), k = wide / w, ramp = (s: [number, string][]) => { const r = g.createLinearGradient(0, 0, 0, TOP); for (const [o, c] of s) r.addColorStop(o, c); return r; }, paths = parts.map((p) => new Path2D(p.d)), unders = parts.map((p, i) => (p.under ? new Path2D(p.under) : paths[i]));
  g.save(); g.transform(k, 0, 0, k, x, y); g.transform(1, 0, LEAN, -1, x0, y0); g.lineJoin = 'miter'; g.miterLimit = 3;
  for (const drop of [DROP, 0]) { g.save(); g.translate(drop, -drop); g.strokeStyle = g.fillStyle = INK; parts.forEach((p, i) => { if (p.heart) return; g.lineWidth = p.w + 2 * (p.e ?? EDGE); g.stroke(unders[i]); if (!p.w) g.fill(paths[i]); }); g.restore(); }
  g.strokeStyle = g.fillStyle = ramp(FIRE); parts.forEach((p, i) => { if (p.heart) return; if (p.w) { g.lineWidth = p.w; g.stroke(paths[i]); } else g.fill(paths[i]); });
  g.fillStyle = ramp(HEART); parts.forEach((p, i) => { if (p.heart) g.fill(paths[i]); });
  g.strokeStyle = ramp(CORE); parts.forEach((p, i) => { if (p.w) { g.lineWidth = 0.22 * p.w; g.stroke(p.core ? new Path2D(p.core) : paths[i]); } });
  g.restore(); return h * k;
}
