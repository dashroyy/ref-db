// The sizes and choices of Simple, for the whole motor and its parts: the part is lit, its size grows once and goes back, and under it the results that follow grow or shrink with it.
// Each bar is a result of the bench for the motor of these figures (factsOf), worked out at both ends of the change and in its middle, and drawn from zero.
import { CASE_METALS, burnBackOf, setField, setMetal } from '../../lib/game/contract.ts';
import { CASE } from '../../lib/game/cost.ts';
import { bondPeakOf } from '../../lib/game/heat.ts';
import { metalOf, nozzlesOf, fire, type MotorDesign } from '../../lib/game/motor.ts';
import { setOf } from '../../lib/game/nozzlepath.ts';
import { overall, type PartKey } from '../../lib/game/outline.ts';
import { PROPELLANTS } from '../../lib/game/stock.ts';
import { factsOf, sizeWall, type Facts } from '../../lib/game/swap.ts';
import { INK, ease, mix, type Scene } from '../scene.ts';
import { M, WORD, area, dim, kept, lead, type Pens, type Pt } from './lineparts.ts';
import { smoke } from './lineflow.ts';

/** Once up and back again: it grows for a third of the round, stays, and goes back faster. */
const T = 9, grown = (t: number) => ease(t, 1, 4.2) * (1 - ease(t, 7, 8.6)), UP = 5.2;
interface Follow { name: string; of(q: Facts, d: MotorDesign): number }
const PROP: Follow = { name: 'Propellant', of: (q) => q.prop }, PEAK: Follow = { name: 'Pressure', of: (q) => q.peak }, THRUST: Follow = { name: 'Thrust', of: (q) => q.thrust }, MASS: Follow = { name: 'Motor mass', of: (q) => q.mass }, HOLD: Follow = { name: 'Pressure held', of: (q) => q.hold }, TIME: Follow = { name: 'Burn time', of: (q) => q.time }, WARM: Follow = { name: 'Case heat', of: (q, d) => bondPeakOf(d, q.f, metalOf(d).heat) - 20 }, WALL: Follow = { name: 'Wall it needs', of: (_, d) => d.wall }, LENGTH: Follow = { name: 'Length', of: (q) => q.length }, COST: Follow = { name: 'Cost', of: (q) => q.cost };
const at3 = (v: number[], u: number) => (u < 0.5 ? mix(v[0], v[1], 2 * u) : mix(v[1], v[2], 2 * u - 1));
/** The results under the picture: a bar from zero, a mark where it was at first, and the way it goes. `show`: how much of the arrows. */
export function follows(p: Pens, rows: { name: string; v: number; was?: number; up?: boolean | null }[], show = 1, y0 = 352 - 46 * rows.length) {
  const { g } = p, x = 206, w = 366; g.strokeStyle = '#34383b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, y0 - 14); g.lineTo(640, y0 - 14); g.stroke();
  rows.forEach((r, i) => { const y = y0 + 46 * i; p.text(r.name, x - 16, y + 26, { size: WORD, align: 'right' }); g.fillStyle = '#26292b'; g.fillRect(x, y + 4, w, 28); g.fillStyle = INK.c2; g.fillRect(x, y + 4, w * Math.min(1, r.v), 28); if (r.was !== undefined) { g.fillStyle = '#fff'; g.fillRect(x + w * r.was - 1.5, y, 3, 36); } if (r.up !== undefined && r.up !== null) p.at(show, () => { const a = 606; if (r.up) p.arrow(a, y + 33, a, y + 2, { width: 9 }); else p.arrow(a, y + 2, a, y + 33, { width: 9 }); }); });
}
interface Size { key: string; from: number; to: number; rows: Follow[]; alt: string; still?: number; base?: MotorDesign; draw(p: Pens, d: MotorDesign, u: number): void }
/** What the bars show at the start, half way and at the end of the change, as shares of the longest. */
const sums = (s: Size) => kept(() => { const d = [0, 0.5, 1].map((u) => setField(s.base ?? M, s.key, mix(s.from, s.to, u), true)), q = d.map((v) => factsOf(v)); return s.rows.map((r) => { const v = q.map((f, i) => r.of(f, d[i])), top = Math.max(...v); return { name: r.name, v: v.map((n) => (0.97 * n) / top), up: v[2] > v[0] }; }); });
const sized = (s: Size) => { const now = sums(s); return (): Scene => ({ key: s.key, seconds: T, still: s.still ?? UP, alt: s.alt, draw(p) { const u = grown(p.t), v = mix(s.from, s.to, u), d = s.key === 'wall' || s.key === 'insulation' || s.key === 'throatD' || s.key === 'exitD' || s.key === 'grainLength' ? { ...M, [s.key]: v } : setField(M, s.key, v, true); p.sheet(false); s.draw(p, d, u); follows(p, now().map((r) => ({ name: r.name, v: at3(r.v, u), was: r.v[0], up: r.up })), ease(p.t, 1.6, 2.4) * (1 - ease(p.t, 6.8, 7.3))); } }); };

