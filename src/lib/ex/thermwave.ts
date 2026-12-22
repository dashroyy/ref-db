// A daily and a seasonal temperature wave in two case-bonded grains of one shape (verify/thermal-cycles): the 300 mm
// grain of the worked example and a 3 m grain. The day crosses the web of the small grain and dies in the outer part of
// the large one; the season fills both. Temperature: periodicConduction(); bore strain: boreCycles(), both of
// src/lib/thermalcycles.ts. The case is taken at the air temperature.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { boreCycles, cabs, DAY, omegaOf, penetration, periodicConduction, YEAR, type Section } from '../thermalcycles.ts';

type C = [number, number];
const alphaP = 0.45 / (1770 * 1250), alphaI = 0.25 / (1100 * 2000); // the illustrative propellant and the EPDM of the page
const small: Section = { a: 0.05, b: 0.15, kP: 0.45, alphaP, tI: 0.002, kI: 0.25, alphaI };
const large: Section = { ...small, a: 0.5, b: 1.5, tI: 0.006 };
export const THERMWAVE = {
  ms: [4000, 5200, 5800, 6000],
  small, large,
  strain: [100e-6, 12.3e-6] as [number, number], // expansion of the propellant and of the case, 1/K
  cx: [160, 586], y0: 196, rg: 122, ri: 126, rc: 132, ra: 150, // the two half sections, px
  // the depths of the colour stops from the bond, mm
  depth: [[0, 7, 14, 21, 28, 36, 44, 52, 60, 68, 76, 84, 92, 100], [0, 15, 30, 45, 60, 80, 105, 135, 170, 210, 260, 330, 500, 1000]],
  yc: 322, amp: 40,
  day: { x0: 62, x1: 350, a: -6, b: 36 }, // hours after the coldest air
  year: { x0: 530, x1: 746, a: -3, b: 12 }, // months after the coldest day
};
const O = THERMWAVE;
export const twDelta = penetration(alphaP, omegaOf(DAY)) * 1000;

/** One grain and one period: the wave at the bond, at the bore and at the colour stops, and the gain and lag of the bore strain. */
const wave = (s: Section, depth: number[], period: number) => {
  const nP = 400, w = periodicConduction(s, omegaOf(period), nP);
  const dP = (s.b - s.a) / nP / 2, dI = s.tI / 12 / 2; // half cells on the two sides of the bond
  const gP = s.kP / dP, gI = s.kI / dI;
  const bond = [0, 1].map((j) => (gP * w.theta[nP - 1][j] + gI * w.theta[nP][j]) / (gP + gI)) as C;
  const at = (x: number): C => {
    const q = (s.b - s.a - x / 1000) / (2 * dP) - 0.5; // the place among the cell centres, from the bore
    if (q <= 0) return w.theta[0];
    if (q >= nP - 1) { const v = Math.min(1, (q - nP + 1) * 2); return [0, 1].map((j) => lerp(w.theta[nP - 1][j], bond[j], v)) as C; }
    const i = Math.floor(q);
    return [0, 1].map((j) => lerp(w.theta[i][j], w.theta[i + 1][j], q - i)) as C;
  };
  const b = boreCycles(s, O.strain[0], O.strain[1], 0, { Tmean: 0, As: 1, Ad: 1 })[period === DAY ? 'day' : 'season'];
  return { bond, bore: w.theta[0], stops: depth.map(at), at, gain: b.gain, lag: (b.lag / (2 * Math.PI)) * period };
};
type Wave = ReturnType<typeof wave>;
let kept: { day: Wave[]; year: Wave[] } | undefined;
/** [small, large] for the day and for the year. Solved once, at the first call. */
export const twWaves = () => (kept ??= {
  day: [wave(small, O.depth[0], DAY), wave(large, O.depth[1], DAY)],
  year: [wave(small, O.depth[0], YEAR), wave(large, O.depth[1], YEAR)],
});

/** The temperature at the time t (s) after the coldest air, as a fraction of the air amplitude. Negative is colder. */
export const twTemp = (q: C, t: number, period: number) => {
  const a = omegaOf(period) * t;
  return -(q[0] * Math.cos(a) - q[1] * Math.sin(a));
};
/** The bore strain at the time t, as a fraction of its swing in a very slow cycle. Positive is tension. */
export const twStrain = (w: Wave, t: number, period: number) => w.gain * Math.cos(omegaOf(period) * (t - w.lag));

const HOUR = 3600, MONTH = YEAR / 12;
export const twX = (c: { x0: number; x1: number; a: number; b: number }, v: number) => c.x0 + ((c.x1 - c.x0) * (v - c.a)) / (c.b - c.a);
export const twY = (v: number) => O.yc - O.amp * v;
const pct = (q: C) => `±${Math.round(100 * cabs(q))}%`;

