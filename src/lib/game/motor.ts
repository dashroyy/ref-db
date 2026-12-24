// The game's motor: a design, and what happens when it fires. It joins functions that the topic pages already use
// (burn-back, the flow along the port with erosive burning, Lamé, the nozzle), so a formula is never written twice.
// Units: mm, MPa, s, N, kg, °C. Quasi-steady: no ignition transient, and no gas stored in the chamber.
// The propellant is invented for the game, with the textbook-level values of the site's worked example.

import { burnBack, frontRadii, type BurnBack, type GrainGeometry, type Port } from '../grain.ts';
import { hoopLame, pLame } from '../pv.ts';
import { thrustCoefficient, separatedThrust, separationStart, throatHeatScaling, divergence, machFromArea } from '../nozzle.ts';
import { constantPort } from '../erosive.ts';
import { threadedClosure } from '../closures.ts';
import { burnPort, type PortBurn } from './portburn.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PROPELLANTS, SEALS, type Propellant } from './stock.ts';
import type { Make } from './make.ts';

export const GAME_PROPELLANT = PROPELLANTS.a;
export const T_REF = 20; // °C, the temperature at which `a` holds
export const P_AMB = 0.1013; // MPa, the outside pressure at sea level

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
/** Throat erosion, radial: `rate` mm/s of graphite behind propellant A at the pressure `pRef` in a throat of `dRef` mm, the illustrative values of the nozzle page. It rises as p^m, and as the heat does in a smaller throat (wearRate). */
export const THROAT_WEAR = { rate: 0.1, pRef: 7, m: 0.8, dRef: 50 };
/** `weldFlaw`: depth (mm) of a long lack-of-fusion flaw in the seam. The wall left under it carries the hoop load. */
/** `built`: this motor against its drawing, as ratios (1 is nominal): burn rate, burning area, throat area, wall, strength. */
export interface Built { rate: number; area: number; throat: number; wall: number; strength: number }
/**
 * The parts of the model that can be switched off, so that the effect of each one alone can be tested and shown (`erosion: 0` does it for erosive
 * burning). separation: the thrust once the jet has left the wall (off: a cone that always flows full, and no thrust below P_THRUST). combustion:
 * c* is not all delivered. wear: the throat wears with the gas and with its size. mass: a motor with more burning area holds more charge.
 * floor: the chamber stays above the outside pressure while the charge burns.
 */
export type Term = 'separation' | 'combustion' | 'wear' | 'mass' | 'floor';
export const TERMS: readonly Term[] = ['separation', 'combustion', 'wear', 'mass', 'floor'];
export interface FiringConditions {
  tempC: number; cracks?: Cracks; weldFlaw?: number; built?: Built; wear?: number; // wear: the rate of graphite in mm/s, in place of THROAT_WEAR.rate
  outside?: number; // MPa, the pressure outside: P_AMB by default. The burst of the case is still judged as at sea level, a simplification of at most 0.1 MPa
  off?: readonly Term[]; // what to leave out
  holds?: boolean; // for the study of a design: nothing can burst
  erosion?: number; // scale of the erosive burning: 1 by default, 0 is off (the gas still speeds up along the port)
}

/**
 * `p` is the pressure that drives the nozzle and `pHead` the pressure at the front of the charge, which the case has to hold.
 * `y` is the web burned at the front and `yAft` at the aft end; `eta` is the burn rate at the aft end ÷ that of still gas.
 * `mdot` is the gas through the throat, kg/s: use it and not p·At/c*, because c* is not all delivered (`cEff` is the share of it) and because the
 * throat does not choke in the last of the tail. `free` is the free volume of the chamber, mm³. The last frame only marks the end: no pressure and no gas.
 */
