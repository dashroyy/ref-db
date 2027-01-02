// How the motor is made: the route of the case, what is inspected and how, and the proof test. And what can hide in it: a
// flaw in the case, a knock in a wound case, a crack in the charge or a place where it came away from the case. Pure, and
// the same for the same seed. Money is in cost.ts; the plan, the dates and the batch as it is made are in plan.ts.
//
//   Choosing   makeOf(d), routesFor(material), looksFor(route), setMake(d, change): a legal make, with its joint efficiency
//              ROUTES, LOOKS, PROOFS, CHARGE_LOOKS: name, one line and page of each option, for the controls
//              addedFor(material, diameter), waysOf(d, added): with the two routes that add metal layer on layer (printed, deposited). routesFor has the four usual ones alone,
//              and so have the rivals, the searches and the campaign; whyNot(d, route), sayAdded(d): why one of the two is not offered
//              wallFor(d, factor, pressure): the wall that a burst factor needs, for after a change of route or inspection
//   Making     b = basisOf(d, bb, cold, hot): the pressures and temperatures of the sound motor. It does not depend on the make
//              makeUnit(d, b, seed, i): motor i of the batch: `truth` and `crack` are hidden, `notes` may be shown
//   Firing     conditions(d, u, tempC, b) for fire(); burnsThrough(d, c, firing, b); fireUnit(...) does all three
//   After      explain(d, u, result, b): what broke, which decision allowed it, what would have found it, and the page
//   Before     robustness(d, b): the share of motors lost, by cause. missedBy(d) and criticalFlaw(d, b): the sizes, mm
//
// SITE marks a value or a function of the site. Everything marked GAME has no source here: flaw rates and sizes, what an
// inspection of a wound case or a charge finds, prices, days. GAME_NOTE says so in words for the page.
// Left out: girth welds (they carry about half the stress of the seam), the domes, closures and nozzle, false calls of an
// inspection, voids in the charge, and flaws that grow in use. Every flaw that is found is repaired or scrapped, also a harmless one.
// Units: mm, MPa, MPa·√m, °C, kg, £, days.

