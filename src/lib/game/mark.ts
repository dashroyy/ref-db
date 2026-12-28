// The logo of a company as data, and what is drawn for it. The page draws the layers as SVG and on a canvas (src/game/logo.ts), so a sheet of paper, the side of a motor and
// the signs of the range all show the same thing. The service for the weekly table keeps a logo with the same readMark. Pure: no page and no store.
//
//   Mark                      letters or a symbol in a frame, a finish, two colours and a lettering. What is missing is as it was before there was a choice: letters in an outline
//   readMark(v)               a logo out of anything
//   layersOf(mark, ground)    what to draw from back to front, in a box of 36 by 36, on a ground of this colour
//   ideasFor(name, n, dice)   suggestions for a name. A symbol that fits one of its words comes first

import { cleanLetters, lettersOf } from './naming.ts';
import { ARTS, type ArtKey } from './signs.ts';

// ---- what there is to choose from ----

/** `x`, `y`: the middle of what stands in the frame (x: 18 if it is not said); `k`: how large its letters are against those in the square; `a`: the side of a symbol, which fills some four fifths of it. */
interface Frame { name: string; d: string; y: number; k: number; a: number; x?: number }
export const SHAPES = {
  plate: { name: 'Square', d: 'M1 1h34v34H1z', y: 18, k: 1, a: 30 }, round: { name: 'Rounded square', d: 'M9 1h18a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H9a8 8 0 0 1-8-8V9a8 8 0 0 1 8-8z', y: 18, k: 1, a: 29 },
  disc: { name: 'Circle', d: 'M18 1a17 17 0 1 1 0 34a17 17 0 1 1 0-34z', y: 18, k: 0.92, a: 27 }, seal: { name: 'Seal', d: 'M17.4 1.4Q18 .8 18.6 1.4L20.2 3Q20.8 3.7 21.7 3.3L23.8 2.5Q24.6 2.1 24.9 2.9L25.8 5Q26.1 5.9 27 5.9L29.3 5.8Q30.2 5.8 30.2 6.7L30.1 9Q30.1 9.9 31 10.2L33.1 11.1Q33.9 11.4 33.5 12.2L32.7 14.3Q32.3 15.2 33 15.8L34.6 17.4Q35.2 18 34.6 18.6L33 20.2Q32.3 20.8 32.7 21.7L33.5 23.8Q33.9 24.6 33.1 24.9L31 25.8Q30.1 26.1 30.1 27L30.2 29.3Q30.2 30.2 29.3 30.2L27 30.1Q26.1 30.1 25.8 31L24.9 33.1Q24.6 33.9 23.8 33.5L21.7 32.7Q20.8 32.3 20.2 33L18.6 34.6Q18 35.2 17.4 34.6L15.8 33Q15.2 32.3 14.3 32.7L12.2 33.5Q11.4 33.9 11.1 33.1L10.2 31Q9.9 30.1 9 30.1L6.7 30.2Q5.8 30.2 5.8 29.3L5.9 27Q5.9 26.1 5 25.8L2.9 24.9Q2.1 24.6 2.5 23.8L3.3 21.7Q3.7 20.8 3 20.2L1.4 18.6Q.8 18 1.4 17.4L3 15.8Q3.7 15.2 3.3 14.3L2.5 12.2Q2.1 11.4 2.9 11.1L5 10.2Q5.9 9.9 5.9 9L5.8 6.7Q5.8 5.8 6.7 5.8L9 5.9Q9.9 5.9 10.2 5L11.1 2.9Q11.4 2.1 12.2 2.5L14.3 3.3Q15.2 3.7 15.8 3z', y: 18, k: 0.86, a: 24 },
  gear: { name: 'Gear', d: 'M14.6 5.1Q15.4 4.9 15.5 4.1L15.8 1.9Q15.9 1.1 16.7 1.1L19.3 1.1Q20.1 1.1 20.2 1.9L20.5 4.1Q20.6 4.9 21.4 5.1L22.9 5.6Q23.6 5.8 24.2 5.3L25.6 3.7Q26.2 3.1 26.8 3.6L29 5.1Q29.6 5.6 29.3 6.3L28.2 8.2Q27.8 8.9 28.3 9.5L29.2 10.8Q29.7 11.5 30.5 11.3L32.6 10.9Q33.4 10.8 33.6 11.5L34.5 14.1Q34.7 14.8 34 15.2L32 16.1Q31.3 16.4 31.3 17.2L31.3 18.8Q31.3 19.6 32 19.9L34 20.8Q34.7 21.2 34.5 21.9L33.6 24.5Q33.4 25.2 32.6 25.1L30.5 24.7Q29.7 24.5 29.2 25.2L28.3 26.5Q27.8 27.1 28.2 27.8L29.3 29.7Q29.6 30.4 29 30.9L26.8 32.4Q26.2 32.9 25.6 32.3L24.2 30.7Q23.6 30.2 22.9 30.4L21.4 30.9Q20.6 31.1 20.5 31.9L20.2 34.1Q20.1 34.9 19.3 34.9L16.7 34.9Q15.9 34.9 15.8 34.1L15.5 31.9Q15.4 31.1 14.6 30.9L13.1 30.4Q12.4 30.2 11.8 30.7L10.4 32.3Q9.8 32.9 9.2 32.4L7 30.9Q6.4 30.4 6.7 29.7L7.8 27.8Q8.2 27.1 7.7 26.5L6.8 25.2Q6.3 24.5 5.5 24.7L3.4 25.1Q2.6 25.2 2.4 24.5L1.5 21.9Q1.3 21.2 2 20.8L4 19.9Q4.7 19.6 4.7 18.8L4.7 17.2Q4.7 16.4 4 16.1L2 15.2Q1.3 14.8 1.5 14.1L2.4 11.5Q2.6 10.8 3.4 10.9L5.5 11.3Q6.3 11.5 6.8 10.8L7.7 9.5Q8.2 8.9 7.8 8.2L6.7 6.3Q6.4 5.6 7 5.1L9.2 3.6Q9.8 3.1 10.4 3.7L11.8 5.3Q12.4 5.8 13.1 5.6z', y: 18, k: 0.76, a: 21 },
  shield: { name: 'Shield', d: 'M2 1h32v18c0 8-7 13-16 16C9 32 2 27 2 19z', y: 16, k: 0.95, a: 25 }, crest: { name: 'Crest', d: 'M18 1c4 3 9 4 15 3.500 1.500 6 1.500 11 .5 16C31.500 27 26 32 18 35 10 32 4.500 27 2.500 20.500c-1-5-1-10 .5-16C9 5 14 4 18 1z', y: 17.5, k: 0.88, a: 24 },
  home: { name: 'Pentagon', d: 'M2 2h32v19L18 35 2 21z', y: 15.5, k: 0.92, a: 23 }, hex: { name: 'Hexagon', d: 'M10 2h16l9 16-9 16H10L1 18z', y: 18, k: 0.92, a: 25 }, bolt: { name: 'Bolt head', d: 'M18 .8l15 8.600v17.200l-15 8.600-15-8.600V9.400z', y: 18, k: 0.92, a: 26 }, octagon: { name: 'Octagon', d: 'M11 1h14l10 10v14L25 35H11L1 25V11z', y: 18, k: 1, a: 28 },
  diamond: { name: 'Diamond', d: 'M18 .5L35.500 18 18 35.500.5 18z', y: 18, k: 0.76, a: 20 }, triangle: { name: 'Triangle', d: 'M18 2l17 31H1z', y: 23.6, k: 0.62, a: 17 }, arch: { name: 'Arch', d: 'M3 35V16a15 15 0 0 1 30 0v19z', y: 19.5, k: 0.92, a: 26 }, nose: { name: 'Nose cone', d: 'M18 1c8 6 14 14 14 22v12H4V23C4 15 10 7 18 1z', y: 23, k: 0.86, a: 22 },
  flag: { name: 'Flag', d: 'M1 4h34l-7 14 7 14H1z', y: 18, k: 0.86, a: 22 }, pennant: { name: 'Pennant', d: 'M1 3l34 15L1 33z', x: 12, y: 18, k: 0.66, a: 17 }, speed: { name: 'Slanted plate', d: 'M9 4h26l-8 28H1z', y: 18, k: 0.92, a: 23 }, bare: { name: 'No frame', d: '', y: 18, k: 1.6, a: 36 },
} satisfies Record<string, Frame>;
export type ShapeKey = keyof typeof SHAPES;

