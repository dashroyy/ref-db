// The end spring of a free-standing charge over its temperature range (motor/charge-design): two springs with the same
// preload at assembly. In the cold the charge shrinks more than its case, and the stiff, short spring comes free; the
// soft, long one still holds. In the heat the stiff spring pushes much harder. Growth and preload are in
// src/lib/charge.ts. Computed here, for illustration only. Movements are drawn at 5 px for 1 mm.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { liftOffG, relativeGrowth, springPreload } from '../charge.ts';
import { motorSection, path, type Pt } from '../draw.ts';

export const CHARGESPRING = {
  ms: [3200, 4600, 4200, 4600],
  a: 22, b: 60, L: 800, rho: 1770, // bore and outside radius, length (mm) and density
  growth: { alphaP: 80e-6, alphaC: 12.3e-6 },
  t0: 20, cold: -40, hot: 60,
  stiff: { k: 600, x0: 1.5 }, soft: { k: 150, x0: 6 }, // N/mm and mm: 900 N at assembly for the two
  px: 5, cy: [104, 236], base: 50, end: 96, sup: 318, // the seat of the spring, the front of the charge at t0, the support
  chart: { x0: 592, x1: 838, y0: 66, y1: 246, fMax: 2.4 },
};
const O = CHARGESPRING, C = O.chart;
export const csMass = Math.PI * (O.b ** 2 - O.a ** 2) * O.L * 1e-9 * O.rho;
export const csGrow = (t: number) => relativeGrowth(O.growth, O.L, t - O.t0);
export const csForce = (s: 'stiff' | 'soft', t: number) => springPreload(O[s], O.growth, O.L, t - O.t0);
export const csLoose = (s: 'stiff' | 'soft', t: number) => Math.max(0, -(O[s].x0 + csGrow(t)));
export const csHold = (s: 'stiff' | 'soft', t: number) => liftOffG(csForce(s, t), csMass);
export const csMotor = O.cy.map((cy) => motorSection({ cy, xF: 70, xA: 332, ro: 44 }));
export const csR = { bore: 13, out: 32, in: 44 - 5.8 };
export const csX = (t: number) => C.x0 + ((C.x1 - C.x0) * (t - O.cold)) / (O.hot - O.cold);
export const csY = (n: number) => C.y1 - ((C.y1 - C.y0) * n) / 1000 / C.fMax;
const TS = Array.from({ length: 101 }, (_, i) => lerp(O.cold, O.hot, i / 100));
export const csLine = (s: 'stiff' | 'soft') => path(TS.map((t): Pt => [csX(t), csY(csForce(s, t))]), false);

/** A spring between x0 and x1 at the height y: straight ends and six slopes. */
const zig = (x0: number, x1: number, y: number) => {
  const a = 4, w = (x1 - x0 - 2 * a) / 6;
  return `M${r2(x0)},${r2(y)} H${r2(x0 + a)} ${Array.from({ length: 6 }, (_, i) => `L${r2(x0 + a + w * (i + 0.5))},${r2(y + (i % 2 ? 6 : -6))}`).join(' ')} L${r2(x1 - a)},${r2(y)} H${r2(x1)}`;
};
const STAT = ['Two springs with the same preload', 'Cold: the charge shrinks, and one spring lets go', 'A loose charge hits its support', 'Hot: the stiff spring pushes hard'];
const fmt = (v: number) => Math.round(v).toLocaleString('en-GB');

export function chargespring(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const t = k === 0 ? O.t0 : k === 1 ? lerp(O.t0, O.cold, ease(seg(u2, 0.05, 0.85))) : k === 2 ? O.cold : lerp(O.cold, O.hot, ease(seg(u4, 0.05, 0.85)));
  const grow = csGrow(t), out: State = {};
  // the shaking of step 3: the loose charge leaves its support and comes back three times
  const wave = k === 2 ? Math.max(0, Math.sin(seg(u3, 0.05, 0.95) * 6 * Math.PI)) : 0;
  const hit = k === 2 ? [1, 2, 3].reduce((m, i) => { const c = 0.05 + (0.9 * (2 * i - 1)) / 6; return Math.max(m, u3 >= c - 0.02 && u3 < c + 0.12 ? 1 - seg(u3, c, c + 0.12) : 0); }, 0) : 0;
  (['stiff', 'soft'] as const).forEach((s, i) => {
    const cy = O.cy[i], loose = csLoose(s, t), off = i === 0 ? -loose * O.px * wave : 0;
    const xL = O.end - grow * O.px + off, free = O.end + O[s].x0 * O.px, xs = Math.min(xL, free);
    const xR = O.sup + off, body = (q: 1 | -1) => `M${r2(xL)},${r2(cy + q * csR.bore)} H${r2(xR)} V${r2(cy + q * csR.out)} H${r2(xL)} Z`;
    out[`c${i}`] = { d: `${body(-1)} ${body(1)}` }; out[`h${i}`] = { d: `${body(-1)} ${body(1)}` };
    out[`s${i}`] = { d: [-1, 1].map((q) => zig(O.base, xs, cy + q * 22.5)).join(' ') };
    const F = csForce(s, t);
    out[`f${i}`] = { text: F > 0 ? `${fmt(F)} N · holds up to ${csHold(s, t).toFixed(1)} g` : `0 N · loose by ${loose.toFixed(1)} mm`, fill: F > 0 ? 'var(--rd-ink)' : 'var(--rd-accent)' };
    out[`d${i}`] = { cx: r2(csX(t)), cy: r2(csY(F)) };
  });
  const lo = k === 0 ? O.t0 : k === 1 ? t : O.cold, hi = k < 3 ? O.t0 : Math.max(O.t0, t);
  return {
    ...out,
    stat: { text: STAT[k] },
    rd: { text: Math.abs(grow) < 0.05 ? `${Math.round(t)} °C · as assembled`.replace('-', '−') : `${Math.round(t)} °C · charge ${Math.abs(grow).toFixed(1)} mm ${grow < 0 ? 'shorter' : 'longer'} against its case`.replace('-', '−') },
    wipe: { x: r2(csX(lo) - 1), width: r2(csX(hi) - csX(lo) + 2) },
    hit: { opacity: r2(hit) },
    intro: { opacity: r2(k === 0 ? 0.35 + 0.65 * seg(u1, 0, 0.5) : 1) },
    names: { opacity: r2(k === 3 ? seg(u4, 0.85, 1) : 0) },
  };
}
