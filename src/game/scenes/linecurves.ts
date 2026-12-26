// The lines of the order that are read from a curve: the impulse, the burning area, the action time, the peak thrust, and the two levels of a boost and sustain motor.
// Every curve is a firing of the game (firingOf), of the motor of these figures or of the ready-made one with two levels.
import { burnBackOf, twoLevels } from '../../lib/game/contract.ts';
import { grainOd, type Firing, type MotorDesign } from '../../lib/game/motor.ts';
import { INK, during, ease, firingOf, mix, type Scene } from '../scene.ts';
import { M, WORD, area, dim, foot, kept, lead, level, open, section, solid, type Now, type Pens, type Pt } from './lineparts.ts';

const thrustOf = (f: Firing): Pt[] => f.frames.map((q) => [q.t, q.F / 1e3]), pressureOf = (f: Firing): Pt[] => f.frames.map((q) => [q.t, q.p]), endOf = (f: Firing) => f.frames[f.frames.length - 1].t, topOf = (c: Pt[]) => Math.max(...c.map((q) => q[1]));
const LOW = { x: 44, y: 134, w: 552, h: 132 };
/** The motor of the figures, burning over a curve: what the four pictures over time have in common. */
const above = (p: Pens, u: number | null, k = 0.32, y = 58) => { const f = firingOf(M), m = p.motor(M, { x: 226, y, k, burn: u }); p.jet(m.exit - 2, y, m.exitR * 0.92, m.b ? Math.min(1, (1e3 * m.b.F) / 1e3 / Math.max(...f.frames.map((q) => q.F))) : 0, 170); return m; };
const burn = (t: number, a: number, b: number) => (t < a ? null : Math.min(1, (t - a) / (b - a)));

export const impulse = (now?: Now): Scene => ({
  key: 'impulse', seconds: 9, still: 6.6, alt: 'A motor burns and draws its thrust over the time. The area under the curve fills up: thrust multiplied by time is the whole push, the total impulse.',
  draw(p) {
    const { t } = p, f = firingOf(M), c = thrustOf(f), T = endOf(f), u = burn(t, 0.5, 5.2); open(p, now); above(p, u);
    const e = area(p, LOW, c, { x: T, y: 1.25 * topOf(c), to: T * (u ?? 0.001), fill: 0.42, dot: (u ?? 0) < 1 }); void e; p.at(1 - ease(t, 4.2, 4.8), () => p.text('Thrust', LOW.x + 12, LOW.y + 14, { size: WORD - 1, tone: INK.muted }));
    p.at(ease(t, 4.6, 5.3), () => { p.text('Whole push', LOW.x + 0.21 * LOW.w, 214, { size: WORD + 5, bold: true, align: 'center' }); p.text('= thrust × time', LOW.x + 0.21 * LOW.w, 246, { size: WORD, align: 'center', tone: '#cfe0f5' }); }); foot(p, now);
  },
});

const webs = kept(() => { const bb = burnBackOf(M), s = bb.steps.filter((q) => q.y <= bb.web + 1e-6), a = s.map((q): Pt => [q.y, q.burnArea]), v = a.map((q) => q[1]); return { a, web: bb.web, hi: Math.max(...v), lo: Math.min(...v) }; });
export const burning = (now?: Now): Scene => ({
  key: 'area', seconds: 9, still: 6.8, alt: 'The hole in the charge seen from behind, with the flame on its edge. As the flame moves out, the length of its edge changes, and a curve of the burning area is drawn. Its most divided by its least is this line.',
  draw(p) {
    const { t } = p, { a, web, hi, lo } = webs(), u = burn(t, 0.6, 5) ?? 0, R = grainOd(M) / 2, b = { x: 316, y: 40, w: 290, h: 214 }, H = 1.12 * hi, Y = (v: number) => b.y + b.h - (v / H) * b.h; open(p, now);
    section(p, M.port, { x: 146, y: 142, k: 1.24, R, ins: M.insulation, wall: M.wall, burned: u * web, glow: ease(t, 0.3, 0.8) }); area(p, b, a, { x: web, y: H, to: Math.max(0.01, u * web), fill: 0.18, tone: INK.fire, dot: u < 1 });
    p.text('Burning area', b.x + 14, Y(0.42 * hi), { size: WORD, tone: INK.muted }); const s = ease(t, 5, 5.7); level(p, b.x, b.x + b.w, Y(hi), INK.ink, s); level(p, b.x, b.x + b.w, Y(lo), INK.ink, ease(t, 5.5, 6.2)); p.at(s, () => p.text('most', b.x + b.w - 4, Y(hi) - 9, { size: WORD, align: 'right', bold: true })); p.at(ease(t, 5.5, 6.2), () => p.text('least', b.x + b.w - 4, Y(lo) + 29, { size: WORD, align: 'right', bold: true })); foot(p, now);
  },
});