/** Where the base of a frame begins. */
const BASE = 23;
/** How the frame is filled. `area`: where the second colour stands, and `swap`: what stands in the frame changes its colour there. */
export const FILLS = {
  line: { name: 'Outline' }, solid: { name: 'Solid' }, ring: { name: 'Inner line' }, edge: { name: 'Border' }, halves: { name: 'Halves', area: 'M18-1h19v38H18z', swap: true }, slant: { name: 'Diagonal', area: 'M37-1v38H-1z', swap: true }, base: { name: 'Base', area: `M-1 ${BASE}h38v14H-1z`, swap: true }, quarters: { name: 'Quarters', area: 'M18-1h19v19H18zM-1 18h19v19H-1z', swap: true },
  sash: { name: 'Sash', area: 'M-2 27L27-2h11L-2 38z', swap: false }, chevron: { name: 'Chevron', area: 'M-2 35l20-14 20 14v9L18 30-2 44z', swap: false }, stripes: { name: 'Stripes', area: 'M-1 17.500h38v1H-1zM-1 20.500h38v1.600H-1zM-1 24h38v2.300H-1zM-1 28.200h38v3H-1zM-1 33.200h38v4H-1z', swap: false },
} satisfies Record<string, { name: string; area?: string; swap?: boolean }>;
export type FillKey = keyof typeof FILLS;