const mid = (d: MotorDesign) => { const o = overall(d); return (o.head + o.exitX) / 2; };
/** The whole motor small at the left, and at the right its wall in a round glass, `k` units for each mm. The same drawing, only larger. Gives where the outside and the inside of the case stand in the glass. */
function glass(p: Pens, d: MotorDesign, k: number, lit: PartKey[], low = 0) {
  const { g } = p, x = 470, y = 98, r = 90, km = 0.235, mx = 176, my = 104; p.motor(d, { x: mx, y: my, k: km, lit }); const X0 = mx - mid(d) * km, top = my - (d.caseOd / 2) * km; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2; g.beginPath(); g.arc(X0, top, 13, 0, 7); g.stroke(); lead(p, X0 + 4, top - 12, x - 34, y - r + 5, '#fff'); lead(p, X0 + 4, top + 12, x - 34, y + r - 5, '#fff');
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = '#101112'; g.fillRect(x - r, y - r, 2 * r, 2 * r); const out = y - 44 + low; p.motor(d, { x: x + mid(d) * k, y: out + (d.caseOd / 2) * k, k, lit, hush: 0.45 }); g.restore(); g.strokeStyle = '#d5d8da'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); return { x, y, r, out, wall: out + d.wall * k, ins: out + (d.wall + d.insulation) * k };
}
const word = (p: Pens, s: string, x: number, y: number, align: CanvasTextAlign = 'center') => p.text(s, x, y, { size: WORD, bold: true, tone: INK.acc, align });

export const wall = sized({ key: 'wall', from: 1, to: 2.4, rows: [HOLD, MASS], alt: 'The wall of the case, enlarged, grows thicker. With it grows the pressure that the case holds, and the mass of the motor.', draw(p, d) { const q = glass(p, d, 22, ['case', 'closure', 'plug'], 18); dim(p, q.x - 28, q.out, q.x - 28, q.wall, { tone: '#0d3d68' }); word(p, 'Wall', q.x, q.out - 16); } });
export const insulation = sized({ key: 'insulation', from: 2.5, to: 8, rows: [WARM, PROP], alt: 'The insulation between the charge and the case, enlarged, grows thicker. The case stays cooler, and there is less room for propellant.', draw(p, d) { const q = glass(p, d, 12, ['insulation']); dim(p, q.x - 30, q.wall, q.x - 30, q.ins); word(p, 'Insulation', q.x, q.out - 14); } });
export const grainLength = sized({ key: 'grainLength', from: 720, to: 1080, rows: [PROP, PEAK, THRUST], alt: 'The charge of a motor cut open grows longer. With it grow the propellant, the pressure and the thrust.', draw(p, d) { const m = p.motor(d, { x: 312, y: 68, k: 0.38, lit: ['charge'] }), a = m.X(-d.grainLength / 2), b = m.X(d.grainLength / 2); lead(p, a, 104, a, 146); lead(p, b, 104, b, 146); dim(p, a, 136, b, 136, { text: 'Charge length', ty: 170 }); p.text('same nozzle', 622, 170, { size: WORD - 2, tone: INK.muted, align: 'right' }); } });
export const caseOd = sized({ key: 'caseOd', from: 160, to: 240, rows: [PROP, WALL, MASS], alt: 'A motor grows wider. It holds more propellant, its wall has to be thicker to hold the same pressure, and it weighs more.', draw(p, d) { const m = p.motor(d, { x: 346, y: 92, k: 0.4 }), x = 62; lead(p, m.X(-0.3 * d.grainLength), m.top, x - 8, m.top); lead(p, m.X(-0.3 * d.grainLength), m.foot, x - 8, m.foot); dim(p, x, m.top, x, m.foot); word(p, 'Diameter', 20, 176, 'left'); } });
const near = (p: Pens, d: MotorDesign, k: number, x: number, y: number, lit: PartKey[], gas = 0.85) => { const s = setOf(d); return { s, m: p.motor(d, { x: x - (s.throatX - mid(d)) * k, y, k, gas, lit }) }; };
export const throatD = sized({ key: 'throatD', from: 38, to: 56, rows: [PEAK, THRUST, TIME], alt: 'The throat, the narrowest place of the nozzle, grows wider. The pressure and the thrust fall, and the motor burns for longer.', draw(p, d) { const { g } = p, y = 92, k = 1.3; g.save(); g.beginPath(); g.rect(0, 0, 640, 196); g.clip(); near(p, d, k, 250, y, ['throat']); g.restore(); dim(p, 250, y - (d.throatD / 2) * k, 250, y + (d.throatD / 2) * k, { tone: '#0d3d68' }); word(p, 'Throat', 566, y + 10); lead(p, 520, y, 262, y); } });

