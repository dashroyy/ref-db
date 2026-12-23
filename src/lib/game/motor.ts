// The game's motor: a design, and what happens when it fires. It joins functions that the topic pages already use
// (burn-back, the pressure balance, Lamé, the ideal nozzle), so a formula is never written twice.
// Units: mm, MPa, s, N, kg, °C. Quasi-steady: no ignition transient or erosive burning yet.
// The propellant is invented for the game, with the textbook-level values of the site's worked example.

import { burnBack, performance, portOutline, type BurnBack, type Port } from '../grain.ts';
import { hoopLame, pLame } from '../pv.ts';
import { thrustCoefficient, divergence, machFromArea } from '../nozzle.ts';
import { constantPort } from '../erosive.ts';

export const GAME_PROPELLANT = { name: 'Training propellant A', rhoP: 1770, a: 4, n: 0.35, cStar: 1540, gamma: 1.2, sigmaP: 0.0013 };
export const T_REF = 20; // °C, the temperature at which `a` holds
export const P_AMB = 0.1013; // MPa

export interface MotorDesign {
  caseOd: number; wall: number; // mm
  uts: number; jointEff: number; caseRho: number; // MPa, 0–1, kg/m³
  insulation: number; // mm, on the cylinder
  grainLength: number; port: Port;
  throatD: number; exitD: number; coneDeg: number;
  caseMat?: string; // sandbox: a key of CASE_METALS (contract.ts); the numbers above already hold its properties
  burn?: { r7: number; n: number }; // sandbox: burn rate at 7 MPa (mm/s) and pressure exponent, in place of the propellant's own
}

/** The burn law of a design: rate coefficient (mm/s at 1 MPa) and exponent. */
export const burnLaw = (d: MotorDesign) => (d.burn ? { a: d.burn.r7 / 7 ** d.burn.n, n: d.burn.n } : { a: GAME_PROPELLANT.a, n: GAME_PROPELLANT.n });

/** Cracks that run along the whole charge from the port surface. Both faces burn. */
export interface Cracks { count: number; depth: number }
/** Throat erosion, radial: `rate` mm/s at the pressure `pRef`, rising as p^m. The illustrative values of the nozzle page. */
export const THROAT_WEAR = { rate: 0.1, pRef: 7, m: 0.8 };
/** `weldFlaw`: depth (mm) of a long lack-of-fusion flaw in the seam. The wall left under it carries the hoop load. */
/** `built`: this motor against its drawing, as ratios (1 is nominal): burn rate, burning area, throat area, wall, strength. */
export interface Built { rate: number; area: number; throat: number; wall: number; strength: number }
export interface FiringConditions { tempC: number; cracks?: Cracks; weldFlaw?: number; built?: Built; wear?: number }

export interface Frame { t: number; y: number; p: number; F: number; hoop: number; throat: number } // throat: diameter, mm
export interface Firing {
  frames: Frame[]; // ends at the burst if there is one
  burst: { t: number; p: number; y: number } | null;
  burstPressure: number; // MPa, of the case as built
  peak: number; // MPa, reached
  burnTime: number; impulse: number; // s, N·s, up to the end of the frames
  propMass: number;
  areaRatio: number; // largest ÷ smallest burning area over the main burn, without cracks
}

/** The motor of the look test. It meets the impulse, diameter and burning-area lines of the sample contract. */
export const LOOK_MOTOR: MotorDesign = {
  caseOd: 200, wall: 1.2, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 4.8,
  grainLength: 900, port: { kind: 'star', points: 6, tipD: 120, valleyD: 60 },
  throatD: 42.9, exitD: 121.4, coneDeg: 15,
};

export const caseRi = (d: MotorDesign) => d.caseOd / 2 - d.wall;
export const grainOd = (d: MotorDesign) => 2 * (caseRi(d) - d.insulation);

/**
 * Burning area added by the cracks at a web y. The port surface and the crack tip advance together, so the depth stays
 * the same until the tip reaches the case; after that only the propellant that is left can burn.
 */
export const crackArea = (c: Cracks | undefined, length: number, web: number, y: number) =>
  c ? 2 * c.count * length * Math.max(0, Math.min(c.depth, web - y)) : 0;

/**
 * Fire the motor. The case bursts when the pressure reaches the Lamé burst pressure of the wall, or of the wall that is
 * left under a long weld flaw. That is net-section strength: right for a thin, tough wall, not for a brittle one.
 */