/** From the first to the last tenth of the peak pressure. */
const action = kept(() => { const f = firingOf(M), c = pressureOf(f), top = topOf(c); let a = 0; while (c[a][1] < top / 10) a++; let z = c.length - 1; while (z > 0 && c[z][1] < top / 10) z--; return { c, T: 1.04 * endOf(f), top, from: c[a][0], to: c[z][0] }; });
export const actionTime = (key: 'burnMin' | 'burnMax') => (now?: Now): Scene => ({
  key, seconds: 9, still: 6.8, alt: 'A motor burns and draws its pressure over the time. The action time is measured on the curve: from the first to the last moment at which the pressure is above a tenth of its peak.',
  draw(p) {
    const { t } = p, { c, T, top, from, to } = action(), u = burn(t, 0.5, 5), H = 1.18 * top, X = (v: number) => LOW.x + (v / T) * LOW.w, y = LOW.y + LOW.h - (top / 10 / H) * LOW.h; open(p, now); above(p, u);
    area(p, LOW, c, { x: T, y: H, to: Math.max(0.01, (u ?? 0) * endOf(firingOf(M))), fill: 0.16, tone: INK.c1, dot: (u ?? 0) < 1 }); p.at(1 - ease(t, 4.6, 5.2), () => p.text('Pressure', LOW.x + 12, LOW.y + 14, { size: WORD - 1, tone: INK.muted })); level(p, LOW.x, LOW.x + LOW.w, y, INK.muted, ease(t, 0.2, 0.9)); p.at(during(t, 0.6, 5, 0.5), () => p.text('a tenth of the peak', LOW.x + LOW.w - 6, y - 10, { size: WORD - 1, tone: INK.muted, align: 'right' }));
    const s = ease(t, 5.1, 5.8); p.at(s, () => { lead(p, X(from), y, X(from), 178); lead(p, X(to), y, X(to), 178); }); dim(p, X(from), 196, mix(X(from), X(to), s), 196, { text: 'Action time', ty: 230, show: s }); foot(p, now);
  },
});

export const thrust = (now?: Now): Scene => ({
  key: 'thrust', seconds: 8.5, still: 5.6, alt: 'A motor pushes against the structure that carries it. The push follows its thrust curve, and the highest point of that curve is this line: the structure takes no more than the limit.',
  draw(p) {
    const { t } = p, f = firingOf(M), c = thrustOf(f), top = topOf(c), T = endOf(f), u = burn(t, 0.5, 5), k = 0.27, y = 66, F = u === null ? 0 : (c.find((q) => q[0] >= u * T - 1e-9)?.[1] ?? 0) / top, b = { ...LOW, y: 144, h: 122 }, H = 1.3 * top; open(p, now);
    solid(p, 124, 16, 26, 100); const m = p.motor(M, { x: 330, y, k, burn: u }); p.jet(m.exit - 2, y, m.exitR * 0.92, F, 130); if (F > 0.02) p.arrow(118, y, 118 - 96 * F, y, { tone: INK.c2, width: 18 }); // the push arrives at the structure
    area(p, b, c, { x: T, y: H, to: T * (u ?? 0.001), fill: 0.16, dot: (u ?? 0) < 1 }); const i = c.findIndex((q) => q[1] === top), X = b.x + (c[i][0] / T) * b.w, Y = b.y + b.h - (top / H) * b.h, s = ease(t, 5, 5.6); p.at(1 - s, () => p.text('Thrust', b.x + 14, b.y + 90, { size: WORD - 1, tone: INK.muted })); level(p, b.x, b.x + b.w, Y, INK.ink, s); p.at(s, () => { p.g.fillStyle = '#fff'; p.g.beginPath(); p.g.arc(X, Y, 8, 0, 7); p.g.fill(); p.text('Highest push', b.x + b.w - 4, Y + 32, { size: WORD, bold: true, align: 'right' }); }); foot(p, now);
  },
});