import { boreStrainFromCase, strainCapability, thermalBoreStrain, PROPELLANT_CLASSES, type BurnBack, type GrainStructInputs } from '../grain.ts';
import { criticalCrack, mechanicalBoreStrain, openingStress } from '../grainflaws.ts';
import { partThroughFailStress, surfaceK } from '../lbb.ts';
import { METHODS, normCdf, pod } from '../ndt.ts';
import { process, sizeScale } from '../process.ts';
import { hoopLame, pLame, tLame } from '../pv.ts';
import { gauss, rng } from '../stack.ts';
import { bondPeakOf } from './heat.ts';
import { HOLD, badOf, easedOf, isLooseIn, isPotted } from './mount.ts';
import { LOST_AFTER, NO_JET, bothWalls, burnsOut, counts, getsWarm, hotWall, sayLost, type HotWall, type Kept, type Where } from './hotwall.ts';
import { aftInsulOf, aheadOf, areasWith, caseRi, endInsulOf, endsHold, fire, grainOd, metalOf, strengths, wallStrengths, T_REF, type Built, type Cracks, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';
import { CASE_METALS, FIBRE_E, TOUGH, familyOf } from './stock.ts';
import { crackNote, stickCrack } from './freemake.ts';
import { SMALL } from './span.ts';
import { by, type Floor } from './floor.ts';

export type RouteKey = 'weld' | 'flow' | 'bar' | 'wound' | 'lpbf' | 'waam';
export type Look = 'none' | 'pt' | 'rt' | 'ut' | 'both' | 'ct';
export type ChargeLook = 'none' | 'bore' | 'xray' | 'both';
/** `proof` is the proof pressure ÷ the hottest predicted peak; 0 is no proof test. `hip`: a printed case is pressed hot (hot isostatic pressing). Without it the case is not, as every case was before there was the choice. */
export interface Make { route: RouteKey; look: Look; proof: number; charge: ChargeLook; hip?: true }

/** The small print of every card about printed or deposited metal. */
export const ADDED_NOTE = 'A young process. We found no public data on printed motor cases: its flaw rates, prices and days are game values.';
/** The same for the foot of a plan with such a case: there the note below it does not hold. */
export const ADDED_ALL = 'Of a printed or deposited case everything here is a game value, also what its wall counts for and what a CT scan finds. We found no public data on such cases.';
/** For the routes of a contract that is made without the two: those of the campaign, and the demonstration. */
export const ADDED_SHUT = 'This contract is made by the four usual routes. A case can be printed or deposited in most drawn contracts, in the special contracts and in the sandbox.';
export const GAME_NOTE = 'Flaw rates, flaw sizes, prices, the work on bolts and threads, and days are game values for comparing choices. The strength of a flawed wall, what each method finds in metal and the joint efficiencies are those of the site.';

// ---- the options ----

/**
 * The routes. All GAME. `thin`: the thinnest wall that it makes well ÷ the diameter. `per`: flaws for each metre of tube; `med`, `sd`: their
 * depth as a share of the wall, log-normal; `flat`: depth ÷ half-length; `open`: the share that reaches a surface; `tough`: K_IC there ÷ K_IC
 * of the metal. `tool` £ once, `work` £ for the first case of a 200 mm motor in D6AC, `lr` its learning rate, `buy` kg bought ÷ kg used,
 * `days`: tooling, set-up and each case.
 * The last two add their metal layer on layer, and everything about them is GAME: see PRINT and ARC. A printed case has flaws by its volume of metal, so `per` is for a case of 200 mm with a wall
 * of 1.5 mm, and of a size that the layer sets, so `med` is in mm and not a share of the wall. Their work and days go by the hours of the machine (cost.ts, plan.ts): `work` is the rest, `days[2]` is unused, and so is `buy` of a deposited case, whose wire goes by the wall (ARC).
 */
export interface Route { name: string; about: string; page: string; flaw: string; thin: number; per: number; med: number; sd: number; flat: [number, number]; open: number; tough: number; tool: number; work: number; lr: number; buy: number; days: [number, number, number] }
export const ROUTES: Record<RouteKey, Route> = {
  weld: { name: 'Rolled and welded', about: 'Sheet, rolled into a tube with one seam along it. Cheap tools. The seam can hide a lack of fusion.', page: 'make/welding', flaw: 'lack of fusion in the seam', thin: 0.004, per: 0.4, med: 0.45, sd: 0.4, flat: [0.05, 0.3], open: 0.5, tough: 0.75, tool: 3000, work: 1500, lr: 0.87, buy: 1.8, days: [15, 5, 0.8] },
  flow: { name: 'Flow formed', about: 'Rollers stretch a thick ring into a thin tube without a seam. The tools are dear and take long, but each case is quick.', page: 'make/process-and-am', flaw: 'lap from the rollers', thin: 0.0025, per: 0.3, med: 0.28, sd: 0.5, flat: [0.1, 0.3], open: 0.8, tough: 0.85, tool: 14000, work: 1100, lr: 0.93, buy: 1.5, days: [55, 4, 0.4] },
  bar: { name: 'Machined from bar', about: 'Bored and turned from solid. Ready first, but nearly all of the bar becomes chips, and a thin wall bends away from the tool.', page: 'make/process-and-am', flaw: 'stringer in the bar', thin: 0.01, per: 0.25, med: 0.22, sd: 0.5, flat: [0.05, 0.25], open: 0.5, tough: 0.7, tool: 800, work: 500, lr: 0.95, buy: 0, days: [4, 2, 0.3] },
  wound: { name: 'Filament wound', about: 'Fibre and resin on a mandrel. No seam. A knock in the shop can break fibres under a surface that looks sound.', page: 'motor/composite-cases', flaw: 'damage under the surface', thin: 0.003, per: 0, med: 0.22, sd: 0.6, flat: [1, 1], open: 0, tough: 1, tool: 8000, work: 1100, lr: 0.85, buy: 1.25, days: [35, 5, 1.5] },
  lpbf: { name: 'Printed in a powder bed', about: 'A laser melts fine powder, layer on layer. No tools and no seam. Small cases only, a rough skin, and nobody sees inside the wall without a scanner.', page: 'make/process-and-am', flaw: 'lack of fusion between layers', thin: 0.003, per: 1.2, med: 0.12, sd: 0.9, flat: [0.1, 0.5], open: 0.5, tough: 0.6, tool: 1200, work: 150, lr: 0.98, buy: 1.15, days: [4, 1, 0] },
  waam: { name: 'Wire arc deposited', about: 'A welding robot builds the case ring on ring, and a lathe turns it smooth. With no forging to wait for, it is at its best for a few wide cases. The whole wall is weld metal and counts as a seam.', page: 'make/process-and-am', flaw: 'lack of fusion between beads', thin: 0.01, per: 1, med: 0.25, sd: 0.45, flat: [0.05, 0.3], open: 0.3, tough: 0.75, tool: 800, work: 250, lr: 0.98, buy: 0, days: [3, 2, 0] },
};
/**
 * The two routes that add metal. GAME, all of it: no public data on printed or deposited motor cases were found, so the shapes follow what is published on other hardware and the numbers are chosen.
 * `bed`: the widest case that fits the powder bed, mm, and `tall`: the longest piece; a longer case is printed in pieces with a girth weld between them. `scatter`: of the strength, one standard deviation.
 * `counts`: what a printed wall counts for on paper, by what has been done to it. `left`: the share of the flaws inside the wall that hot isostatic pressing leaves; one that reaches a surface stays. `toughHip`: K_IC after it ÷ K_IC of the metal.
 */
export const PRINT = { bed: 380, tall: 450, scatter: 0.04, left: 0.2, toughHip: 0.75, counts: { none: 0.8, hip: 0.85, ct: 0.9, both: 0.95 } };
/** GAME. A deposited wall is weld metal: its strength ÷ that of the library once it is heat treated, by metal, and it counts as a seam (ETA). `least`: the thinnest wall that is laid down, mm, before the lathe. `skim`: what the lathe takes off the two faces of a thicker one, mm: the waves of the bead do not grow with the wall, so a wall of 3 mm takes twice its metal, as the published parts do, and one of 6 mm half as much again. `tall`: the longest ring that one cell builds, mm; a longer case is laid down in pieces and welded. `from`: the smallest case that is deposited, mm: the bead is wide, and the process is one for large parts. */
export const ARC: { least: number; skim: number; tall: number; from: number; strength: Record<string, number> } = { least: 6, skim: 3, tall: 1100, from: 200, strength: { titanium: 0.95, inconel: 0.9, maraging: 0.8, ph174: 0.9, s4130: 0.9, cdv: 0.9, al2219: 0.9 } };
/** GAME. A CT scan finds 9 flaws in 10 from this share of the diameter, mm for each mm, and never does so well below `least` mm: a scanner sees a share of what it scans. A flat flaw, with depth ÷ half-length under `flat`, has to be twice as deep. */
export const CT = { share: 0.0015, least: 0.05, flat: 0.2 };
/** The metals that are printed, and those that are deposited. GAME reading of what is public: steels with much carbon crack as they are printed, and the strong aluminium alloys tear as they freeze. */
const PRINTS = ['maraging', 'titanium', 'inconel', 'ph174'], WIRES = ['titanium', 'maraging', 'inconel', 'ph174', 's4130', 'cdv', 'al2219'];
/** The inspections of the case. `days`: once and for each case. Prices and days are GAME: low enough that a look is worth it on some orders, and not on all. */
export interface Method { name: string; about: string; page: string; cost: number; days: [number, number] }
export const LOOKS: Record<Look, Method> = {
  none: { name: 'None', about: 'Nothing is looked for. A weld or a wound case then counts for less of its strength.', page: 'make/ndt', cost: 0, days: [0, 0] },
  pt: { name: 'Penetrant', about: 'A dye shows flaws that are open to a surface, and no others. A weld still counts for less of the metal.', page: 'make/ndt', cost: 50, days: [1, 0.04] },
  rt: { name: 'X-ray', about: 'Finds a flaw by the share of the wall that it takes: at least 90% of those deeper than 0.7 of the wall. The better of the two in a thin wall, up to about 1.1 mm.', page: 'make/ndt', cost: 180, days: [2, 0.1] },
  ut: { name: 'Ultrasonic', about: 'Finds at least 90% of the flaws deeper than 0.76 mm, whatever the wall. The better of the two in a wall of more than about 1.1 mm.', page: 'make/ndt', cost: 160, days: [2, 0.08] },
  both: { name: 'X-ray and ultrasonic', about: 'What one misses, the other may find.', page: 'make/ndt', cost: 340, days: [4, 0.18] },
  ct: { name: 'CT scan', about: 'Many X-ray pictures make one picture in depth. It finds pores from about 1/700 of the diameter: fine in a small case, coarse in a wide one. Flat flaws hide from it.', page: 'make/process-and-am', cost: 260, days: [2, 0.15] },
};
/** GAME. Hot isostatic pressing of a printed case, at an outside house: £ for a load of the furnace, and the days that it adds for the batch (cost.ts, plan.ts). `short` and `none`: a case without it. */
export const HIP = { name: 'Hot isostatic pressing', short: 'Stress relief and ageing', about: 'Heat and gas pressure squeeze the pores inside the wall shut. One that reaches a surface stays open. It takes days.', none: 'The case is stress relieved and aged, and no more. Pores stay as they were printed.', page: 'make/process-and-am' };
/** The proof factors to choose from. The site recommends none: a contract says which one it wants. */
export const PROOFS: { factor: number; name: string; about: string; page: string }[] = [
  { factor: 0, name: 'None', about: 'The first full pressure is the firing.', page: 'verify/proof-testing' },
  { factor: 1.1, name: '1.10 × the hottest peak', about: 'Water pressure on every case. A weak one breaks on the rig, not on the stand, and has to be made again.', page: 'verify/proof-testing' },
  { factor: 1.25, name: '1.25 × the hottest peak', about: 'Leaves only small flaws, but breaks more cases, and a case near its yield stretches for good.', page: 'verify/proof-testing' },
];
export const PROOF: { cost: number; rig: number; days: [number, number] } = { cost: 200, rig: 1000, days: [3, 0.2] }; // GAME; the rig is paid once
export const CHARGE_LOOKS: Record<ChargeLook, Method> = {
  none: { name: 'None', about: 'Cracks and bad bonds stay unknown.', page: 'make/grain-flaws', cost: 0, days: [0, 0] },
  bore: { name: 'Borescope', about: 'A camera in the port finds cracks that are open to it. It cannot see the bond to the case.', page: 'make/grain-flaws', cost: 80, days: [1, 0.04] },
  xray: { name: 'X-ray', about: 'Finds places where the charge came away from the case, and deep cracks. Misses fine ones.', page: 'make/grain-flaws', cost: 260, days: [2, 0.12] },
  both: { name: 'Borescope and X-ray', about: 'Together they find cracks and bad bonds.', page: 'make/grain-flaws', cost: 340, days: [3, 0.16] },
};
/** The most of its strength that a knock takes from a wound case. SITE: damage that is barely visible leaves 0.65 of it. */
export const KNOCK_MOST = 0.35;
const KNOCK = 0.15; // GAME: the share of wound cases that take a knock
/** GAME. A repair of a weld: £, days, and the chance that it leaves a new flaw ("a repair weld is a new weld"). */
export const REPAIR = { cost: 600, days: 1.5, again: 0.1 };

const matOf = (d: MotorDesign) => (Object.hasOwn(CASE_METALS, d.caseMat ?? 'd6ac') ? d.caseMat ?? 'd6ac' : 'd6ac'), USUAL_LOOK: Record<RouteKey, Look> = { weld: 'rt', flow: 'pt', bar: 'pt', wound: 'ut', lpbf: 'ct', waam: 'ut' };
export const isWound = (d: MotorDesign) => metalOf(d).look === 'wound';
/** The routes for a material: a weld needs a metal that can be welded (SITE), and titanium and magnesium are not flow formed here (GAME). */
export const routesFor = (mat: string): RouteKey[] => (!Object.hasOwn(TOUGH, mat) ? ['wound'] : [...(TOUGH[mat].weld ? ['weld' as const] : []), ...(['ti', 'mg'].includes(familyOf(mat)) ? [] : ['flow' as const]), 'bar']);
/** Does this route add its metal layer on layer? */
export const isAdded = (route: RouteKey): route is 'lpbf' | 'waam' => route === 'lpbf' || route === 'waam';
/** The routes that add metal, for a material and a diameter, mm: a printed case has to fit the bed, and a deposited one has to be large enough for the bead. So the small ones are printed and the large ones deposited. None while the diameter is not known. */
export const addedFor = (mat: string, od: number): RouteKey[] => (od > 0 ? [...(PRINTS.includes(mat) && od <= PRINT.bed ? ['lpbf' as const] : []), ...(WIRES.includes(mat) && od >= ARC.from ? ['waam' as const] : [])] : []);
/** Every route of a motor: the usual ones of its material, and those that add metal unless it is made without them (`added` false: the campaign). */
export const waysOf = (d: MotorDesign, added = true): RouteKey[] => [...routesFor(matOf(d)), ...(added ? addedFor(matOf(d), d.caseOd) : [])];
/** Why a route that adds metal is not offered for this motor, in a sentence. '' if it is offered, and for a wound case, which is no metal. */
export function whyNot(d: MotorDesign, route: 'lpbf' | 'waam'): string {
  const mat = matOf(d), fam = familyOf(mat), name = CASE_METALS[mat].name.replace(/,.*$/, ''); if (fam === 'wound' || addedFor(mat, d.caseOd).includes(route)) return '';
  if (route === 'lpbf' && PRINTS.includes(mat)) return `A printed case has to fit the powder bed, which takes ${PRINT.bed} mm. This one is ${d.caseOd} mm.`; if (route === 'waam' && WIRES.includes(mat)) return `A case of ${d.caseOd} mm is too small to deposit: the bead is wide, and that route begins at ${ARC.from} mm.`; const how = route === 'lpbf' ? 'printed' : 'deposited';
  return fam === 'al' || fam === 'mg' ? `${name} is not ${how}: it tears as the melt freezes.` : fam === 'ti' ? `${name} is not ${how} here: we found no public data on it as ${how} metal.` : route === 'lpbf' ? `${name} is not printed here: a steel with this much carbon tends to crack as it is printed, and we found no public data on such a case.` : `${name} is not deposited here: we found no public data on a deposited case in it.`;
}
/** Penetrant needs a metal surface, and a smooth one: the skin of a printed case is as it was built, so there it is a CT scan or nothing. */
export const looksFor = (route: RouteKey): Look[] => (route === 'wound' ? ['none', 'rt', 'ut', 'both'] : route === 'lpbf' ? ['none', 'ct'] : ['none', 'pt', 'rt', 'ut', 'both']);
/** What a material gets when the player has not chosen: welded and X-rayed, or without a seam if it cannot be welded. */
export const usualMake = (mat: string): Make => { const route = routesFor(mat)[0]; return { route, look: USUAL_LOOK[route], proof: 0, charge: 'none' }; };
export const makeOf = (d: MotorDesign): Make => d.make ?? usualMake(matOf(d));
/** Any input as a make that this material allows. `od`: the diameter of the case, mm, for the routes that add metal; without it there are the four usual routes alone. */
export function legalMake(mat: string, v: Partial<Record<keyof Make, unknown>>, od = 0): Make {
  const usual = usualMake(mat), route = routesFor(mat).includes(v.route as RouteKey) || addedFor(mat, od).includes(v.route as RouteKey) ? (v.route as RouteKey) : usual.route, p = typeof v.proof === 'number' ? v.proof : usual.proof;
  return { route, look: looksFor(route).includes(v.look as Look) ? (v.look as Look) : USUAL_LOOK[route], proof: p >= 1 ? Math.min(1.5, Math.round(p * 100) / 100) : 0, charge: Object.hasOwn(CHARGE_LOOKS, String(v.charge)) ? (v.charge as ChargeLook) : usual.charge, ...(route === 'lpbf' && v.hip === true ? { hip: true as const } : {}) };
}
/** Joint efficiency of a seam. SITE: ASME VIII-1 UW-12, single-welded with a backing strip, 0.90 with full X-ray and 0.65 with none. GAME: ultrasonic counts as X-ray. */
const ETA: Record<Look, number> = { none: 0.65, pt: 0.65, rt: 0.9, ut: 0.9, both: 0.9, ct: 0.9 };
/**
 * The strength that the metal really has after the route ÷ that of the library. The weld of 2219 loses 28% to the heat: the 0.65 of its stock
 * entry, read as this loss × the 0.90 of an X-rayed joint (GAME reading). Thick aluminium bar cools slowly in the quench: 0.88 (GAME).
 */
export const realShare = (mat: string, route: RouteKey) => (route === 'weld' ? CASE_METALS[mat].eff / 0.9 : route === 'bar' && familyOf(mat) === 'al' ? 0.88 : route === 'waam' ? ARC.strength[mat] ?? 0.9 : 1);
/** GAME: what the strength of a printed case counts for, by what has been done to it. It works like the efficiency of a seam. A deposited case is weld metal all through, and takes the numbers of a seam. */
export const countsFor = (m: Make) => PRINT.counts[m.look === 'ct' ? (m.hip ? 'both' : 'ct') : m.hip ? 'hip' : 'none'];
/** GAME: what the strength of a wound case counts for while nobody has looked inside it: a knock may hide in it. It works like the efficiency of a seam: an allowance on paper, and the real case has its whole strength, less a knock if it took one. */
export const UNSEEN = 0.85;
export const jointEffOf = (mat: string, m: Make) => +(realShare(mat, m.route) * (m.route === 'weld' || m.route === 'waam' ? ETA[m.look] : m.route === 'wound' && m.look === 'none' ? UNSEEN : m.route === 'lpbf' ? countsFor(m) : 1)).toFixed(4);
/** Change how the motor is made. The result is always legal for the material and the diameter, and carries the joint efficiency of the route and its inspection. */
export function setMake(d: MotorDesign, change: Partial<Make>): MotorDesign { const mat = matOf(d), make = legalMake(mat, { ...makeOf(d), ...change }, d.caseOd); return { ...d, make, jointEff: jointEffOf(mat, make) }; }
/** The wall, mm, at which the tube bursts at `factor` × a pressure (MPa), rounded up to 0.05. The outer diameter stays. */
export function wallFor(d: MotorDesign, factor: number, pressure: number) { const s = d.uts * d.jointEff, q = Math.min(0.9 * s, factor * pressure), ro = d.caseOd / 2; return +(Math.ceil((ro - ro * Math.sqrt((s - q) / (s + q))) / 0.05 - 1e-6) * 0.05).toFixed(2); }
/** In how many pieces a case is printed or deposited: a charge longer than the machine takes needs more than one, with a weld round the case between them. The plan, the bill and the hall ask here. */
export const casePieces = (d: Pick<MotorDesign, 'grainLength'>, route: RouteKey) => (isAdded(route) ? Math.max(1, Math.ceil(d.grainLength / (route === 'lpbf' ? PRINT.tall : ARC.tall))) : 1);
/** The thinnest wall that a route makes well, mm. A thinner one can be ordered: it scatters more and takes longer. */
export const thinnest = (d: MotorDesign, route: RouteKey) => ROUTES[route].thin * (route === 'bar' || route === 'waam' ? d.caseOd : Math.max(SMALL, d.caseOd)); // sheet, rollers and fibre get no thinner for a small tube; what is turned from bar, or from a deposited ring, does
export const tooThin = (d: MotorDesign, route: RouteKey) => Math.max(1, thinnest(d, route) / d.wall);

// ---- the sound motor, once for a design ----

/** Pressure, impulse and heat of the sound motor, cold, between and hot. Any make can use it, as long as the design itself stays the same. */
export interface Basis {
  bb: BurnBack; cold: number; hot: number; temps: number[];
  peak: number[]; impulse: number[]; bare: number[]; // at the temperatures: MPa at the front of the charge, N·s, and °C of a case whose insulation is bare from ignition
  walls: { sound: HotWall; bare: HotWall }[]; // at the temperatures: the case, as drawn, of a sound motor, and of one with a crack or a bad bond that leaves its insulation bare
  fast: HotWall | null; // the sound motor at the middle temperature with 2% more burn rate, or null if the heat never gets to the case in the burn
  thin: { sound: HotWall; bare: HotWall }; thick: { sound: HotWall; bare: HotWall }; // the hottest of `walls` with insulation that holds three standard deviations less, and more, than the drawing has it
  hotPeak: number; charge: number; limit: number; // MPa, kg, and °C that the case can take
  level: number[]; power: number[]; // at each step of the burn-back: the pressure of the sound motor ÷ its peak, and the power by which it follows the burning area. At the start that is more, because the gas then rushes through a narrow port
  pRate: number; pArea: number; iRate: number; iArea: number; // exponents: how pressure and impulse follow the burn rate and the burning area
  floor?: Floor; // the machines of the workshop that makes the batch (floor.ts); none is the standard shop. It is here because every step from the plan to the story of a motor has the basis
}
/** The same sound motor, made in this workshop. */
export const madeIn = (b: Basis, floor?: Floor): Basis => (floor ? { ...b, floor } : b);
const load = (f: Firing) => f.frames.reduce((m, q) => Math.max(m, q.pHead), 0);
/** The hottest the case gets, °C, behind a crack whose tip runs `depth` mm ahead of the burning surface. */
export const wallHeat = (d: MotorDesign, f: Firing, depth: number) => bondPeakOf(d, aheadOf(f, depth), metalOf(d).heat);
const headsOf = (bb: BurnBack, f: Firing) => { const q = f.frames; let i = 0; return bb.steps.map((s) => { while (i < q.length - 2 && q[i + 1].y <= s.y) i++; const a = q[i], c = q[i + 1] ?? a; return a.pHead + (c.pHead - a.pHead) * Math.min(1, Math.max(0, (s.y - a.y) / (c.y - a.y || 1))); }); };
type Walls = Pick<Basis, 'walls' | 'thin'>;
/** Does the heat get to the case of a sound motor before the burn ends, on any day? In most designs it does not. */
const warms = (b: Walls) => [...b.walls, b.thin].some((q) => getsWarm(q.sound));
/** Does the case of a sound motor come near its limit at any time, so that some motors of a batch pass it? Only asked if a case that gets too hot after the burn counts as lost. */
const nears = (b: Walls, limit: number) => LOST_AFTER && [...b.walls, b.thin].some((q) => q.sound.peak > 0.9 * limit);
/** What the insulation of one motor does to a number of the hottest day, against the motor as drawn: a parabola through what three standard deviations less and more do. `k`: how well it holds, as in Built. */
const heldAs = (less: number, as: number, more: number) => { const up = (more - less) / 2, bend = (more + less) / 2 - as; return (k = 1) => { const z = (k - 1) / (3 * BURN_SCATTER.insul); return z * (up + z * bend); }; };
/** How much hotter the case of a sound motor gets on the hottest day because its insulation holds only `k` times as well as drawn, °C. */
export const hotterBy = (b: Basis) => heldAs(b.thin.sound.peak, b.walls[2].sound.peak, b.thick.sound.peak);
/** `limit` is where a case is lost to heat: the limit of its material, or a lower one of the customer. */
export function basisOf(d: MotorDesign, bb: BurnBack, cold: number, hot: number, limit = metalOf(d).maxT): Basis {
  const temps = [cold, (cold + hot) / 2, hot], run = (tempC: number, k: Partial<Built> = {}) => fire(d, { tempC, holds: true, built: { rate: 1, area: 1, throat: 1, wall: 1, strength: 1, ...k } }, bb), f = temps.map((T) => run(T));
  const walls = f.map((q) => bothWalls(d, q, bb.web, limit)), held = (z: number) => bothWalls(d, { ...f[2], insul: 1 + 3 * z * BURN_SCATTER.insul }, bb.web, limit), thin = held(-1), thick = held(1), w = { walls, thin }, rate = run(temps[1], { rate: 1.02 }), area = run(temps[1], { area: 1.02 }), slope = (a: number, b: number) => (a > 0 && b > 0 ? Math.log(a / b) / Math.log(1.02) : 0), heads = headsOf(bb, f[1]);
  return { bb, cold, hot, temps, peak: f.map(load), impulse: f.map((q) => q.impulse), bare: walls.map((q) => q.bare.peak), walls, thin, thick, fast: warms(w) || nears(w, limit) ? hotWall(d, rate, 0, limit) : null, hotPeak: Math.max(...f.map(load)), charge: f[1].propMass, limit, level: heads.map((p) => p / load(f[1])), power: headsOf(bb, area).map((p, i) => Math.min(3, Math.max(1, slope(p, heads[i])))), pRate: slope(load(rate), load(f[1])), pArea: slope(load(area), load(f[1])), iRate: slope(rate.impulse, f[1].impulse), iArea: slope(area.impulse, f[1].impulse) };
}
const between = (b: Basis, v: number[], T: number) => { const i = T <= b.temps[1] ? 0 : 1, w = b.temps[i + 1] - b.temps[i], k = w > 0 ? (T - b.temps[i]) / w : 0; return v[i] + k * (v[i + 1] - v[i]); };
/** The same through all three as a parabola, for what bends more. */
const curved = (b: Basis, v: number[], T: number) => { const w = b.temps[2] - b.temps[1], x = w > 0 ? (T - b.temps[1]) / w : 0; return v[1] + (x * (v[2] - v[0])) / 2 + x * x * ((v[2] + v[0]) / 2 - v[1]); };
/** The peak of the sound motor at a temperature, MPa: its logarithm is straight in the temperature. */
export const peakAt = (b: Basis, T: number) => Math.exp(between(b, b.peak.map((p) => Math.log(Math.max(1e-6, p))), T));
/** The peak with these cracks ÷ the peak without them. */
export function crackRise(d: MotorDesign, b: Basis, c: Cracks | undefined) {
  if (!c) return 1; let most = 0; const { all } = areasWith(d, b.bb, c); b.bb.steps.forEach((s, i) => { if (s.burnArea > 0) most = Math.max(most, b.level[i] * (all[i] / s.burnArea) ** b.power[i]); }); return most || 1;
}

// ---- what can hide in a case ----

export type Eye = 'pt' | 'rt' | 'ut' | 'ct';
/** The luck of a CT scan is that of the X-ray: it is the same kind of look, the two are never made of one case, and a draw of its own would move every flaw that there was before it. */
type Luck = Exclude<Eye, 'ct'>; const luckOf = (e: Eye): Luck => (e === 'ct' ? 'rt' : e);
export interface CaseFlaw { a: number; ac: number; open: boolean; u: Record<Luck, number> } // depth mm; depth ÷ half-length; does it reach a surface; the luck of each method, drawn with the flaw
/** Ratios to the drawing. `loss`: strength that a wound case lost to damage. `made`: the scatter of the metal itself, for the yield. */
export interface CaseTruth { wall: number; strength: number; flaws: CaseFlaw[]; loss: number; u: Record<Luck, number> }

/** An own stream for every subject, motor and attempt, so that another inspection does not change the flaws. */
export const stream = (seed: number, ...k: number[]) => { let h = seed | 0; for (const x of k) { h = Math.imul(h ^ (x + 0x9e3779b9), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; } return rng(h); };
const SUBJECT = { case: 1, flaws: 2, repair: 3, burn: 4, temp: 5, charge: 6, spared: 7, pressed: 8, lot: 9, even: 10 };
const g3 = (r: () => number) => Math.max(-3, Math.min(3, gauss(r))), poisson = (r: () => number, mean: number) => { let n = 0, p = r(); const q = Math.exp(-mean); while (p > q && n < 50) { p *= r(); n++; } return n; };
/**
 * One standard deviation of burn rate, burning area, throat area and how well the insulation holds: those of SCATTER in contract.ts (a test compares them). GAME: ± 10% for the insulation, two standard deviations as every ± of the game.
 * NASA SP-8039 (table III, p. 53) has 11% as one standard deviation of the inert mass that a firing uses up, which is mostly insulation; a new motor gets 25 to 50% more insulation than the sums ask for (NASA SP-8093, p. 39).
 */
export const BURN_SCATTER = { rate: 0.01, area: 0.003, throat: 0.003, insul: 0.05 };
/** The scatter of the burn rate in two shares: what a whole lot of propellant is off by, and what a motor differs by from the others of its lot. Together they are the scatter of the rate above: 0.8² + 0.6² = 1. A batch is cast from one lot. GAME. */
export const LOT = { lot: 0.8, own: 0.6 };
/** One standard deviation of the wall as a ratio. SITE: the tolerance of the process, taken as ±3σ (the reading is GAME). Wound: 2%, GAME. */
export function wallSd(d: MotorDesign, route: RouteKey) {
  const tol = route === 'wound' ? 0.06 * d.wall : route === 'weld' ? process('sheet')!.tol[0] : route === 'flow' ? process('flow')!.tol[1] : route === 'lpbf' ? process('lpbf')!.tol[1] : process('turn')!.tol[1] * sizeScale(d.caseOd); return Math.min(0.06, (tol / 3 / d.wall) * tooThin(d, route));
}
const flawFrom = (r: () => number, q: Route, t: number): CaseFlaw => ({ a: Math.min(0.9, q.med * Math.exp(q.sd * g3(r))) * t, ac: q.flat[0] + (q.flat[1] - q.flat[0]) * r(), open: r() < q.open, u: { pt: r(), rt: r(), ut: r() } });
/** One standard deviation of the wall and of the strength of a case, as ratios. 0.03: SITE, the delivered strength of 0.70 to 0.85 as ±3σ; 0.02 as in SCATTER. */
const caseSd = (d: MotorDesign, route: RouteKey, floor?: Floor): [wall: number, strength: number] => [wallSd(d, route) * by(floor, `scatter.${route}`), route === 'wound' ? 0.03 : route === 'lpbf' ? PRINT.scatter : 0.02];
/** One case as it comes from the shop, before anyone has looked at it. A better machine leaves some of the same flaws out, so the luck of a batch stays the same: it never adds one. */
export function newCase(d: MotorDesign, m: Make, seed: number, unit: number, go: number, floor?: Floor, even: (dice: [wall: number, strength: number]) => [wall: number, strength: number] = (dice) => dice): CaseTruth {
  const r = stream(seed, SUBJECT.case, unit, go), q = ROUTES[m.route], wound = m.route === 'wound', printed = m.route === 'lpbf', fewer = by(floor, `flaws.${m.route}`), [w, x] = even([g3(r), g3(r)]), sd = caseSd(d, m.route, floor), wall = 1 + sd[0] * w, k = 1 + sd[1] * x;
  const u = { pt: r(), rt: r(), ut: r() }, knock = r() < KNOCK * fewer, loss = wound && knock ? Math.min(KNOCK_MOST, q.med * Math.exp(q.sd * g3(r))) : 0; // GAME, up to the cap
  const f = stream(seed, SUBJECT.flaws, unit, go), t = d.wall * wall, born = printed ? Array.from({ length: poisson(f, perPrinted(d)) }, () => flawFrom(f, { ...q, med: q.med / t }, t)) : Array.from({ length: wound ? 0 : poisson(f, (q.per * d.grainLength) / 1000) }, () => flawFrom(f, q, d.wall * wall)), left = () => { const luck = stream(seed, SUBJECT.spared, unit, go); return flaws.filter(() => luck() < fewer); };
  const pressed = () => { const luck = stream(seed, SUBJECT.pressed, unit, go); return born.filter((x) => x.open || luck() < PRINT.left); }, flaws = printed && m.hip ? pressed() : born; // hot isostatic pressing shuts what does not reach a surface
  return { wall, strength: (realShare(matOf(d), m.route) / d.jointEff) * k * (1 - loss), flaws: fewer < 1 ? left() : flaws, loss, u }; // the joint efficiency is an allowance for flaws that nobody knows. The flaws are here, so the allowance is taken out again
}
/** Toughness at the place of the flaw. SITE: 20% less at −40 °C for the steels (example of the proof-testing page). GAME: a straight line, to 25% less. */
export const kicAt = (d: MotorDesign, m: Make, T: number) => { const q = TOUGH[matOf(d)]; return q ? q.kic * toughOf(m) * (1 - (1 - q.cold) * Math.max(0, Math.min(1.25, (20 - T) / 60))) : Infinity; };
/** K_IC at a flaw ÷ K_IC of the metal. Hot isostatic pressing gives a printed wall some of it back (GAME). */
const toughOf = (m: Make) => (m.route === 'lpbf' && m.hip ? PRINT.toughHip : ROUTES[m.route].tough);
/** The flaws that a printed case is expected to have: they go with the volume of its metal. GAME. */
const perPrinted = (d: MotorDesign) => ((ROUTES.lpbf.per * d.grainLength) / 1000) * (d.caseOd / 200) * (d.wall / 1.5);
/** The hoop stress at which a flaw fails the wall: fracture (Newman–Raju) or collapse of the metal under it (NG-18). SITE. */
export function flawStress(a: number, ac: number, t: number, ri: number, uts: number, kic: number) { const k = surfaceK(1, a, a / ac, t); return Math.min(kic / Math.max(k.KA, k.KC), partThroughFailStress(a, a / ac, ri + t / 2, t, uts)); }
/** The depth of the long flaw (`weldFlaw` of fire()) that fails at the same pressure as the worst real, short one. */
export function asWeldFlaw(d: MotorDesign, m: Make, c: CaseTruth, T: number) {
  if (!c.flaws.length) return 0; const ri = caseRi(d), t = d.wall * c.wall, s = d.uts * d.jointEff * c.strength, sf = Math.min(...c.flaws.map((f) => flawStress(f.a, f.ac, t, ri, s, kicAt(d, m, T)))); return sf >= s ? 0 : Math.max(0, t - tLame(pLame(sf, ri, ri + t), ri, s));
}
/** The pressure at which this case fails at a temperature, MPa. The dome counts, the closure does not. */
export const casePressure = (d: MotorDesign, m: Make, c: CaseTruth, T: number) => { const s = wallStrengths(d, c, asWeldFlaw(d, m, c, T)); return Math.min(s.case, s.dome); };

// ---- inspection and proof ----

const eyes = (l: Look): Eye[] => (l === 'none' ? [] : l === 'both' ? ['rt', 'ut'] : [l]), SPREAD = 0.4; // SITE: the spread of the worked example of the NDT page
/** The depth, mm, that a method finds 9 times out of 10. SITE, but for the CT scan, which goes by the diameter of what it scans, mm (GAME: see CT). */
export const a90 = (e: Eye, wall: number, od = 200) => (e === 'ct' ? Math.max(CT.least, CT.share * od) : METHODS.find((q) => q.key === e)!.depth(wall)!);
/** How much smaller a flaw may be for a better machine to find it. */
const keen = (e: Eye, floor?: Floor) => (e === 'pt' || e === 'ct' ? 1 : by(floor, `sees.${e}`));
/** A flaw as an inspection meets it. `ac`: its depth ÷ half-length, if that is known: a CT scan sees a flat one less well. */
type Met = Pick<CaseFlaw, 'a' | 'open'> & { ac?: number };
/** The chance that a method finds a flaw. Penetrant finds only what reaches a surface. `od`: the diameter of the case, mm, for a CT scan. */
const eyeChance = (e: Eye, f: Met, wall: number, floor?: Floor, od?: number) => (e === 'pt' && !f.open ? 0 : e === 'ct' ? pod(f.a, a90(e, wall, od) * (f.ac !== undefined && f.ac < CT.flat ? 2 : 1), SPREAD) : pod(f.a, a90(e, wall) * keen(e, floor), SPREAD));
/** The same for the damage of a wound case, sized by the strength that it costs: 90% found at a loss of 0.10 by ultrasonic and 0.25 by X-ray. GAME. */
const lossChance = (e: Eye, loss: number, floor?: Floor) => (e === 'pt' ? 0 : pod(loss, (e === 'ut' ? 0.1 : 0.25) * keen(e, floor), 0.5));
const either = (p: number[]) => 1 - p.reduce((q, v) => q * (1 - v), 1);
export const chanceOf = (l: Look, f: Met, wall: number, floor?: Floor, od?: number) => either(eyes(l).map((e) => eyeChance(e, f, wall, floor, od)));
const sees = (l: Look, f: CaseFlaw, wall: number, floor?: Floor, od?: number) => eyes(l).some((e) => f.u[luckOf(e)] < eyeChance(e, f, wall, floor, od)), seesLoss = (l: Look, c: CaseTruth, floor?: Floor) => c.loss > 0 && eyes(l).some((e) => c.u[luckOf(e)] < lossChance(e, c.loss, floor));
/** The depth of flaw that the inspection finds 9 times out of 10, mm, or the whole wall if nobody looks inside it. One in ten of that size is missed, and more of the smaller ones. Null for a wound case. */
export function missedBy(d: MotorDesign, l: Look = makeOf(d).look, floor?: Floor) { if (isWound(d)) return null; const e = eyes(l).filter((q) => q !== 'pt'); return Math.min(d.wall, ...(e.length > 1 ? [together(l, d.wall)] : e.map((q) => (q === 'ct' ? a90(q, d.wall, d.caseOd) : a90(q, d.wall) * keen(q, floor))))); }
/** The same for two inspections of one wall. What one misses the other may still find, so together they reach 9 in 10 at a smaller depth than the better of the two alone. */
const together = (l: Look, wall: number) => { let lo = 0, hi = Math.min(...eyes(l).map((q) => a90(q, wall))); for (let i = 0; i < 40; i++) { const a = (lo + hi) / 2; if (chanceOf(l, { a, open: false }, wall) < 0.9) lo = a; else hi = a; } return hi; };
export const usualShape = (m: Make) => (ROUTES[m.route].flat[0] + ROUTES[m.route].flat[1]) / 2;
/** The longest flaw that a route leaves, depth ÷ half-length. It bursts a wall sooner than one of the usual shape, and also a wall that no flaw of the usual shape bursts. */
export const longShape = (m: Make) => ROUTES[m.route].flat[0];
/** The depth, mm, at which a flaw of the shape `ac` fails this case at a pressure and temperature. The whole wall if none of up to 0.9 of the wall does. */
function deepest(d: MotorDesign, m: Make, p: number, T: number, ac = usualShape(m)) {
  const ri = caseRi(d), s = d.uts * realShare(matOf(d), m.route), sf = hoopLame(p, ri, ri + d.wall), k = kicAt(d, m, T), fails = (a: number) => flawStress(a, ac, d.wall, ri, s, k) <= sf;
  if (!fails(0.9 * d.wall)) return d.wall; let lo = 0, hi = 0.9 * d.wall; for (let i = 0; i < 30; i++) { const a = (lo + hi) / 2; if (fails(a)) hi = a; else lo = a; } return hi;
}
/** The smallest flaw that would burst this case in a firing, cold or hot, mm. Null for a wound case, which has no single crack. */
export const criticalFlaw = (d: MotorDesign, b: Basis, ac?: number) => (isWound(d) ? null : Math.min(...b.temps.map((T, i) => deepest(d, makeOf(d), b.peak[i], T, ac))));
/** The largest flaw that can pass the proof test, mm. Null without a test, and for a wound case. */
export const proofLeaves = (d: MotorDesign, b: Basis, ac?: number) => { const m = makeOf(d); return m.proof && !isWound(d) ? deepest(d, m, m.proof * b.hotPeak, T_REF, ac) : null; };
/** The proof factor at which a nominal case would be stretched for good (SITE: Fty of the library against the Lamé stress at the bore), and at which it, or its domes, would burst. */
export function proofLimits(d: MotorDesign, b: Basis) {
  const m = makeOf(d), q = TOUGH[matOf(d)], ri = caseRi(d), s = { wall: 1, strength: realShare(matOf(d), m.route) / d.jointEff }, w = wallStrengths(d, s); return { yields: q ? pLame(q.fty * realShare(matOf(d), m.route), ri, ri + d.wall) / b.hotPeak : Infinity, bursts: Math.min(w.case, w.dome) / b.hotPeak };
}
const stretched = (d: MotorDesign, c: CaseTruth, p: number) => { const q = TOUGH[matOf(d)], ri = caseRi(d); return !!q && hoopLame(p, ri, ri + d.wall * c.wall) > q.fty * d.jointEff * c.strength; };

// ---- the charge ----

/**
 * A crack set at the bore, or a place where the charge came away from the case. `share`: of the length of the charge. `depth`: mm, of a crack; `arc`: degrees, of a bad bond.
 * In an end burner a crack is set in the burning face, and `share` is that of the diameter that it crosses; a bad bond starts at the face and goes forwards.
 */
export interface ChargeFlaw { kind: 'crack' | 'unbond'; count: number; share: number; depth: number; arc: number; u: { bore: number; xray: number } }
/** What the outside of the charge is bonded to, in words. */
export const skinOf = (d: MotorDesign) => (isLooseIn(d) ? 'its sleeve' : isPotted(d) ? 'its filler' : 'the case');
const BOND = 0.03, KT = 1.8; // GAME: the share of charges with a bad bond, and the strain at the tips of a star or slots ÷ that of a round bore
/** The bore of a charge that is stuck to its case, mm. Round a rod it is that of the tube: nothing holds the rod, so it takes no part in the strain. */
const boreOf = (d: MotorDesign, b: Basis) => (d.port.kind === 'rod' ? d.port.boreD : 2 * Math.sqrt(b.bb.portArea0 / Math.PI)), expand = (d: MotorDesign) => TOUGH[matOf(d)]?.alpha ?? 2e-6; // 2e-6: SITE, the wound case of the library
/** The gap round a loose charge at a temperature, mm on the radius. SITE: it is made at 20 °C, and propellant grows and shrinks several times as much as the case round it. */
export const gapAt = (d: MotorDesign, T: number) => (d.mount?.kind === 'loose' ? d.mount.gap - (grainOd(d) / 2) * (1e-4 - expand(d)) * (T - T_REF) : 0);
/** Bore strain of the coldest day. SITE: strain, expansion, stress-free at 60 °C and strain capability of the propellant-grain page. */
export function coldStrain(d: MotorDesign, b: Basis) {
  const dT = Math.min(0, b.cold - 60), strain = thermalBoreStrain({ boreD: boreOf(d, b), od: grainOd(d), alphaP: 1e-4, alphaC: expand(d), dT } as GrainStructInputs) * (d.port.kind === 'circular' || d.port.kind === 'rod' ? 1 : KT); return { strain, capability: strainCapability(b.cold, PROPELLANT_CLASSES[0]) / 100 };
}
/** The chance that a charge comes out with a crack: 4% from handling, and more when a thick web shrinks far from its case. GAME, on the strain above. An end burner has no bore that could be strained, and a loose stick no case that could strain it, so only the handling is left; nor does one that is loose in its case, and a filler gives a little (mount.ts). */
const HANDLED = 0.04, noBore = (d: MotorDesign) => d.port.kind === 'end', loose = (d: MotorDesign) => d.port.kind === 'sticks';
export const crackChance = (d: MotorDesign, b: Basis) => { const eased = easedOf(d); if (noBore(d) || !eased || loose(d)) return HANDLED; const s = coldStrain(d, b); return HANDLED + eased * 0.4 * normCdf(Math.log(Math.max(1e-9, (1.5 * s.strain) / s.capability)) / 0.4); };
export function newCharge(d: MotorDesign, b: Basis, seed: number, unit: number, go: number, chance = crackChance(d, b)): ChargeFlaw | null {
  const r = stream(seed, SUBJECT.charge, unit, go), k = r(), u = { bore: r(), xray: r() }, n = 1 + Math.floor(3 * r()), s = r(), g = g3(r), arc = 40 + 100 * r();
  if (k < chance) return { kind: 'crack', count: n, share: 0.2 + 0.8 * s, depth: Math.min(b.bb.web, 0.012 * d.caseOd * Math.exp(0.8 * g)), arc: 0, u };
  if (loose(d)) return null; // sticks have no bond that could go bad
  return k > 1 - BOND * badOf(d) ? { kind: 'unbond', count: 1, share: 0.05 + 0.2 * s, depth: b.bb.web, arc, u } : null;
}
/** The chance that an inspection finds it. GAME: 90% of cracks deeper than 1% of the diameter from the bore, or 4% by X-ray (twice the 2% of the NDT page); 90% of bad bonds longer than 0.3 of the diameter, by X-ray only. A charge that is made apart is X-rayed before it goes in, and half of that size is enough (mount.ts). */
export function chargeChance(l: ChargeLook, d: MotorDesign, f: Pick<ChargeFlaw, 'kind' | 'depth' | 'share'>) { const D = d.caseOd, bore = f.kind === 'crack' ? pod(f.depth, 0.01 * D, SPREAD) : 0, sharp = d.mount ? HOLD.seen : 1, xray = f.kind === 'crack' ? pod(f.depth, sharp * 0.04 * D, SPREAD) : pod(f.share * d.grainLength, sharp * 0.3 * D, SPREAD); return { bore: l === 'bore' || l === 'both' ? bore : 0, xray: l === 'xray' || l === 'both' ? xray : 0 }; }
const seesCharge = (l: ChargeLook, d: MotorDesign, f: ChargeFlaw) => { const p = chargeChance(l, d, f); return f.u.bore < p.bore || f.u.xray < p.xray; };
/**
 * The depth, mm, at which a crack at the bore runs at ignition. SITE: the functions and example values of the grain-flaws page: 3.6 MPa relaxed, 40 MPa at the
 * cold ignition, 1000 J/m². GAME: how that modulus falls with the temperature. A case that gives more under pressure stretches the bore more.
 */
export function crackLimit(d: MotorDesign, b: Basis, T: number, p = peakAt(b, T)) {
  const od = grainOd(d), boreD = Math.min(0.98 * od, boreOf(d, b)), q = TOUGH[matOf(d)], m2 = (od / boreD) ** 2, dT = Math.min(0, T - 60), alphaC = expand(d), s = (p * od) / 2 / d.wall;
  const hoop = q ? (s / q.E) * (1 - q.nu / 2) : s / ((2 / 3) * 0.6 * FIBRE_E[matOf(d)]), axial = q ? (s / q.E) * (0.5 - q.nu) : hoop; // wound: netting, the same fibre strain both ways, with the 0.6 of fibre of stock.ts
  const cool = dT < 0 ? thermalBoreStrain({ boreD, od, alphaP: 1e-4, alphaC, dT } as GrainStructInputs) : 0, E = 40 * Math.exp(-0.02 * (T + 40));
  return criticalCrack(openingStress(3.6, mechanicalBoreStrain(cool, alphaC * dT, boreD, od), E, mechanicalBoreStrain(boreStrainFromCase(m2, hoop, axial, p, 3500), hoop, boreD, od)), E, 1000);
}
/** Does the gas reach the case at ignition? A bad bond always lets it through, a crack when it runs. A crack in the face of an end burner keeps its depth, and so does one in a loose charge: nothing stretches it open there (GAME). Nor does anything stretch a loose stick, with the same pressure all round it. */
export const opens = (d: MotorDesign, b: Basis, f: ChargeFlaw, T: number) => f.kind === 'unbond' || (!noBore(d) && !isLooseIn(d) && !loose(d) && f.depth >= Math.min(b.bb.web, crackLimit(d, b, T)));
/**
 * The burning surface that a flaw adds, as the cracks of fire(). A bad bond counts as the crack with the same surface at ignition; where the web changes along the charge, a crack through it is as deep as the web of
 * each length. In an end burner a bad bond is the wall that came away, one face from the burning face forwards, and it gets shorter as the face comes along.
 */
export function asCracks(d: MotorDesign, b: Basis, f: ChargeFlaw, T: number): Cracks {
  if (noBore(d)) { const L = d.grainLength, od = grainOd(d); return f.kind === 'unbond' ? { count: 0.5, across: (f.arc / 360) * Math.PI * od, depth: f.share * L, to: f.share * L } : { count: f.count * f.share, depth: f.depth }; }
  const { web, cells, burnout } = b.bb, through = cells ? burnout : web, mean = cells ? cells.reduce((s, q) => s + q.web * (q.to - q.from), 0) / d.grainLength : web;
  return f.kind === 'unbond' ? { count: ((f.arc / 360) * Math.PI * (grainOd(d) / 2) * f.share) / mean, depth: through } : { count: f.count * f.share, depth: opens(d, b, f, T) ? through : f.depth };
}

// ---- one motor of the batch ----

/** What the shop had to do again, as numbers: repaired welds, cases scrapped after inspection, burst or stretched in the proof test, and charges cast again. */
export interface Shop { repairs: number; scrapped: number; burst: number; stretched: number; recast: number }
export const noShop = (): Shop => ({ repairs: 0, scrapped: 0, burst: 0, stretched: 0, recast: 0 });
export interface Unit { id: number; built: Built; truth: CaseTruth; crack: ChargeFlaw | null; delivered: boolean; shop: Shop; notes: string[] }
const TRIES = 8, mm = (v: number, k = 2) => `${v.toFixed(k)} mm`;
/** A number at three temperatures of the range (cold, middle, hot), at any other: a parabola through all three. */
export const bent = (b: Basis, v: number[], T: number) => { const w = b.temps[2] - b.temps[1], x = w > 0 ? (T - b.temps[1]) / w : 0; return v[1] + (x * (v[2] - v[0])) / 2 + x * x * ((v[2] + v[0]) / 2 - v[1]); };
/** How far the case of the hottest firing has to stay under its limit, so that no more than `share` of the sound motors pass it: a part of the limit, 0 to 1. It depends on the days of the contract: where every one is as hot as the hottest, many more motors come near the limit than where only one in ten is. Worked out from this design and then for its insulation as thick as that needs, because the spread between motors shrinks with the heat that gets through. */
export function heatSpare(b: Basis, share: number): number {
  const N = 4000, hottest = b.walls.map((w) => w.sound.peak), quick = (b.fast ? (b.fast.peak - hottest[1]) / 0.02 : 0) * BURN_SCATTER.rate, hotter = hotterBy(b), z = (i: number, step: number) => Math.max(-3, Math.min(3, probit(((i + 0.5) * step) % 1 || 0.5)));
  const all = Array.from({ length: N }, (_, i) => bent(b, hottest, sampleTemp(b, i)) + quick * z(i, 0.7548776662466927) + hotter(1 + BURN_SCATTER.insul * z(i, 0.5698402909980532))).sort((p, q) => q - p), rise = Math.max(1, hottest[2] - b.hot), more = Math.max(0, all[Math.floor(share * N)] - hottest[2]) / rise;
  return (more * (b.limit - b.hot)) / (1 + more) / b.limit;
}
/** What the burn rate of a lot of propellant is off by. */
const lotOff = (seed: number, lot: number) => BURN_SCATTER.rate * LOT.lot * g3(stream(seed, SUBJECT.lot, lot));
/** Make motor `i`: cases until one passes, and then a charge. After 8 cases the shop gives up, and the motor is not delivered. `lot`: the lot of propellant that it is cast from. The motors of a batch share one. */
export function makeUnit(d: MotorDesign, b: Basis, seed: number, i: number, chance = crackChance(d, b), lot = 0, even?: Even): Unit {
  const dice = stream(seed, SUBJECT.burn, i), burn = [g3(dice), g3(dice), g3(dice), g3(dice)]; // rate, area, throat, insulation
  const m = makeOf(d), shop = noShop(), notes: string[] = [], proof = m.proof * b.hotPeak; let truth!: CaseTruth, delivered = false;
  for (let go = 0; go < TRIES && !delivered; go++) {
    truth = newCase(d, m, seed, i, go, b.floor, even && go === 0 ? (dice) => even(dice, burn) : undefined); const t = d.wall * truth.wall, found = truth.flaws.filter((f) => sees(m.look, f, t, b.floor, d.caseOd)), mends = m.route === 'weld' || m.route === 'waam'; // weld metal is ground out and welded again, in a seam or in a wall that is deposited
    if (seesLoss(m.look, truth, b.floor)) { shop.scrapped++; notes.push('Damage under the surface of a case: scrapped, and another one wound.'); continue; }
    if (found.length && !mends) { shop.scrapped++; notes.push(`A ${ROUTES[m.route].flaw}, ${mm(Math.max(...found.map((f) => f.a)))} deep: case scrapped, and another one made.`); continue; }
    if (found.length) { // ground out and welded again, and inspected again
      const r = stream(seed, SUBJECT.repair, i, go); shop.repairs += found.length; notes.push(`${found.length > 1 ? `${found.length} flaws` : 'A flaw'} in the ${m.route === 'weld' ? 'seam' : 'wall'}, ${found.length > 1 ? 'up to ' : ''}${mm(Math.max(...found.map((f) => f.a)))} deep: repaired.`);
      truth.flaws = truth.flaws.filter((f) => !found.includes(f)); for (const _ of found) { const bad = r() < REPAIR.again, f = flawFrom(r, ROUTES[m.route], t); if (bad) { if (sees(m.look, f, t, b.floor, d.caseOd)) shop.repairs++; else truth.flaws.push(f); } }
    }
    if (m.proof) {
      const at = casePressure(d, m, truth, T_REF); if (at <= proof) { shop.burst++; notes.push(`A case burst in the proof test, at ${at.toFixed(1)} of ${proof.toFixed(1)} MPa. Another one was made.`); continue; }
      if (stretched(d, truth, proof)) { shop.stretched++; notes.push('A case stretched for good in the proof test: scrapped, and another one made.'); continue; }
    }
    delivered = true;
  }
  let crack: ChargeFlaw | null = null; for (let go = 0; go < TRIES; go++) { crack = newCharge(d, b, seed, i, go, chance); if (!crack || !seesCharge(m.charge, d, crack)) break; shop.recast++; notes.push(crackNote(d, crack.kind === 'crack') ?? (crack.kind === 'crack' ? 'A crack in the charge: cast again.' : `The charge had come away from ${skinOf(d)} at one place: cast again.`)); crack = null; }
  const g = (sd: number, k: number) => 1 + sd * burn[k]; return { id: i, truth, crack, delivered, shop, notes, built: { rate: g(BURN_SCATTER.rate * LOT.own, 0) + lotOff(seed, lot), area: g(BURN_SCATTER.area, 1), throat: g(BURN_SCATTER.throat, 2), insul: g(BURN_SCATTER.insul, 3), wall: truth.wall, strength: truth.strength } };
}

// ---- the firing ----

/** What fire() needs for this motor. A flaw acts only through `built`, `weldFlaw` and `cracks`. */
export function conditions(d: MotorDesign, u: Unit, tempC: number, b: Basis): FiringConditions { const flaw = asWeldFlaw(d, makeOf(d), u.truth, tempC); return { tempC, built: u.built, ...(flaw > 0 ? { weldFlaw: flaw } : {}), ...(u.crack ? { cracks: asCracks(d, b, u.crack, tempC) } : {}) }; }
/** Does a crack or a bad bond let the gas through to the case at ignition? Then the insulation there is bare for the whole burn. A shallower crack lets the flame reach it only a little sooner, along a line, and that is left out. */
const laidBare = (b: Basis, c: Cracks | undefined) => !!c && c.depth >= 0.999 * b.bb.web;
/** What this case and its domes hold at 20 °C, as they were built, MPa. */
const builtHolds = (d: MotorDesign, c: FiringConditions) => wallStrengths(d, c.built, c.weldFlaw ?? 0);
/**
 * Is a motor lost to heat? It is when the hot case gives way under the pressure, or when it passes the limit of the basis, mostly after the burn (LOST_AFTER of hotwall.ts decides if
 * that counts). The rule is the same for a sound motor and for one whose insulation a crack or a bad bond has laid bare. Null if there is nothing to say: the case burst before, or nothing laid the insulation bare and it held.
 */
export function burnsThrough(d: MotorDesign, c: FiringConditions, f: Firing, b: Basis): { temp: number; limit: number; lost: boolean; wall: HotWall } | null {
  const open = !loose(d) && laidBare(b, c.cracks); if (f.burst || (!open && !warms(b) && !nears(b, b.limit))) return null;
  const wall = hotWall(d, f, open ? b.bb.web : 0, b.limit, builtHolds(d, c)), lost = counts(wall.lost); return open || lost ? { temp: wall.peak, limit: b.limit, lost, wall } : null;
}
export interface Result { conditions: FiringConditions; firing: Firing; heat: ReturnType<typeof burnsThrough>; lost: '' | 'burst' | 'burned' }
/** Fire motor `u` at a temperature. */
export function fireUnit(d: MotorDesign, u: Unit, tempC: number, b: Basis): Result { const c = conditions(d, u, tempC, b), firing = fire(d, c, b.bb), heat = burnsThrough(d, c, firing, b); return { conditions: c, firing, heat, lost: firing.burst ? 'burst' : heat?.lost ? 'burned' : '' }; }

/** The inverse of the normal distribution (Acklam), good to 1e-9: for a scatter that is the same every time. */
export function probit(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], e = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((e[0] * q + e[1]) * q + e[2]) * q + e[3]) * q + 1); } if (p > 1 - 0.02425) return -probit(1 - p);
  const q = p - 0.5, r = q * q; return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