const STAT = [
  'The cold enters both grains from the case',
  'Small grain: the day crosses the whole web',
  'Large grain: the day dies in the outer part',
  'Days stay near the case, seasons fill both grains',
];

export function thermwave(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const { day, year } = twWaves();
  // the clocks: hours after the coldest air, and months after the coldest day
  const h = k === 0 ? lerp(-6, 0, u1) : k === 1 ? lerp(0, 12, u2) : lerp(12, 36, k === 2 ? u3 : 1);
  const mo = lerp(-3, 12, seg(u4, 0.14, 0.84)), mix = k === 3 ? ease(seg(u4, 0, 0.12)) : 0;
  const now = (g: 0 | 1, pick: (w: Wave) => C) => lerp(twTemp(pick(day[g]), h * HOUR, DAY), twTemp(pick(year[g]), mo * MONTH, YEAR), mix);
  const tone = (v: number) => ({ c: v < 0 ? 'var(--rd-blue)' : 'var(--rd-hot)', o: r2(0.92 * Math.min(1, Math.abs(v))) });
  const stop = (g: 0 | 1, i: number) => { const q = tone(now(g, (w) => w.stops[i])); return { 'stop-color': q.c, 'stop-opacity': q.o }; };
  const air = tone(now(0, () => [1, 0]));
  const yr = k === 3 && u4 > 0.07;
  const W = yr ? year : day;
  const dD = h * HOUR, dY = mo * MONTH, xD = r2(twX(O.day, h)), xY = r2(twX(O.year, mo));
  const y = (v: number) => r2(twY(v));
  const hr = (v: number) => (v / HOUR).toFixed(v < 5 * HOUR ? 1 : 0);
  const [s, l] = day;
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 3 ? (yr ? `season, bore strain: small ${Math.round(100 * year[0].gain)}%, large ${Math.round(100 * year[1].gain)}%` : 'the clock now runs for a year')
        : k === 2 && h > 20 ? `large bore strain: ${Math.round(100 * l.gain)}% of a slow cycle, ${hr(l.lag)} h late`
        : k === 1 && dD > s.lag ? `small bore strain: ${Math.round(100 * s.gain)}% of a slow cycle, ${hr(s.lag)} h late`
        : h < -0.05 ? `${(-h).toFixed(1)} h before the coldest air` : k === 0 || h < 0.05 ? 'the air is at its coldest' : `${h.toFixed(1)} h after the coldest air`,
    },
    aira: { fill: air.c, 'fill-opacity': air.o }, airb: { fill: air.c, 'fill-opacity': air.o },
    a0: stop(0, 0), a1: stop(0, 1), a2: stop(0, 2), a3: stop(0, 3), a4: stop(0, 4), a5: stop(0, 5), a6: stop(0, 6),
    a7: stop(0, 7), a8: stop(0, 8), a9: stop(0, 9), a10: stop(0, 10), a11: stop(0, 11), a12: stop(0, 12), a13: stop(0, 13),
    b0: stop(1, 0), b1: stop(1, 1), b2: stop(1, 2), b3: stop(1, 3), b4: stop(1, 4), b5: stop(1, 5), b6: stop(1, 6),
    b7: stop(1, 7), b8: stop(1, 8), b9: stop(1, 9), b10: stop(1, 10), b11: stop(1, 11), b12: stop(1, 12), b13: stop(1, 13),
    bonda: { text: `bond ${pct(W[0].bond)}` }, bondb: { text: `bond ${pct(W[1].bond)}` },
    borea: { text: pct(W[0].bore) }, boreb: { text: pct(W[1].bore) },
    wday: { width: r2(xD - O.day.x0) },
    dair: { cx: xD, cy: y(Math.cos(omegaOf(DAY) * dD)) },
    dsm: { cx: xD, cy: y(twStrain(s, dD, DAY)) },
    dlg: { cx: xD, cy: y(twStrain(l, dD, DAY)) },
    pks: { opacity: k === 0 ? 0 : k === 1 ? r2(seg(h, 2.75, 4)) : 1 },
    pkl: { opacity: k < 2 ? 0 : k === 2 ? r2(seg(h, 18, 20)) : 1 },
    yearg: { opacity: r2(0.35 + 0.65 * mix) },
    wyr: { width: r2(xY - O.year.x0) },
    yall: { cx: xY, cy: y(Math.cos(omegaOf(YEAR) * dY)), opacity: r2(mix) },
    ylab: { opacity: r2(seg(u4, 0.78, 0.86)) },
    todo: { opacity: r2(seg(u4, 0.86, 0.97)) },
  };
}
