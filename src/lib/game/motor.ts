// The game's motor: a design, and what happens when it fires. It joins functions that the topic pages already use
// (burn-back, the flow along the port with erosive burning, Lamé, the nozzle), so a formula is never written twice.
// Units: mm, MPa, s, N, kg, °C. Quasi-steady: no ignition transient, and no gas stored in the chamber.
// The propellant is invented for the game, with the textbook-level values of the site's worked example.

import { burnBack3, type Charge, type Length } from '../grain3d.ts';
import { burnBack, farOf, frontRadii, type BurnBack, type GrainGeometry, type Port } from '../grain.ts';
import { hoopLame, pLame } from '../pv.ts';
import { thrustCoefficient, separatedThrust, separationStart, divergence, machFromArea } from '../nozzle.ts';
import { constantPort } from '../erosive.ts';
import { threadedClosure } from '../closures.ts';
import { burnPort, type PortBurn } from './portburn.ts';
import { BOLT_AREA, boltUts, CASE_METALS, CLOSURES, CONES, ELASTIC, INSERTS, INSULATION, PROPELLANTS, SEALS, type Propellant, type Solid } from './stock.ts';
import { eroder } from './erosion.ts';
import type { Make } from './make.ts';
import { bellOnly, drawnShare, oneOf, special, entranceSet, volumeOf, wideOf, type One, type Pt } from './nozzlepath.ts';
import { lambdaOf } from './nozzleflow.ts';
import type { Profile } from './profile.ts';
import { at200, caseRi, grainOd, liningOd, sizeOf } from './size.ts';
import { gapVolume, type Mount } from './mount.ts';
import { frontHolds, headSpace, type Front } from './front.ts';
import { pinHolds, pinRing, type PinJoint } from './pins.ts';

export const GAME_PROPELLANT = PROPELLANTS.a;
export const T_REF = 20; // °C, the temperature at which `a` holds
export const P_AMB = 0.101325; // MPa, the outside pressure at sea level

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
  aftInsulation?: number; // mm, on the aft closure alone, where the gas speeds up to the nozzle. Without it as thick as at the front, `endInsulation`
  insertT?: number; // thickness of the throat insert ÷ the usual one, 0.4 to 1; phenolic takes the room behind a thinner one
  make?: Make; // how the motor is made and inspected
  joint?: 'flange' | 'thread' | 'pins'; bolts?: { n: number; size: number; cls: string }; // how the aft closure is held
  nozzles?: number; // several nozzles side by side: 2, 3, 4 or 6. `throatD` and `exitD` are those of ONE nozzle as large as all of them, so the burn does not hang on the number
  contour?: number; // a contoured cone: its length against a straight cone of 15 degrees, 0.6 to 1. Without it the cone is straight, at `coneDeg`
  profile?: Profile; // a nozzle that the player has drawn: its way in and the points on its wall (profile.ts). It takes the place of `contour` and `coneDeg`
  submerged?: number; // how far the nozzle reaches into the case, as a share of the outside diameter, 0.1 to 0.3
  tubeL?: number; tubeA?: number; // a blast tube between the charge and the nozzle: its length in outside diameters, 0.5 to 2, and its area against that of the throat, 1.5 to 4
  front?: Front; // how the front is closed, where it is not by a dome in one piece with the case (front.ts)
  plug?: { hole?: number }; // the igniter port sized for its pressure, with a plug that is screwed in: light. `hole`: its diameter, mm, 0.24 of that of the case without it. A motor without this has the heavy port of the first games, unless it has a `front`
  pins?: { n: number; size: number }; // of a pinned joint: how many, and their diameter, mm
  hotInsulation?: number; // mm, thicker insulation where the flame comes to the case early: under the port with the smaller web, and beside gaps, burning ends and grooves
  segments?: number; ends?: 0 | 1 | 2; // pieces that the charge is cast in, and how many ends of each one burn
  // More than one shape along the charge. Without these it is one port from end to end, as `port` says. A `port` of the kind 'end' is no port at all: the charge is solid and burns from its aft face
  rear?: { port: Port; share: number }; // another port at the nozzle end, and the share of the length that it takes, 0.1 to 0.8
  grooves?: { n: number; width: number; d: number }; // rings cut into the bore, evenly spaced: how many, width and diameter, mm
  draft?: number; // the core is this much thicker at the nozzle end, mm on the radius, so that it comes out
  mount?: Mount; // how the charge is held: loose in a sleeve, or potted (mount.ts). Without it the charge is bonded to the insulation
  name?: string; paint?: string; // for the look only: words on the case, and a key of PAINTS
  burn?: { r7: number; n: number }; // burn rate at 7 MPa (mm/s) and pressure exponent, in place of the propellant's own
  mixName?: string; // the player's name for the changed numbers in `mix` and `burn` (ownmix.ts). Only with one of them, and it changes no result
}