/** The colours. Each is a number, because the first logos had a hue only: 0 to 359 is a hue, and the last four have none. */
export const INKS: { name: string; hue: number; full: string }[] = [
  { name: 'Red', hue: 4, full: '#b4251c' }, { name: 'Brick', hue: 14, full: '#823022' }, { name: 'Rust', hue: 22, full: '#a8501c' }, { name: 'Orange', hue: 30, full: '#e2711b' }, { name: 'Ochre', hue: 44, full: '#bd8a1c' }, { name: 'Yellow', hue: 50, full: '#ecc22c' }, { name: 'Moss', hue: 82, full: '#5f7a2a' }, { name: 'Green', hue: 140, full: '#1f7a45' }, { name: 'Pine', hue: 160, full: '#14493c' }, { name: 'Teal', hue: 175, full: '#147a78' },
  { name: 'Sky', hue: 196, full: '#4aa3cf' }, { name: 'Blue', hue: 205, full: '#1d64a3' }, { name: 'Navy', hue: 228, full: '#1c2d63' }, { name: 'Violet', hue: 270, full: '#5d3b9e' }, { name: 'Plum', hue: 315, full: '#8b2a6a' }, { name: 'Pink', hue: 340, full: '#d0587f' }, { name: 'Black', hue: 360, full: '#1b1e20' }, { name: 'Steel', hue: 361, full: '#6d7a83' }, { name: 'Sand', hue: 362, full: '#cdb98f' }, { name: 'White', hue: 363, full: '#f3f1ea' },
];
/** The four without a hue as lines, on a light ground and on a dark one. */
const GREYS: Record<number, [string, string]> = { 360: ['#24282b', '#dde0e1'], 361: ['#55626b', '#aeb9c0'], 362: ['#6f5f38', '#d9c9a3'], 363: ['#6a6f72', '#f2f0e8'] };