/** The ready-made motor “Boost and sustain” as buildTemplate() makes it, which takes too long to do on the way to a picture. A test holds that it is the same. */
export const TWO_LEVELS: MotorDesign = { caseOd: 200, wall: 1.3, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 3, grainLength: 900, port: { kind: 'circular', d: 70 }, throatD: 29.5, exitD: 83.4, coneDeg: 15, dome: 0.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' }, rear: { share: 0.3, port: { kind: 'slots', slots: 10, coreD: 70, slotW: 12, slotD: 164 } }, hotInsulation: 10, propellant: 'd', endInsulation: 13, name: 'Boost and sustain' };
/** Its thrust, and where its two parts lie: until a quarter of its impulse, and from 40 to 90% of it. The same shares as in twoLevels(). */
const two = kept(() => {
  const d = TWO_LEVELS, f = firingOf(d), c = thrustOf(f), sum = [0]; for (let i = 1; i < c.length; i++) sum.push(sum[i - 1] + ((c[i][1] + c[i - 1][1]) / 2) * (c[i][0] - c[i - 1][0]));
  const at = (s: number) => { const I = s * sum[sum.length - 1]; let i = 1; while (i < c.length - 1 && sum[i] < I) i++; return mix(c[i - 1][0], c[i][0], (I - sum[i - 1]) / (sum[i] - sum[i - 1] || 1)); }; return { d, f, c, T: endOf(f), top: topOf(c), a: at(0.25), b: at(0.4), e: at(0.9), ...twoLevels(f) };
});
const TWO = { x: 44, y: 126, w: 552, h: 140 };
const pair = (p: Pens, u: number | null) => { const q = two(), y = 56, m = p.motor(q.d, { x: 226, y, k: 0.31, burn: u }); p.jet(m.exit - 2, y, m.exitR * 0.92, m.b ? Math.min(1, m.b.F / 1e3 / q.top) : 0, 170); return { ...q, H: 1.12 * q.top, X: (v: number) => TWO.x + (v / q.T) * TWO.w, Y: (v: number) => TWO.y + TWO.h - (v / (1.12 * q.top)) * TWO.h }; };
export const boost = (now?: Now): Scene => ({
  key: 'boost', seconds: 9, still: 6.8, alt: 'A motor with slots near its nozzle and a round hole in front. Its thrust starts high while the slots burn, the boost, and goes on lower, the sustain. This line is the mean of the first divided by the mean of the second.',
  draw(p) {
    const { t } = p, u = burn(t, 0.5, 5); open(p, now); const q = pair(p, u), s = ease(t, 5, 5.6), z = ease(t, 5.4, 6); area(p, TWO, q.c, { x: q.T, y: q.H, to: q.T * (u ?? 0.001), fill: 0.1, dot: (u ?? 0) < 1 });
    p.at(s, () => { const { g } = p, y1 = q.Y(q.first / 1e3), y2 = q.Y(q.later / 1e3); g.fillStyle = 'rgba(255,138,61,0.4)'; g.fillRect(q.X(0), y1, q.X(q.a) - q.X(0), TWO.y + TWO.h - y1); g.fillStyle = INK.fire; g.fillRect(q.X(0), y1 - 2, q.X(q.a) - q.X(0), 5); p.text('Boost', q.X(q.a) + 12, y1 + 16, { size: WORD, bold: true, tone: INK.fire }); p.at(z, () => { g.fillStyle = 'rgba(131,188,236,0.35)'; g.fillRect(q.X(q.b), y2, q.X(q.e) - q.X(q.b), TWO.y + TWO.h - y2); g.fillStyle = INK.acc; g.fillRect(q.X(q.b), y2 - 2, q.X(q.e) - q.X(q.b), 5); p.text('Sustain', (q.X(q.b) + q.X(q.e)) / 2, y2 - 14, { size: WORD, bold: true, tone: INK.acc, align: 'center' }); }); }); foot(p, now);
  },
});
export const sustain = (now?: Now): Scene => ({
  key: 'sustain', seconds: 9, still: 6.8, alt: 'The thrust curve of a motor with two levels. In its long second part the highest and the lowest thrust are marked. The highest divided by the lowest says how even this part is.',
  draw(p) {
    const { t } = p, u = burn(t, 0.5, 5); open(p, now); const q = pair(p, u), s = ease(t, 5, 5.6), z = ease(t, 5.5, 6.1), y1 = q.Y(q.high / 1e3), y2 = q.Y(q.low / 1e3); area(p, TWO, q.c, { x: q.T, y: q.H, to: q.T * (u ?? 0.001), fill: 0.1, dot: (u ?? 0) < 1 });
    p.at(s, () => { const { g } = p; g.fillStyle = 'rgba(131,188,236,0.16)'; g.fillRect(q.X(q.b), TWO.y, q.X(q.e) - q.X(q.b), TWO.h); }); level(p, q.X(q.b), q.X(q.e), y1, INK.ink, s); level(p, q.X(q.b), q.X(q.e), y2, INK.ink, z); p.at(s, () => p.text('most', (q.X(q.b) + q.X(q.e)) / 2, y1 - 11, { size: WORD, bold: true, align: 'center' })); p.at(z, () => p.text('least', (q.X(q.b) + q.X(q.e)) / 2, y2 + 30, { size: WORD, bold: true, align: 'center' })); foot(p, now);
  },
});
