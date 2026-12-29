// The patch of an achievement: a small embroidered mission patch, made from the drawing parts of the logo maker. A frame with its stitched rim and a symbol come from layersOf (mark.ts, signs.ts);
// round them goes a sewn border, and across the foot hangs a ribbon with at most two words. Everything is layers, so the page draws a patch as it draws a logo (drawnAs in src/game/logo.ts).
// Pure: the page says how wide a text is.
//
//   patchOf(award, wide)   the patch, in a box of BOX by BOX
//   blankOf(award)         one that is not earned: an empty outline. A hidden one gives nothing away: a seal with "?"
//
// Each group has one cloth and one thread, so a row of patches is quiet beside the panels; what tells two patches apart is the frame, the symbol and the words.

import type { Award, GroupKey } from './awards.ts';
import { FACES, PANEL, SHAPES, blend, layersOf, nearest, type Face, type Layer, type Mark, type Move, type ShapeKey } from './mark.ts';

export const BOX = 40;
/** The cloth and the thread of each group, #rrggbb. Dark cloth, light thread: they lie on the dark panels of the page. */
export const CLOTHS: Record<GroupKey, [cloth: string, thread: string]> = { first: ['#24406e', '#dccfab'], engineering: ['#1f4f44', '#e4e0d2'], campaign: ['#7d3527', '#e2caa0'], company: ['#36424b', '#d9ad4c'], range: ['#2c2e33', '#e07f38'], hidden: ['#52305a', '#e5c84a'] };
/** Where the frame of 36 stands in the box, and the ribbon: the radius of its middle line, which hangs from a centre above; its height; half its length; its tails. */
const X = 2, Y = 0.3, R = 58, LOW = 29.4, BAND = 6.4, HALF = 14.6, TAIL = 3.2, DROP = 0.42 * BAND, MOST = 4.7, ROOM = 2 * HALF - 2.6, F: Face = FACES.plain;
const at = { x: 0, y: 0, k: 1 }, y0 = LOW - R, P = (r: number, a: number) => `${(BOX / 2 + r * Math.sin(a)).toFixed(2)} ${(y0 + r * Math.cos(a)).toFixed(2)}`, half = HALF / R, tail = TAIL / R, r0 = R - BAND / 2, r1 = R + BAND / 2;
const FACE = `M${P(r0, -half)}A${r0} ${r0} 0 0 0 ${P(r0, half)}L${P(r1, half)}A${r1} ${r1} 0 0 1 ${P(r1, -half)}z`;
const end = (w: number) => { const i = w * (half - 0.7 * tail), o = w * (half + tail), mid = w * (half + 0.45 * tail); return `M${P(r0 + DROP, i)}L${P(r0 + DROP, o)}L${P(R + DROP, mid)}L${P(r1 + DROP, o)}L${P(r1 + DROP, i)}z`; }, fold = (w: number) => `M${P(r1, w * half)}L${P(r1, w * (half - 0.7 * tail))}L${P(r1 + DROP, w * (half - 0.7 * tail))}z`;
/** How large the symbol stands in each frame, in per cent of what the logo maker gives it, and how far it is moved up, in 36ths: as large as it can be over the ribbon, and clear of it. */
const FIT: Partial<Record<ShapeKey, [size: number, up: number]>> = { plate: [80, 3.6], round: [80, 3.4], octagon: [80, 3], arch: [78, 3.8], shield: [96, 1.6], home: [100, 0.6], crest: [92, 2], gear: [92, 1.8], hex: [86, 2.6], seal: [88, 2.6], nose: [70, 6], diamond: [92, 1.6], triangle: [78, 3.8] };
/** The words of a ribbon are sewn in the colour of the cloth, a little darker. */
export const inkOn = (cloth: string) => blend(cloth, '#000000', 0.25);
/** Where the upper edge of the ribbon lies, in the middle of the box. A symbol ends above it. */
export const RIBBON_TOP = LOW - BAND / 2;
/** The weave of the cloth: fine lines across the frame, hardly seen. */
const WEAVE = Array.from({ length: 30 }, (_, i) => `M${-36 + 2.4 * i} 37L${2.4 * i} -1`).join('');
/** The words along the ribbon, in capitals: as large as they fit, each letter upright on the curve. */
function words(text: string, ink: string, wide: (F: Face, text: string) => number): Layer[] {
  const all = Array.from(text.toLocaleUpperCase('en')), gap = 0.07, w = all.map((c) => wide(F, c)), whole = w.reduce((a, b) => a + b, 0) + gap * (all.length - 1), s = Math.min(MOST, ROOM / whole), foot = R + (F.cap * s) / 2; let u = -(whole * s) / 2;
  return all.flatMap((c, i): Layer[] => { const a = (u + (w[i] * s) / 2) / R, cos = Math.cos(a), sin = Math.sin(a); u += (w[i] + gap) * s; return c.trim() ? [{ ...at, text: c, size: s, fill: ink, face: F, m: [cos, -sin, sin, cos, BOX / 2 + foot * sin, y0 + foot * cos] as Move }] : []; });
}
/** The emblem in the box, with room cut out of it for the ribbon, so that the ribbon lies clear of what is behind it. */
const behind = (all: Layer[], tails = true): Layer => ({ ...at, all: [{ ...at, all, m: [1, 0, 0, 1, X, Y] }], cut: [{ ...at, d: tails ? FACE + end(1) + end(-1) : FACE, fill: '#000', line: '#000', wide: 1.1 }] });