/** The burn law of a design: rate coefficient (mm/s at 1 MPa) and exponent. */
export const burnLaw = (d: MotorDesign) => { const p = PROPELLANTS[d.propellant ?? 'a'] ?? GAME_PROPELLANT; return d.burn ? { a: d.burn.r7 / 7 ** d.burn.n, n: d.burn.n } : { a: p.a, n: p.n }; };
/** The propellant of a design, with the player's own changes. */
export const propOf = (d: MotorDesign): Propellant => ({ ...(PROPELLANTS[d.propellant ?? 'a'] ?? GAME_PROPELLANT), ...d.mix, ...burnLaw(d), ...(d.mixName ? { name: d.mixName } : {}) });
/** How the charge is divided. The segments share the length of the charge, with a gap of 8 mm (in a 200 mm motor) between them. */
export function segmentsOf(d: MotorDesign) {
  const n = d.segments ?? 1, gap = n > 1 ? 0.04 * d.caseOd : 0; return { n, ends: d.ends ?? 0, gap, each: (d.grainLength - (n - 1) * gap) / n };
}
export function grainOf(d: MotorDesign): GrainGeometry { const s = segmentsOf(d); return { od: grainOd(d), length: s.each, segments: s.n, burningEnds: s.ends, port: d.port }; }
/** Does the port change along the charge? If not, the burn-back of one section is enough, as it always was. */
export const isPlain = (d: MotorDesign) => !d.rear && !d.grooves?.n && !d.draft && !d.hotInsulation && d.port.kind !== 'end';
/** The shortest way from a port to the case, mm. */
const webIn = (p: Port, R: number) => R - farOf(p);
/** The charge as cast, piece by piece and length by length, mm from its front end. The ports, the grooves, the gaps between segments and the two thicknesses of insulation come together only here. */
export function chargeOf(d: MotorDesign): Charge {
  const s = segmentsOf(d), L = d.grainLength, main: Port | null = d.port.kind === 'end' ? null : d.port, rear = main && d.rear, back = rear ? L * (1 - rear.share) : L, G = main && d.grooves, R = grainOd(d) / 2, hot = main && d.hotInsulation ? 2 * (caseRi(d) - d.hotInsulation) : 0;
  let lengths: Length[] = [{ from: 0, to: back, port: main }, ...(rear ? [{ from: back, to: L, port: rear.port }] : [])]; const real = (q: Length) => q.to - q.from > 1e-6, cuts: [number, number][] = [];
  for (let i = 1; G && i <= G.n; i++) { const m = (L * i) / (G.n + 1), a = m - G.width / 2, b = m + G.width / 2; cuts.push([a, b]); lengths = lengths.flatMap((l) => [{ ...l, to: Math.min(l.to, a) }, { ...l, from: Math.max(l.from, b) }].filter(real)).concat({ from: a, to: b, port: { kind: 'circular', d: G.d }, groove: true }).sort((p, q) => p.from - q.from); }
  // The lengths are also divided there without a second thickness: the flame comes to the case there first, and a length of the march that lies half in such a place rounds off the peak (1.7% with three grooves). A groove itself is never divided.
  // Where the flame comes early: a length whose web is the shorter one, a groove, and a flat face that burns, each with one web of the other length beside it
  const w0 = main ? webIn(main, R) : 0, w1 = rear ? webIn(rear.port, R) : w0, w = Math.max(0, w0, w1), early = (a: number, b: number): [number, number][] => [...cuts.map(([u, v]): [number, number] => [u - w, v + w]), ...(rear ? [(w1 <= w0 ? [back - w, L] : [0, back + w]) as [number, number]] : []), ...(s.ends === 2 ? [[a, a + w] as [number, number]] : []), ...(s.ends ? [[b - w, b] as [number, number]] : [])];
  return { od: 2 * R, length: L, taper: d.draft, pieces: Array.from({ length: s.n }, (_, i) => {
    const a = i * (s.each + s.gap), b = a + s.each, own = lengths.map((l) => ({ ...l, from: Math.max(a, l.from), to: Math.min(b, l.to) })).filter(real), E = main ? early(a, b) : [];
    return { from: a, to: b, fore: s.ends === 2, aft: s.ends > 0 || !main, lengths: own.flatMap((l) => { const x = [l.from, ...(l.groove ? [] : [...new Set(E.flat())]).filter((v) => v > l.from + 1e-6 && v < l.to - 1e-6).sort((p, q) => p - q), l.to]; return x.slice(1).map((to, k): Length => { const m = (x[k] + to) / 2; return { ...l, from: x[k], to, ...(hot && E.some(([u, v]) => m > u && m < v) ? { od: hot } : {}) }; }); }) };
  }) };
}
/** The insulation of the tube along the charge, mm from its front end: one zone, or several where the flame comes early to some places. The gaps between segments belong to those. Mass, cost, section and 3D read this. */
export function insulationZones(d: MotorDesign): { from: number; to: number; t: number }[] {
  const out: { from: number; to: number; t: number }[] = [], add = (from: number, to: number, t: number) => { const l = out[out.length - 1]; if (l && Math.abs(l.t - t) < 1e-9) l.to = to; else out.push({ from, to, t }); }, L = d.grainLength; if (!d.hotInsulation || d.port.kind === 'end') return [{ from: 0, to: L, t: d.insulation }];
  const c = chargeOf(d); c.pieces.forEach((p, i) => { if (i) add(c.pieces[i - 1].to, p.from, d.hotInsulation!); for (const l of p.lengths) add(l.from, l.to, l.od ? d.hotInsulation! : d.insulation); }); return out;
}
/** Insulation at a place x of the charge, mm. */
export const insulationAt = (d: MotorDesign, x: number) => { const z = insulationZones(d); return (z.find((q) => x < q.to) ?? z[z.length - 1]).t; };
/**
 * Port area ÷ throat area at ignition, where the gas is fastest: the area of each length against the throat area × the share of the gas that has come together there.
 * A groove does not count, because the gas runs straight over it. No port, as in an end burner: Infinity.
 */