/** The seed of the big sample, and the temperature of its motor `i`: spread evenly over the range of the contract. */
export const SAMPLE = 20261, sampleTemp = (b: Basis, i: number) => b.cold + (b.hot - b.cold) * ((0.5 + i * 0.6180339887) % 1);
/** The same for a first motor, and the band of the range (Lots) that a temperature is in. */
const sampleFirst = (b: Basis, i: number) => firstTemp(b.cold, b.hot, i % 2 === 0, (0.5 + (i >> 1) * 0.6180339887) % 1), bandOf = (b: Basis, T: number) => Math.min(BANDS - 1, Math.floor((BANDS * (T - b.cold)) / (b.hot - b.cold || 1)));
/** Moves the dice of one motor, for its first case (wall, strength) and for its burn (rate, area, throat, insulation; in place), before the shop looks at them. */
type Even = (made: [wall: number, strength: number], burn: number[]) => [wall: number, strength: number];
/**
 * Motor `i` of the big sample: made like any other, and always the same one. It comes from a lot of its own. A sample of 2,500 has only a few dozen motors at the edge where they are lost, and with plain dice the share that is lost was off by up to a
 * quarter of it. So what decides is spread evenly over the scatter instead of drawn, as the temperature is over the range: how well the insulation holds (heat), the lot, and how close the motor comes to a burst. That last one is a sum of five
 * dice (wall, strength, rate, area, throat), each times what it moves the pressure or the strength by. The sum gets its even value, each die moves by its part in it, and what the five do besides stays as drawn. So every die still has the scatter that it
 * has in a real batch, and none depends on another. A real batch draws its own (makeUnit). `own`: the burn rate without what the lot is off by.
 */
