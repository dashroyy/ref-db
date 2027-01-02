// The paint of the test rocket in the weekly fly-off: what a player can choose, its short code for the wire and the store, and what is open to them. Paint is for the eyes alone: nothing that plays, no flight, no score and no price, may read it.
// It is drawn by src/game/rocketcoat.ts, and chosen in src/game/paintshop.ts. Pure: no page and no store.
//
//   PATTERNS, FINISHES, SHADES   what there is to choose from. `merit`: it opens by something the player has done (awards.ts says by what)
//   ownPaint(mark)               the paint that is made from the logo: every rocket begins with it
//   paintCode(p), readPaint(x, mark)   the code, at most 48 characters of [0-9a-z.-], and back; anything that cannot be read is the paint made from the logo
//   openPaint(opened)            what may be worn: everything without `merit`, and what the achievements have opened
//   wearable(p, open)            the same paint with whatever is still locked taken off
//   colourOf, letteringOn        the real colours of a paint, and what the logo and the name stand on, so that they are read on every paint
import { BLACK, blend, contrast, paintsOf, type Mark } from './mark.ts';

/** A colour is #rrggbb, or 'body': the same as the body, and bare metal where the body is bare metal. */
export type Shade = string;
export interface Paint { nose: Shade; body: Shade; fins: Shade; /** The colour of the pattern. */ second: Shade; pattern: PatternKey; finish: FinishKey; /** How large the logo is, and where it stands: near the nose with the name under it, or in the middle with the name over it. */ logo: 'normal' | 'large'; at: 'high' | 'middle'; /** The name runs up the body, or stands upright on a band round it. */ name: 'up' | 'band' }
/** `c`: its letter in the code: never used again for another one. `merit`: locked until it is earned. */
interface Look { name: string; c: string; merit?: true }
export const PATTERNS = {
  plain: { name: 'Plain', c: 'a' }, bands: { name: 'Bands', c: 'b' }, roll: { name: 'Roll pattern', c: 'c' }, stripes: { name: 'Stripes', c: 'd' }, halves: { name: 'Two halves', c: 'e' },
  pins: { name: 'Pinstripes', c: 'f', merit: true }, chequers: { name: 'Chequers', c: 'g', merit: true }, spiral: { name: 'Spiral', c: 'h', merit: true }, sunburst: { name: 'Sunburst', c: 'i', merit: true }, flames: { name: 'Flames', c: 'j', merit: true }, dazzle: { name: 'Dazzle', c: 'k', merit: true },
} satisfies Record<string, Look>;
export type PatternKey = keyof typeof PATTERNS;
/** `metal`: the body is bare metal and not paint, and this is about how it looks to the eye: for the small pictures, and for what can be read on it. */
export const FINISHES = {
  gloss: { name: 'Gloss', c: 'a' }, matt: { name: 'Matt', c: 'b' }, metallic: { name: 'Metallic', c: 'c', merit: true }, copper: { name: 'Copper', c: 'd', merit: true, metal: '#c4794d' }, chrome: { name: 'Chrome', c: 'e', merit: true, metal: '#b9c2c9' }, gold: { name: 'Gold', c: 'f', merit: true, metal: '#d8a63c' },
} satisfies Record<string, Look & { metal?: string }>;
export type FinishKey = keyof typeof FINISHES;
export const metalOf = (f: FinishKey): string | undefined => (FINISHES[f] as { metal?: string }).metal;
const isLocked = (q: Look) => q.merit === true;
export const meritPattern = (k: PatternKey) => isLocked(PATTERNS[k]), meritFinish = (k: FinishKey) => isLocked(FINISHES[k]);
/** The sixteen colours of the shelf: paints of real machines, each far enough from its neighbours to be told apart on a phone. */
export const SHADES: { name: string; hex: string }[] = [
  { name: 'White', hex: '#e6e5df' }, { name: 'Light grey', hex: '#aab2b7' }, { name: 'Graphite', hex: '#4a5157' }, { name: 'Black', hex: '#1f2326' }, { name: 'Sand', hex: '#cdb98f' }, { name: 'Yellow', hex: '#ecc22c' }, { name: 'Orange', hex: '#e2711b' }, { name: 'Red', hex: '#b4251c' },
  { name: 'Burgundy', hex: '#5a1e2c' }, { name: 'Pink', hex: '#d0587f' }, { name: 'Violet', hex: '#5d3b9e' }, { name: 'Navy', hex: '#1c2d63' }, { name: 'Blue', hex: '#1d64a3' }, { name: 'Sky', hex: '#6fb4d6' }, { name: 'Teal', hex: '#147a78' }, { name: 'Green', hex: '#2c7a43' },
];
/** The white of a test rocket that has no paint of its own. */
export const ROCKET_WHITE = '#e6e5df';
export const PAINT_SAYS = 'Paint is for the eyes alone: it changes no flight, no score and no price. Everyone can see it, also before the race.';