/** `cap`: the height of a capital, `pair`: the width of two of them, both for letters of size 1. `s`: the size at which a name is about as long as in the plain one. */
export interface Face { name: string; font: string; weight: number; style: 'normal' | 'italic'; cap: number; pair: number; s: number }
const face = (name: string, font: string, cap: number, pair: number, s: number, weight = 400, style: Face['style'] = 'normal'): Face => ({ name, font, weight, style, cap, pair, s });
export const FACES = {
  plain: face('Plain', 'Barlow Condensed', 0.7, 0.97, 1, 600), stencil: face('Stencil', 'Saira Stencil One', 0.69, 1.41, 0.88), italic: face('Italic', 'Barlow Condensed', 0.7, 0.96, 1.02, 700, 'italic'), heavy: face('Heavy', 'Archivo Black', 0.69, 1.62, 0.78), square: face('Square', 'Russo One', 0.7, 1.47, 0.84), wide: face('Wide', 'Krona One', 0.77, 1.92, 0.68),
  fine: face('Fine', 'Michroma', 0.75, 2.2, 0.7), slab: face('Slab', 'Besley', 0.75, 1.85, 0.76, 800), roman: face('Roman', 'Cinzel', 0.7, 1.55, 0.78, 700), script: face('Script', 'Yellowtail', 0.73, 1.39, 1.16),
};
export type FaceKey = keyof typeof FACES;

/** How the name and the logo come onto a motor. Not said: on a plate where the case is bare, and straight onto the paint where there is some. */
export const WEARS = { paint: 'Painted on', plate: 'On a plate', band: 'On a band', none: 'Not at all' };
export type WearKey = keyof typeof WEARS;

/** `art`: a symbol in place of the letters; `two`: the second colour, white if it is not said; `face`: the lettering of the name, plain on paper and a stencil on a motor if it is not said; `caps`: the name in capitals. */
export interface Mark { text: string; shape: ShapeKey; hue: number; art?: ArtKey; fill?: FillKey; two?: number; face?: FaceKey; caps?: true; wear?: WearKey }
const oneOf = <K extends string>(list: Record<K, unknown>, v: unknown): K | undefined => (typeof v === 'string' && Object.hasOwn(list, v) ? (v as K) : undefined), colour = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? (GREYS[v] ? v : ((Math.round(v) % 360) + 360) % 360) : undefined);
/** A logo out of anything: what is wrong in it is replaced or left out. The order of its parts is always the same, so two that are alike are the same text. */
export function readMark(v: unknown): Mark {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, m: Mark = { text: cleanLetters(o.text) || 'RM', shape: oneOf(SHAPES, o.shape) ?? 'plate', hue: colour(o.hue) ?? 205 }, art = oneOf(ARTS, o.art), fill = oneOf(FILLS, o.fill), two = colour(o.two), lettering = oneOf(FACES, o.face), wear = oneOf(WEARS, o.wear);
  if (art) m.art = art; if (fill && fill !== 'line') m.fill = fill; if (two !== undefined) m.two = two; if (lettering) m.face = lettering; if (o.caps === true) m.caps = true; if (wear) m.wear = wear; return m;
}
export const sameMark = (a: Mark, b: Mark) => JSON.stringify(readMark(a)) === JSON.stringify(readMark(b));

// ---- colours ----