export function portToThroat(d: MotorDesign, bb: BurnBack): number {
  const At = (Math.PI * d.throatD ** 2) / 4; if (!bb.cells) return bb.portArea0 / At; const all = bb.cells.reduce((s, q) => s + q.steps[0].burnArea, 0); let sum = 0, least = Infinity;
  for (const q of bb.cells) { sum += q.steps[0].burnArea; if (q.portArea0 > 1e-6 * q.caseArea && !q.groove && sum > 0) least = Math.min(least, q.portArea0 / At / (sum / all)); } return least;
}
/** The burn-back of the charge of a design, whatever its shape. `n`: the cells of its picture. Below 100 nobody looks at it (a drag, the search for a rival), and then a charge that changes along the way takes 32 steps over the web instead of 96. */
export const burnBackFor = (d: MotorDesign, steps = 160, n = 400): BurnBack => (isPlain(d) ? burnBack(grainOf(d), steps, n) : burnBack3(chargeOf(d), 12, n < 100 ? 32 : 96));
export const metalOf = (d: MotorDesign) => CASE_METALS[d.caseMat ?? 'd6ac'] ?? CASE_METALS.d6ac;
export const insulOf = (d: MotorDesign) => INSULATION[d.insul ?? 'epdm'] ?? INSULATION.epdm, insertOf = (d: MotorDesign) => INSERTS[d.insert ?? 'graphite'] ?? INSERTS.graphite, coneOf = (d: MotorDesign) => CONES[d.coneMat ?? 'cphen'] ?? CONES.cphen;
export const closureOf = (d: MotorDesign) => CLOSURES[d.closureMat ?? 'al'] ?? CLOSURES.al, sealOf = (d: MotorDesign) => SEALS[d.sealMat ?? 'fkm'] ?? SEALS.fkm;

/**
 * Cracks that run along the whole charge from the port surface. Both faces burn. In an end burner they stand in the burning face: `across` is their length in the face, mm, by default the diameter, and
 * `to` the web at which they end, by default the length of the charge. A bad bond there is one such crack with one face, open from the burning face to the depth `to` (asCracks in make.ts).
 */
export interface Cracks { count: number; depth: number; across?: number; to?: number }
/** The cracks as this charge has them. */
export const cracksIn = (d: MotorDesign, c: Cracks | undefined): Cracks | undefined => (c && d.port.kind === 'end' ? { across: grainOd(d), to: d.grainLength, ...c } : c);
/** How the wear of the insulation goes with the pressure (heat.ts): as (p ÷ pRef)^m. The throat has a model of its own (erosion.ts). */
export const THROAT_WEAR = { pRef: 7, m: 0.8 };
/** `weldFlaw`: depth (mm) of a long lack-of-fusion flaw in the seam. The wall left under it carries the hoop load. */
/** `built`: this motor against its drawing, as ratios (1 is nominal): burn rate, burning area, throat area, wall, strength. `insul`: how well its insulation holds the heat back, as so many times the thickness that is drawn; absent means as drawn. */
export interface Built { rate: number; area: number; throat: number; wall: number; strength: number; insul?: number }
/**
 * The parts of the model that can be switched off, so that the effect of each one alone can be tested and shown (`erosion: 0` does it for erosive
 * burning). separation: the thrust once the jet has left the wall (off: a cone that always flows full, and no thrust below P_THRUST). combustion:
 * c* is not all delivered. wear: the throat is lost to the gas, and narrowed by a deposit (off: it stays as drawn). mass: a motor with more burning area holds more charge.
 * floor: the chamber stays above the outside pressure while the charge burns.
 */