/** Up to a point: the thrust over the size of the exit, for the same burn. */
const best = kept(() => { const bb = burnBackOf(M); return Array.from({ length: 13 }, (_, i): Pt => { const v = 84 + i * 12, f = fire({ ...M, exitD: v }, { tempC: 20, holds: true }, bb); return [v, f.impulse / f.action / 1e3]; }); });
export const exitD = (): Scene => ({
  key: 'exitD', seconds: T, still: 5.2, alt: 'The exit of the nozzle grows wider. A curve of the mean thrust rises at first, reaches a highest point, and falls again.',
  draw(p) {
    const { g, t } = p, u = grown(t), c = best(), v = mix(c[0][0], c[c.length - 1][0], u), d = { ...M, exitD: v }, y = 100, k = 0.66, x = 240; p.sheet(false); g.save(); g.beginPath(); g.rect(0, 0, 640, 200); g.clip(); const { s, m } = near(p, d, k, x, y, ['cone', 'throat']); p.jet(m.exit - 2, y, m.exitR * 0.86, 0.85, 230); g.restore(); const e = x + (s.exitX - s.throatX) * k; dim(p, e - 13, y - (v / 2) * k + 4, e - 13, y + (v / 2) * k - 4, { tone: '#0d3d68' }); word(p, 'Exit', 566, 34, 'right');
    const lo = Math.min(...c.map((q) => q[1])), hi = Math.max(...c.map((q) => q[1])), b = { x: 34, y: 232, w: 572, h: 104 }, pts = c.map(([a, f]): Pt => [a - c[0][0], (f - lo) / (hi - lo) + 0.12]), X = c[c.length - 1][0] - c[0][0]; area(p, b, pts, { x: X, y: 1.3, to: X, tone: '#3a4a5c', line: 3 }); area(p, b, pts, { x: X, y: 1.3, to: Math.max(0.01, v - c[0][0]), axes: false, dot: true }); p.text('Thrust, enlarged', b.x + 16, b.y + 92, { size: WORD, tone: INK.muted }); p.at(ease(t, 3.2, 4), () => { const i = c.findIndex((q) => q[1] === hi), bx = b.x + ((c[i][0] - c[0][0]) / X) * b.w; p.text('best', bx, b.y + 4, { size: WORD, bold: true, align: 'center' }); });
  },
});