/** The grounds of the page: a sheet of paper, and its panels. */
export const PAPER = '#ebe9e1', PANEL = '#26282b', WHITE = '#f3f1ea', BLACK = '#1b1e20';
const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lums = new Map<string, number>();
/** How light a colour like #1b1e20 is, 0 to 1. */
export function lum(hex: string): number { let l = lums.get(hex); if (l === undefined) { const n = parseInt(hex.slice(1), 16); l = 0.2126 * channel((n >> 16) / 255) + 0.7152 * channel(((n >> 8) & 255) / 255) + 0.0722 * channel((n & 255) / 255); lums.set(hex, l); } return l; }
/** The contrast of two colours, from 1 (alike) to 21. */
export const contrast = (a: string, b: string) => { const p = lum(a), q = lum(b); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); };
const toHex = (h: number, s: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const blend = (a: string, b: string, t: number) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return `#${[16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t).toString(16).padStart(2, '0')).join('')}`; };
/** A colour as paint. */
export const paintOf = (hue: number) => INKS.find((i) => i.hue === hue)?.full ?? toHex(hue, 0.55, 0.36);
/** A colour as a line or a letter, which has to be seen on the ground. */
export const inkOf = (hue: number, dark: boolean) => (GREYS[hue] ? GREYS[hue][dark ? 1 : 0] : `hsl(${hue} ${dark ? '38% 76%' : '45% 30%'})`);
const inkHex = (hue: number, dark: boolean) => (GREYS[hue] ? GREYS[hue][dark ? 1 : 0] : toHex(hue, dark ? 0.38 : 0.45, dark ? 0.76 : 0.3));
/** The same, but white or black on a ground that is neither light nor dark, such as orange paint, where neither of the two lines would be seen. */
const lineOn = (hue: number, ground: string) => { const dark = lum(ground) < 0.18; return contrast(inkHex(hue, dark), ground) >= 2.8 ? inkOf(hue, dark) : onTop(ground, LETTERS); };
/** A colour as it is, or only as much darker (on a dark ground lighter) as it takes to be seen. */
const seenOn = (hex: string, ground: string, least: number) => { const to = lum(ground) < 0.18 ? WHITE : BLACK; for (let t = 0; t < 1; t += 0.06) { const c = blend(hex, to, t); if (contrast(c, ground) >= least) return c; } return to; };
/** White or black, whichever is seen on this colour. White wins where its contrast is `least` or more: that is enough for a symbol, and letters need more. */
export const onTop = (hex: string, least = 2.6) => (contrast(WHITE, hex) >= least ? WHITE : BLACK), LETTERS = 3.2;

// ---- the drawing ----