export function sampler(d: MotorDesign, b: Basis, seed = SAMPLE, chance = crackChance(d, b)): (i: number) => { unit: Unit; own: number } {
  const r = stream(seed, SUBJECT.even), from = [r(), r(), r()], step = [0.5698402909980532, 0.7548776662466927, 0.3247179572447461], even = (k: number, i: number) => clip3(probit((from[k] + (i + 0.5) * step[k]) % 1 || 0.5)); // insulation, lot, burst
  const { route } = makeOf(d), sd = caseSd(d, route, b.floor), s = wallStrengths(d, { wall: 1, strength: realShare(matOf(d), route) / d.jointEff }), byCase = Math.min(s.case, s.dome) < endsHold(d) ? 1 : 0; // where the closure or the front is the weakest, the case has no part in it
  const pull = [-sd[0] * byCase, -sd[1] * byCase, b.pRate * BURN_SCATTER.rate * LOT.own, b.pArea * BURN_SCATTER.area, -b.pRate * BURN_SCATTER.throat], size = Math.hypot(...pull) || 1, part = pull.map((v) => v / size);
  return (i) => {
    const unit = makeUnit(d, b, seed, i, chance, i, ([w, x], burn) => { const by = even(2, i) - (w * part[0] + x * part[1] + burn[0] * part[2] + burn[1] * part[3] + burn[2] * part[4]); for (let k = 0; k < 3; k++) burn[k] = clip3(burn[k] + by * part[k + 2]); return [clip3(w + by * part[0]), clip3(x + by * part[1])]; }), own = unit.built.rate - lotOff(seed, i);
    unit.built.insul = 1 + BURN_SCATTER.insul * even(0, i); unit.built.rate = own + BURN_SCATTER.rate * LOT.lot * even(1, i); return { unit, own };
  };
}
const clip3 = (v: number) => Math.max(-3, Math.min(3, v));
export const sampleUnit = (d: MotorDesign, b: Basis, seed: number, i: number, chance?: number): Unit => sampler(d, b, seed, chance)(i).unit;
/** The share of a very large batch that is lost, by what it was lost to. `flaw`: a flaw or damage of the case. `charge`: a crack or a bad bond. `design`: a sound motor that is too weak. `heat`: a sound motor whose insulation lets the case give way in the burn, or pass its limit after it. `short`: too little impulse. `undelivered`: no case passed. */
export interface Risk { n: number; lost: number; by: { flaw: number; charge: number; design: number; heat: number }; short: number; undelivered: number; shop: Shop; /** For all that loses a motor, and for a sound motor that bursts (`by.design`). */ lots?: { all: Lots; design: Lots } }
/**
 * What one batch needs to know besides. Its motors are cast from one lot, its first motor is fired in the cold or the hot third of the range (firstTemp), and the others are spread evenly over the range.
 * So for some lots, from the slowest to the fastest: `weight`: how often one like it comes, `first`: the share of first motors that are lost, `rest`: of the others, in BANDS equal steps of temperature from cold to hot.
 */