/** Choices go through some of their options, one after the other. */
const STEP = 2.7, turn = (t: number, n: number) => { const i = Math.min(n - 1, Math.floor(t / STEP)), u = t - i * STEP; return { i, was: (i + n - 1) % n, in: ease(u, 0, 0.6), show: ease(u, 0, 0.4) * (1 - (n > 1 ? ease(u, STEP - 0.3, STEP) : 0)) }; };
const steps = kept(() => { const M1 = M, all = [1, 2, 3, 4].map((n) => (n === 1 ? M1 : { ...M1, nozzles: n })), q = all.map((d) => factsOf(d)); return { all, rows: [LENGTH, COST].map((r) => { const v = q.map((f, i) => r.of(f, all[i])), top = Math.max(...v); return { name: r.name, v: v.map((n) => (0.97 * n) / top) }; }) }; });
export const nozzles = (): Scene => ({
  key: 'nozzles', seconds: 4 * STEP, still: 3.5 * STEP, alt: 'A motor with one nozzle, then with two, three and four small ones. The tail gets shorter, and the motor costs more.',
  draw(p) {
    const { g, t } = p, { all, rows } = steps(), q = turn(t, 4), d = all[q.i], y = 96, k = 0.36, o = overall(all[0]); p.sheet(false); const X = (o.head + o.exitX) / 2, own = mid(d); p.motor(d, { x: 236 + (own - X) * k, y, k, lit: ['throat', 'cone', 'closure'], hush: 0.4 }); g.save(); g.setLineDash([8, 6]); lead(p, 236 + (o.exitX - X) * k, 22, 236 + (o.exitX - X) * k, 172, '#fff'); g.restore();
    const cx = 540, n = nozzlesOf(d), R = 58, r = (d.exitD / 2 / Math.sqrt(n)) * 0.6, a = setOf(d); void a; g.fillStyle = '#3b4045'; g.beginPath(); g.arc(cx, y, R, 0, 7); g.fill(); g.strokeStyle = '#8f979c'; g.lineWidth = 2; g.stroke(); for (let i = 0; i < n; i++) { const w = (i * 2 * Math.PI) / n - Math.PI / 2, off = n === 1 ? 0 : Math.min(R - r - 3, (r + 3) / Math.sin(Math.PI / n)); g.fillStyle = '#1b1210'; g.beginPath(); g.arc(cx + off * Math.cos(w), y + off * Math.sin(w), r, 0, 7); g.fill(); g.strokeStyle = INK.fire; g.lineWidth = 3; g.stroke(); g.fillStyle = INK.hot; g.beginPath(); g.arc(cx + off * Math.cos(w), y + off * Math.sin(w), r * 0.36, 0, 7); g.fill(); } word(p, n === 1 ? 'one' : ['two', 'three', 'four'][n - 2], cx, 188);
    follows(p, rows.map((v) => ({ name: v.name, v: mix(v.v[q.i ? q.was : 0], v.v[q.i], q.in), was: v.v[0] })));
  },
});

/** The front of one motor closed in four ways that all hold the same pressure. Each bar against the most of the four. */
const closed = kept(() => { const all = [{ ...M, plug: {} }, ...(['flat', 'ring', 'bolts'] as const).map((kind): MotorDesign => ({ ...M, front: { kind, ...(kind === 'flat' ? {} : { lid: 'flat' }) } }))], q = all.map((d) => factsOf(d)), rows = [LENGTH, MASS, COST].map((r) => { const v = q.map((f, i) => r.of(f, all[i])), top = Math.max(...v); return { name: r.name, v: v.map((n) => (0.97 * n) / top) }; }); return { all, rows }; });
export const front = (): Scene => ({
  key: 'front', seconds: 4 * STEP, still: 2.6 * STEP, alt: 'The front of a motor cut open, closed in four ways, one after the other: by a dome, by a flat end, by a lid with a spring ring and by a bolted lid. The dome is the longest and the lightest.',
  draw(p) {
    const { g, t } = p, { all, rows } = closed(), q = turn(t, 4), d = all[q.i], k = 0.86, y = 100, base = -M.grainLength / 2; p.sheet(false); g.save(); g.beginPath(); g.rect(0, 0, 640, 200); g.clip(); p.motor(d, { x: 300 + (mid(d) - base) * k, y, k, lit: ['case', 'plug', 'lid', 'lock'], hush: 0.45 }); g.restore();
    p.at(q.show, () => word(p, ['dome', 'flat end', 'spring ring', 'bolts'][q.i], 24, 30, 'left')); follows(p, rows.map((r) => ({ name: r.name, v: mix(r.v[q.i ? q.was : 0], r.v[q.i], q.in), was: r.v[0] })), 1, 232);
  },
});

