// The hole through the charge: the four shapes that a player meets first, burning, and the sizes of each shape. The hole seen from behind stands at the left; at the right the burning area runs over the depth that has
// burned, from the burn-back of the game. More area pushes harder, and a curve that ends sooner is a shorter push.
import type { Port } from '../../lib/grain.ts';
import { burnBackOf, setField, setPort } from '../../lib/game/contract.ts';
import { grainOd, type MotorDesign } from '../../lib/game/motor.ts';
import { INK, ease, mix, type Scene } from '../scene.ts';
import { M, WORD, area, dim, kept, section, type Pens, type Pt } from './lineparts.ts';

const curveOf = (d: MotorDesign): Pt[] => burnBackOf(d).steps.map((s) => [s.y, s.burnArea]), R = grainOd(M) / 2, AT = { x: 158, y: 180, k: 1.42, R, ins: M.insulation, wall: M.wall };
const TITLE = 566; // right end of the name over the plot: the corner behind it belongs to Pause
const PLOT = { x: 336, y: 92, w: 276, h: 216 };
const plot = (p: Pens, c: Pt[], X: number, Y: number, to: number, was?: Pt[]) => { if (was) { const { g } = p; g.save(); g.setLineDash([9, 7]); area(p, PLOT, was, { x: X, y: Y, to: X, tone: '#8b9094', line: 2.6, axes: false }); g.restore(); } area(p, PLOT, c, { x: X, y: Y, to: Math.max(0.01, to), tone: INK.fire, fill: 0.2, dot: to < X }); p.text('Burning area', PLOT.x + 4, PLOT.y - 14, { size: WORD - 1, tone: INK.muted }); p.text('depth burned', PLOT.x + PLOT.w, PLOT.y + PLOT.h + 30, { size: WORD - 1, tone: INK.muted, align: 'right' }); };
/** The curve runs on at nothing to the end of the axis, once all has burned. */
const out = (c: Pt[], X: number): Pt[] => (c[c.length - 1][0] < X ? [...c, [c[c.length - 1][0] + 0.01, 0], [X, 0]] : c);

const STEP = 3.4, KINDS: [Port['kind'], string][] = [['circular', 'Round'], ['star', 'Star'], ['slots', 'Slotted'], ['end', 'End burner']];
const shapes = kept(() => { const all = KINDS.map(([k, name]) => { const d = setPort(M, k), c = curveOf(d); return { name, port: d.port, c, deep: c[c.length - 1][0] }; }), top = 1.1 * Math.max(...all.flatMap((q) => q.c.map((v) => v[1]))); return { all, top }; });
export const shape = (): Scene => ({
  key: 'shape', seconds: 4 * STEP, still: 1.72 * STEP, alt: 'Four shapes of the hole in the charge burn, one after the other: round, star, slotted, and none at all, where only the end burns. Each draws another curve of the burning area, and the thrust runs like that curve.',
  draw(p) {
    const { t } = p, { all, top } = shapes(), i = Math.min(3, Math.floor(t / STEP)), v = t - i * STEP, q = all[i], u = ease(v, 0.4, 0.5) * Math.min(1, Math.max(0, (v - 0.5) / 2.3)), show = ease(v, -0.25, 0.2) * (1 - ease(v, STEP - 0.25, STEP)); p.sheet(false);
    p.at(show, () => { section(p, q.port, { ...AT, burned: q.port.kind === 'end' ? 0 : u * q.deep, glow: ease(v, 0.25, 0.6) * (1 - ease(u, 0.96, 1)) }); plot(p, q.c, q.deep, top, u * q.deep); p.text(q.name, TITLE, 40, { size: WORD + 3, bold: true, align: 'right', tone: INK.acc }); });
  },
});