export type Lots = { weight: number; first: number; rest: number[] }[];
const BANDS = 20, OFFSETS = 40;
/**
 * GAME. The works have ten lines. Since version 8 of the contracts a customer orders ten times as many motors as before, and the works grew with the orders: a batch is made on ten lines side by side, each with
 * its own tools and its own lot of propellant. So a batch of 80 costs for one motor, and takes in days, what a batch of 8 did on one line, and its luck is that of ten lots and not of one.
 * `linesOf`: the lines that a batch runs on (fewer than ten motors: a line for each). `perLine`: the motors on one of them. `lineOf`: the line, and so the lot, of motor `i` (from 0).
 */
export const LINES = 10;
export const linesOf = (qty: number) => Math.max(1, Math.min(LINES, Math.round(qty))), perLine = (qty: number) => Math.max(1, Math.round(qty)) / linesOf(qty), lineOf = (i: number, qty: number) => Math.min(linesOf(qty) - 1, Math.floor((i * linesOf(qty)) / Math.max(1, Math.round(qty))));
/** The lots that a batch is worked out for: how far the burn rate of a lot is off, in standard deviations, from -3 to 3 in steps of a half, and how often one like it comes. */
export const LOTS: [off: number, weight: number][] = (() => { const at = Array.from({ length: 13 }, (_, i) => (i - 6) / 2), w = at.map((z) => Math.exp((-z * z) / 2)), all = w.reduce((s, v) => s + v, 0); return at.map((z, i) => [z, w[i] / all]); })();
/** Where in the range motor `i` (from 1) of a batch is fired, 0 to 1. `r`: the luck of the batch, 0 to 1. */
export const spreadAt = (r: number, i: number) => (r + i * 0.6180339887) % 1;
/** How many motors a batch of `qty` loses on average. */
export const lostIn = (lots: Lots, qty: number) => lots.reduce((s, q) => s + q.weight * (q.first + ((qty - 1) * q.rest.reduce((t, v) => t + v, 0)) / BANDS), 0);
/** The chance that a batch of `qty` loses more than `may` motors: over all lots, and all ways to spread its temperatures. Within one of each, the motors are lost independently of each other. */
export function lostOver(lots: Lots, qty: number, may = 0, lines = linesOf(qty)): number {
  // one line: how many of its motors are lost, 0 to `may`, over all lots and all ways to spread its temperatures. `led`: the line whose first motor is the first firing of the batch
  const n = Math.max(1, Math.round(Math.max(1, Math.round(qty)) / lines)), p = new Array<number>(may + 1), add = (share: number) => { for (let k = may; k >= 0; k--) p[k] = p[k] * (1 - share) + (k ? p[k - 1] * share : 0); };
  const line = (led: boolean) => { const out = new Array<number>(may + 1).fill(0); for (const { weight, first, rest } of lots) for (let k = 0; k < OFFSETS; k++) { p.fill(0); p[0] = 1; const at = (i: number) => rest[Math.floor(BANDS * spreadAt((k + 0.5) / OFFSETS, i))]; add(led ? first : at(0)); for (let i = 1; i < n; i++) add(at(i)); for (let j = 0; j <= may; j++) out[j] += (weight * p[j]) / OFFSETS; } return out; };
  let all = line(true); if (lines > 1) { const other = line(false); for (let l = 1; l < lines; l++) { const next = new Array<number>(may + 1).fill(0); for (let a = 0; a <= may; a++) if (all[a]) for (let b = 0; a + b <= may; b++) next[a + b] += all[a] * other[b]; all = next; } } // the lines lose their motors independently of each other: each has a lot of its own
  return Math.min(1, Math.max(0, 1 - all.reduce((s, v) => s + v, 0)));
}
/** The same shares from a rule: is motor `i` of `n` lost at a temperature, when its lot is so many standard deviations off in burn rate? The rule turns once at most on the way from slow to fast. */
export function lotsOf(b: Basis, n: number, lost: (T: number, off: number, i: number) => boolean): Lots {
  const many = new Array<number>(BANDS).fill(0), out: Lots = LOTS.map(([, weight]) => ({ weight, first: 0, rest: new Array(BANDS).fill(0) })), last = LOTS.length - 1;
  const each = (T: number, i: number, add: (q: Lots[number]) => void) => { const a = lost(T, LOTS[0][0], i), z = lost(T, LOTS[last][0], i); if (a || z) for (let q = 0; q <= last; q++) if (a && z ? true : q === 0 ? a : q === last ? z : lost(T, LOTS[q][0], i)) add(out[q]); };
  for (let i = 0; i < n; i++) { const T = sampleTemp(b, i), k = bandOf(b, T); many[k]++; each(T, i, (q) => { q.rest[k]++; }); each(sampleFirst(b, i), i, (q) => { q.first += 1 / n; }); }
  for (const q of out) q.rest = q.rest.map((v, k) => v / Math.max(1, many[k])); return out;
}
/** The temperature of the first motor on the stand, which is the acceptance firing: from the cold or the hot third of the range, and where the range has room for it never within 20 K of the 20 °C that every prediction is made for. `u`: 0 to 1, where in that third. */
export function firstTemp(cold: number, hot: number, inCold: boolean, u: number): number { const third = (hot - cold) / 3, [a, b] = inCold ? [cold, cold <= 0 ? Math.min(cold + third, 0) : cold + third] : [hot >= 40 ? Math.max(hot - third, 40) : hot - third, hot]; return a + (b - a) * u; }
/** What the heat of one motor goes by: its burn rate, and how well its insulation holds. */
type Heats = Pick<Built, 'rate' | 'insul'>;
/**
 * Make and fire a big sample, without fire(): the peak follows the pressure and burn-rate exponents of the basis (a test compares both). The same motors for every
 * call with the same seed, so two makes differ by what the inspection found and not by luck. Each of them comes from a lot of its own: that is what a batch may expect before anybody knows its lot.
 */