const short = (s: string) => s.replace(/ (6Al-4V|7075-T6).*$|\/epoxy.*$/, '');
/** The wall that each material takes to hold the same pressure, with the mass and the price of that metal. */
const metals = kept(() => { const hold = factsOf(M).hold, keys = ['d6ac', 'titanium', 'aluminium', 'carbon'], all = keys.map((k) => sizeWall(setMetal(M, k), hold)), q = all.map((d) => factsOf(d)), tube = all.map((d) => d.wall * d.caseRho), money = keys.map((k) => CASE[k][0]), rows = ([['Wall', all.map((d) => d.wall)], ['Its weight', tube], ['Price per kg', money]] as [string, number[]][]).map(([name, v]) => { const top = Math.max(...v); return { name, v: v.map((n) => (0.97 * n) / top) }; }); void q; return { keys, all, rows }; });
export const caseMat = (): Scene => ({
  key: 'caseMat', seconds: 4 * STEP, still: 0.6 * STEP, alt: 'The wall of the case, enlarged, in four materials that all hold the same pressure: steel, titanium, aluminium and wound carbon. A stronger one needs less wall. The weight of the wall and the price of the material change with it.',
  draw(p) {
    const { t } = p, { keys, all, rows } = metals(), q = turn(t, 4), from = all[q.i ? q.was : 0], to = all[q.i], d = { ...to, wall: mix(from.wall, to.wall, q.in) }; p.sheet(false); const w = glass(p, d, 15, ['case'], 6); dim(p, w.x - 28, w.out, w.x - 28, w.wall, { tone: to.caseMat === 'carbon' ? '#fff' : '#0d3d68' }); p.at(q.show, () => word(p, short(CASE_METALS[keys[q.i]].name), 24, 190, 'left')); follows(p, rows.map((r) => ({ name: r.name, v: mix(r.v[q.i ? q.was : 0], r.v[q.i], q.in) })));
  },
});

/** Four of the propellants of the game: how much energy, how fast at 7 MPa, how many particles in the smoke. Each bar against the most of all of them. */
const mixes = kept(() => { const keys = ['a', 'e', 'c', 'i'], all = Object.values(PROPELLANTS), of: [string, (q: (typeof all)[number]) => number][] = [['Energy', (q) => q.cStar], ['Burn rate', (q) => q.a * 7 ** q.n], ['Smoke', (q) => q.ash]]; return { keys, rows: of.map(([name, f]) => { const top = Math.max(...all.map(f)); return { name, v: keys.map((k) => (0.97 * f(PROPELLANTS[k])) / top) }; }) }; });
export const propellant = (): Scene => ({
  key: 'propellant', seconds: 4 * STEP, still: 0.6 * STEP, alt: 'A burning motor with four propellants, one after the other. Bars show how much energy each has, how fast it burns and how much smoke it makes.',
  draw(p) {
    const { t } = p, { keys, rows } = mixes(), q = turn(t, 4), y = 78, k = 0.34, v = rows.map((r) => mix(r.v[q.i ? q.was : 0], r.v[q.i], q.in)); p.sheet(false); const m = p.motor({ ...M, propellant: keys[q.i] }, { x: 218, y, k, gas: 0.5 + 0.5 * v[0], lit: ['charge', 'case', 'throat', 'cone', 'closure'] }); smoke(p, m.exit + 22, y, 22, Math.min(1, 1.1 * v[2]), 270, 34); p.jet(m.exit - 2, y, m.exitR * 0.92, 0.45 + 0.55 * v[1], 180); p.at(q.show, () => word(p, PROPELLANTS[keys[q.i]].name.replace('Training p', 'P'), 24, 184, 'left')); follows(p, rows.map((r, i) => ({ name: r.name, v: v[i] })));
  },
});