export interface Frame { t: number; y: number; p: number; F: number; hoop: number; throat: number; pHead: number; yAft: number; eta: number; mdot: number; free: number; cEff: number } // throat: diameter, mm
export interface Firing {
  frames: Frame[]; // ends at the burst if there is one
  tempC: number; // °C, of the motor before ignition
  burst: { t: number; p: number; y: number } | null;
  weakest: Weak; // the part that would go first
  burstPressure: number; // MPa, of the case as built
  peak: number; // MPa, reached, at the front of the charge
  burnTime: number; impulse: number; // s, N·s, up to the end of the frames
  action: number; // s, the burn time to quote: from 10% of the peak on the way up to 10% on the way down
  propMass: number; // kg, as built: the burning area summed over the web is the volume of the charge, so more area at every web is more charge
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
/**
 * The burning area at each step of the burn-back, with the cracks. They burn propellant that the port surface does not find later: a share u of
 * that surface is left, so that all that burns is the charge (trapezia, like the burn itself).
 */
export function burningAreas(bb: BurnBack, length: number, c?: Cracks, k = 1): number[] {
  if (!c) return bb.steps.map((s) => s.burnArea * k);
  let u = 1, left = bb.propVolume * k; const add = (s: BurnBack['steps'][number]) => crackArea(c, length, bb.web, s.y);
  return bb.steps.map((s, i) => {
    if (i) { const was = bb.steps[i - 1], h = (s.y - was.y) / 2, a = was.burnArea * k, b = s.burnArea * k, next = Math.max(0, left - h * (a + b)), all = next + h * b; u = u > 0 && all > 0 ? Math.max(0, (u * (left - h * a) - h * (add(was) + add(s))) / all) : 0; left = next; }
    return s.burnArea > 0 && u > 0 ? u * s.burnArea * k + add(s) : 0;
  });
}

export type Weak = 'case' | 'dome' | 'closure';
/**
 * The pressure at which each part would fail, MPa. Case: Lamé. Dome: at its crown an ellipse of depth ratio r carries
 * 1/(2r) of the hoop stress of the tube in membrane theory, so a dome flatter than 2:1 fails first, unless its wall is
 * thicker. The bending at the edge of the dome yields early but does not burst a tough case (shell.ts). Closure: the bolts in
 * tension, or for a thread the lower of two: half of its length in shear at 0.577 of the strength of the weaker part, and the ring
 * round it at its strength (threadHolds). The closure counts only when the design says how it is held; bending of the flange,
 * prying and preload are left out.
 */
export const strengths = (d: MotorDesign, as?: Pick<Built, 'wall' | 'strength'>, flaw = 0): Record<Weak, number> => ({ ...wallStrengths(d, as, flaw), closure: closureStrength(d) });
/** The case and its domes alone, for the big samples: the closure does not depend on how a case came out. */
export function wallStrengths(d: MotorDesign, as: Pick<Built, 'wall' | 'strength'> = { wall: 1, strength: 1 }, flaw = 0): Record<'case' | 'dome', number> {
  const ri = caseRi(d), ro = ri + d.wall * as.wall, s = d.uts * d.jointEff * as.strength;
  return { case: pLame(s, ri, Math.max(ri, ro - flaw)), dome: pLame(s, ri - d.wall * as.wall * (domeWallOf(d) - 1), ro) * Math.min(1, 2 * (d.dome ?? 0.5)) };
}
export function closureStrength(d: MotorDesign): number {
  const ri = caseRi(d), push = Math.PI * ri * ri; if (d.joint !== 'thread') return d.bolts ? (d.bolts.n * BOLT_AREA[d.bolts.size] * BOLT_CLASS[d.bolts.cls]) / push : Infinity;
  return Math.min((0.577 * Math.min(d.uts, closureOf(d).uts) * Math.PI * 2 * ri * threadLength(d) * 0.5) / push, threadHolds(d));
}
export const threadLength = (d: MotorDesign) => 0.06 * d.caseOd; // mm, as drawn
/**
 * The pressure, MPa, at which the ring round the thread reaches its strength: the net section of the closures page, with the gas pressure
 * and the push of the 30° flanks, which is the larger part of it. `rise` is how far the ring stands out from the case, mm. The ring has no
 * seam. That of a wound case is a metal ring round the fibres, of the metal of the closure, and only the metal counts.
 */
export function threadHolds(d: MotorDesign, rise = ringOf(d)): number {
  const isWound = metalOf(d).look === 'wound', shut = closureOf(d).uts, uts = isWound ? shut : d.uts, ds = 2 * caseRi(d), of = (u: number) => ({ uts: u, yield: u });
  const net = threadedClosure({ ds, dT: isWound ? d.caseOd : ds, t: isWound ? rise : d.wall + rise, pitch: 0.01 * d.caseOd, Le: threadLength(d), caseMat: of(uts), closureMat: of(shut) }).checks.find((c) => c.key === 'net')!; return net.allow.u / net.s;
}
/** How far the ring round the thread stands out from the case, mm: 5% stronger than the case needs, so that the case goes first. Between 0.02 and 0.09 of the diameter, about the width of a flange. */
export function ringOf(d: MotorDesign): number {
  const w = wallStrengths(d), want = 1.05 * Math.min(w.case, w.dome), inner = metalOf(d).look === 'wound' ? 0 : d.wall, lo = 0.02 * d.caseOd, hi = 0.09 * d.caseOd; let r = lo;
  for (let i = 0; i < 4; i++) r = Math.max(lo, ((inner + r) * want) / threadHolds(d, r) - inner); return Math.min(hi, r); // the stress goes nearly as 1 ÷ the thickness
}

/**
 * What a real nozzle loses against an ideal one, as shares of the thrust. Both are game values: the site says only "a few per
 * cent" (/motor/nozzle/, and 93.5% of the ideal in the example of /verify/static-firing/). Particles lag behind the gas and
 * stay hotter: 4% for a 50 mm throat and 30% of particles, more with more particles and in a smaller throat, where they have
 * less time to speed up. The slow layer of gas along the wall takes about 1%.
 */
export const nozzleLoss = (d: MotorDesign) => ({ particles: Math.min(0.15, 0.04 * (propOf(d).ash / 0.3) * Math.sqrt(50 / d.throatD)), wall: 0.01 });
/** The old cut: no thrust was counted below this chamber pressure, MPa. The firing uses it only with the term `separation` switched off. */
export const P_THRUST = 4 * P_AMB;
/**
 * Thrust in N at a chamber pressure p, with the throat as worn and any pressure outside: what the nozzle loses comes off, and the jet may have left the wall.
 * Never below zero: from an area ratio of about 45 the formula ends below it in the last of the tail, where it is an extrapolation. A cone of 75 then gives
 * nothing below 0.24 MPa, and one of 184 (the widest in the sandbox) nothing below 0.47 MPa, although a jet from the throat alone would still push there.
 */
export function thrustOf(d: MotorDesign, p: number, throatD = d.throatD, outside = P_AMB): number {
  const lost = nozzleLoss(d); return (1 - lost.particles - lost.wall) * Math.max(0, separatedThrust(propOf(d).gamma, (d.exitD / throatD) ** 2, p, outside, divergence(d.coneDeg)).cf) * p * ((Math.PI * throatD * throatD) / 4);
}
/** The chamber pressure below which the jet is off the wall of the cone, MPa. */
export const leavesWall = (d: MotorDesign, throatD = d.throatD, outside = P_AMB) => separationStart(propOf(d).gamma, (d.exitD / throatD) ** 2, outside);

/**
 * Combustion that is not finished. The c* of the table is that of gas in which all has burned. Particles burn slowly, and in a chamber that is small for its
 * throat the gas leaves before they are done. The trend with the stay time is in NASA SP-8039 (section 2.3.1.1, p. 40-42), which has no general law for it; `loss` and `tau` (ms) are
 * game values, good for 2 to 60 ms. They stand for the slow burning of particles: with almost none in the exhaust the loss vanishes.
 */
export const COMBUSTION = { loss: 0.07, tau: 12 };
/** Delivered c* ÷ that of the table, for gas that stays `ms` milliseconds. */
export const burnedShare = (P: Pick<Propellant, 'ash'>, ms: number) => 1 - COMBUSTION.loss * Math.min(1.2, P.ash / 0.3) * Math.exp(-ms / COMBUSTION.tau);

/** Radial wear of the throat, mm/s, and its parts as ratios. It goes with the heat transfer at the throat, p^0.8 ÷ D^0.2 (nozzle.ts), and with what the insert is made of; `gas` is a game value of each propellant. */
export function wearRate(d: MotorDesign, p: number, throatD = d.throatD, rate = THROAT_WEAR.rate) {
  const insert = insertOf(d).wear, gas = propOf(d).attack, size = throatHeatScaling(1, throatD, 1, THROAT_WEAR.dRef), pressure = throatHeatScaling(p, 1, THROAT_WEAR.pRef, 1); return { rate: rate * insert * gas * size * pressure, insert, gas, size, pressure };
}

/**
 * The entrance of the nozzle, from the end of the charge to the throat, mm: x from the end of the charge, and the radius. It starts where the
 * insulation behind the charge ends, and leaves room for the seal groove. It is never tighter than the throat. The start of nozzlePath (outline.ts), which a test compares.
 */
export function entranceOf(d: MotorDesign): [x: number, r: number][] {
  const k = d.caseOd / 200, rt = d.throatD / 2, Ri = grainOd(d) / 2, start = Math.min(Ri - Math.max(4 * k, endsOf(d) - d.insulation), caseRi(d) - 9 * k), r3 = Math.max(Ri * 0.43, rt + 7 * k), r2 = Math.max(Ri * 0.66, r3 + 5 * k);
  return [[24 * k, start], [34 * k, Math.min(start - 3 * k, Ri - 12 * k)], [50 * k, r2], [70 * k, r3], [88 * k, rt + 4.4 * k], [98 * k, rt + 0.7 * k], [106 * k, rt]];
}
const domeRoom = (d: MotorDesign) => d.caseOd * 0.5 * (d.dome ?? 0.5) - (domeWallOf(d) - 1) * d.wall; // depth of the dome inside its metal
const endsOf = (d: MotorDesign) => Math.min(endInsulOf(d), d.insulation + 0.1 * grainOd(d), domeRoom(d) - 0.02 * d.caseOd); // insulation of the ends as drawn
/** The free volumes in front of the charge (a round dome) and behind it, up to the throat, mm³. The model of the chamber (`spaces` in chamber.ts) has the same two, and a test compares them; this file cannot take them from there, because that one starts from here. */
export function endSpaces(d: MotorDesign): [front: number, aft: number] {
  const bore = grainOd(d) / 2, dome = 0.05 * d.caseOd + domeRoom(d) - endsOf(d); let aft = 0, x = 0, r = bore; for (const [X, R] of entranceOf(d)) { aft += (Math.PI / 3) * (X - x) * (r * r + r * R + R * R); x = X; r = R; }
  return [(2 / 3) * dome * Math.PI * bore * bore, aft];
}
/** The free volume before ignition, mm³: the port, the gaps between segments and the two ends. */
export const freeSpace = (d: MotorDesign, bb: BurnBack) => { const [front, aft] = endSpaces(d); return front + aft + (Math.PI / 4) * grainOd(d) ** 2 * d.grainLength - bb.propVolume; };

/** The action time of a trace: when the pressure at the front first and last crosses a tenth of its peak, s. */
export function actionOf(frames: Frame[], peak = frames.reduce((m, f) => Math.max(m, f.pHead), 0)): [number, number] {
  const lim = 0.1 * peak, n = frames.length, at = (a: Frame, b: Frame) => a.t + ((lim - a.pHead) / (b.pHead - a.pHead || 1)) * (b.t - a.t);
  let i = 0, j = n - 1; while (i < n - 1 && frames[i].pHead < lim) i++; while (j > i && frames[j].pHead < lim) j--;
  return [i ? at(frames[i - 1], frames[i]) : frames[0].t, j < n - 1 ? at(frames[j], frames[j + 1]) : frames[n - 1].t];
}

/** A motor and its conditions, as the burn along the port takes them. */
function burnOf(d: MotorDesign, c: FiringConditions, bb: BurnBack): PortBurn {
  const as = c.built ?? AS_DRAWN, pr = propOf(d), all = burningAreas(bb, d.grainLength, c.cracks, as.area), on = (t: Term) => !c.off?.includes(t), one = wearRate(d, THROAT_WEAR.pRef, THROAT_WEAR.dRef, c.wear), rate = on('wear') ? one.rate : one.rate / one.gas;
  return {
    bb, area: (s) => all[bb.steps.indexOf(s)],
    rhoP: pr.rhoP, a: pr.a * as.rate * Math.exp(pr.sigmaP * (c.tempC - T_REF)), n: pr.n, cStar: pr.cStar, gamma: pr.gamma, erosion: c.erosion ?? 1,
    throatD: d.throatD * Math.sqrt(as.throat), wear: (p, D) => rate * throatHeatScaling(p, on('wear') ? D : THROAT_WEAR.dRef, THROAT_WEAR.pRef, THROAT_WEAR.dRef), floor: c.outside ?? P_AMB, held: on('floor'),
    space: freeSpace(d, bb), cEff: on('combustion') ? (stay) => burnedShare(pr, 1000 * stay) : undefined,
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
  const off = (t: Term) => c.off?.includes(t), outside = c.outside ?? P_AMB, lost = nozzleLoss(d), full = (p: number, D: number) => (p > P_THRUST ? Math.max(0, (1 - lost.particles - lost.wall) * thrustCoefficient(pr.gamma, (d.exitD / D) ** 2, p, outside, divergence(d.coneDeg)).cf * p * ((Math.PI * D * D) / 4)) : 0); // `full`: the cone that never lets go
  const thrust = (p: number, D: number) => (off('separation') ? full(p, D) : thrustOf(d, p, D, outside));

  const frames: Frame[] = [];
  let burst: Firing['burst'] = null, impulse = 0;
  burnPort(burnOf(d, c, bb), (m) => {
    const prev = frames[frames.length - 1], over = !c.holds && m.pHead >= burstPressure;
    if (over && !prev) { const k = burstPressure / m.pHead; m.p *= k; m.mdot *= k; m.pHead = burstPressure; }
    let f: Frame = { t: m.t, y: m.y, p: m.p, F: thrust(m.p, m.throat), hoop: hoopLame(m.pHead, ri, ro), throat: m.throat, pHead: m.pHead, yAft: m.yAft, eta: m.eta, mdot: m.mdot, free: m.free, cEff: m.cEff };
    if (over && prev) f = { ...mixed(prev, f, (burstPressure - prev.pHead) / (m.pHead - prev.pHead)), pHead: burstPressure };
    if (over) burst = { t: f.t, p: burstPressure, y: f.y };
    if (prev) impulse += ((f.F + prev.F) / 2) * (f.t - prev.t);
    frames.push(f); return over;
  });
  const main = bb.steps.filter((s) => s.burnArea > 0 && s.y <= bb.web + 1e-9).map((s) => s.burnArea), peak = Math.max(...frames.map((f) => f.pHead)), [from, to] = actionOf(frames, peak);
  return {
    frames, tempC: c.tempC, burst, weakest, burstPressure, impulse, peak, burnTime: frames[frames.length - 1].t, action: to - from,
    propMass: bb.propVolume * 1e-9 * pr.rhoP * (off('mass') ? 1 : as.area), areaRatio: Math.max(...main) / Math.min(...main),
  };
}
/** The state between two frames, at a share k of the way. */
const mixed = (a: Frame, b: Frame, k: number): Frame => { const mix = (x: number, y: number) => x + k * (y - x); return { t: mix(a.t, b.t), y: mix(a.y, b.y), p: mix(a.p, b.p), F: mix(a.F, b.F), hoop: mix(a.hoop, b.hoop), throat: mix(a.throat, b.throat), pHead: mix(a.pHead, b.pHead), yAft: mix(a.yAft, b.yAft), eta: mix(a.eta, b.eta), mdot: mix(a.mdot, b.mdot), free: mix(a.free, b.free), cEff: mix(a.cEff, b.cEff) }; };

/** The state at a time t, by linear interpolation; zero outside the firing. */
export function frameAt(f: Firing, t: number): Frame {
  const a = f.frames, last = a[a.length - 1];
  if (t < 0) return { ...a[0], t, p: 0, F: 0, hoop: 0, pHead: 0, mdot: 0 };
  if (t >= last.t) return { ...last, t, p: 0, F: 0, hoop: 0, pHead: 0, mdot: 0 };
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m].t <= t) lo = m; else hi = m; }
  return { ...mixed(a[lo], a[hi], (t - a[lo].t) / (a[hi].t - a[lo].t || 1)), t };
}

/**
 * The radius of the burning surface at each angle after a web y has burned, for drawing the charge, cut at the case. It is the
 * exact front of the burn-back. `_ds` was the spacing of the points of an older method; it does nothing now.
 */
export const portRadii = (port: Port, y: number, angles: number[], R: number, _ds?: number): number[] => frontRadii(port, y, angles).map((r) => Math.min(R, r));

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