export function patchOf(q: Pick<Award, 'group' | 'patch'>, wide: (F: Face, text: string) => number, ground = PANEL): Layer[] {
  const p = q.patch, [cloth, own] = CLOTHS[q.group], thread = p.thread ?? own, d = SHAPES[p.shape].d, dark = blend(thread, '#000000', 0.38), [fit, up] = FIT[p.shape] ?? [84, 2.6];
  const mark: Mark = { text: 'A', shape: p.shape, hue: nearest(cloth), hex: cloth, two: nearest(thread), hex2: thread, art: p.art, fill: p.fill ?? 'solid', rim: 'stitch', size: p.size ?? fit, dy: (p.dy ?? 0) - up, ...(p.turn ? { turn: p.turn } : {}) };
  // the border is sewn over the edge: a band of thread, and the short stitches that lie across it
  const sewn: Layer[] = [{ ...at, d, line: blend(thread, cloth, 0.3), wide: 1.5 }, { ...at, d, line: blend(thread, '#ffffff', 0.25), wide: 1.5, dash: [0.34, 0.3] }];
  return [behind([...layersOf(mark, ground), { ...at, d: WEAVE, line: 'rgba(255, 255, 255, 0.07)', wide: 0.3, clip: d }, ...sewn]), { ...at, d: end(1) + end(-1), fill: dark }, { ...at, d: fold(1) + fold(-1), fill: blend(dark, '#000000', 0.35) }, { ...at, d: FACE, fill: thread }, { ...at, d: FACE, line: blend(thread, '#000000', 0.25), wide: 0.25 }, ...words(p.words, inkOn(cloth), wide)];
}

/** A patch that is not earned yet: its outline alone, in the colour of a quiet line. A hidden one shows a seal with "?", whatever its frame will be. */
export function blankOf(q: Pick<Award, 'patch' | 'hidden'>, line = '#7a7d80'): Layer[] {
  const d = SHAPES[q.hidden ? 'seal' : q.patch.shape].d, frame: Layer = { ...at, d, line, wide: 0.7, dash: [1.5, 1.1] };
  return q.hidden ? [{ ...at, all: [frame], m: [1, 0, 0, 1, X, Y + 1.6] }, { ...at, x: BOX / 2, y: Y + 1.6 + 18 + 5.6, text: '?', size: 16, fill: line, face: F }] : [behind([frame], false), { ...at, d: FACE, line, wide: 0.6 }];
}