export function fire(d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBack({ od: grainOd(d), length: d.grainLength, segments: 1, burningEnds: 0, port: d.port })): Firing {
  const as = c.built ?? { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 };
  const pr = { ...GAME_PROPELLANT, ...burnLaw(d) }, prop = { rhoP: pr.rhoP, a: pr.a * as.rate * Math.exp(pr.sigmaP * (c.tempC - T_REF)), n: pr.n, cStar: pr.cStar };
  const gone = bb.steps.findIndex((s) => !(s.burnArea > 0)), burning = gone < 0 ? bb.steps : bb.steps.slice(0, gone + 1); // stop at the first step with no charge left
  const steps = burning.map((s) => ({ ...s, burnArea: s.burnArea > 0 ? s.burnArea * as.area + crackArea(c.cracks, d.grainLength, bb.web, s.y) : 0 }));
  const throatD = d.throatD * Math.sqrt(as.throat);
  const trace = performance({ ...bb, steps }, prop, throatD, 1).trace;
  const ri = caseRi(d), ro = ri + d.wall * as.wall, wear = c.wear ?? THROAT_WEAR.rate;
  const burstPressure = pLame(d.uts * d.jointEff * as.strength, ri, Math.max(ri, ro - (c.weldFlaw ?? 0)));
  const thrust = (p: number, D: number) => (p > 4 * P_AMB ? Math.max(0, thrustCoefficient(pr.gamma, (d.exitD / D) ** 2, p, P_AMB, divergence(d.coneDeg)).cf * p * ((Math.PI * D * D) / 4)) : 0);
  const at_ = (t: number, y: number, p: number, D: number): Frame => ({ t, y, p, F: thrust(p, D), hoop: hoopLame(p, ri, ro), throat: D });
  // The throat wears: p falls as (D0/D)^(2/(1−n)), and each step of web then takes (p0/p)^n times as long
  let D = throatD, clock = 0;
  const worn = trace.map((q, i) => {
    const drop = (throatD / D) ** (2 / (1 - pr.n)), dt = i ? (q.t - trace[i - 1].t) * drop ** -pr.n : 0, p = q.p * drop;
    clock += dt; D += 2 * wear * (p / THROAT_WEAR.pRef) ** THROAT_WEAR.m * dt;
    return { t: clock, y: q.y, p, D };
  });

  const frames: Frame[] = [];
  let burst: Firing['burst'] = null, impulse = 0;
  for (let i = 0; i < worn.length; i++) {
    const q = worn[i];
    let f = at_(q.t, q.y, q.p, q.D);
    if (q.p >= burstPressure) {
      const b = worn[i - 1], k = b ? (burstPressure - b.p) / (q.p - b.p) : 0;
      f = b ? at_(b.t + k * (q.t - b.t), b.y + k * (q.y - b.y), burstPressure, b.D + k * (q.D - b.D)) : at_(0, 0, burstPressure, throatD);
      burst = { t: f.t, p: burstPressure, y: f.y };
    }
    const prev = frames[frames.length - 1];
    if (prev) impulse += ((f.F + prev.F) / 2) * (f.t - prev.t);
    frames.push(f);
    if (burst) break;
  }
  const main = bb.steps.filter((s) => s.burnArea > 0 && s.y <= bb.web + 1e-9).map((s) => s.burnArea);
  return {
    frames, burst, burstPressure, impulse, peak: Math.max(...frames.map((f) => f.p)), burnTime: frames[frames.length - 1].t,
    propMass: bb.propVolume * 1e-9 * pr.rhoP, areaRatio: Math.max(...main) / Math.min(...main),
  };
}

/** The state at a time t, by linear interpolation; zero outside the firing. */
export function frameAt(f: Firing, t: number): Frame {
  const a = f.frames, last = a[a.length - 1];
  if (t < 0) return { ...a[0], t, p: 0, F: 0, hoop: 0 };
  if (t >= last.t) return { ...last, t, p: 0, F: 0, hoop: 0 };
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m].t <= t) lo = m; else hi = m; }
  const k = (t - a[lo].t) / (a[hi].t - a[lo].t || 1), mix = (x: number, y: number) => x + k * (y - x);
  return { t, y: mix(a[lo].y, a[hi].y), p: mix(a[lo].p, a[hi].p), F: mix(a[lo].F, a[hi].F), hoop: mix(a[lo].hoop, a[hi].hoop), throat: mix(a[lo].throat, a[hi].throat) };
}

/**
 * The radius of the burning surface at each angle after a web y has burned, for drawing the charge. Each point of the
 * port outline spreads as a circle of radius y (Huygens), and the surface is the outermost of them, cut at the case.
 */
export function portRadii(port: Port, y: number, angles: number[], R: number, ds = 0.5): number[] {
  const pts = portOutline(port, ds);
  const polar = pts.map(([px, py]) => ({ a: Math.atan2(py, px), r: Math.hypot(px, py) })).sort((u, v) => u.a - v.a);
  return angles.map((ang) => {
    const a = Math.atan2(Math.sin(ang), Math.cos(ang)), ex = Math.cos(a), ey = Math.sin(a);
    let i = polar.findIndex((q) => q.a >= a);
    if (i < 0) i = 0;
    const q = polar[i], b = polar[(i + polar.length - 1) % polar.length], span = (q.a - b.a + 2 * Math.PI) % (2 * Math.PI);
    let r = span > 0 ? b.r + ((q.r - b.r) * ((a - b.a + 2 * Math.PI) % (2 * Math.PI))) / span : q.r;
    if (y > 0) for (const [px, py] of pts) {
      const c = px * ey - py * ex;
      if (Math.abs(c) <= y) r = Math.max(r, px * ex + py * ey + Math.sqrt(y * y - c * c));
    }
    return Math.min(R, r);
  });
}

/**
 * Mach number in a port of constant area at a fraction f of its length, with gas added evenly along it and a Mach number
 * Me at its end. The mass flux grows as f, and p(1 + γM²) is constant, so M√(1 + (γ−1)M²/2)/(1 + γM²) grows as f too.
 */
export function portMach(f: number, Me: number, g: number) {
  const flux = (M: number) => (M * Math.sqrt(1 + ((g - 1) / 2) * M * M)) / (1 + g * M * M), want = Math.max(0, Math.min(1, f)) * flux(Me);
  let lo = 0, hi = Me;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (flux(m) < want) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** One-dimensional Mach number for a flow area A (mm²): in the port at a fraction f, or in the nozzle on either side of the throat. */
export function machAt(d: MotorDesign, where: { portArea: number; f: number } | { area: number; downstream: boolean }) {
  const At = (Math.PI * d.throatD ** 2) / 4, g = GAME_PROPELLANT.gamma;
  if ('portArea' in where) return portMach(where.f, constantPort(Math.max(1, where.portArea / At), g).M, g);
  return machFromArea(Math.max(1, where.area / At), g, where.downstream);
}