/** One thing to draw: a path or letters. Each point p of a path goes to p · k + (x, y). Letters stand with their middle at x, and their foot at y. `wide`: the width of the line; `clip`: draw only inside this path; `m`: all of it, with its clip, is moved by this; `round`: the ends of the line. */
export interface Layer { d?: string; text?: string; size?: number; x: number; y: number; k: number; fill?: string; line?: string; wide?: number; clip?: string; m?: Move; round?: true }
/** A point (x, y) goes to (a·x + c·y + e, b·x + d·y + f). */
export type Move = [a: number, b: number, c: number, d: number, e: number, f: number];
const INNER = 0.8;
export function layersOf(m: Mark, ground = PAPER): Layer[] {
  const f: Frame = SHAPES[m.shape], x = f.x ?? 18, A = paintOf(m.hue), B = paintOf(m.two ?? 363), fill = m.fill ?? 'line', { area, swap } = FILLS[fill] as { area?: string; swap?: boolean }, apart = contrast(A, B) >= 2.4, out: Layer[] = [], F = FACES[m.face ?? 'plain'];
  const lined = m.shape === 'bare' ? { edge: 3.4, ring: 1.3, line: 1.5 }[fill as string] ?? 0 : 0, a = f.a - lined, size = m.art ? 0 : Math.min(16, 20 / F.pair) * f.k * (Array.from(m.text).length > 1 || (!m.fill && !m.face && m.two === undefined) ? 1 : 1.25), foot = f.y + (F.cap * size) / 2; // one letter may be larger than two, but not in a logo from before there was a choice. Without a frame the outline goes round the symbol itself, and has to fit into the box with it
  const mid = (o: Partial<Layer>): Layer => (m.art ? { d: ARTS[m.art].d, x: x - a / 2, y: f.y - a / 2, k: a / 256, ...o } : { text: m.text, size, x, y: fill === 'base' && m.shape !== 'bare' ? Math.min(foot, BASE - 0.5) : foot, k: 1, ...o }); // letters stand on the base, not in it
  if (m.shape === 'bare') { // no frame: the finish is on the symbol itself
    const one = seenOn(A, ground, 2.8), two = m.two === undefined ? (contrast(blend(A, WHITE, 0.5), ground) >= 1.4 ? blend(A, WHITE, 0.5) : blend(A, BLACK, 0.45)) : seenOn(B, ground, 1.5);
    if (fill === 'line') return [mid({ ...(m.two === undefined ? {} : { fill: two }), line: one, wide: lined })]; if (fill === 'stripes') return [mid({ fill: one, clip: 'M-1-1h38v18H-1zM-1 18.200h38v3.200H-1zM-1 22.800h38v2.600H-1zM-1 27h38v2H-1zM-1 30.800h38v1.400H-1zM-1 34.200h38v3H-1z' })];
    if (fill === 'ring' || fill === 'edge') return [mid({ fill: two, line: two, wide: lined }), mid({ fill: one })]; return area ? [mid({ fill: one }), mid({ fill: two, clip: area })] : [mid({ fill: one })];
  }
  const line = (o: Partial<Layer>): Layer => ({ d: f.d, x: 0, y: 0, k: 1, ...o }), inner = (o: Partial<Layer>) => line({ x: x * (1 - INNER), y: f.y * (1 - INNER), k: INNER, ...o });
  if (fill === 'line') return [line({ line: lineOn(m.hue, ground), wide: 2 }), mid({ fill: lineOn(m.two ?? m.hue, ground) })];
  out.push(line({ fill: A })); if (area) out.push({ d: area, x: 0, y: 0, k: 1, fill: B, clip: f.d }); const lost = contrast(A, ground) < 1.4; if (lost || (area && contrast(B, ground) < 1.4)) out.push(line({ line: lost ? lineOn(m.hue, ground) : A, wide: 1.6 })); // a frame that has the colour of the ground gets an edge
  if (fill === 'edge') { out.push(inner({ fill: B }), mid({ fill: apart ? A : onTop(B) })); return out; }
  const top = apart ? B : onTop(A); if (fill === 'ring') out.push(inner({ line: top, wide: 1.2 })); if (area && !swap) out.push(mid({ fill: A, line: A, wide: 3.2 })); // a gap round it, so that it stands clear of the pattern
  out.push(mid({ fill: top })); if (area && swap) out.push(mid({ fill: apart ? A : onTop(B), clip: area })); return out;
}

// ---- suggestions ----