export type Term = 'separation' | 'combustion' | 'wear' | 'mass' | 'floor';
export const TERMS: readonly Term[] = ['separation', 'combustion', 'wear', 'mass', 'floor'];
export interface FiringConditions {
  tempC: number; cracks?: Cracks; weldFlaw?: number; built?: Built; wear?: number; // wear: how much more or less the throat wears than the model has it (1); 0 is a throat that stays as drawn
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
export interface Frame { t: number; y: number; p: number; F: number; hoop: number; throat: number; pHead: number; yAft: number; eta: number; mdot: number; free: number; cEff: number; webs?: Float32Array } // throat: diameter, mm. webs: burned in each length of a charge that changes along the way, mm
/**
 * The throat of one nozzle during the burn, at the times of the frames: s; the surface, K; the deposit on it, mm; the loss, mm/s and mm in all, on the radius; and how far the supply of oxidising gas sets the rate (1) or the chemistry at a cool wall (near 0).
 * `start`: when the first 0.01 mm was gone, s, or −1. `hot`: the hottest that the surface got, K. `scale`: how much more or less it wore than the model has it (`wear` of the conditions).
 */
export interface ThroatLog { t: number[]; T: number[]; dep: number[]; rate: number[]; lost: number[]; regime: number[]; start: number; hot: number; scale: number }
export interface Firing {
  bb: BurnBack; // the burn-back that was fired: `cells` says where the lengths of `webs` lie
  frames: Frame[]; // ends at the burst if there is one
  tempC: number; // °C, of the motor before ignition
  burst: { t: number; p: number; y: number } | null;
  weakest: Weakest; // the part that would go first
  burstPressure: number; // MPa, of the case as built
  peak: number; // MPa, reached, at the front of the charge
  burnTime: number; impulse: number; // s, N·s, up to the end of the frames
  action: number; // s, the action time: from 10% of the peak on the way up to 10% on the way down
  propMass: number; // kg, as built: the burning area summed over the web is the volume of the charge, so more area at every web is more charge
  areaRatio: number; // largest ÷ smallest burning area over the main burn, without cracks
  throat?: ThroatLog; // what the throat went through. None where it stays as drawn
  insul?: number; // how well the insulation of this motor holds, as in Built: the heat model reads it (heat.ts). Absent: as drawn
}

/** The motor of the look test. It meets the impulse, diameter and burning-area lines of the sample contract. */
export const LOOK_MOTOR: MotorDesign = {
  caseOd: 200, wall: 1.2, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 4.8,
  grainLength: 900, port: { kind: 'star', points: 6, tipD: 120, valleyD: 60 },
  throatD: 42.9, exitD: 121.4, coneDeg: 15,
};

export { caseRi, grainOd, liningOd };
/** Insulation on the domes and behind the charge, mm. Without a value of its own it is twice that of the tube. */
export const endInsulOf = (d: MotorDesign) => d.endInsulation ?? 2 * d.insulation, aftInsulOf = (d: MotorDesign) => d.aftInsulation ?? endInsulOf(d), domeWallOf = (d: MotorDesign) => d.domeWall ?? 1;

/**
 * Burning area added by the cracks at a web y. The port surface and the crack tip advance together, so the depth stays
 * the same until the tip reaches the case; after that only the propellant that is left can burn.
 */
export const crackArea = (c: Cracks | undefined, length: number, web: number, y: number) =>
  c ? 2 * c.count * (c.across ?? length) * Math.max(0, Math.min(c.depth, (c.to ?? web) - y)) : 0;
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

/**
 * The same for the charge of a design: `all` of it, and for one that changes along the way `each` of its lengths. There a crack lies in every length, as deep as the web of that length lets it.
 * In an end burner the cracks stand in the face, so they go with it from length to length.
 */
export function areasWith(d: MotorDesign, bb: BurnBack, c?: Cracks, k = 1): { all: number[]; each?: number[][] } {
  if (!bb.cells) return { all: burningAreas(bb, d.grainLength, c, k) };
  if (d.port.kind === 'end') { const all = burningAreas(bb, d.grainLength, cracksIn(d, c), k); return { all, each: bb.cells.map((q) => q.steps.map((s, i) => (bb.steps[i].burnArea > 0 ? (s.burnArea * all[i]) / bb.steps[i].burnArea : 0))) }; }
  const each = bb.cells.map((q) => burningAreas(q, q.to - q.from, c, k)); return { each, all: bb.steps.map((_, i) => each.reduce((s, a) => s + (a[i] ?? 0), 0)) };
}

export type Weak = 'case' | 'dome' | 'closure';
/** The part that goes first. `front`: a lid or a flat end, of a motor that has no dome. */
export type Weakest = Weak | 'front';
/**
 * The pressure at which each part would fail, MPa. Case: Lamé. Dome: at its crown an ellipse of depth ratio r carries
 * 1/(2r) of the hoop stress of the tube in membrane theory, so a dome flatter than 2:1 fails first, unless its wall is
 * thicker. The bending at the edge of the dome yields early but does not burst a tough case (shell.ts). Closure: the bolts in
 * tension, or for a thread the lower of two: half of its length in shear at 0.6 of the strength of the weaker part, as on the page about closures, and the ring
 * round it at its strength (threadHolds). The closure counts only when the design says how it is held; bending of the flange,
 * prying and preload are left out. Front: only where it is no dome, by the hand formulas of front.ts.
 */
export const strengths = (d: MotorDesign, as?: Pick<Built, 'wall' | 'strength'>, flaw = 0): Strengths => ({ ...wallStrengths(d, as, flaw), closure: closureStrength(d), ...(d.front ? { front: frontHolds(d) } : {}) });
/** `front` is there only where the front is not a dome: then there is no dome that could fail, and `dome` is Infinity. */
export type Strengths = Record<Weak, number> & { front?: number };
/** What both ends hold, MPa: the closure at the back, and the front where it is a part of its own. Neither depends on how a case came out. */
export const endsHold = (d: MotorDesign) => Math.min(closureStrength(d), d.front ? frontHolds(d) : Infinity);
/** The parts that can go first, in the order in which a tie is settled. */
export const weakestOf = (s: Strengths): Weakest => { const least = Math.min(s.case, s.dome, s.closure, s.front ?? Infinity); return (['case', 'dome', 'closure', 'front'] as const).find((k) => s[k] === least)!; };
/** The case and its domes alone, for the big samples: the closure does not depend on how a case came out. */
export function wallStrengths(d: MotorDesign, as: Pick<Built, 'wall' | 'strength'> = { wall: 1, strength: 1 }, flaw = 0): Record<'case' | 'dome', number> {
  const ri = caseRi(d), ro = ri + d.wall * as.wall, s = d.uts * d.jointEff * as.strength;
  return { case: pLame(s, ri, Math.max(ri, ro - flaw)), dome: d.front ? Infinity : pLame(s, ri - d.wall * as.wall * (domeWallOf(d) - 1), ro) * Math.min(1, 2 * (d.dome ?? 0.5)) };
}
export function closureStrength(d: MotorDesign): number {
  const ri = caseRi(d), push = Math.PI * ri * ri; if (d.joint === 'pins') return pinHolds(pinsOf(d), ringOf(d)).p; if (d.joint !== 'thread') return d.bolts ? (d.bolts.n * BOLT_AREA[d.bolts.size] * boltUts(d.bolts.cls, d.bolts.size)) / push : Infinity;
  return Math.min((THREAD_SHEAR * Math.min(d.uts, closureOf(d).uts) * Math.PI * 2 * ri * threadLength(d) * 0.5) / push, threadHolds(d));
}
/** The shear strength of a thread against the tensile strength of its metal (shearAllow of closures.ts). */
export const THREAD_SHEAR = 0.6;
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
/** The pins of a pinned joint, by default 12 of 0.05 of the diameter, in the metals of this design. Round a wound case the ring is of the metal of the closure, as for a thread. */
export function pinsOf(d: MotorDesign): PinJoint {
  const shut = closureOf(d), closure = { uts: shut.uts, yield: ELASTIC[d.closureMat ?? 'al'].fy }, wound = metalOf(d).look === 'wound', { n, size } = d.pins ?? { n: 12, size: Math.round(0.05 * d.caseOd) };
  return { Ri: caseRi(d), wall: wound ? 0 : d.wall, skirt: 0.04 * d.caseOd, n, size, case: wound ? closure : { uts: d.uts, yield: ELASTIC[d.caseMat ?? 'd6ac'].fy }, closure };
}
/** How far the ring round the thread or the pins stands out from the case, mm: 5% stronger than the case needs, so that the case goes first. Up to 0.09 of the diameter, about the width of a flange, and at least 0.02 for a thread and 0.01 for pins. */
export function ringOf(d: MotorDesign): number {
  if (d.joint === 'pins') { const w = wallStrengths(d); return pinRing(pinsOf(d), 1.05 * Math.min(w.case, w.dome), 0.01 * d.caseOd, 0.09 * d.caseOd); }
  const w = wallStrengths(d), want = 1.05 * Math.min(w.case, w.dome), inner = metalOf(d).look === 'wound' ? 0 : d.wall, lo = 0.02 * d.caseOd, hi = 0.09 * d.caseOd; let r = lo;
  for (let i = 0; i < 4; i++) r = Math.max(lo, ((inner + r) * want) / threadHolds(d, r) - inner); return Math.min(hi, r); // the stress goes nearly as 1 ÷ the thickness
}

/**
 * What a real nozzle loses against an ideal one, as shares of the thrust. Both are game values: the site says only "a few per
 * cent" (/motor/nozzle/, and 93.5% of the ideal in the example of /verify/static-firing/). Particles lag behind the gas and
 * stay hotter: 4% for a 50 mm throat and 30% of particles, more with more particles and in a smaller throat, where they have
 * less time to speed up. The slow layer of gas along the wall takes about 1%.
 */
export const nozzlesOf = (d: MotorDesign) => d.nozzles ?? 1;
/** The diameter of one of the nozzles, for a diameter of one nozzle as large as all of them. */
export const each = (d: MotorDesign, D: number) => D / Math.sqrt(nozzlesOf(d));
export const SUBMERGED = 0.01; // GAME: share of the thrust lost by a submerged nozzle with 30% of particles
export const nozzleLoss = (d: MotorDesign) => ({ particles: Math.min(0.15, 0.04 * (propOf(d).ash / 0.3) * Math.sqrt(50 / each(d, d.throatD))), wall: 0.01 + (d.submerged ? SUBMERGED * (propOf(d).ash / 0.3) * Math.min(1, d.submerged / 0.1) : 0) });
/** Share of the momentum thrust along the axis of a nozzle. A contoured cone, by its length against a 15 degree cone: fitted to the published fits and to the flow solver of the game (bell.ts), good to 0.002 for 0.7 to 1 and area ratios 5 to 20. A nozzle that the player has drawn: from the flow solver itself (nozzleflow.ts). */
export const exitLoss = (d: MotorDesign, eps: number) => (d.profile ? lambdaOf(d.profile, propOf(d).gamma, eps, drawnShare(d), (d.exitD / d.throatD) ** 2) : d.contour ? 1 - 0.015 * Math.exp(-5.5 * (d.contour - 0.8)) * (0.45 + 4.4 / eps) : divergence(d.coneDeg));
/** Total pressure lost in a blast tube, as a share: Fanno flow at the Mach number that the throat sets, with a friction factor of 0.004. */
export function tubeLoss(d: MotorDesign, throatD = d.throatD) {
  if (!d.tubeL) return 0; const g = propOf(d).gamma, a = Math.max(1.02, (d.tubeA ?? 3) * (d.throatD / throatD) ** 2), M = machFromArea(a, g, false), LD = (d.tubeL * d.caseOd) / (d.throatD * Math.sqrt(d.tubeA ?? 3)), fan = (m: number) => (1 - m * m) / (g * m * m) + ((g + 1) / (2 * g)) * Math.log(((g + 1) * m * m) / (2 + (g - 1) * m * m)), want = fan(M) + 4 * 0.004 * LD; let lo = 1e-3, hi = M;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (fan(m) > want) lo = m; else hi = m; } const A = (m: number) => (1 / m) * ((2 / (g + 1)) * (1 + ((g - 1) / 2) * m * m)) ** ((g + 1) / (2 * (g - 1))); return 1 - A(M) / A(lo);
}
/** The old cut: no thrust was counted below this chamber pressure, MPa. The firing uses it only with the term `separation` switched off. */
export const P_THRUST = 4 * P_AMB;
/**
 * Thrust in N at a chamber pressure p, with the throat as worn and any pressure outside: what the nozzle loses comes off, and the jet may have left the wall.
 * Never below zero: from an area ratio of about 45 the formula ends below it in the last of the tail, where it is an extrapolation. A cone of 75 then gives
 * nothing below 0.24 MPa, and one of 184 (the widest in the sandbox) nothing below 0.47 MPa, although a jet from the throat alone would still push there.
 */