/** The two colours of a company on a rocket that is painted white: one for the nose, the tail and the fins, the other for the lines. A colour that would be lost on white gives way to a dark or a light grey. */
export function colours(m: Mark): { one: string; two: string } { const [A, second] = paintsOf(m), one = contrast(A, ROCKET_WHITE) >= 1.35 ? A : '#2b2f33'; return { one, two: second && contrast(second, ROCKET_WHITE) >= 1.25 && contrast(second, one) >= 1.3 ? second : contrast(one, BLACK) >= 3 ? '#23272a' : '#c9cdd0' }; }
/** The paint made from the logo: white, with the ends in the first colour and the roll pattern in the second. */
export const ownPaint = (m: Mark): Paint => { const { one, two } = colours(m); return { nose: one, body: ROCKET_WHITE, fins: one, second: two, pattern: 'roll', finish: 'gloss', logo: 'large', at: 'high', name: 'up' }; };
export const samePaint = (a: Paint, b: Paint) => paintCode(a) === paintCode(b);

// ---- the code ----

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v), put = (s: Shade) => (isHex(s) ? s.slice(1) : '-'), letters = <K extends string>(list: Record<K, Look>) => new Map((Object.entries(list) as [K, Look][]).map(([k, q]) => [q.c, k])), BY_PATTERN = letters(PATTERNS), BY_FINISH = letters(FINISHES);
/** Version, nose, body, fins, second colour ('-': as the body), then a letter each for the pattern and the finish, and one each for the size of the logo, its place and the name: 1.b4251c.e6e5df.b4251c.23272a.ca.lhu */
export const paintCode = (p: Paint) => `1.${put(p.nose)}.${isHex(p.body) ? put(p.body) : put(ROCKET_WHITE)}.${put(p.fins)}.${put(p.second)}.${PATTERNS[p.pattern].c}${FINISHES[p.finish].c}.${p.logo[0]}${p.at[0]}${p.name[0]}`;
const CODE = /^1\.([0-9a-f]{6}|-)\.([0-9a-f]{6})\.([0-9a-f]{6}|-)\.([0-9a-f]{6}|-)\.([a-z])([a-z])\.([nl])([hm])([ub])$/;
/** A paint out of its code. Anything else, and a code with a look that this page does not know, is the paint made from the logo. */
export function readPaint(x: unknown, m: Mark): Paint {
  const q = typeof x === 'string' ? CODE.exec(x) : null, pattern = q && BY_PATTERN.get(q[5]), finish = q && BY_FINISH.get(q[6]); if (!q || !pattern || !finish) return ownPaint(m); const shade = (s: string) => (s === '-' ? 'body' : `#${s}`);
  return { nose: shade(q[1]), body: shade(q[2]), fins: shade(q[3]), second: shade(q[4]), pattern, finish, logo: q[7] === 'n' ? 'normal' : 'large', at: q[8] === 'h' ? 'high' : 'middle', name: q[9] === 'u' ? 'up' : 'band' };
}
/** Is this a code that can be read? For what is kept with the company. */
export const isPaint = (x: unknown): x is string => { const q = typeof x === 'string' ? CODE.exec(x) : null; return !!q && BY_PATTERN.has(q[5]) && BY_FINISH.has(q[6]); };

// ---- what is open ----

/** What an achievement opens for the paint (`Opens` of awards.ts). */
export interface PaintOpens { kind: 'pattern' | 'finish'; key: string; name: string }
export const opensPattern = (k: PatternKey): PaintOpens => ({ kind: 'pattern', key: k, name: PATTERNS[k].name }), opensFinish = (k: FinishKey): PaintOpens => ({ kind: 'finish', key: k, name: FINISHES[k].name });
export interface Open { pattern(k: PatternKey): boolean; finish(k: FinishKey): boolean }
/** What may be worn. `opened`: what the achievements that are held have opened (opensOf of awards.ts); what is of another kind is passed over. */
export const openPaint = (opened: readonly { kind: string; key: string }[]): Open => { const has = (kind: string, k: string) => opened.some((q) => q.kind === kind && q.key === k); return { pattern: (k) => !meritPattern(k) || has('pattern', k), finish: (k) => !meritFinish(k) || has('finish', k) }; };
/** The same paint without what is still locked: the pattern and the finish give way to those of the rocket as it is worn now. */
export const wearable = (p: Paint, open: Open, now: Paint): Paint => ({ ...p, pattern: open.pattern(p.pattern) ? p.pattern : open.pattern(now.pattern) ? now.pattern : 'roll', finish: open.finish(p.finish) ? p.finish : open.finish(now.finish) ? now.finish : 'gloss' });

