// The game's motor: a design, and what happens when it fires. It joins functions that the topic pages already use
// (burn-back, the flow along the port with erosive burning, Lamé, the nozzle), so a formula is never written twice.
// Units: mm, MPa, s, N, kg, °C. Quasi-steady: no ignition transient.
// The propellant is invented for the game, with the textbook-level values of the site's worked example.

import { burnBack, portOutline, type BurnBack, type GrainGeometry, type Port } from '../grain.ts';
import { hoopLame, pLame } from '../pv.ts';
import { thrustCoefficient, divergence, machFromArea } from '../nozzle.ts';
import { constantPort } from '../erosive.ts';
import { burnPort, type PortBurn } from './portburn.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PROPELLANTS, SEALS, type Propellant } from './stock.ts';
import type { Make } from './make.ts';

export const GAME_PROPELLANT = PROPELLANTS.a;
export const T_REF = 20; // °C, the temperature at which `a` holds
export const P_AMB = 0.1013; // MPa

export interface MotorDesign {
  caseOd: number; wall: number; // mm
  uts: number; jointEff: number; caseRho: number; // MPa, 0–1, kg/m³
  insulation: number; // mm, on the cylinder
  grainLength: number; port: Port;
  throatD: number; exitD: number; coneDeg: number;
  // The rest is for the sandbox. Without it the motor is the one of the contract. Materials are keys of stock.ts.
  caseMat?: string; // `uts`, `jointEff` and `caseRho` above already hold its properties
  insul?: string; insert?: string; coneMat?: string; closureMat?: string; sealMat?: string; propellant?: string;
  mix?: Partial<Pick<Propellant, 'rhoP' | 'cStar' | 'gamma' | 'sigmaP' | 'tFlame'>>; // changes to the chosen propellant
  dome?: number; // depth of the domes ÷ their radius; 0.5 is a 2:1 ellipse, 1 a hemisphere
  domeWall?: number; // wall of the domes ÷ wall of the tube, 1 to 2
  endInsulation?: number; // mm, on the domes and behind the charge, where the insulation is bare from ignition
  make?: Make; // how the motor is made and inspected
  joint?: 'flange' | 'thread'; bolts?: { n: number; size: number; cls: string }; // how the aft closure is held
  segments?: number; ends?: 0 | 1 | 2; // pieces that the charge is cast in, and how many ends of each one burn
  name?: string; paint?: string; // for the look only: words on the case, and a key of PAINTS
  burn?: { r7: number; n: number }; // burn rate at 7 MPa (mm/s) and pressure exponent, in place of the propellant's own
}

/** The burn law of a design: rate coefficient (mm/s at 1 MPa) and exponent. */
export const burnLaw = (d: MotorDesign) => { const p = PROPELLANTS[d.propellant ?? 'a'] ?? GAME_PROPELLANT; return d.burn ? { a: d.burn.r7 / 7 ** d.burn.n, n: d.burn.n } : { a: p.a, n: p.n }; };
/** The propellant of a design, with the player's own changes. */
export const propOf = (d: MotorDesign): Propellant => ({ ...(PROPELLANTS[d.propellant ?? 'a'] ?? GAME_PROPELLANT), ...d.mix, ...burnLaw(d) });
/** How the charge is divided. The segments share the length of the charge, with a gap of 8 mm (in a 200 mm motor) between them. */
export function segmentsOf(d: MotorDesign) {
  const n = d.segments ?? 1, gap = n > 1 ? 0.04 * d.caseOd : 0; return { n, ends: d.ends ?? 0, gap, each: (d.grainLength - (n - 1) * gap) / n };
}
export function grainOf(d: MotorDesign): GrainGeometry { const s = segmentsOf(d); return { od: grainOd(d), length: s.each, segments: s.n, burningEnds: s.ends, port: d.port }; }
export const metalOf = (d: MotorDesign) => CASE_METALS[d.caseMat ?? 'd6ac'] ?? CASE_METALS.d6ac;
export const insulOf = (d: MotorDesign) => INSULATION[d.insul ?? 'epdm'] ?? INSULATION.epdm, insertOf = (d: MotorDesign) => INSERTS[d.insert ?? 'graphite'] ?? INSERTS.graphite, coneOf = (d: MotorDesign) => CONES[d.coneMat ?? 'cphen'] ?? CONES.cphen;
export const closureOf = (d: MotorDesign) => CLOSURES[d.closureMat ?? 'al'] ?? CLOSURES.al, sealOf = (d: MotorDesign) => SEALS[d.sealMat ?? 'fkm'] ?? SEALS.fkm;