export function thrustOf(d: MotorDesign, p: number, throatD = d.throatD, outside = P_AMB): number {
  const lost = nozzleLoss(d); return (1 - lost.particles - lost.wall) * Math.max(0, separatedThrust(propOf(d).gamma, (d.exitD / throatD) ** 2, p, outside, exitLoss(d, (d.exitD / throatD) ** 2)).cf) * p * ((Math.PI * throatD * throatD) / 4);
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

/** The heat at the throat against that of today's nozzle, whose wall has a radius of two throat radii in front of it: the Bartz correlation has (throat diameter ÷ that radius)^0.1. Only for a nozzle that is drawn. */
export const bendOf = (d: MotorDesign) => (d.profile ? (2 / d.profile.in) ** 0.1 : 1);
/** An insert of a heavy metal is a sleeve in a graphite block, because a solid one would be very heavy: 30% of the insert is the metal. */
const LINING = 0.3;
export const lined = (d: MotorDesign) => insertOf(d).heat.rho > 5000;
/** The share of the way through the room for the insert at which its material ends: from its share of the volume for a sleeve of metal, and else its thickness against the usual one. `d` is a 200 mm motor. */
export function liningOf(d: MotorDesign, o: One) {
  const thin = Math.min(1, Math.max(0.4, d.insertT ?? 1)); if (!lined(d)) return thin; const own = o.path.slice(o.lip, o.after + 1), part = (k: number) => volumeOf([...own, ...own.slice().reverse().map(([x, r]): Pt => [x, r + k * (o.ins(x) - r)])]), all = part(1); let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (part(m) < LINING * thin * all) lo = m; else hi = m; } return hi;
}
/**
 * The wall behind the gas where the insert stands, mm, from the gas outwards: the insert, what fills the room behind it (graphite behind a sleeve of metal, phenolic behind a thin insert), the phenolic round it and the metal of the closure.
 * `u`: the place along one nozzle of a 200 mm motor. `r`: the radius of the gas side there, mm. The heat model has the same wall (stationsAft in nozzleset.ts calls this).
 */