/** What a motor is lost to: a flaw of its case, its charge, a design that is too weak, heat, too little impulse, or nothing. */
export type Fate = 'flaw' | 'charge' | 'design' | 'heat' | 'short' | '';
/**
 * The quick judgement of one motor: what it is lost to at a temperature, for a burn rate, read from the firings of the basis and not from a firing of its own. The big sample on paper is judged with it,
 * and since version 8 the motors of a delivered batch are too (contract.ts): a batch of 1,440 would take seconds to fire one by one. `impulse`: the least impulse of the order, N·s, or none.
 */
export function fateFor(d: MotorDesign, b: Basis, impulse?: number): (u: Unit, T: number) => (rate: number, how?: { burst?: boolean }) => Fate { // how.burst: it gave way to the pressure, and did not burn through
  const m = makeOf(d), lnP = b.peak.map((p) => Math.log(Math.max(1e-6, p))), shut = endsHold(d), warm = warms(b), near = nears(b, b.limit), hottest = b.walls.map((w) => w.sound.peak), quick = b.fast ? (b.fast.peak - hottest[1]) / 0.02 : 0;
  const at = (k: 'sound' | 'bare', w: Where, q: keyof Kept) => { const v = b.walls.map((h) => h[k][w][q]), slope = k === 'sound' && b.fast ? (b.fast[w][q] - v[1]) / 0.02 : 0, held = heldAs(b.thin[k][w][q], v[2], b.thick[k][w][q]); return (T: number, s: Heats) => curved(b, v, T) + slope * (s.rate - 1) + held(s.insul); };
  const place = (k: 'sound' | 'bare', w: Where) => { const left = at(k, w, 'left'), most = at(k, w, 'most'); return (T: number, s: Heats): Kept => ({ left: left(T, s), most: most(T, s) }); }, kept = (k: 'sound' | 'bare') => { const tube = place(k, 'tube'), ends = place(k, 'ends'); return (T: number, s: Heats) => ({ tube: tube(T, s), ends: ends(T, s) }); }, sound = kept('sound'), bare = kept('bare'), hotter = hotterBy(b), laid = heldAs(b.thin.bare.peak, b.bare[2], b.thick.bare.peak), past = (T: number, s: Heats) => { if (LOST_AFTER) return between(b, b.bare, T) + laid(s.insul) > b.limit; const q = bare(T, s); return Math.max(q.tube.most, q.ends.most) > b.limit; }; // the case of a motor with bare insulation: over its limit at any time, or while the pressure is on
  const over = (T: number, s: Heats) => near && curved(b, hottest, T) + quick * (s.rate - 1) + hotter(s.insul) > b.limit; // too hot after the burn, without any flaw
  /** What a motor is lost to at a temperature, for a burn rate. */
  return (u: Unit, T: number): ((rate: number, how?: { burst?: boolean }) => Fate) => {
    const k = u.built, calm = Math.exp(between(b, lnP, T)) * k.area ** b.pArea, cracks = u.crack ? asCracks(d, b, u.crack, T) : undefined, rise = crackRise(d, b, cracks), bared = laidBare(b, cracks), s = wallStrengths(d, u.truth, asWeldFlaw(d, m, u.truth, T)), holds = Math.min(s.case, s.dome, shut), whole = () => wallStrengths(d, { wall: k.wall, strength: k.strength / (1 - u.truth.loss) }), push = impulse ? between(b, b.impulse, T) * k.area ** b.iArea : 0;
    return (rate, how) => {
      const still = calm * (rate / k.throat) ** b.pRate, hot = { rate, insul: k.insul };
      if (still * rise >= holds) { if (how) how.burst = true; if (still < holds) return 'charge'; const w = whole(); return still < Math.min(w.case, w.dome, shut) ? 'flaw' : 'design'; }
      if (warm && burnsOut(d, sound(T, hot), T, s, still)) return over(T, hot) || burnsOut(d, sound(T, hot), T, whole(), still) ? 'heat' : 'flaw'; // burned through, with or without a crack in the charge
      if (over(T, hot)) return 'heat';
      if (bared && (past(T, hot) || burnsOut(d, bare(T, hot), T, s, still))) return 'charge';
      return impulse && push * (rate / k.throat) ** b.iRate < impulse ? 'short' : '';
    };
  };
}
export function robustness(d: MotorDesign, b: Basis, o: { n?: number; seed?: number; impulse?: number; lots?: boolean } = {}): Risk {
  const n = o.n ?? 2500, seed = o.seed ?? SAMPLE, by = { flaw: 0, charge: 0, design: 0, heat: 0 }, shop = noShop(), chance = crackChance(d, b), fate = fateFor(d, b, o.impulse); let short = 0, undelivered = 0;
  const blank = (): Lots => LOTS.map(([, weight]) => ({ weight, first: 0, rest: new Array(BANDS).fill(0) })), lots = o.lots ? { all: blank(), design: blank() } : undefined, many = new Array<number>(BANDS).fill(0);
  const motor = sampler(d, b, seed, chance);
  for (let i = 0; i < n; i++) {
    const { unit: u, own } = motor(i), T = sampleTemp(b, i); for (const k of Object.keys(shop) as (keyof Shop)[]) shop[k] += u.shop[k] / n;
    const band = bandOf(b, T); many[band]++;
    if (!u.delivered) { undelivered++; for (const q of lots?.all ?? []) { q.first += 1 / n; q.rest[band]++; } continue; }
    const here = fate(u, T), count = (at: ReturnType<typeof here>, times: number) => { if (at === 'short') short += times; else if (at) by[at] += times; }; if (!lots) { count(here(u.built.rate), 1); continue; }
    // Whatever loses a motor grows or falls with the burn rate, so one that lives in the slowest and in the fastest lot lives in all between. The shares of all motors are the mean over the lots, which is steadier than one lot for each motor
    const last = LOTS.length - 1, inLot = (f: typeof here, q: number) => f(own + BURN_SCATTER.rate * LOT.lot * LOTS[q][0]);
    for (const [f, add] of [[here, (q: Lots[number]) => { q.rest[band]++; }], [fate(u, sampleFirst(b, i)), (q: Lots[number]) => { q.first += 1 / n; }]] as const) { const a = inLot(f, 0), z = inLot(f, last); if (a || z) for (let q = 0; q <= last; q++) { const end = q === 0 ? a : q === last ? z : inLot(f, q); if (!end) continue; add(lots.all[q]); if (end === 'design') add(lots.design[q]); if (f === here) count(end, LOTS[q][1]); } }
  }
  for (const q of lots ? [...lots.all, ...lots.design] : []) q.rest = q.rest.map((v, k) => v / Math.max(1, many[k]));
  const share = (v: number) => (lots ? Math.round((1e4 * v) / n) / 1e4 : v / n); // a mean over the lots has many digits, and the sample cannot tell more than one motor in 10,000: a contract writes this down
  for (const k of Object.keys(by) as (keyof typeof by)[]) by[k] = share(by[k]); return { n, by, lost: by.flaw + by.charge + by.design + by.heat, short: share(short), undelivered: undelivered / n, shop, ...(lots ? { lots } : {}) };
}