interface Hole { key: string; kind: Port['kind']; from: number; to: number; word: string; count?: boolean; /** Where the size lies on the section: across the middle, mm. */ across?(q: Port): number; at?(q: Port): [number, number]; alt: string }
const between = (a: Port, b: Port, u: number): Port => Object.fromEntries(Object.entries(a).map(([k, v]) => { const w = (b as unknown as Record<string, unknown>)[k]; return [k, typeof v === 'number' && typeof w === 'number' ? mix(v, w, u) : v]; })) as unknown as Port;
const T = 9, grown = (t: number) => ease(t, 1, 4.2) * (1 - ease(t, 7, 8.6));
/** The curve of a size between two that were worked out: as deep and as high as its share between them. */
const morph = (a: Pt[], b: Pt[], u: number): Pt[] => { const n = 60, da = a[a.length - 1][0], db = b[b.length - 1][0], of = (c: Pt[], x: number) => { let i = 1; while (i < c.length - 1 && c[i][0] < x) i++; const k = Math.min(1, Math.max(0, (x - c[i - 1][0]) / (c[i][0] - c[i - 1][0] || 1))); return mix(c[i - 1][1], c[i][1], k); }; return Array.from({ length: n + 1 }, (_, i): Pt => [mix(da, db, u) * (i / n), mix(of(a, da * (i / n)), of(b, db * (i / n)), u)]); };
const hole = (s: Hole) => {
  const data = kept(() => { const base = setPort(M, s.kind), n = s.count ? s.to - s.from + 1 : 5, all = Array.from({ length: n }, (_, i) => { const v = mix(s.from, s.to, i / (n - 1)), d = setField(base, s.key, v, true); return { v, port: d.port, c: curveOf(d) }; }), X = 1.04 * Math.max(...all.map((q) => q.c[q.c.length - 1][0])), Y = 1.12 * Math.max(...all.flatMap((q) => q.c.map((v) => v[1]))); return { all, X, Y }; });
  return (): Scene => ({
    key: s.key, seconds: T, still: 5.4, alt: s.alt,
    draw(p) {
      const { all, X, Y } = data(), u = grown(p.t) * (all.length - 1), i = Math.min(all.length - 2, Math.floor(u)), k = s.count ? Math.round(u) : 0, port = s.count ? all[k].port : between(all[i].port, all[i + 1].port, u - i), c = s.count ? all[k].c : morph(all[i].c, all[i + 1].c, u - i); p.sheet(false); section(p, port, { ...AT, glow: 0.85 }); plot(p, out(c, X), X, Y, X, out(all[0].c, X));
      if (s.count) p.text(`${s.word}: ${all[k].v.toFixed(0)}`, TITLE, 40, { size: WORD + 3, bold: true, align: 'right', tone: INK.acc }); else { const half = (s.across!(port) / 2) * AT.k, [ox, oy] = s.at?.(port) ?? [0, 0], x = AT.x + ox * AT.k, y = AT.y - oy * AT.k, { g } = p; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.arc(x, y, half, 0, 7); g.stroke(); g.setLineDash([]); dim(p, x - half, y, x + half, y, { tone: '#0d3d68' }); p.text(s.word, TITLE, 40, { size: WORD + 3, bold: true, align: 'right', tone: INK.acc }); }
    },
  });
};
const area_ = 'Beside it the curve of the burning area:';
export const points = hole({ key: 'points', kind: 'star', from: 4, to: 9, word: 'Points', count: true, alt: `A star-shaped hole gets more points. ${area_} it starts higher and ends sooner.` });
export const tipD = hole({ key: 'tipD', kind: 'star', from: 90, to: 154, word: 'Tip diameter', across: (q) => (q.kind === 'star' ? q.tipD : 0), alt: `The points of a star-shaped hole reach further out. ${area_} the flame is at the case sooner.` });
export const d = hole({ key: 'd', kind: 'circular', from: 50, to: 120, word: 'Bore', across: (q) => (q.kind === 'circular' ? q.d : 0), alt: `A round hole gets wider. ${area_} it starts higher and ends sooner.` });
export const slots = hole({ key: 'slots', kind: 'slots', from: 3, to: 10, word: 'Slots', count: true, alt: `A hole gets more slots. ${area_} it starts higher and ends sooner.` });
export const slotD = hole({ key: 'slotD', kind: 'slots', from: 84, to: 158, word: 'Slot tips', across: (q) => (q.kind === 'slots' ? q.slotD : 0), alt: `The slots of a hole reach further out. ${area_} it starts higher.` });
export const rodD = hole({ key: 'rodD', kind: 'rod', from: 30, to: 84, word: 'Rod', across: (q) => (q.kind === 'rod' ? q.rodD : 0), alt: `The rod in the middle of the hole gets thicker. ${area_} the rod lasts longer, and there is less room left for the gas.` });
export const boreD = hole({ key: 'boreD', kind: 'rod', from: 92, to: 150, word: 'Bore', across: (q) => (q.kind === 'rod' ? q.boreD : 0), alt: `The hole round the rod gets wider. ${area_} there is more room for the gas, and the outer charge burns out sooner.` });
export const sticks = hole({ key: 'sticks', kind: 'sticks', from: 1, to: 7, word: 'Sticks', count: true, alt: `More sticks of propellant stand side by side in the case. ${area_} it is higher with each of them.` });
export const stickD = hole({ key: 'stickD', kind: 'sticks', from: 38, to: 59, word: 'Stick', across: (q) => (q.kind === 'sticks' ? q.stickD : 0), alt: `The sticks in the case get thicker. ${area_} they burn for longer, and leave less room for the gas.` });
export const arms = hole({ key: 'arms', kind: 'drawn', from: 3, to: 9, word: 'Arms', count: true, alt: `The shape that was drawn goes round the hole more often. ${area_} it starts higher and ends sooner.` });
