// The logo of a company as data, and what is drawn for it. The page draws the layers as SVG and on a canvas (src/game/logo.ts), so a sheet of paper, the side of a motor and
// the signs of the range all show the same thing. The service for the weekly table keeps a logo with the same readMark. Pure: no page and no store.
//
//   Mark                      letters or a symbol in a frame, a finish, two colours and a lettering. What is missing is as it was before there was a choice: letters in an outline
//                             beside the name. What came later (from `lay` on) is left out by a page or a service that does not know it, and what stands before it is then a logo of
//                             its own: so the first part always holds the nearest look that such a page can draw
//   readMark(v)               a logo out of anything
//   layersOf(mark, ground)    what to draw from back to front, in a box of 36 by 36, on a ground of this colour
//   suggestions for a name are in styles.ts

import { cleanLetters, cleanName } from './naming.ts';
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

/** Where the name stands. Not said: beside the emblem, as it always was. What is drawn for each of them is in lockup.ts. */
export const LAYS = { above: { name: 'Under the emblem' }, ring: { name: 'Round a ring' }, plate: { name: 'On a plate' }, banner: { name: 'On a ribbon' }, within: { name: 'Symbol in the name' }, word: { name: 'Name only' } };
export type LayKey = keyof typeof LAYS;
/** How two letters stand. Not said: side by side. */
export const DUOS = { lock: { name: 'Interlocked' }, join: { name: 'Joined' }, stack: { name: 'Stacked' }, step: { name: 'Large and small' }, cut: { name: 'Cut through' } };
export type DuoKey = keyof typeof DUOS;
/** What goes round the frame. `won`: it opens for the winner of a weekly fly-off (flyoff.ts): the logo maker shows it with a lock until then. A page or a service from before them leaves it out, and draws the logo without it. */
export const RIMS = { line: { name: 'Outer line' }, heavy: { name: 'Heavy outer line' }, stitch: { name: 'Stitched' }, studs: { name: 'Rivets' }, laurel: { name: 'Laurel wreath', won: true }, stars: { name: 'Ring of stars', won: true }, ribbon: { name: 'Champion’s ribbon', won: true } } satisfies Record<string, { name: string; won?: true }>;
export type RimKey = keyof typeof RIMS;
/** Is this one of those that a fly-off opens? */
export const wonRim = (k: RimKey | undefined): boolean => !!k && (RIMS[k] as { won?: true }).won === true;
/** What stands under the name. */
export const TRIMS = { rule: { name: 'Line' }, twin: { name: 'Two lines' }, stripes: { name: 'Stripes' }, hazard: { name: 'Hazard stripe' }, chevrons: { name: 'Chevrons' }, ends: { name: 'Line with a gap' } };
export type TrimKey = keyof typeof TRIMS;
/** The colour of the name. Not said: black or white, whichever is seen. */
export const NAMES = { one: { name: 'First colour' }, two: { name: 'Second colour' }, both: { name: 'Both: the first word, and the rest' } };
export type NameInk = keyof typeof NAMES;
export const THICKS = { fine: { name: 'Fine' }, bold: { name: 'Bold' } };
export type ThickKey = keyof typeof THICKS;
/** What a line of its own under the name may have at most, and the limits of a symbol that is moved: its size in per cent, its turn in degrees, and its way from the middle in 36ths of the frame. */
export const TAG = 24, SIZE = { least: 50, most: 150, step: 10 }, TURN = { most: 180, step: 15 }, WAY = 8;

/** `art`: a symbol in place of the letters; `two`: the second colour, white if it is not said; `face`: the lettering of the name, plain on paper and a stencil on a motor if it is not said; `caps`: the name in capitals.
 *  From `lay` on it is what came later. `hex`, `hex2`: colours of the player's own, #rrggbb, with the nearest of the list in `hue` and `two`; `art2`: a small second symbol over the first, or under it (`low`); `tag`: a short line of their own; `size`, `turn`, `flip`, `dx`, `dy`: how the symbol or the letters stand in the frame. */