export function insertWall(real: MotorDesign, u: number, r: number): { m: Solid; t: number }[] {
  const k = sizeOf(real), d = at200(real), o = oneOf(real), T = o.throatX, share = liningOf(d, o), plain = !special(d) || bellOnly(d), a = (61 + wideOf(d)) * k, back = a + ((u - (T - 36 * o.q)) / (60 * o.q)) * (o.out(T + 24 * o.q) * k - a); // the closure round a plain nozzle runs straight from the front of the insert to its back
  const t = Math.max(3, (plain ? back : o.sleeve(u) * k) - r), body = Math.max(2, t - 7 * o.q * k);
  return [{ m: insertOf(d).heat, t: share * body }, ...(share < 1 ? [{ m: lined(d) ? INSERTS.graphite.heat : coneOf(d).heat, t: (1 - share) * body }] : []), { m: coneOf(d).heat, t: 7 * o.q * k }, { m: closureOf(d).heat, t: 25 * o.q * k }];
}
/** The throat of one nozzle as the wear sees it: its radius, mm, and the wall behind it. */
export const throatWallOf = (real: MotorDesign) => { const r = real.throatD / 2 / Math.sqrt(nozzlesOf(real)); return { r, layers: insertWall(real, oneOf(real).throatX, r) }; };

/**
 * The entrance of the nozzle, from the end of the charge to the throat, mm: x from the end of the charge, and the radius. It starts where the
 * insulation behind the charge ends, and leaves room for the seal groove. It is never tighter than the throat. The start of nozzlePath (outline.ts), which a test compares.
 */