// ---- after the firing ----

export type Cause = 'flaw' | 'damage' | 'crack' | 'unbond' | 'thin' | 'dome' | 'closure' | 'front' | 'heat' | 'none'; // `heat`: the insulation of the design is too thin
export interface Finder { key: string; name: string; chance: number; found: boolean; used: boolean } // would this inspection have found it: its chance, and with the luck of this motor
export interface Story { lost: Result['lost']; cause: Cause; title: string; what: string[]; decision: string; finders: Finder[]; page: string }
const pc = (p: number) => (p > 0.995 ? 'more than 99%' : p < 0.005 ? 'less than 1%' : `${Math.round(100 * p)}%`);
/** The true story of a motor, for after its firing. */
export function explain(d: MotorDesign, u: Unit, r: Result, b: Basis): Story {
  const m = makeOf(d), q = ROUTES[m.route], f = r.firing, T = r.conditions.tempC, deg = `${T < 0 ? '−' : ''}${Math.abs(T).toFixed(0)} °C`, t = d.wall * u.truth.wall, ri = caseRi(d), kic = kicAt(d, m, T), sound = strengths(d, { wall: u.built.wall, strength: u.built.strength / (1 - u.truth.loss) }), holds = Math.min(sound.case, sound.dome, sound.closure);
  const worst = [...u.truth.flaws].sort((x, y) => flawStress(x.a, x.ac, t, ri, d.uts, kic) - flawStress(y.a, y.ac, t, ri, d.uts, kic))[0], c = u.crack, calm = r.lost && c ? fire(d, { ...r.conditions, cracks: undefined }, b.bb) : f; // without the crack
  const alone = (s: { case: number; dome: number }) => counts(hotWall(d, calm, 0, b.limit, s).lost), burned = (): Cause => (c && !alone(builtHolds(d, r.conditions)) ? c.kind : alone(sound) ? 'heat' : u.truth.loss > 0 ? 'damage' : 'flaw'); // would it have burned through without the crack, and without the flaw?
  const cause: Cause = r.lost === 'burned' ? burned() : r.lost === 'burst' ? (c && !calm.burst ? c.kind : f.weakest === 'case' && f.burst!.p < holds * (1 - 1e-9) ? (u.truth.loss > 0 ? 'damage' : 'flaw') : f.weakest === 'case' ? 'thin' : f.weakest) : worst ? 'flaw' : u.truth.loss > 0 ? 'damage' : c ? c.kind : 'none';
  const looks = (list: Look[], chance: (l: Look) => number, found: (l: Look) => boolean): Finder[] => list.filter((l) => l !== 'none').map((l) => ({ key: l, name: LOOKS[l].name, chance: chance(l), found: found(l), used: l === m.look }));
  const at20 = casePressure(d, m, u.truth, T_REF), proofs: Finder[] = [...new Set([...PROOFS.map((p) => p.factor), m.proof])].filter((k) => k > 0).sort((x, y) => x - y).map((k) => ({ key: `proof${k}`, name: `Proof test, ${k.toFixed(2)} × the hottest peak`, chance: at20 <= k * b.hotPeak ? 1 : 0, found: at20 <= k * b.hotPeak, used: m.proof === k }));
  // what a flaw in the charge did to the peak of a motor that held: more surface at first, and that propellant is missing later
  const by = r.lost === '' && c && !f.burst ? Math.round(100 * (f.peak / fire(d, { ...r.conditions, cracks: undefined }, b.bb).peak - 1)) : 0, moved = by > 0 ? `The extra burning surface raised the peak by ${by}%.` : by < 0 ? `The propellant that burned there at first was missing later, so the peak came out ${-by}% lower.` : '', besides = r.lost === '' && c ? [`The charge had ${c.kind === 'crack' ? 'a crack' : 'a bad bond'} as well. ${moved || 'It hardly changed the peak.'}`] : [];
  const story = (title: string, what: string[], decision: string, finders: Finder[], page: string): Story => ({ lost: r.lost, cause, title, what, decision, finders, page }), held = r.lost === '';
  const gone = r.lost === 'burned' ? sayLost(r.heat!.wall)! : null, burst = gone ? gone.say : f.burst ? `It burst ${f.burst.t < 0.005 ? 'at ignition' : `${f.burst.t.toFixed(2)} s after ignition`}, at ${f.burst.p.toFixed(1)} MPa. The motor was at ${deg}.` : '', used = (fs: Finder[]) => fs.find((x) => x.used), missed = (fs: Finder[], what: string) => { const x = used(fs); return x ? `${x.name} was chosen. It finds ${what} ${pc(x.chance)} of the time, and missed this one.` : ''; };
  if (cause === 'flaw') {
    const fs = [...looks(looksFor(m.route), (l) => chanceOf(l, worst, t, b.floor, d.caseOd), (l) => sees(l, worst, t, b.floor, d.caseOd)), ...proofs], depth = `${mm(worst.a)} deep and ${mm((2 * worst.a) / worst.ac, 0)} long, in a wall of ${mm(t)}`, fails = casePressure(d, m, { ...u.truth, flaws: [worst] }, T);
    const pressing = m.route !== 'lpbf' ? [] : [worst.open ? (m.hip ? 'The hot pressing could not shut it, because it reached a surface.' : 'Hot isostatic pressing would not have shut it, because it reached a surface.') : m.hip ? 'The hot pressing shuts most flaws that lie inside the wall, and left this one.' : `Hot isostatic pressing shuts ${pc(1 - PRINT.left)} of the flaws that lie inside the wall like this one (game value). It was not chosen.`]; // what the treatment of a printed case could do about it
    return story(held ? 'It held, with a flaw inside' : `A ${q.flaw}`, held ? [`There was a ${q.flaw}: ${depth}.`, `It would have burst at ${fails.toFixed(1)} MPa. The peak was ${load(f).toFixed(1)} MPa.`, ...besides] : [burst, `There was a ${q.flaw}: ${depth}${worst.open ? ', open to a surface' : ', below the surface'}.`, `A sound case would have held ${sound.case.toFixed(1)} MPa.`, ...pressing],
      m.look === 'none' ? `The ${m.route === 'weld' ? 'seam' : 'case'} was not inspected${m.proof ? '' : ' or proof tested'}.` : m.look === 'pt' && !worst.open ? 'Penetrant was chosen. It cannot show a flaw that does not reach a surface.' : missed(fs, 'a flaw of this depth'), fs, 'make/ndt');
  }
  if (cause === 'damage') {
    const fs = [...looks(looksFor('wound'), (l) => either(eyes(l).map((e) => lossChance(e, u.truth.loss, b.floor))), (l) => seesLoss(l, u.truth, b.floor)), ...proofs], lost = `${Math.round(100 * u.truth.loss)}% of its strength`;
    return story(held ? 'It held, with damage inside' : 'Damage under the surface', held ? [`A knock had cost the case ${lost}. Nothing showed on the outside.`, `It would have burst at ${at20.toFixed(1)} MPa. The peak was ${load(f).toFixed(1)} MPa.`, ...besides] : [burst, `A knock had cost the case ${lost}. Nothing showed on the outside.`, `Without it the case would have held ${sound.case.toFixed(1)} MPa.`], m.look === 'none' ? `The case was not inspected${m.proof ? '' : ' or proof tested'}.` : missed(fs, 'damage of this size'), fs, 'motor/composite-cases');
  }
  if (cause === 'crack' || cause === 'unbond') {
    const fs = (['bore', 'xray', 'both'] as ChargeLook[]).map((l): Finder => { const p = chargeChance(l, d, c!); return { key: l, name: CHARGE_LOOKS[l].name, chance: either([p.bore, p.xray]), found: seesCharge(l, d, c!), used: l === m.charge }; }), crack = cause === 'crack', through = opens(d, b, c!, T);
    const own = loose(d) ? stickCrack(c!) : null, face = noBore(d), is = own ? own[0] : crack ? `${c!.count > 1 ? `${c!.count} cracks` : 'A crack'} ${face ? 'in the burning face' : 'at the bore'}, ${c!.depth.toFixed(1)} mm deep, ${face ? `across ${Math.round(100 * c!.share)}% of it` : `along ${Math.round(100 * c!.share)}% of the charge`}.` : `The charge had come away from ${skinOf(d)} over ${Math.round(c!.share * d.grainLength)} mm of its length${face ? ', from the burning face forwards,' : ''} and ${c!.arc.toFixed(0)}° round it.`;
    const ran = own ? own[1] : face ? (crack ? 'The face and the bottom of a crack burn back together, so it stays as deep as it is and adds surface for nearly the whole burn.' : 'The flame ran along that wall at ignition, so it burned as well as the face.') : crack ? (isLooseIn(d) ? 'A loose charge has the same pressure inside and outside, so a crack stays as deep as it is.' : through ? `At ${deg} a crack runs from ${crackLimit(d, b, T).toFixed(1)} mm, so it went through to the case when the pressure rose.` : `At ${deg} a crack runs only from ${crackLimit(d, b, T).toFixed(1)} mm, so it stayed as it was.`) : 'The gas was behind the charge from ignition.';
    const heat = r.heat ? `The case behind it reached ${r.heat.temp.toFixed(0)} °C. Its limit is ${r.heat.limit} °C.` : '', none = m.charge === 'none' ? 'The charge was not inspected.' : !crack && m.charge === 'bore' ? `Only the ${face ? 'face' : 'bore'} was looked at. The bond to ${skinOf(d)} cannot be seen from there.` : missed(fs, crack ? 'a crack of this depth' : 'a bad bond of this size');
    return story(held ? 'It held, with a flaw in the charge' : gone ? gone.title : own ? 'Cracks in a stick' : crack ? 'Cracks in the charge' : 'A bad bond', held ? [is, ran, moved, heat].filter(Boolean) : [burst, is, ran, gone ? NO_JET : `The extra burning surface raised the peak by ${Math.round(100 * (crackRise(d, b, r.conditions.cracks) - 1))}%.`].filter(Boolean), none, fs, 'make/grain-flaws');
  }
  if (cause === 'none') return story('A sound motor', ['No flaw in the case or in the charge.'], '', [], 'make/process-and-am');
  if (cause === 'heat') { const ends = r.heat!.wall.lost!.where === 'ends', nozzleEnd = ends && !!r.heat!.wall.ends.aft, where = !ends ? 'behind the charge' : aftInsulOf(d) === endInsulOf(d) ? 'at the ends' : nozzleEnd ? 'at the nozzle end' : 'at the front end', less = Math.round(100 * (1 - (u.built.insul ?? 1))), luck = less > 0 && !counts(hotWall(d, { ...calm, insul: undefined }, 0, b.limit, sound).lost); return story(gone!.title, [burst, `${worst || c || u.truth.loss > 0 ? 'It took no flaw for that' : 'There was no flaw'}. The insulation ${where} is ${mm(!ends ? d.insulation : nozzleEnd ? aftInsulOf(d) : endInsulOf(d), 1)} thick as drawn${!ends && d.hotInsulation ? `, or ${mm(d.hotInsulation, 1)} where the flame comes early` : ''}, and the heat came through ${r.heat!.wall.lost!.p > 0 ? 'while the pressure was on' : 'after the burn'}.`], luck ? `The insulation of this motor held back the heat like one ${less}% thinner. Motors differ that much, and the design leaves too little room for it. No inspection and no proof test can show that.` : 'The insulation of this design is too thin for its burn. No inspection and no proof test can show that.', [], 'motor/insulation'); }
  const part = { thin: ['The wall was too thin', 'case', 'motor/case-sizing'], dome: ['The dome was too weak', 'dome', 'motor/case-sizing'], closure: ['The closure was too weak', 'closure', 'motor/closures'], front: ['The front was too weak', 'front', 'motor/closures'] }[cause as 'thin' | 'dome' | 'closure' | 'front'];
  return story(part[0], [burst, `There was no flaw. The ${part[1]} of this design holds ${f.burst!.p.toFixed(1)} MPa as built, and the firing went higher.`], 'The design had too little margin for the hottest day and the usual scatter.', cause === 'closure' || cause === 'front' ? [] : proofs, part[2]);
}