export interface Mark {
  text: string; shape: ShapeKey; hue: number; art?: ArtKey; fill?: FillKey; two?: number; face?: FaceKey; caps?: true; wear?: WearKey;
  lay?: LayKey; duo?: DuoKey; rim?: RimKey; trim?: TrimKey; ink?: NameInk; thick?: ThickKey; hex?: string; hex2?: string; art2?: ArtKey; low?: true; tag?: string; size?: number; turn?: number; flip?: true; dx?: number; dy?: number;
}
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v);
const oneOf = <K extends string>(list: Record<K, unknown>, v: unknown): K | undefined => (typeof v === 'string' && Object.hasOwn(list, v) ? (v as K) : undefined), colour = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? (GREYS[v] ? v : ((Math.round(v) % 360) + 360) % 360) : undefined);
/** A logo out of anything: what is wrong in it is replaced or left out. The order of its parts is always the same, so two that are alike are the same text. */
export function readMark(v: unknown): Mark {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, m: Mark = { text: cleanLetters(o.text) || 'RM', shape: oneOf(SHAPES, o.shape) ?? 'plate', hue: colour(o.hue) ?? 205 }, art = oneOf(ARTS, o.art), fill = oneOf(FILLS, o.fill), two = colour(o.two), lettering = oneOf(FACES, o.face), wear = oneOf(WEARS, o.wear);
  if (art) m.art = art; if (fill && fill !== 'line') m.fill = fill; if (two !== undefined) m.two = two; if (lettering) m.face = lettering; if (o.caps === true) m.caps = true; if (wear) m.wear = wear;
  const lay = oneOf(LAYS, o.lay), duo = oneOf(DUOS, o.duo), rim = oneOf(RIMS, o.rim), trim = oneOf(TRIMS, o.trim), ink = oneOf(NAMES, o.ink), thick = oneOf(THICKS, o.thick), art2 = oneOf(ARTS, o.art2), tag = cleanName(o.tag, TAG), num = (v: unknown, least: number, most: number, step: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(least, Math.min(most, Math.round(v / step) * step)) + 0 : 0);
  if (lay) m.lay = lay; if (duo) m.duo = duo; if (rim) m.rim = rim; if (trim) m.trim = trim; if (ink) m.ink = ink; if (thick) m.thick = thick; if (isHex(o.hex)) m.hex = o.hex; if (two !== undefined && isHex(o.hex2)) m.hex2 = o.hex2; if (art2) { m.art2 = art2; if (o.low === true) m.low = true; } if (tag) m.tag = tag;
  const size = num(o.size, SIZE.least, SIZE.most, SIZE.step), turn = num(o.turn, -TURN.most, TURN.most, TURN.step), dx = num(o.dx, -WAY, WAY, 1), dy = num(o.dy, -WAY, WAY, 1); if (size && size !== 100) m.size = size; if (turn && turn !== -180) m.turn = turn; else if (turn) m.turn = 180; if (o.flip === true) m.flip = true; if (dx) m.dx = dx; if (dy) m.dy = dy; return m;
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
export const blend = (a: string, b: string, t: number) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16); return `#${[16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - t) + ((q >> s) & 255) * t).toString(16).padStart(2, '0')).join('')}`; };
/** A colour as paint. */
export const paintOf = (hue: number) => INKS.find((i) => i.hue === hue)?.full ?? toHex(hue, 0.55, 0.36);
/** The two colours of a logo as paint. The second is undefined if the player has not said one. */
export const paintsOf = (m: Mark): [string, string | undefined] => [m.hex ?? paintOf(m.hue), m.two === undefined ? undefined : m.hex2 ?? paintOf(m.two)];
/** The colour of the list that is nearest to a free one. */
export const nearest = (hex: string) => { const at = (c: string) => [16, 8, 0].map((s) => (parseInt(c.slice(1), 16) >> s) & 255), p = at(hex), far = (c: string) => at(c).reduce((sum, v, i) => sum + [2, 4, 3][i] * (v - p[i]) ** 2, 0); return INKS.reduce((a, b) => (far(b.full) < far(a.full) ? b : a)).hue; };
/** A colour as a line or a letter, which has to be seen on the ground. */
export const inkOf = (hue: number, dark: boolean) => (GREYS[hue] ? GREYS[hue][dark ? 1 : 0] : `hsl(${hue} ${dark ? '38% 76%' : '45% 30%'})`);
const inkHex = (hue: number, dark: boolean) => (GREYS[hue] ? GREYS[hue][dark ? 1 : 0] : toHex(hue, dark ? 0.38 : 0.45, dark ? 0.76 : 0.3));
/** The same, but white or black on a ground that is neither light nor dark, such as orange paint, where neither of the two lines would be seen. */
const lineOn = (hue: number, ground: string) => { const dark = lum(ground) < 0.18; return contrast(inkHex(hue, dark), ground) >= 2.8 ? inkOf(hue, dark) : onTop(ground, LETTERS); };
/** A colour as it is, or only as much darker (on a dark ground lighter) as it takes to be seen. */
const seenOn = (hex: string, ground: string, least: number) => { const to = lum(ground) < 0.18 ? WHITE : BLACK; for (let t = 0; t < 1; t += 0.06) { const c = blend(hex, to, t); if (contrast(c, ground) >= least) return c; } return to; };
/** The same with its strength kept: navy on a dark ground becomes a clear blue and not a grey one. Black and the greys become black or white. */
export function tintOn(hex: string, ground: string, least: number): string {
  if (contrast(hex, ground) >= least) return hex; const [r, g, b] = [16, 8, 0].map((s) => ((parseInt(hex.slice(1), 16) >> s) & 255) / 255), top = Math.max(r, g, b), low = Math.min(r, g, b), d = top - low, l = (top + low) / 2, up = lum(ground) < 0.18; if (d < 0.12) return onTop(ground, LETTERS);
  const h = 60 * (top === r ? ((g - b) / d + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4), s = Math.max(0.5, Math.min(0.85, d / (1 - Math.abs(2 * l - 1)))); for (let t = l; t > 0.04 && t < 0.96; t += up ? 0.02 : -0.02) { const c = toHex(h, s, t); if (contrast(c, ground) >= least) return c; } return onTop(ground, LETTERS);
}
/** The logo has something from after the first ones. Those keep every colour that they had. */
const later = (m: Mark) => !!(m.lay || m.duo || m.rim || m.trim || m.ink || m.thick || m.hex || m.hex2 || m.art2 || m.tag);
/** White or black, whichever is seen on this colour. White wins where its contrast is `least` or more: that is enough for a symbol, and letters need more. */
export const onTop = (hex: string, least = 2.6) => (contrast(WHITE, hex) >= least ? WHITE : BLACK), LETTERS = 3.2;

// ---- the drawing ----

/** One thing to draw: a path or letters. Each point p of a path goes to p · k + (x, y). Letters stand with their middle at x, and their foot at y. `wide`: the width of the line; `clip`: draw only inside this path; `m`: all of it, with its clip, is moved by this; `round`: the ends of the line. */
export interface Layer { d?: string; text?: string; size?: number; x: number; y: number; k: number; fill?: string; line?: string; wide?: number; clip?: string; m?: Move; round?: true; /** Moved inside its clip, which stays. */ t?: Move; /** The line is broken: how long a piece and a gap are. */ dash?: [number, number]; /** The lettering, if it is not that of the logo. */ face?: Face; /** What is taken out of it, so that the ground is seen there. */ cut?: Layer[]; /** Several things that are moved, clipped and cut as one. */ all?: Layer[] }
/** A point (x, y) goes to (a·x + c·y + e, b·x + d·y + f). */
export type Move = [a: number, b: number, c: number, d: number, e: number, f: number];
const INNER = 0.8;
/** The part of the letters that is taken away round another one, for letters of size 1; how large a frame is inside its rim; and the line weights. */
const GAP = 0.1, RIM = 0.84, wideOf = (m: Mark) => (m.thick === 'fine' ? 0.55 : m.thick === 'bold' ? 1.7 : 1);
/** Two letters that stand in another way than side by side, for letters of size `s` round the middle (x, y). `look`: how each of them is drawn. */
function pairOf(kind: DuoKey, [one, two]: string[], F: Face, s: number, x: number, y: number, look: Partial<Layer>[]): Layer[] {
  const at = (text: string, k: number, dx: number, foot: number, i: number): Layer => ({ text, size: s * k, x: x + dx * F.pair * s, y: y + foot * s, k: 1, ...look[i] }), hole = (l: Layer, gap: number, clip?: string): Layer => ({ ...l, fill: '#000', line: '#000', wide: 2 * gap * s, ...(clip ? { clip } : {}) }), c = F.cap;
  if (kind === 'cut') return [{ ...at(one + two, 1.06, 0, 0.53 * c, 0), cut: [{ d: `M${x - 20} ${y + 6.5}L${x + 20} ${y - 6.5}`, x: 0, y: 0, k: 1, line: '#000', wide: 1.5 * GAP * s }] }];
  if (kind === 'stack') return [at(one, 0.94, 0, -0.07, 0), at(two, 0.94, 0, 0.07 + 0.94 * c, 1)];
  if (kind === 'step') { const a = at(one, 1.3, -0.17, 0.6 * c, 0), b = at(two, 0.72, 0.27, 0.6 * c, 1); return [{ ...a, cut: [hole(b, 0.85 * GAP)] }, b]; }
  if (kind === 'join') { const a = at(one, 1.16, -0.21, 0.58 * c, 0), b = at(two, 1.16, 0.21, 0.58 * c, 1); return [{ ...a, cut: [hole(b, 0.6 * GAP)] }, b]; }
  const a = at(one, 1.22, -0.17, 0.61 * c - 0.17, 0), b = at(two, 1.22, 0.17, 0.61 * c + 0.17, 1); return [{ ...a, cut: [hole(b, 0.75 * GAP, `M-9-9H45V${y}H-9z`)] }, { ...b, cut: [hole(a, 0.75 * GAP, `M-9 ${y}H45V45H-9z`)] }]; // each goes over the other once
}
// ---- what a winner puts round a frame: a wreath, a ring of stars, a prize ribbon. Each is worked out once, as paths in the box of 36 ----
const n2 = (v: number) => +v.toFixed(2), ray = (cx: number, cy: number, r: number, a: number) => `${n2(cx + r * Math.sin(a))} ${n2(cy - r * Math.cos(a))}`; // an angle is counted from straight up, clockwise
/** Two branches of laurel, from the foot up both sides and open at the top: seven pairs of leaves on each, and the two stems. */
const LAUREL = (() => {
  const R = 14.3, leaves: string[] = [], leaf = (x: number, y: number, a: number, L: number, w: number) => { const c = Math.sin(a), s = -Math.cos(a), at = (u: number, v: number) => `${n2(x + u * c - v * s)} ${n2(y + u * s + v * c)}`; return `M${at(0, 0)}Q${at(0.45 * L, w)} ${at(L, 0)}Q${at(0.45 * L, -w)} ${at(0, 0)}z`; };
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) { const a = Math.PI - side * (0.2 + 0.37 * i), x = 18 + R * Math.sin(a), y = 18 - R * Math.cos(a), up = a - side * Math.PI / 2, L = 5 - 0.2 * i; leaves.push(leaf(x, y, up - side * 0.62, L, 1.2), leaf(x, y, up + side * 0.5, 0.84 * L, 1.05)); } // one leaf leans out and one in, and they get smaller towards the tips
  const end = Math.PI - 0.2 - 0.37 * 6.6; return { leaves: leaves.join(''), stems: `M${ray(18, 18, R, Math.PI - 0.06)}A${R} ${R} 0 0 1 ${ray(18, 18, R, 2 * Math.PI - end)}M${ray(18, 18, R, Math.PI + 0.06)}A${R} ${R} 0 0 0 ${ray(18, 18, R, end)}`, tie: `M16.600 ${n2(18 + R - 0.8)}H19.400V${n2(18 + R + 1.4)}H16.600z` };
})();
const starAt = (cx: number, cy: number, r: number) => Array.from({ length: 10 }, (_, i) => `${i ? 'L' : 'M'}${ray(cx, cy, i % 2 ? 0.42 * r : r, (i * Math.PI) / 5)}`).join('') + 'z';
/** Twelve stars on a ring. */
const STARS = Array.from({ length: 12 }, (_, i) => starAt(18 + 15.4 * Math.sin((i * Math.PI) / 6), 18 - 15.4 * Math.cos((i * Math.PI) / 6), 2.05)).join('');
/** A prize ribbon: a pleated rosette, with two tails that hang from it. The frame stands on its inner disc. */
const ROSETTE = (() => {
  const cx = 18, cy = 15.2, R = 12.4, n = 18, bump = (R * Math.PI) / n; let edge = `M${ray(cx, cy, R, 0)}`; for (let i = 1; i <= n; i++) edge += `A${n2(bump)} ${n2(bump)} 0 0 1 ${ray(cx, cy, R, (2 * Math.PI * i) / n)}`;
  const pleats = Array.from({ length: n }, (_, i) => `M${ray(cx, cy, 9.6, (2 * Math.PI * i) / n)}L${ray(cx, cy, R, (2 * Math.PI * i) / n)}`).join('');
  return { cx, cy, edge: `${edge}z`, pleats, inner: 9.6, tails: 'M11.400 23L17.600 25.600L13.800 35.800L11.400 32.800L7.600 34.400zM24.600 23L18.400 25.600L22.200 35.800L24.600 32.800L28.400 34.400z', bars: 'M12.700 27.400L9.600 33.600M23.300 27.400L26.400 33.600' };
})();
/** The logo inside one of them: the frame smaller, and what goes round it. `A`, `B`: its two colours as paint. */
function wonLayers(m: Mark, ground: string): Layer[] {
  const [A, two] = paintsOf(m), B = two ?? WHITE, seen = (c: string) => contrast(c, ground) >= 2.2, round = two !== undefined && seen(B) ? B : tintOn(A, ground, 2.8), at = { x: 0, y: 0, k: 1 }, inside = (k: number, cx: number, cy: number, on: string): Layer => ({ all: layersOf({ ...m, rim: undefined }, on), ...at, m: [k, 0, 0, k, cx - 18 * k, cy - 18 * k] });
  if (m.rim === 'laurel') return [{ d: LAUREL.stems, ...at, line: round, wide: 0.7, round: true }, { d: LAUREL.leaves, ...at, fill: round }, { d: LAUREL.tie, ...at, fill: round }, inside(0.62, 18, 17.4, ground)];
  if (m.rim === 'stars') return [{ d: STARS, ...at, fill: round }, inside(0.68, 18, 18, ground)];
  const cloth = seen(A) ? A : tintOn(A, ground, 2.8), disc = contrast(B, cloth) >= 1.6 ? B : onTop(cloth), r = ROSETTE.inner, fold = blend(cloth, lum(cloth) < 0.18 ? WHITE : BLACK, 0.28); // the ribbon in the first colour, its middle in the second, and the frame on that
  return [{ d: ROSETTE.tails, ...at, fill: cloth }, { d: ROSETTE.bars, ...at, line: disc, wide: 1.1 }, { d: ROSETTE.edge, ...at, fill: cloth }, { d: ROSETTE.pleats, ...at, line: fold, wide: 0.45 }, { d: `M${n2(ROSETTE.cx - r)} ${ROSETTE.cy}A${r} ${r} 0 1 0 ${n2(ROSETTE.cx + r)} ${ROSETTE.cy}A${r} ${r} 0 1 0 ${n2(ROSETTE.cx - r)} ${ROSETTE.cy}z`, ...at, fill: disc }, inside(0.47, ROSETTE.cx, ROSETTE.cy, disc)];
}
export function layersOf(m: Mark, ground = PAPER): Layer[] {
  if (wonRim(m.rim)) return wonLayers(m, ground); // these go round a symbol without a frame too
  if (m.rim && m.shape !== 'bare') { // the frame gets smaller, and something goes round it
    const all = layersOf({ ...m, rim: undefined }, ground), d = SHAPES[m.shape].d, A = paintsOf(m)[0], line = tintOn(A, ground, 2.8), solid = (m.fill ?? 'line') !== 'line', off = 18 * (1 - RIM), B = paintsOf(m)[1] ?? WHITE, band: Layer = { d, x: 0, y: 0, k: 1 };
    const round: Layer[] = m.rim === 'line' ? [{ ...band, line, wide: 1.2 * wideOf(m) }] : m.rim === 'heavy' ? [{ ...band, line, wide: 2.4 * wideOf(m) }] : [{ ...band, ...(solid ? { fill: A } : {}), line, wide: 1 }, { ...band, x: 1.35, y: 1.35, k: 0.925, line: solid ? (contrast(A, B) >= 2 ? B : onTop(A)) : line, ...(m.rim === 'stitch' ? { wide: 0.9, dash: [2.1, 1.5] } : { wide: 1.35, dash: [0, 3.5], round: true }) }]; // a wide border, with its thread or its rivets on it
    const edge: Layer[] = solid && m.rim !== 'line' && m.rim !== 'heavy' ? [{ d, x: off, y: off, k: RIM, line: contrast(A, B) >= 2 ? B : onTop(A), wide: 1 }] : []; return [...round, { all, x: 0, y: 0, k: 1, m: [RIM, 0, 0, RIM, off, off] }, ...edge];
  }
  const sees = later(m) ? tintOn : seenOn, f: Frame = SHAPES[m.shape], x = f.x ?? 18, A = paintsOf(m)[0], B = paintsOf(m)[1] ?? WHITE, inkA = () => (later(m) ? tintOn(A, ground, 2.8) : lineOn(m.hue, ground)), fill = m.fill ?? 'line', { area, swap } = FILLS[fill] as { area?: string; swap?: boolean }, apart = contrast(A, B) >= 2.4, out: Layer[] = [], F = FACES[m.face ?? 'plain'];
  const lined = m.shape === 'bare' ? ({ edge: 3.4, ring: 1.3, line: 1.5 }[fill as string] ?? 0) * wideOf(m) : 0, a = f.a - lined, size = m.art ? 0 : Math.min(16, 20 / F.pair) * f.k * (Array.from(m.text).length > 1 || (!m.fill && !m.face && m.two === undefined) ? 1 : 1.25), foot = f.y + (F.cap * size) / 2; // one letter may be larger than two, but not in a logo from before there was a choice. Without a frame the outline goes round the symbol itself, and has to fit into the box with it
  const letters = Array.from(m.text), part = m.art2 ? 0.74 : 1, up = m.low ? 1 : -1, k = (part * (m.size ?? 100)) / 100, c = Math.cos(((m.turn ?? 0) * Math.PI) / 180) * k, s = Math.sin(((m.turn ?? 0) * Math.PI) / 180) * k, w = m.flip && m.art ? -1 : 1, px = x + (m.dx ?? 0), py = f.y + (m.dy ?? 0) - (m.art2 ? up * 0.14 * a : 0), t: Move = [w * c, w * s, -s, c, px - w * c * x + s * f.y, py - w * s * x - c * f.y], still = k === 1 && !m.turn && !m.flip && !m.dx && !m.dy;
  /** What stands in the frame, drawn like this. `other`: how the second letter and the second symbol are drawn, if not like the first. */
  const mid = (o: Partial<Layer>, other = o): Layer[] => {
    const all: Layer[] = m.art ? [{ d: ARTS[m.art].d, x: x - a / 2, y: f.y - a / 2, k: a / 256, ...o }] : m.duo && letters.length === 2 ? pairOf(m.duo, letters, F, size, x, f.y, [o, other]) : [{ text: m.text, size, x, y: fill === 'base' && m.shape !== 'bare' ? Math.min(foot, BASE - 0.5) : foot, k: 1, ...o }]; // letters stand on the base, not in it
    return [...(still ? all : all.map((l): Layer => ({ ...l, t }))), ...(m.art2 ? [{ d: ARTS[m.art2].d, x: x - 0.17 * a, y: f.y + up * 0.36 * a - 0.17 * a, k: (0.34 * a) / 256, ...other }] : [])];
  };
  if (m.shape === 'bare') { // no frame: the finish is on the symbol itself
    const one = sees(A, ground, 2.8), two = m.two === undefined ? (contrast(blend(A, WHITE, 0.5), ground) >= 1.4 ? blend(A, WHITE, 0.5) : blend(A, BLACK, 0.45)) : sees(B, ground, later(m) ? 2.2 : 1.5);
    if (fill === 'line') return mid({ ...(m.two === undefined ? {} : { fill: two }), line: one, wide: lined }); if (fill === 'stripes') return mid({ fill: one, clip: 'M-1-1h38v18H-1zM-1 18.200h38v3.200H-1zM-1 22.800h38v2.600H-1zM-1 27h38v2H-1zM-1 30.800h38v1.400H-1zM-1 34.200h38v3H-1z' });
    if (fill === 'ring' || fill === 'edge') return [...mid({ fill: two, line: two, wide: lined }), ...mid({ fill: one })]; return area ? [...mid({ fill: one }), ...mid({ fill: two, clip: area })] : mid({ fill: one }, m.two === undefined ? undefined : { fill: two });
  }
  const line = (o: Partial<Layer>): Layer => ({ d: f.d, x: 0, y: 0, k: 1, ...o }), inner = (o: Partial<Layer>) => line({ x: x * (1 - INNER), y: f.y * (1 - INNER), k: INNER, ...o });
  if (fill === 'line') return [line({ line: inkA(), wide: 2 * wideOf(m) }), ...mid({ fill: m.two === undefined ? inkA() : later(m) ? tintOn(B, ground, 2.8) : lineOn(m.two, ground) })];
  out.push(line({ fill: A })); if (area) out.push({ d: area, x: 0, y: 0, k: 1, fill: B, clip: f.d }); const lost = contrast(A, ground) < 1.4; if (lost || (area && contrast(B, ground) < 1.4)) out.push(line({ line: lost ? inkA() : A, wide: 1.6 })); // a frame that has the colour of the ground gets an edge
  if (fill === 'edge') { out.push(inner({ fill: B }), ...mid({ fill: apart ? A : onTop(B) })); return out; }
  const top = apart ? B : onTop(A); if (fill === 'ring') out.push(inner({ line: top, wide: 1.2 * wideOf(m) })); if (area && !swap) out.push(...mid({ fill: A, line: A, wide: 3.2 })); // a gap round it, so that it stands clear of the pattern
  out.push(...mid({ fill: top })); if (area && swap) out.push(...mid({ fill: apart ? A : onTop(B), clip: area })); return out;
}