export function entranceOf(d: MotorDesign): [x: number, r: number][] {
  if (special(d)) return entranceSet(d);
  const k = d.caseOd / 200, rt = d.throatD / 2, Ri = liningOd(d) / 2, start = Math.min(Ri - Math.max(4 * k, aftOf(d) - d.insulation), caseRi(d) - 9 * k), r3 = Math.max(Ri * 0.43, rt + 7 * k), r2 = Math.max(Ri * 0.66, r3 + 5 * k);
  return [[24 * k, start], [34 * k, Math.min(start - 3 * k, Ri - 12 * k)], [50 * k, r2], [70 * k, r3], [88 * k, rt + 4.4 * k], [98 * k, rt + 0.7 * k], [106 * k, rt]];
}
const domeRoom = (d: MotorDesign) => d.caseOd * 0.5 * (d.dome ?? 0.5) - (domeWallOf(d) - 1) * d.wall; // depth of the dome inside its metal
const drawnAs = (d: MotorDesign, t: number) => Math.min(t, d.insulation + 0.1 * liningOd(d), d.front ? Infinity : domeRoom(d) - 0.02 * d.caseOd), endsOf = (d: MotorDesign) => drawnAs(d, endInsulOf(d)), aftOf = (d: MotorDesign) => drawnAs(d, aftInsulOf(d)); // insulation of the front end and of the aft end as drawn
export { endsOf };
/** The radius at which the insulation behind the charge ends and the wall turns in to the nozzle, mm. The gas is at its fastest there, of all that this insulation sees. */
export const turnOf = (d: MotorDesign) => entranceOf(d)[1][1];
/** The free volumes in front of the charge (a round dome) and behind it, up to the throat, mm³. The model of the chamber (`spaces` in chamber.ts) has the same two, and a test compares them; this file cannot take them from there, because that one starts from here. */
export function endSpaces(d: MotorDesign): [front: number, aft: number] {
  const bore = liningOd(d) / 2, dome = 0.05 * d.caseOd + domeRoom(d) - endsOf(d); let aft = 0, x = 0, r = bore; for (const [X, R] of entranceOf(d)) { aft += (Math.PI / 3) * (X - x) * (r * r + r * R + R * R); x = X; r = R; }
  return [(d.front ? headSpace(d)!.room : (2 / 3) * dome) * Math.PI * bore * bore, aft];
}
/** What the thicker insulation of two takes from the bore, mm³: beside gaps, burning ends, grooves and slots it stands where the gas would. Nothing for one thickness. */
const thickRoom = (d: MotorDesign) => { const R = grainOd(d) / 2; return d.hotInsulation ? insulationZones(d).reduce((s, z) => s + Math.PI * (R ** 2 - (R + d.insulation - z.t) ** 2) * (z.to - z.from), 0) : 0; };
/** The free volume before ignition, mm³: the port, the gaps between segments, the gap round a loose charge, and the two ends. No gas gets past the charge of an end burner, so the space in front of it does not count. */
export const freeSpace = (d: MotorDesign, bb: BurnBack) => { const [front, aft] = endSpaces(d); return (d.port.kind === 'end' ? 0 : front) + aft + (Math.PI / 4) * grainOd(d) ** 2 * d.grainLength - thickRoom(d) - bb.propVolume + gapVolume(d, liningOd(d)); };

/** The action time of a trace: when the pressure at the front first and last crosses a tenth of its peak, s. */
export function actionOf(frames: Frame[], peak = frames.reduce((m, f) => Math.max(m, f.pHead), 0)): [number, number] {
  const lim = 0.1 * peak, n = frames.length, at = (a: Frame, b: Frame) => a.t + ((lim - a.pHead) / (b.pHead - a.pHead || 1)) * (b.t - a.t);
  let i = 0, j = n - 1; while (i < n - 1 && frames[i].pHead < lim) i++; while (j > i && frames[j].pHead < lim) j--;
  return [i ? at(frames[i - 1], frames[i]) : frames[0].t, j < n - 1 ? at(frames[j], frames[j + 1]) : frames[n - 1].t];
}

/**
 * How fast the throat of a firing opens, mm/s of radius, for the march of the burn (portburn.ts). Its own wall is heated and lost as the burn goes (erosion.ts): the wall of each nozzle wears by itself, and the throat that stands for all of them opens √N times as fast.
 * The burn asks at the start of a step and again at its end. The wall goes on to each new time at the pressure of the time before, and the second answer is the one that puts the throat where the wall now is.
 */
export function throatWear(d: MotorDesign, c: FiringConditions, throatD: number, log?: ThroatLog): PortBurn['wear'] {
  if (c.wear === 0 || c.off?.includes('wear')) return () => 0;
  const N = Math.sqrt(nozzlesOf(d)), wall = throatWallOf(d), e = eroder(propOf(d), [{ ratio: 1, sup: false, r: wall.r, angle: 0, turn: 0, throat: true, loss: insertOf(d).loss, layers: wall.layers }], throatD / N, { t0: c.tempC + 273.15, bend: bendOf(d), scale: c.wear ?? 1, submerged: !!d.submerged });
  let was = 0, pWas = 0, D0 = throatD, w1 = 0, w2 = 0; const note = () => { if (!log) return; log.t.push(was); log.T.push(e.Tw[0]); log.dep.push(e.dep[0]); log.rate.push(e.rate[0]); log.lost.push(e.lost[0]); log.regime.push(e.regime[0]); log.start = e.onset[0]; log.hot = e.hot[0]; }; note();
  return (p, D, t) => { const dt = t - was; if (dt <= 1e-12) { D0 = D; w1 = w2; pWas = p; return w1; } e.step(dt, pWas > 0 ? pWas : p); was = t; note(); const w = (N * e.throatD() - D0) / dt - w1; w2 = (N * e.throatD() - D0) / 2 / dt; pWas = p; return w; };
}
/** A motor and its conditions, as the burn along the port takes them. */
function burnOf(d: MotorDesign, c: FiringConditions, bb: BurnBack, log?: ThroatLog): PortBurn {
  const as = c.built ?? AS_DRAWN, pr = propOf(d), areas = areasWith(d, bb, c.cracks, as.area), table = (steps: BurnBack['steps'], a: number[]) => new Map(steps.map((s, i) => [s, a[i]])), tables = bb.cells ? bb.cells.map((q, j) => table(q.steps, areas.each![j])) : [table(bb.steps, areas.all)], on = (t: Term) => !c.off?.includes(t), throatD = d.throatD * Math.sqrt(as.throat);
  const wear = throatWear(d, c, throatD, log);
  return {
    bb, area: (s, cell) => tables[cell].get(s)!,
    rhoP: pr.rhoP, a: pr.a * as.rate * Math.exp(pr.sigmaP * (c.tempC - T_REF)), n: pr.n, cStar: pr.cStar, gamma: pr.gamma, erosion: c.erosion ?? 1,
    throatD, wear, floor: c.outside ?? P_AMB, held: on('floor'),
    faces: segmentsOf(d).n * segmentsOf(d).ends,
    space: freeSpace(d, bb), hurried: d.tubeL ? (Math.PI / 4) * d.throatD ** 2 * (d.tubeA ?? 3) * d.tubeL * d.caseOd : 0, pipe: d.tubeL ? (D) => tubeLoss(d, D) : undefined, cEff: on('combustion') ? (stay) => burnedShare(pr, 1000 * stay) : undefined,
  };
}
const AS_DRAWN: Built = { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 };
/** The pressure at the front at ignition, MPa, without the rest of the burn. */
export function startPressure(d: MotorDesign, c: FiringConditions, bb: BurnBack) { let p = 0; burnPort(burnOf(d, c, bb), (m) => { p = m.pHead; return true; }); return p; }