/** Cracks that run along the whole charge from the port surface. Both faces burn. */
export interface Cracks { count: number; depth: number }
/** Throat erosion, radial: `rate` mm/s at the pressure `pRef`, rising as p^m. The illustrative values of the nozzle page. */
export const THROAT_WEAR = { rate: 0.1, pRef: 7, m: 0.8 };
/** `weldFlaw`: depth (mm) of a long lack-of-fusion flaw in the seam. The wall left under it carries the hoop load. */
/** `built`: this motor against its drawing, as ratios (1 is nominal): burn rate, burning area, throat area, wall, strength. */
export interface Built { rate: number; area: number; throat: number; wall: number; strength: number }
export interface FiringConditions {
  tempC: number; cracks?: Cracks; weldFlaw?: number; built?: Built; wear?: number;
  holds?: boolean; // for the study of a design: nothing can burst
  erosion?: number; // scale of the erosive burning: 1 by default, 0 is off (the gas still speeds up along the port)
}

/**
 * `p` is the pressure that drives the nozzle and `pHead` the pressure at the front of the charge, which the case has to hold.
 * `y` is the web burned at the front and `yAft` at the aft end; `eta` is the burn rate at the aft end ÷ that of still gas.
 */
export interface Frame { t: number; y: number; p: number; F: number; hoop: number; throat: number; pHead: number; yAft: number; eta: number } // throat: diameter, mm
export interface Firing {
  frames: Frame[]; // ends at the burst if there is one
  burst: { t: number; p: number; y: number } | null;
  weakest: Weak; // the part that would go first
  burstPressure: number; // MPa, of the case as built
  peak: number; // MPa, reached, at the front of the charge
  burnTime: number; impulse: number; // s, N·s, up to the end of the frames
  action: number; // s, the burn time to quote: from 10% of the peak on the way up to 10% on the way down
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
/** Insulation on the domes and behind the charge, mm. Without a value of its own it is twice that of the tube. */
export const endInsulOf = (d: MotorDesign) => d.endInsulation ?? 2 * d.insulation, domeWallOf = (d: MotorDesign) => d.domeWall ?? 1;
export const grainOd = (d: MotorDesign) => 2 * (caseRi(d) - d.insulation);

/**
 * Burning area added by the cracks at a web y. The port surface and the crack tip advance together, so the depth stays
 * the same until the tip reaches the case; after that only the propellant that is left can burn.
 */
export const crackArea = (c: Cracks | undefined, length: number, web: number, y: number) =>
  c ? 2 * c.count * length * Math.max(0, Math.min(c.depth, web - y)) : 0;

export type Weak = 'case' | 'dome' | 'closure';
/**
 * The pressure at which each part would fail, MPa. Case: Lamé. Dome: at its crown an ellipse of depth ratio r carries
 * 1/(2r) of the hoop stress of the tube in membrane theory, so a dome flatter than 2:1 fails first. Closure: the bolts in
 * tension, or half of the length of a thread in shear at 0.577 of the strength of the weaker part. The closure counts
 * only when the design says how it is held; bending of the flange, prying and preload are left out.
 */
export function strengths(d: MotorDesign, as: Pick<Built, 'wall' | 'strength'> = { wall: 1, strength: 1 }, flaw = 0): Record<Weak, number> {
  const ri = caseRi(d), ro = ri + d.wall * as.wall, s = d.uts * d.jointEff * as.strength, push = Math.PI * ri * ri;
  const closure = d.joint === 'thread' ? (0.577 * Math.min(d.uts, closureOf(d).uts) * Math.PI * 2 * ri * threadLength(d) * 0.5) / push : d.bolts ? (d.bolts.n * BOLT_AREA[d.bolts.size] * BOLT_CLASS[d.bolts.cls]) / push : Infinity;
  return { case: pLame(s, ri, Math.max(ri, ro - flaw)), dome: pLame(s, ri, ro) * Math.min(1, 2 * (d.dome ?? 0.5)), closure };
}
export const threadLength = (d: MotorDesign) => 0.06 * d.caseOd; // mm, as drawn

/**
 * What a real nozzle loses against an ideal one, as shares of the thrust. Both are game values: the site says only "a few per
 * cent" (/motor/nozzle/, and 93.5% of the ideal in the example of /verify/static-firing/). Particles lag behind the gas and
 * stay hotter: 4% for a 50 mm throat and 30% of particles, more with more particles and in a smaller throat, where they have
 * less time to speed up. The slow layer of gas along the wall takes about 1%.
 */
export const nozzleLoss = (d: MotorDesign) => ({ particles: Math.min(0.15, 0.04 * (propOf(d).ash / 0.3) * Math.sqrt(50 / d.throatD)), wall: 0.01 });
/** Below this chamber pressure, MPa, the thrust of the nozzle is not counted. */
export const P_THRUST = 4 * P_AMB;

/** The action time of a trace: when the pressure at the front first and last crosses a tenth of its peak, s. */
export function actionOf(frames: Frame[], peak = frames.reduce((m, f) => Math.max(m, f.pHead), 0)): [number, number] {
  const lim = 0.1 * peak, n = frames.length, at = (a: Frame, b: Frame) => a.t + ((lim - a.pHead) / (b.pHead - a.pHead || 1)) * (b.t - a.t);
  let i = 0, j = n - 1; while (i < n - 1 && frames[i].pHead < lim) i++; while (j > i && frames[j].pHead < lim) j--;
  return [i ? at(frames[i - 1], frames[i]) : frames[0].t, j < n - 1 ? at(frames[j], frames[j + 1]) : frames[n - 1].t];
}

/** A motor and its conditions, as the burn along the port takes them. */
function burnOf(d: MotorDesign, c: FiringConditions, bb: BurnBack): PortBurn {
  const as = c.built ?? AS_DRAWN, pr = propOf(d), wear = (c.wear ?? THROAT_WEAR.rate) * insertOf(d).wear; // `c.wear` is the rate of graphite
  return {
    bb, area: (s) => (s.burnArea > 0 ? s.burnArea * as.area + crackArea(c.cracks, d.grainLength, bb.web, s.y) : 0),
    rhoP: pr.rhoP, a: pr.a * as.rate * Math.exp(pr.sigmaP * (c.tempC - T_REF)), n: pr.n, cStar: pr.cStar, gamma: pr.gamma, erosion: c.erosion ?? 1,
    throatD: d.throatD * Math.sqrt(as.throat), wear: (p) => wear * (p / THROAT_WEAR.pRef) ** THROAT_WEAR.m, floor: P_AMB,
  };
}
const AS_DRAWN: Built = { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 };
/** The pressure at the front at ignition, MPa, without the rest of the burn. */
export function startPressure(d: MotorDesign, c: FiringConditions, bb: BurnBack) { let p = 0; burnPort(burnOf(d, c, bb), (m) => { p = m.pHead; return true; }); return p; }

/**
 * Fire the motor. The case bursts when the pressure at the front reaches the Lamé burst pressure of the wall, or of the wall
 * that is left under a long weld flaw. That is net-section strength: right for a thin, tough wall, not for a brittle one.
 */
export function fire(d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBack(grainOf(d))): Firing {
  const as = c.built ?? AS_DRAWN, pr = propOf(d), ri = caseRi(d), ro = ri + d.wall * as.wall;
  const strong = strengths(d, as, c.weldFlaw ?? 0), burstPressure = Math.min(strong.case, strong.dome, strong.closure), weakest = (['case', 'dome', 'closure'] as const).find((k) => strong[k] === burstPressure)!;
  const lost = nozzleLoss(d), good = 1 - lost.particles - lost.wall, lambda = divergence(d.coneDeg);
  const thrust = (p: number, D: number) => (p > P_THRUST ? Math.max(0, good * thrustCoefficient(pr.gamma, (d.exitD / D) ** 2, p, P_AMB, lambda).cf * p * ((Math.PI * D * D) / 4)) : 0);

  const frames: Frame[] = [];
  let burst: Firing['burst'] = null, impulse = 0;
  burnPort(burnOf(d, c, bb), (m) => {
    const prev = frames[frames.length - 1], over = !c.holds && m.pHead >= burstPressure;
    if (over && !prev) { m.p *= burstPressure / m.pHead; m.pHead = burstPressure; }
    let f: Frame = { t: m.t, y: m.y, p: m.p, F: thrust(m.p, m.throat), hoop: hoopLame(m.pHead, ri, ro), throat: m.throat, pHead: m.pHead, yAft: m.yAft, eta: m.eta };
    if (over && prev) f = { ...mixed(prev, f, (burstPressure - prev.pHead) / (m.pHead - prev.pHead)), pHead: burstPressure };
    if (over) burst = { t: f.t, p: burstPressure, y: f.y };
    if (prev) impulse += ((f.F + prev.F) / 2) * (f.t - prev.t);
    frames.push(f); return over;
  });
  const main = bb.steps.filter((s) => s.burnArea > 0 && s.y <= bb.web + 1e-9).map((s) => s.burnArea), peak = Math.max(...frames.map((f) => f.pHead)), [from, to] = actionOf(frames, peak);
  return {
    frames, burst, weakest, burstPressure, impulse, peak, burnTime: frames[frames.length - 1].t, action: to - from,
    propMass: bb.propVolume * 1e-9 * pr.rhoP, areaRatio: Math.max(...main) / Math.min(...main),
  };
}
/** The state between two frames, at a share k of the way. */
const mixed = (a: Frame, b: Frame, k: number): Frame => { const mix = (x: number, y: number) => x + k * (y - x); return { t: mix(a.t, b.t), y: mix(a.y, b.y), p: mix(a.p, b.p), F: mix(a.F, b.F), hoop: mix(a.hoop, b.hoop), throat: mix(a.throat, b.throat), pHead: mix(a.pHead, b.pHead), yAft: mix(a.yAft, b.yAft), eta: mix(a.eta, b.eta) }; };

/** The state at a time t, by linear interpolation; zero outside the firing. */
export function frameAt(f: Firing, t: number): Frame {
  const a = f.frames, last = a[a.length - 1];
  if (t < 0) return { ...a[0], t, p: 0, F: 0, hoop: 0, pHead: 0 };
  if (t >= last.t) return { ...last, t, p: 0, F: 0, hoop: 0, pHead: 0 };
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m].t <= t) lo = m; else hi = m; }
  return { ...mixed(a[lo], a[hi], (t - a[lo].t) / (a[hi].t - a[lo].t || 1)), t };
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
  const At = (Math.PI * d.throatD ** 2) / 4, g = propOf(d).gamma;
  if ('portArea' in where) return portMach(where.f, constantPort(Math.max(1, where.portArea / At), g).M, g);
  return machFromArea(Math.max(1, where.area / At), g, where.downstream);
}