// ---- what is seen ----

/** A part as it looks to the eye: its colour, and whether it is bare metal. */
export interface Skin { hex: string; metal: boolean }
export const colourOf = (p: Paint, part: 'nose' | 'body' | 'fins' | 'second'): Skin => { const metal = metalOf(p.finish), v = p[part]; return part === 'body' || v === 'body' ? { hex: metal ?? p.body, metal: !!metal } : { hex: v, metal: false }; };
/** The pattern has the colour of what it is painted on: then it cannot be seen. */
export const lostPattern = (p: Paint) => { const a = colourOf(p, 'body'), b = colourOf(p, 'second'); return p.pattern !== 'plain' && a.metal === b.metal && contrast(a.hex, b.hex) < 1.15; };
/** Black or white letters: whichever is read better on this ground. */
export const INK = { dark: '#14171a', light: '#f6f4ee' }, inkOn = (ground: string) => (contrast(INK.dark, ground) >= contrast(INK.light, ground) ? INK.dark : INK.light);
/** These run behind the logo and the name, which then stand on a plate of their own. All others leave them a clear field. */
const BEHIND: PatternKey[] = ['spiral', 'dazzle'];
/** What the logo (or the name) stands on. `ground`: its colour. `plate`: a plate of that colour is painted under it: on bare metal, which mirrors light and dark at once, over a pattern that runs behind it, and for a logo whose own colours would be lost on the body. `line`: the colour of a fine line round the plate. */
export interface Stand { ground: string; plate: boolean; ink: string; line: string }
export function letteringOn(p: Paint, m: Mark, what: 'logo' | 'name'): Stand {
  const name = what === 'name', half = p.pattern === 'halves' && name !== (p.at === 'middle') /* the lower half has the second colour */, { hex, metal } = name && p.name === 'band' ? colourOf(p, 'second') : colourOf(p, half ? 'second' : 'body'), [one] = paintsOf(m), stand = (ground: string, plate: boolean): Stand => ({ ground, plate, ink: inkOn(ground), line: blend(ground, inkOn(ground), 0.55) });
  if (metal) return stand(contrast(one, '#1b1e20') >= 2.1 ? '#1b1e20' : '#f1efe8', true); // enamel: dark, or light for a dark logo
  if (!name && contrast(one, hex) < 1.5) return stand(contrast(one, '#f1efe8') >= contrast(one, '#1b1e20') ? '#f1efe8' : '#1b1e20', true);
  return stand(hex, BEHIND.includes(p.pattern) && !(name && p.name === 'band'));
}
/** How the ten invented firms paint their rockets, by the key of the firm (FIRMS in flyoff.ts). A few wear a look that a player has still to open: it is seen on the pad before it is one's own. Nobody wears bare gold. */
const RIVALS: Record<string, [nose: Shade, body: string, fins: Shade, second: Shade, pattern: PatternKey, finish: FinishKey, name: Paint['name']]> = {
  kestrel: ['#1c2d63', '#e6e5df', '#e2711b', '#1c2d63', 'stripes', 'gloss', 'up'], ironbark: ['#2c7a43', '#cdb98f', '#2c7a43', '#2c7a43', 'halves', 'matt', 'up'], pellow: ['body', '#5a1e2c', 'body', '#cdb98f', 'pins', 'gloss', 'up'], halcyon: ['#1f64a6', '#aab1b8', '#1f64a6', '#1c2d63', 'bands', 'metallic', 'up'], orrery: ['#aab1b8', '#5d3b9e', '#aab1b8', '#aab1b8', 'sunburst', 'gloss', 'up'],
  tarn: ['#2c7a43', '#e6e5df', '#e2711b', '#2c7a43', 'roll', 'matt', 'up'], quickmatch: ['#1f2326', '#ecc22c', '#1f2326', '#1f2326', 'flames', 'gloss', 'up'], saltmarsh: ['#147a78', '#e6e5df', '#147a78', '#147a78', 'bands', 'gloss', 'band'], bellweather: ['#b4251c', '#e6e5df', '#e6e5df', '#b4251c', 'chequers', 'gloss', 'up'], umber: ['#e2711b', '#1f2326', '#e2711b', '#e2711b', 'spiral', 'matt', 'up'],
};
/** The code of the paint of an invented firm, by the id of its row in a field; nothing for anybody else. */
export const rivalPaint = (id: string): string | undefined => { const q = id.startsWith('rival:') ? RIVALS[id.slice(6)] : undefined; return q && paintCode({ nose: q[0], body: q[1], fins: q[2], second: q[3], pattern: q[4], finish: q[5], logo: 'large', at: 'high', name: q[6] }); };