/**
 * Fire the motor. The case bursts when the pressure at the front reaches the Lamé burst pressure of the wall, or of the wall
 * that is left under a long weld flaw. That is net-section strength: right for a thin, tough wall, not for a brittle one.
 */
export function fire(d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBackFor(d)): Firing {
  const as = c.built ?? AS_DRAWN, pr = propOf(d), ri = caseRi(d), ro = ri + d.wall * as.wall;
  const strong = strengths(d, as, c.weldFlaw ?? 0), weakest = weakestOf(strong), burstPressure = strong[weakest]!;
  const off = (t: Term) => c.off?.includes(t), outside = c.outside ?? P_AMB, lost = nozzleLoss(d), full = (p: number, D: number) => (p > P_THRUST ? Math.max(0, (1 - lost.particles - lost.wall) * thrustCoefficient(pr.gamma, (d.exitD / D) ** 2, p, outside, exitLoss(d, (d.exitD / D) ** 2)).cf * p * ((Math.PI * D * D) / 4)) : 0); // `full`: the cone that never lets go
  const thrust = (p: number, D: number) => (off('separation') ? full(p, D) : thrustOf(d, p, D, outside));

  const frames: Frame[] = [], log: ThroatLog = { t: [], T: [], dep: [], rate: [], lost: [], regime: [], start: -1, hot: c.tempC + 273.15, scale: c.wear ?? 1 };
  let burst: Firing['burst'] = null, impulse = 0;
  burnPort(burnOf(d, c, bb, log), (m) => {
    const prev = frames[frames.length - 1], over = !c.holds && m.pHead >= burstPressure;
    if (over && !prev) { const k = burstPressure / m.pHead; m.p *= k; m.mdot *= k; m.pHead = burstPressure; }
    let f: Frame = { t: m.t, y: m.y, p: m.p, F: thrust(m.p, m.throat), hoop: hoopLame(m.pHead, ri, ro), throat: m.throat, pHead: m.pHead, yAft: m.yAft, eta: m.eta, mdot: m.mdot, free: m.free, cEff: m.cEff, ...(m.webs ? { webs: Float32Array.from(m.webs) } : {}) };
    if (over && prev) f = { ...mixed(prev, f, (burstPressure - prev.pHead) / (m.pHead - prev.pHead)), pHead: burstPressure };
    if (over) burst = { t: f.t, p: burstPressure, y: f.y };
    if (prev) impulse += ((f.F + prev.F) / 2) * (f.t - prev.t);
    frames.push(f); return over;
  });
  const main = bb.steps.filter((s) => s.burnArea > 0 && s.y <= bb.web + 1e-9).map((s) => s.burnArea), peak = Math.max(...frames.map((f) => f.pHead)), [from, to] = actionOf(frames, peak);
  return {
    bb, frames, tempC: c.tempC, burst, weakest, burstPressure, impulse, peak, burnTime: frames[frames.length - 1].t, action: to - from,
    propMass: bb.propVolume * 1e-9 * pr.rhoP * (off('mass') ? 1 : as.area), areaRatio: Math.max(...main) / Math.min(...main), ...(log.t.length ? { throat: log } : {}), ...((as.insul ?? 1) !== 1 ? { insul: as.insul } : {}),
  };
}
/**
 * The same firing with the flame `depth` mm ahead of the burning surface, as behind a crack or a bad bond, for the heat of the case. A crack that is as deep as the
 * web goes through the charge everywhere, also in the lengths with a thicker web, so there the insulation is bare from ignition.
 */
export function aheadOf(f: Firing, depth: number): Firing {
  if (!(depth > 0)) return f; const all = depth >= 0.999 * f.bb.web ? Math.max(depth, f.bb.burnout) : depth;
  return { ...f, frames: f.frames.map((q) => ({ ...q, y: q.y + depth, yAft: q.yAft + depth, ...(q.webs ? { webs: q.webs.map((v) => v + all) } : {}) })) };
}
/** The state between two frames, at a share k of the way. */
const mixed = (a: Frame, b: Frame, k: number): Frame => { const mix = (x: number, y: number) => x + k * (y - x); return { t: mix(a.t, b.t), y: mix(a.y, b.y), p: mix(a.p, b.p), F: mix(a.F, b.F), hoop: mix(a.hoop, b.hoop), throat: mix(a.throat, b.throat), pHead: mix(a.pHead, b.pHead), yAft: mix(a.yAft, b.yAft), eta: mix(a.eta, b.eta), mdot: mix(a.mdot, b.mdot), free: mix(a.free, b.free), cEff: mix(a.cEff, b.cEff), ...(a.webs && b.webs ? { webs: a.webs.map((v, i) => mix(v, b.webs![i])) } : {}) }; };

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