/** Words of a name, and the symbols that go with them. Those of the trade (`true`) stand in many names, so they come after the others. */
const HINTS: [RegExp, ArtKey[], true?][] = [
  [/fire|flam|blaz|burn|ember|ph(oe|e)nix|inferno|heat|furnace|kiln|scorch/i, ['flame', 'fire', 'burn']], [/star|stell|astr|nova|cosm|galax/i, ['star', 'north', 'comet', 'port']], [/comet|meteor|shoot/i, ['comet']], [/planet|orbit|saturn|space|luna|moon|mars|jupiter/i, ['planet', 'rocket', 'liftoff']], [/atom|nucle|quant|proton|electron/i, ['atom']], [/sun|sol\b|solar|dawn|morning|helio/i, ['sunrise', 'sun']], [/bolt|volt|electr|thunder|lightning|storm|zap/i, ['lightning', 'flange']],
  [/bird|hawk|falcon|eagle|swift|kestrel|raven|swallow|wing|robin|osprey|merlin|lark/i, ['swift', 'bird', 'feather']], [/duck|goose|mallard|quack/i, ['duck']], [/mount|peak|fell|alp|crag|ridge|summit|hill|ben\b|everest|rigg/i, ['mountains']], [/wood|forest|pine|holt|oak|tree|timber|grove|dale/i, ['pine', 'acorn', 'leaf']], [/leaf|green|garden|moss/i, ['leaf', 'clover']], [/sea|wave|marin|naut|navy|harbo|port\b|ocean|coast|ship/i, ['anchor', 'lighthouse', 'compass']], [/lion|king|royal|crown|queen|regal/i, ['crown', 'tower']],
  [/horse|stallion|mustang|colt|pony/i, ['horse']], [/bull|\bcow|\box\b|taur|bison/i, ['bull']], [/\bcat|tiger|panther|lynx|puma|jaguar/i, ['cat']], [/rabbit|hare|bunny/i, ['hare']], [/fish|trout|salmon|pike|shark/i, ['fish']], [/gear|cog|machin|mechan|engineer|works|tool|industr/i, ['gear', 'works', 'wrench', 'dividers'], true], [/nozzle|throat|laval/i, ['nozzle', 'shock']], [/thrust|impulse|propuls/i, ['shock', 'curve', 'nozzle', 'bars'], true], [/motor|engine/i, ['motor', 'port', 'slots', 'flange'], true],
  [/rocket|missile|launch|boost/i, ['rocket', 'liftoff', 'delta'], true], [/wind|gale|breez|zephyr/i, ['wind']], [/castle|tower|fort|keep|burgh/i, ['tower']], [/kettle|tea\b|teapot|brew/i, ['kettle', 'tea']], [/robot|cyber|auto/i, ['robot']], [/chil+i|pepper|spic|hot\b/i, ['chilli']], [/carrot/i, ['carrot']], [/arrow|dart|spear|lance/i, ['delta', 'dart']], [/knight|sword|blade|sabre/i, ['sword', 'crown']], [/bell|chime/i, ['bell']], [/key|lock/i, ['key']], [/wind(ing|er)|fibre|filament|weav/i, ['winding']],
];
/** Letterings that suit a name: a family firm, and one that would like to be large. */
const FAMILY = /&|\bsons\b|daughters|sisters|brothers|\bbros|company|\bco\b|works|est\b/i, OLD: FaceKey[] = ['slab', 'roman', 'script', 'stencil'], NEW: FaceKey[] = ['heavy', 'square', 'wide', 'italic', 'stencil', 'fine', 'plain'];
/** Frame, finish, first and second colour that look well together. */
const LOOKS: [ShapeKey, FillKey][] = [['disc', 'solid'], ['shield', 'halves'], ['bolt', 'solid'], ['bare', 'solid'], ['round', 'slant'], ['disc', 'ring'], ['crest', 'edge'], ['speed', 'solid'], ['plate', 'solid'], ['shield', 'chevron'], ['hex', 'ring'], ['disc', 'stripes'], ['seal', 'solid'], ['bare', 'slant'], ['nose', 'solid'], ['octagon', 'edge'], ['arch', 'base'], ['flag', 'solid'], ['round', 'solid'], ['disc', 'edge'], ['shield', 'sash'], ['bare', 'stripes'], ['gear', 'solid'], ['home', 'ring'], ['plate', 'quarters'], ['disc', 'halves'], ['diamond', 'edge'], ['crest', 'solid'], ['bolt', 'line'], ['disc', 'base']];
const PAIRS: [number, number?][] = [[228], [4], [360, 30], [160, 44], [205], [22, 362], [175], [360, 50], [315], [30, 360], [140, 362], [228, 4], [14, 362], [361, 4], [270], [196, 228], [50, 360], [205, 50], [82, 362], [4, 228], [360], [160, 30], [340, 360], [228, 196]];
const LONE: ArtKey[] = ['port', 'rocket', 'swift', 'shock', 'gear', 'nozzle', 'delta', 'liftoff', 'flange', 'planet', 'burn', 'north', 'mountains', 'motor', 'slots', 'compass', 'curve', 'winding', 'bird', 'anchor', 'bars', 'lightning', 'comet', 'chevrons', 'propeller', 'tower', 'flame', 'pine'];
/** Symbols that stay clear where two colours meet in the middle of them. */
const CLEAR = new Set<ArtKey>(['delta', 'star', 'north', 'pine', 'flame', 'fire', 'drop', 'crown', 'bell', 'chevrons', 'gear', 'nut', 'acorn', 'leaf', 'sun', 'planet', 'lightning', 'clover', 'flower', 'swift']);
/** If a frame and its finish suit letters (no symbol) or a symbol. Thin strokes are lost in stripes, and a flame in a diamond with a border is a sign for dangerous goods. */
const suits = ([shape, fill]: [ShapeKey, FillKey], art?: ArtKey) => (art ? !((fill === 'halves' || fill === 'quarters') && !CLEAR.has(art)) && !(shape === 'diamond' && (art === 'flame' || art === 'fire')) : fill !== 'quarters' && !(shape === 'bare' && fill === 'stripes'));
/** Colours in which a symbol comes close to the sign of somebody real. They are not suggested; who wants them can still choose them. */
const TAKEN: Partial<Record<ArtKey, number[]>> = { compass: [228, 205, 196, 4], north: [228, 205, 196], star: [228, 205, 4], port: [228, 205], bird: [205, 196], burn: [22, 30], propeller: [50, 205], horse: [50, 4], bull: [4] };
/** Words that say which colour a company would have. */
const TINTS: [RegExp, number][] = [[/\bred\b|scarlet|crimson|ruby/i, 4], [/brick/i, 14], [/copper|bronze|rust/i, 22], [/orange|amber|saffron/i, 30], [/gold|yellow|brass/i, 50], [/green|emerald/i, 140], [/teal|turquoise/i, 175], [/navy|midnight/i, 228], [/blue|azure|cobalt|sapphire/i, 205], [/violet|purple/i, 270], [/plum\b/i, 315], [/pink|rose/i, 340], [/black|raven|coal|ebony|onyx/i, 360], [/silver|steel|gr[ea]y|iron/i, 361], [/\bsand/i, 362]];
/** `n` different logos for a name. `dice`: 0 to 1. Each third one has the letters of the name, the first symbols go with its words, and every second one has the colour that it names. */
export function ideasFor(name: string, n: number, dice: () => number): Mark[] {
  const mix = <T>(a: readonly T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(dice() * (i + 1))); [b[i], b[j]] = [b[j], b[i]]; } return b; }, fits = HINTS.filter(([r]) => r.test(name)), hint = [...new Set([false, true].flatMap((trade) => mix(fits.filter((q) => !!q[2] === trade).flatMap((q) => q[1]))))];
  const next = <T>(left: T[], all: readonly T[], ok: (q: T) => boolean): T => { if (!left.some(ok)) left.push(...mix(all)); return left.splice(Math.max(0, left.findIndex(ok)), 1)[0]; }, tint = TINTS.find(([r]) => r.test(name))?.[1], tints = tint === undefined ? [] : [...PAIRS.filter((p) => p[0] === tint), [tint], [tint, tint === 362 ? 360 : 362]] as [number, number?][];
  const looks = mix(LOOKS), pairs = mix(PAIRS), faces = mix(FAMILY.test(name) ? [...OLD, ...OLD, ...NEW] : [...NEW, ...NEW, ...OLD]), arts = [...hint.slice(0, Math.ceil(n / 2)), ...mix(LONE.filter((a) => !hint.includes(a)))], text = lettersOf(name), from = Math.floor(dice() * 3); let a = 0;
  return Array.from({ length: n }, (_, i) => {
    const art = (i + from) % 3 === 2 ? undefined : arts[a++ % arts.length], [shape, fill] = next(looks, LOOKS, (q) => suits(q, art)), own = i % 2 ? undefined : tints[(i / 2) % tints.length], fine = ([h]: [number, number?]) => !(art && TAKEN[art]?.includes(h)), [hue, two] = own && fine(own) ? own : next(pairs, PAIRS, fine), face = faces[i % faces.length];
    return readMark({ text, shape, hue, art, fill, two, face, caps: dice() < 0.4 && face !== 'script' });
  });
}
