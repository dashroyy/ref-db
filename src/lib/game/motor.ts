// The game's motor: a design, and what happens when it fires. It joins functions that the topic pages already use
// (burn-back, the pressure balance, Lamé, the ideal nozzle), so a formula is never written twice.
// Units: mm, MPa, s, N, kg, °C. Quasi-steady: no ignition transient or erosive burning yet.
// The propellant is invented for the game, with the textbook-level values of the site's worked example.

import { burnBack, performance, portOutline, type BurnBack, type GrainGeometry, type Port } from '../grain.ts';
import { hoopLame, pLame } from '../pv.ts';
import { thrustCoefficient, divergence, machFromArea } from '../nozzle.ts';
import { constantPort } from '../erosive.ts';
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
 * 1/(2r) of the hoop stress of the tube in membrane theory, so a dome flatter than 2:1 fails first, unless its wall is
 * thicker. The bending at the edge of the dome yields early but does not burst a tough case (shell.ts). Closure: the bolts in
 * tension, or half of the length of a thread in shear at 0.577 of the strength of the weaker part. The closure counts
 * only when the design says how it is held; bending of the flange, prying and preload are left out.
 */
export function strengths(d: MotorDesign, as: Pick<Built, 'wall' | 'strength'> = { wall: 1, strength: 1 }, flaw = 0): Record<Weak, number> {
  const ri = caseRi(d), ro = ri + d.wall * as.wall, s = d.uts * d.jointEff * as.strength, push = Math.PI * ri * ri;
  const closure = d.joint === 'thread' ? (0.577 * Math.min(d.uts, closureOf(d).uts) * Math.PI * 2 * ri * threadLength(d) * 0.5) / push : d.bolts ? (d.bolts.n * BOLT_AREA[d.bolts.size] * BOLT_CLASS[d.bolts.cls]) / push : Infinity;
  return { case: pLame(s, ri, Math.max(ri, ro - flaw)), dome: pLame(s, ri - d.wall * as.wall * (domeWallOf(d) - 1), ro) * Math.min(1, 2 * (d.dome ?? 0.5)), closure };
}
export const threadLength = (d: MotorDesign) => 0.06 * d.caseOd; // mm, as drawn

/**
 * Fire the motor. The case bursts when the pressure reaches the Lamé burst pressure of the wall, or of the wall that is
 * left under a long weld flaw. That is net-section strength: right for a thin, tough wall, not for a brittle one.
 */
export function fire(d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBack(grainOf(d))): Firing {
  const as = c.built ?? { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 };
  const pr = propOf(d), prop = { rhoP: pr.rhoP, a: pr.a * as.rate * Math.exp(pr.sigmaP * (c.tempC - T_REF)), n: pr.n, cStar: pr.cStar };
  const gone = bb.steps.findIndex((s) => !(s.burnArea > 0)), burning = gone < 0 ? bb.steps : bb.steps.slice(0, gone + 1); // stop at the first step with no charge left
  const steps = burning.map((s) => ({ ...s, burnArea: s.burnArea > 0 ? s.burnArea * as.area + crackArea(c.cracks, d.grainLength, bb.web, s.y) : 0 }));
  const throatD = d.throatD * Math.sqrt(as.throat);
  const trace = performance({ ...bb, steps }, prop, throatD, 1).trace;
  const ri = caseRi(d), ro = ri + d.wall * as.wall, wear = (c.wear ?? THROAT_WEAR.rate) * insertOf(d).wear; // `c.wear` is the rate of graphite
  const strong = strengths(d, as, c.weldFlaw ?? 0), burstPressure = Math.min(strong.case, strong.dome, strong.closure), weakest = (['case', 'dome', 'closure'] as const).find((k) => strong[k] === burstPressure)!;
  const thrust = (p: number, D: number) => (p > 4 * P_AMB ? Math.max(0, thrustCoefficient(pr.gamma, (d.exitD / D) ** 2, p, P_AMB, divergence(d.coneDeg)).cf * p * ((Math.PI * D * D) / 4)) : 0);
  const at_ = (t: number, y: number, p: number, D: number): Frame => ({ t, y, p, F: thrust(p, D), hoop: hoopLame(p, ri, ro), throat: D, pHead: p, yAft: y, eta: 1 });
  // The throat wears: p falls as (D0/D)^(2/(1−n)), and each step of web then takes (p0/p)^n times as long
  let D = throatD, clock = 0; const slowest = prop.a * P_AMB ** prop.n; // the chamber never falls below the outside pressure, so the charge never burns slower than this
  const worn = trace.map((q, i) => {
    const drop = (throatD / D) ** (2 / (1 - pr.n)), dt = i ? Math.min((q.t - trace[i - 1].t) * drop ** -pr.n, (q.y - trace[i - 1].y) / slowest) : 0, p = q.p * drop;
    clock += dt; D += 2 * wear * (p / THROAT_WEAR.pRef) ** THROAT_WEAR.m * dt;
    return { t: clock, y: q.y, p, D };
  });

  const frames: Frame[] = [];
  let burst: Firing['burst'] = null, impulse = 0;
  for (let i = 0; i < worn.length; i++) {
    const q = worn[i];
    let f = at_(q.t, q.y, q.p, q.D);
    if (!c.holds && q.p >= burstPressure) {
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
    frames, burst, weakest, burstPressure, impulse, peak: Math.max(...frames.map((f) => f.p)), burnTime: frames[frames.length - 1].t,
    propMass: bb.propVolume * 1e-9 * pr.rhoP, areaRatio: Math.max(...main) / Math.min(...main),
  };
}

/** The state at a time t, by linear interpolation; zero outside the firing. */
export function frameAt(f: Firing, t: number): Frame {
  const a = f.frames, last = a[a.length - 1];
  if (t < 0) return { ...a[0], t, p: 0, F: 0, hoop: 0, pHead: 0 };
  if (t >= last.t) return { ...last, t, p: 0, F: 0, hoop: 0, pHead: 0 };
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m].t <= t) lo = m; else hi = m; }
  const k = (t - a[lo].t) / (a[hi].t - a[lo].t || 1), mix = (x: number, y: number) => x + k * (y - x);
  return { t, y: mix(a[lo].y, a[hi].y), p: mix(a[lo].p, a[hi].p), F: mix(a[lo].F, a[hi].F), hoop: mix(a[lo].hoop, a[hi].hoop), throat: mix(a[lo].throat, a[hi].throat), pHead: mix(a[lo].pHead, a[hi].pHead), yAft: mix(a[lo].yAft, a[hi].yAft), eta: mix(a[lo].eta, a[hi].eta) };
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
