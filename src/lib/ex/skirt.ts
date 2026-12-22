// The load path of a firing motor (joints/load-paths), on the worked example of the page: the pressure loads close
// inside the case, the throat leaves a difference (the thrust), the motor itself takes most of it at ignition, and the
// forward skirt gets more and more of it while the propellant burns. All forces from src/lib/loadpath.ts.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { endLoad, flightLoads, pressureLoads, ringBoltLoads } from '../loadpath.ts';
import { motorSection } from '../draw.ts';

const cy = 186;
export const SKIRT = {
  ms: [3800, 4200, 4400, 5600],
  // the worked example of the page: MPa, mm, kg, N·mm
  p: 10, D: 300, cf: 1.5, dt: 50, dn: 110, Ds: 260, m0: 137.81, m1: 26.61, pay: 50, M: 3e6, nb: 16, Db: 280,
  cy, ro: 72, xF: 180, xA: 410, xs: 118, // the drawing: radius, ends of the cylinder, the joint to the payload
  px: 17 / 29.45, mid: 13, // band width in px for 1 kN, and the distance of its middle from the case
  bar: { x: 652, w: 176, max: 707 },
  ch: { x0: 652, x1: 838, y0: 78, y1: 262, max: 30 },
};
const K = SKIRT;

export const skLoads = pressureLoads(K.p, K.D, K.cf, K.dt, K.dn, K.Ds);
/** The pressure times the throat area alone, N. The nozzle multiplies it by the thrust coefficient. */
export const skThroat = endLoad(K.p, K.dt);
/** The propellant mass, kg, and the loads when the fraction q of it is left. */
export const skProp = K.m0 - K.m1;
export const skAt = (q: number) => flightLoads(skLoads.F, K.m1 + skProp * q, K.pay);
export const skStart = skAt(1), skEnd = skAt(0);
/** The worst bolt tension of the attach ring under the bending of the page, with no thrust and at burnout, N. */
export const skBolt = { none: ringBoltLoads(0, K.M, K.nb, K.Db).maxTension, end: ringBoltLoads(skEnd.skirt, K.M, K.nb, K.Db).maxTension };

export const skMotor = (() => {
  const wall = 5, i1 = 4.4, R1 = K.ro - wall - i1, R0 = 18;
  return { ...motorSection({ cy, xF: K.xF, xA: K.xA, ro: K.ro, wall, ins: [5.4, i1, 11], bore: [R0, R0], rFwd: 18 }), R0, R1, dome: 0.64 * K.ro };
})();
/** The bore radius of the drawing when the fraction q of the propellant is left: the burned area grows with the burned mass. */
export const skR = (q: number) => Math.sqrt(skMotor.R0 ** 2 + (skMotor.R1 ** 2 - skMotor.R0 ** 2) * (1 - q));

const { ch: C } = K;
export const skX = (q: number) => C.x0 + (C.x1 - C.x0) * (1 - q);
export const skY = (kN: number) => C.y1 - ((C.y1 - C.y0) * kN) / C.max;

/** The band of force beside the wall (s = -1 top, 1 bottom), from the aft end to the arrowhead beside the payload. */
export function skBand(skirt: number, s: 1 | -1) {
  const a = (skLoads.F / 2000) * K.px, b = (skirt / 2000) * K.px, y = cy + s * (K.ro + K.mid), x = K.xs - 12;
  return `M${K.xA},${r2(y - a)} L${K.xF},${r2(y - b)} H${x} V${r2(y - b - 3.5)} L${r2(x - 12 - b)},${y} L${x},${r2(y + b + 3.5)} V${r2(y + b)} H${K.xF} L${K.xA},${r2(y + a)} Z`;
}

const kN = (f: number) => (f / 1000).toFixed(1);
const STAT = ['The pressure loads close inside the case', 'The throat is a hole, and that gives the thrust', 'At ignition, the motor takes most of the thrust', 'The same thrust loads the skirt more and more'];

export function skirt(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const M = skMotor, B = K.bar;
  const p = ease(seg(u1, 0.05, 0.5));
  const cut = ease(seg(u2, 0, 0.12)), thr = ease(seg(u2, 0.14, 0.38)), dif = ease(seg(u2, 0.45, 0.75));
  const swap = ease(seg(u3, 0, 0.12)), flow = ease(seg(u3, 0.14, 0.62)), split = ease(seg(u3, 0.6, 0.8));
  const q = 1 - ease(seg(u4, 0.05, 0.85));
  const L = skAt(q), R = skR(q), d = R - M.R0;
  const w = (f: number) => (B.w * f) / 1000 / B.max;
  const burn = `M${r2(M.xEnd - 330 - d)},${r2(cy - R)} H${r2(M.xEnd + 120)} V${r2(cy + R)} H${r2(M.xEnd - 330 - d)} Z`;
  const xw = lerp(K.xA + 2, 60, flow);
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? `${(K.p * p).toFixed(1)} MPa on all the inside surfaces`
        : k === 1 ? `${kN(skLoads.fwd)} − ${kN(skLoads.aft)} = ${kN(skLoads.F)} kN of thrust`
        : k === 2 ? `${skProp.toFixed(0)} kg of propellant · ${skStart.g.toFixed(1)} g · skirt ${kN(skStart.skirt)} kN`
        : `${(skProp * q).toFixed(0)} kg of propellant left · ${L.g.toFixed(1)} g · skirt ${kN(L.skirt)} kN`,
    },
    burng: { d: burn, opacity: r2(seg(u4, 0, 0.05)) }, // the gas below fills the bore until the grain starts to burn away
    front: { d: `M60,${r2(cy - R)} H${r2(M.xEnd + 6 + d * 0.5)} M60,${r2(cy + R)} H${r2(M.xEnd + 6 + d * 0.5)}`, opacity: r2(p * seg(q, 0, 0.08)) },
    glab: { opacity: r2(1 - seg(d, 6, 14)) },
    gasb: { opacity: r2(0.15 + 0.85 * p) },
    plume: { opacity: r2(p) },
    press: { opacity: r2(p * (1 - swap)) },
    mid: { opacity: r2(1 - thr) },
    wall: { opacity: r2(ease(seg(u1, 0.5, 0.7)) * (1 - cut)) },
    open: { opacity: r2(thr * (1 - swap)) },
    bars: { opacity: r2(1 - swap) },
    fwd: { width: r2(w(skLoads.fwd) * p) }, aft: { width: r2(w(skLoads.aft) * p) },
    vf: { text: `forward end: ${((skLoads.fwd * p) / 1000).toFixed(0)} kN` }, va: { text: `aft end: ${((skLoads.aft * p) / 1000).toFixed(0)} kN` },
    dif: { opacity: r2(dif) },
    wipe: { x: r2(xw), width: r2(K.xA + 4 - xw) },
    bt: { d: skBand(L.skirt, -1) }, bb: { d: skBand(L.skirt, 1) },
    lt: { opacity: r2(ease(seg(u3, 0.14, 0.26))) },
    lm: { opacity: r2(split) }, lp: { opacity: r2(split) },
    tm: { text: `the motor takes ${kN(L.motor)} kN` }, tp: { text: `payload: ${kN(L.skirt)} kN` },
    chart: { opacity: r2(ease(seg(u3, 0.1, 0.24))) },
    area: { width: r2(k > 2 ? skX(q) - C.x0 : 0) },
    dot: { cx: r2(skX(q)), cy: r2(skY(L.skirt / 1000)), opacity: r2(split) },
    end: { opacity: r2(k > 2 ? ease(seg(u4, 0.85, 0.97)) : 0) },
  };
}
