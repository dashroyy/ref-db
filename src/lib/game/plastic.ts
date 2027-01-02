// The motor as a solid body that can yield: stress and permanent (plastic) strain in the case, the closure and the nozzle, on the bench and through a firing.
// It only shows. No score, burst rule or code reads it: what a motor holds stays with strengths() in motor.ts.
//
// The mesh starts with that of shell.ts (case, closure, bolts or thread), and the parts of the nozzle stand behind it. The solver is solid.ts. On the bench the motor is closed, as in a proof test, so a cold motor that
// does not yield has exactly the stress of shell.ts, and the parts of the nozzle are not loaded. In a firing the gas presses on every wall with its pressure of the moment and the place, the test stand holds the motor at its
// front plug, and each part has the temperature that heat.ts gives it.
//
// Where its numbers come from: solidstuff.ts, with each source. The strength of a metal is that of the metal as it was made, not the allowance of the burst rule for flaws that nobody looked for (caseShares below). GAME marks what is only chosen.
//
// How the parts meet. Bonded, so that they move together: the phenolic parts to the metal and to each other. Touching, without tension or friction: the throat insert in its seat, and the faces of the bolted joint.
// Left out: large changes of shape, cracks and flaws, creep, the wear of the nozzle, the round holes, the insulation and the charge as bodies (they pass the pressure on), the weight and the shaking of the motor.
import { frameAt, closureOf, coneOf, insertOf, liningOf, lined, metalOf, propOf, strengths, endInsulOf, aftInsulOf, P_AMB, type Firing, type Frame, type MotorDesign, portMach } from './motor.ts';
import { caseModel, caseOf, placeOf, sideOf, type CaseModel } from './shell.ts';
import { isotropic, laminate, press, vonMises, type Elastic, type Mesh } from './fem.ts';
import { hardening, flowStress, solidOf, type Act, type Link, type Matter, type Rest, type Solid, type Yield } from './solid.ts';
import { at200, boltsOf, nozzlePath, nozzleStations, oringOf, wallAt } from './outline.ts';
import { AFT, ALONG, ANGLES, DEPTHS, RUNS, STATIONS, T_AIR, bareWall, heatOf, sendsOf, type Heat, type Station } from './heat.ts';
import { conductor, film, type Metal, type Stretch } from './spread.ts';
import { machFromArea, pressureRatio, separatedThrust, throatPressureRatio } from '../nozzle.ts';
import { oneOf, special, type Pt } from './nozzlepath.ts';
import { CLOSURE_METAL, NOZZLE_SOLID, along, lentTo, solidMetal, uniform, type NozzleSolid, type SolidMetal } from './solidstuff.ts';
import { BOLT_AREA, BOLT_CLASS, LAYERS, familyOf, metalWord } from './stock.ts';
import { NOTHING_LEFT } from './hotwall.ts';
import { makeOf, realShare } from './make.ts';
export { NOZZLE_SOLID, type NozzleSolid } from './solidstuff.ts';

/** How a part is judged. `metal`: it yields, hardens and keeps a permanent strain. `brittle`: graphite and the like, elastic up to its strength. `fibre`: a wound wall or a layered phenolic, elastic, with another stiffness along its layers than across them. */
export type Kind = 'metal' | 'brittle' | 'fibre';
export interface Region { name: string; part: 'case' | 'closure' | 'nozzle'; kind: Kind; made: string } // name: in plain words, as in "case tube" or "throat insert". made: the name of its material
/**
 * What can be shown. `vm`: von Mises stress, MPa. `hoop`, `along`: the stress round the axis and along the wall, MPa, tension above 0. `principal`: the largest principal stress, MPa.
 * `use`: the share of its strength that a place uses, 1 is all of it: in a metal von Mises ÷ the yield strength at its temperature (1 leaves a permanent strain of 0.2%, which is what yield strength means, so the first small permanent strain comes a little below it), in a brittle part the largest principal stress ÷ the strength in tension, or the
 * smallest ÷ that in compression, in a fibre part the share of the strength of its layers (1 at least where a wound wall is hotter than its resin bears). `plastic`: permanent strain, as a share (0.01 is 1%). `temp`: °C. `move`: how far it has moved, mm.
 */
export type Show = 'vm' | 'hoop' | 'along' | 'principal' | 'use' | 'plastic' | 'temp' | 'move';

export interface SolidModel {
  d: MotorDesign; c: CaseModel; // the design, and the elastic model of the case whose mesh this one starts with
  size: number; // the mesh is that of a 200 mm case: its places × size are mm in the real motor (as in CaseModel)
  mesh: Mesh; // nodes, and 8 for each element, as in fem.ts. The first `cased` elements, and their nodes, are those of c.mesh in the same order. Behind them come the parts of the nozzle
  cased: number;
  regions: Region[]; region: Uint8Array; // region of each element: a number in `regions`
  left: string | null; // what is not in the model, in words, or null. Then the closure and the nozzle are missing (leftOut in shell.ts)
  rule: { p: number; why: string | null }; // the burst rule of the game for the case as it is drawn or built, MPa, with its allowance, and in one sentence why it and the picture differ
  assumed: string[]; // what the model takes for granted, a sentence each, for the page
}
/** A state of the whole motor. Treat it as opaque, but for these fields: field() and peak() read the rest. */
export interface SolidState {
  when: 'bench' | 'before' | 'burn' | 'after' | 'cold'; // before: at its soak temperature before ignition. burn: with pressure on it, the last of the tail included. after: the pressure is off, the parts still hot. cold: long after, all of it at 20 °C again
  t: number; // s from ignition. On the bench NaN. `cold` has the time of `after` plus 1 s, so that the list stays in order: it is not a real time
  p: number; // MPa above the air outside, at the front of the charge
  asked: number; // MPa that was asked for. Above `p` where the model stopped before it: the case is about to give way, or the strain passed STOP
  large: boolean; // the plastic strain is above LARGE somewhere in the case or the closure: the model reads low from there on, because it does not follow the change of shape
  bolt: number; // N in each bolt, 0 where the model has none
  U: Float64Array; // mm in the real size, x and r of each node
  S: Float64Array; ep: Float64Array; T: Float64Array; e: Float64Array; // stress (4 numbers), permanent strain, temperature, and the elastic strain along and round the wall (2, for a wound wall) at each point of `point` in the model's elements
}
/** Above this plastic strain the change of shape counts (a tube that is 2% wider has a wall that is 2% thinner, so its stress is 4% higher), and the model says so. And where it stops. */
export const LARGE = 0.02, STOP = 0.05;

// ---- the materials ----
/** Expansion of a wound layer along and across its fibres, 1/K. Along: the library's tapes. Across: typical values of the resin (GAME). */
const PLY_GROWS: Record<string, [number, number]> = { carbon: [-0.1e-6, 30e-6], t800: [-0.1e-6, 30e-6], bmi: [-0.1e-6, 30e-6], aramid: [-2e-6, 60e-6], glass: [4e-6, 25e-6] };
/** Stiffness of a part whose grain or layers make one direction another than the two others: the inverse of the three equations between strain and stress. */
function grained({ E, nu, weak }: NozzleSolid): Elastic {
  if (!weak) return isotropic(E, nu); const c = [1 / E, 1 / E, 1 / E], o = -nu / E; c[weak.way === 'along' ? 0 : 1] = 1 / (E * weak.E); const [a, b, d] = c, det = a * b * d + 2 * o ** 3 - o * o * (a + b + d);
  const D = new Float64Array(16); D[0] = (b * d - o * o) / det; D[5] = (a * d - o * o) / det; D[10] = (a * b - o * o) / det; D[1] = D[4] = (o * o - o * d) / det; D[2] = D[8] = (o * o - o * b) / det; D[6] = D[9] = (o * o - o * a) / det; D[15] = 0.4 * E * Math.sqrt(weak.E); return D; // the shear between the layers: a typical share (GAME)
}
interface Stuff { matter: Matter | ((x: number, r: number) => Matter); flow?: Yield; hold: (s: ArrayLike<number>, at: number, T: number, x: number, r: number, e: ArrayLike<number>) => number } // hold: the share of the strength that a stress uses. e: the elastic strain along and round the wall there
const principals = (s: ArrayLike<number>, o: number): [number, number] => { const m = (s[o] + s[o + 1]) / 2, h = Math.hypot((s[o] - s[o + 1]) / 2, s[o + 3]); return [Math.max(s[o + 2], m + h), Math.min(s[o + 2], m - h)]; };
/** `share`: how much of the strength of the library this metal has, by the way it was made. */
function metalStuff(m: SolidMetal, share = 1): Stuff {
  const { keep, soft, a } = m, fy = m.fy * share; return { flow: hardening(fy, m.uts * share, m.E, m.eu), matter: { D: isotropic(m.E, m.nu), a: [a, a, a], keep, soft, flow: hardening(fy, m.uts * share, m.E, m.eu) }, hold: (s, o, T) => vonMises(s[o], s[o + 1], s[o + 2], s[o + 3]) / (fy * keep(T)) };
}
/**
 * A part of the nozzle. A metal yields, but under its transition it also cracks, where its largest tension reaches its strength. Wound cloth is judged along its plies. The others by the strength they have in each direction: the stress round the axis, and the two principal ones in the plane of the section, where a direction between the grain and across it has a strength between the two.
 */
function nozzleStuff(q: NozzleSolid): Stuff {
  const w = q.weak, a = w ? ([w.way === 'along' ? w.a : q.a, w.way === 'through' ? w.a : q.a, q.a] as const) : ([q.a, q.a, q.a] as const), soft = q.soft ? (T: number) => along(q.soft!, T) : () => 1, keep = q.keep ? (T: number) => along(q.keep!, T) : () => 1;
  if (q.kind === 'metal') { const fy = q.fy!, flow = hardening(fy, q.uts, q.E, q.eu ?? uniform(fy, q.uts, q.E, q.most)); return { flow, matter: { D: isotropic(q.E, q.nu), a, keep, soft, flow }, hold: (s, o, T) => Math.max(vonMises(s[o], s[o + 1], s[o + 2], s[o + 3]) / (fy * keep(T)), T < q.brittle! ? principals(s, o)[0] / q.uts : 0) }; }
  const lie = (s: number, T: number) => Math.max(s, -s / q.squeeze) / q.uts / keep(T), out = (T: number) => q.char !== undefined && T > q.char, moulded = q.kind === 'fibre' && !w;
  if (q.kind === 'fibre' && !moulded) return { matter: { D: grained(q), a, keep, soft, top: q.char }, hold: (s, o, T) => (out(T) ? NaN : Math.max(lie(s[o], T), lie(s[o + 2], T))) }; // along the plies and round them
  if (q.stack) return { matter: { D: grained(q), a, keep, soft }, hold: () => NaN };
  const pull = [q.uts, w?.uts ?? q.uts], push = [q.uts * q.squeeze, (w?.uts ?? q.uts) * (w?.squeeze ?? q.squeeze)], judged = (s: number, k: number) => Math.max(s * ((1 - k) / pull[0] + k / pull[1]), -s * ((1 - k) / push[0] + k / push[1])); // k: how far the direction is across the grain, which here lies along the wall
  return { matter: { D: grained(q), a, keep, soft, ...(q.char ? { top: q.char } : {}) }, hold(s, o, T) {
    if (out(T)) return NaN; const m = (s[o] + s[o + 1]) / 2, d = (s[o] - s[o + 1]) / 2, h = Math.hypot(d, s[o + 3]), c = h ? (1 + d / h) / 2 : 1; return Math.max(judged(m + h, c), judged(m - h, 1 - c), judged(s[o + 2], 0)) / keep(T); // c: how far the larger one goes along the wall
  } };
}
/** The wound wall of shell.ts, with its expansion: what the layers would do by themselves, weighed with their stiffness. */
function woundStuff(d: MotorDesign, Ro: number, x0: number, left: number, pole: number): Stuff { // left: of the strength of its fibres, after a knock. Broken fibres in a few places take little of the stiffness
  const key = d.caseMat ?? 'carbon', ply = LAYERS[key], [a1, a2] = PLY_GROWS[key], turn = (r: number) => Math.asin(Math.min(1, pole / r)), all = (1 + Math.tan(turn(Ro)) ** 2) / 3, known = new Map<number, Matter>(), share = 0.8 * ply.fibre * left, hottest = metalOf(d).maxT;
  const at = (x: number, r: number): Matter => {
    const key = x >= x0 ? 0 : Math.round(2 * r); let m = known.get(key); if (m) return m; const al = turn(key ? key / 2 : Ro), h = key ? 1 : all, D = laminate(ply, al, h), q = 1 - (ply.nu12 ** 2 * ply.E2) / ply.E1, Q11 = ply.E1 / q, Q22 = ply.E2 / q, Q12 = ply.nu12 * Q22, s1 = Q11 * a1 + Q12 * a2, s2 = Q12 * a1 + Q22 * a2, c = Math.cos(al) ** 2, s = 1 - c;
    const n1 = h * (c * s1 + s * s2) + (1 - h) * s2, n3 = h * (s * s1 + c * s2) + (1 - h) * s1, det = D[0] * D[10] - D[2] * D[2]; m = { D, a: [(D[10] * n1 - D[2] * n3) / det, a2, (D[0] * n3 - D[2] * n1) / det], keep: () => 1 }; known.set(key, m); return m;
  };
  return { matter: at, hold(_, o, T, x, r, strain) { const e1 = strain[o / 2], e3 = strain[o / 2 + 1], tube = x >= x0, a = turn(tube ? Ro : r), e = e1 * Math.cos(a) ** 2 + e3 * Math.sin(a) ** 2, used = (ply.Ef * (tube ? Math.max(e, e3) : e)) / share; return T > hottest ? Math.max(1, used) : used; } }; // as in shell.ts. The game counts the resin as gone above its limit: then all of the strength is used, whatever the load
}

// ---- the mesh ----
/** GAME. The seat of the throat insert leaves it room to grow, as a designer gives it: what it grows by when it is this much hotter, K, round it and at both ends, and at least the gap that is drawn, mm of a 200 mm case. */
const ROOM = { hotter: 1500, least: 0.1 };
/** The bolts are of a low-alloy steel: stiffness and expansion of the library's 4130. */
const BOLT = solidMetal('steel', true);
interface Inside { // what the page need not see
  stuff: Stuff[]; of: Uint8Array; // stuff of each region
  bench: () => Solid; fire: () => Solid; links: Link[]; tied: Link[]; // links of the case and its closure, and those of the nozzle
  bolt: number; F0: number; tight: { bench?: number; fire?: number }; perBolt: number; // the link of the bolts, their preload, and N in each bolt for a force of 1 in the link
  flange: { at: [number, number][]; grow: number } | null; // the faces under the bolts, node and share, and the force that the bolts lose for each K, because they grow
  unit: Float64Array; plug: number[]; bore: number[]; stem: number[]; mouth: number[]; /* behind: the faces round the insert, and gap: the place where the gas gets there */ gas: number[]; behind: number[]; gap: number; seal: number; seat: Pt[]; across: Map<number, [number, number]>; // seat: the inner line of the closure. across: for each node of the nozzle, the inside and the outside of its part there. The rest: lines of nodes with the metal on their left
  words: Map<number, string>; sides: Map<number, string>; point: Int32Array; points: number; paths: Map<number, Path>;
}
const insides = new WeakMap<SolidModel, Inside>();
const made = new WeakMap<MotorDesign, SolidModel | null>();
/** One real motor against its drawing: Built of motor.ts, or CaseTruth of make.ts. `strength` counts from uts × jointEff, as the burst rule takes it, so it holds the scatter, the way of making and, in a wound case, what a knock has broken. */
export interface AsBuilt { wall: number; strength: number }
/** The model of a design, made once for each design, or of one real motor of it. null if it cannot be meshed. */
export function solidModel(d: MotorDesign, built?: AsBuilt): SolidModel | null {
  if (!built) { const m = made.get(d); if (m !== undefined) return m; } let m: SolidModel | null = null; try { m = makeModel(d, 1, 4, built); } catch { m = null; } if (!built) made.set(d, m); return m;
}
/**
 * The strength of the metal of a case ÷ that of the library, in its tube and in the rest of it. The metal yields at what it has by the way it was made (realShare in make.ts): soft beside a weld in aluminium, a little weaker as a deposit or as aluminium bar. The joint efficiency of the burst rule holds an allowance too, for flaws that nobody has looked
 * for or can rule out; a look at the case does not change its metal, so that part is left out here. A welded case has its seam along the tube, and the model, which is round, takes the tube as if it were that metal all round. The ends of it are pressed or turned from one piece. By the other ways the whole case is of one metal. `built`: that of one motor.
 */
export function caseShares(d: MotorDesign, built?: AsBuilt): { tube: number; rest: number } {
  const { route } = makeOf(d), share = realShare(d.caseMat ?? 'd6ac', route), k = built ? (d.jointEff * built.strength) / share : 1; return { tube: share * k, rest: (route === 'weld' ? 1 : share) * k };
}
/** Why the pressure of the burst rule and the picture do not go together, in one sentence, or null where nothing stands between them but that rule's own way of counting. */
export function whyRule(d: MotorDesign): string | null {
  const { route, look } = makeOf(d), of = (100 * d.jointEff).toFixed(0), own = realShare(d.caseMat ?? 'd6ac', route), gap = d.jointEff / own; if (gap > 0.999) return null; const pc = (100 * gap).toFixed(0), what = route === 'wound' ? 'its fibres' : 'the metal as it was made';
  return `The burst rule counts ${route === 'weld' || route === 'waam' ? 'the seam' : 'the wall'} for ${pc}% of ${what}, an allowance for flaws ${look === 'none' ? 'that nobody has looked for' : 'that a look can miss'}; the picture shows ${route === 'wound' ? 'the fibres as they are' : 'the metal as it is'}, which a look does not change${of === pc ? '' : ` (${of}% of the library’s value in all)`}.`;
}
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
/** `fine` and `nv`: as in caseModel, for a study of the mesh. */
export function makeModel(drawn: MotorDesign, fine = 1, nv = 4, built?: AsBuilt): SolidModel | null {
  const d = built ? { ...drawn, wall: drawn.wall * built.wall } : drawn, part = caseShares(drawn, built);
  const c = fine === 1 && nv === 4 ? caseOf(d) : caseModel(d, fine, nv); if (!c) return null; const q = at200(d), w = c.wall, { Ro, x0, fx, fw, thread } = w, wound = c.wound, [strip, ring, , spigot, ...house] = c.blocks, last = 2 * strip.nu, top = 2 * strip.nv;
  const mesh: Mesh = { x: [...c.mesh.x], r: [...c.mesh.r], el: [...c.mesh.el], mat: [...c.mesh.mat], group: [...c.mesh.group] }, cased = mesh.mat.length, regions: Region[] = [], stuff: Stuff[] = [], region: number[] = [], add = (name: string, part: Region['part'], kind: Kind, made: string, s: Stuff) => { regions.push({ name, part, kind, made }); stuff.push(s); return regions.length - 1; };

  // the regions of the case, each with its own metal: that of the case, and in a wound one that of the closure for the boss and the ring
  const own = d.caseMat ?? 'd6ac', M = metalOf(d), shut = closureOf(d), real = d.uts / M.uts, winding = wound ? woundStuff(q, Ro, x0, part.rest, w.head.pole) : null;
  const shutMetal = metalStuff(solidMetal(d.closureMat ?? 'al', true)), caseMetal = (share: number) => metalStuff(solidMetal(own), real * share), body = wound ? null : caseMetal(part.rest), metalWall = body ?? shutMetal, kind: Kind = wound ? 'fibre' : 'metal', from = wound ? shut.name : M.name;
  const base = [add('front boss', 'case', 'metal', from, metalWall), add('front dome', 'case', kind, M.name, winding ?? body!), add('case tube', 'case', kind, M.name, winding ?? caseMetal(part.tube)), add('end ring', 'case', 'metal', from, metalWall), add('aft closure', 'closure', 'metal', shut.name, shutMetal)], under = wound ? add('winding in the end ring', 'case', 'fibre', M.name, winding!) : -1;
  for (let i = 0; i < cased; i++) region.push(wound && mesh.group[i] === 3 && mesh.mat[i] === 0 ? under : base[mesh.group[i]]);

  // springs, bolts and contacts of the case and the closure, as in shell.ts
  const links: Link[] = [], bore = steps(last).map((i) => strip.id(i, 0)), plug = steps(last).map((i) => strip.id(i, top)).filter((v) => mesh.r[v] < w.head.seat && mesh.x[v] < x0), seal = oringOf(q).x, unit = new Float64Array(2 * c.fem.n), base1: Mesh = c.mesh; press(unit, base1, bore, 1, (x) => x < seal); for (const v of plug) unit[2 * v] -= w.head.bore ** 2 / 2 / plug.length;
  const same = (a: number, b: number, dir: 0 | 1, k: number) => links.push({ dof: [2 * a + dir, 2 * b + dir], c: [1, -1], k }), ground = (a: number, k: number) => links.push({ dof: [2 * a], c: [1], k });
  let bolt = -1, F0 = 0, perBolt = 0, flange: Inside['flange'] = null, stem: number[] = [], mouth: number[] = [], line: number[] = [];
  if (c.left) {
    const pin = w.joint.pin, across = steps(last).flatMap((i) => steps(top).map((j) => strip.id(i, j))).filter((v) => v >= 0); for (const a of pin ? across.filter((v) => Math.abs(mesh.x[v] - pin.x) < 0.5 * pin.dia) : thread ? bore.filter((v) => mesh.x[v] > fx - 12.1) : steps(top).map((j) => strip.id(last, j))) ground(a, 1e9);
  } else {
    ground(plug[0], 1e10); stem = steps(2 * spigot.nu).map((i) => spigot.id(i, 2 * spigot.nv)); mouth = steps(2 * spigot.nv).map((j) => spigot.id(0, 2 * spigot.nv - j));
    line = [...steps(2 * spigot.nu).map((i) => spigot.id(i, 0)), ...house.flatMap((b) => steps(2 * b.nu).slice(1).map((i) => b.id(i, 0)))]; const toA = 2 * spigot.nu + 2 * (house[0].nu + house[1].nu + house[2].nu);
    press(unit, base1, [...mouth, ...line.slice(1, toA + 1)], 1); press(unit, base1, stem.slice().reverse(), 1, (x) => x < seal); let sum = 0; for (let i = 0; i < unit.length; i += 2) sum += unit[i]; const seat = steps(2 * house[2].nu).map((i) => house[2].id(i, 0)); for (const v of seat) unit[2 * v] -= sum / seat.length;
    const pairs = steps(top).map((j): [number, number] => [strip.id(last, top - j), ring.id(j, 0)]), pcd = Ro + fw * 0.528, mid = pairs.reduce((p, q, i) => (Math.abs(mesh.r[q[0]] - pcd) < Math.abs(mesh.r[pairs[p][0]] - pcd) ? i : p), 0);
    if (thread) { for (const v of stem) { const x = mesh.x[v], b = bore.find((i) => Math.abs(mesh.x[i] - x) < 0.01); if (b !== undefined && x > fx - 12.1) { same(b, v, 0, 1e9); same(b, v, 1, 1e9); } } }
    else {
      const [a0, b0] = pairs[mid]; same(b0, a0, 1, 1e9); for (const [a, b] of pairs) links.push({ dof: [2 * b, 2 * a], c: [1, -1], k: 1e9, push: true });
      const B = d.bolts ?? { n: 24, size: 8, cls: '10.9' }, set = boltsOf(d).find((b) => b.part === 'bolts'), area = (B.n * BOLT_AREA[B.size]) / c.size ** 2 / (2 * Math.PI), s = c.stations; F0 = 0.6 * area * BOLT_CLASS[B.cls]; perBolt = (2 * Math.PI * c.size ** 2) / B.n;
      const pull = (ids: number[]) => { const dia = Math.max(1.25 * (set?.dia ?? 8), fw / 4), near = ids.map((v): [number, number] => [v, Math.max(0, 1 - Math.abs(mesh.r[v] - pcd) / dia)]).filter((p) => p[1] > 0), a = near.reduce((t, [v, f]) => t + f * (mesh.r[v] - pcd), 0), b = near.reduce((t, [v, f]) => t + f * (mesh.r[v] - pcd) ** 2, 0), flat = near.map(([v, f]): [number, number] => [v, f * (1 - (a / b) * (mesh.r[v] - pcd))]), all = flat.reduce((t, p) => t + p[1], 0); return flat.map(([v, f]): [number, number] => [v, f / all]); };
      const back = pull(steps(2 * ring.nu).map((j) => ring.id(j, 2 * ring.nv)).filter((v) => v >= 0)), front = pull(steps(last).filter((i) => s[i - (i % 2)] >= w.s.ring && s[i + (i % 2)] <= w.s.full + 0.1).map((i) => strip.id(i, top)));
      bolt = links.length; links.push({ dof: [...back, ...front].map(([v]) => 2 * v), c: [...back.map((p) => p[1]), ...front.map((p) => -p[1])], k: set ? (area * BOLT.E) / set.length : 0 }); flange = { at: [...back, ...front].map(([v, f]) => [v, f / 2]), grow: area * BOLT.E * BOLT.a };
    }
  }

  // the parts of the nozzle, in three lengths: the lining of the funnel, the insert with what is behind it, and the cone. Their outside has the nodes of the closure's inner line
  const tied: Link[] = [], words = new Map<number, string>(), sides = new Map<number, string>(), across = new Map<number, [number, number]>(); let gas: number[] = [], behind: number[] = [], gap = 0;
  if (!c.left) {
    const o = oneOf(d), T = o.throatX, A = T + 24, X = o.exitX, share = liningOf(q, o), path = o.path, insertKey = d.insert ?? 'graphite', coneKey = d.coneMat ?? 'cphen', mI = NOZZLE_SOLID[insertKey], mC = NOZZLE_SOLID[coneKey], isLined = lined(q), sI = nozzleStuff(mI), sC = nozzleStuff(mC);
    const phen = coneOf(d).name, rFun = add('lining in front of the throat', 'nozzle', mC.kind, phen, sC), rIns = add('throat insert', 'nozzle', mI.kind, insertOf(d).name, sI), rBack = share < 1 ? add('filler behind the insert', 'nozzle', isLined ? 'brittle' : mC.kind, isLined ? 'Bulk graphite' : phen, isLined ? nozzleStuff(NOZZLE_SOLID.graphite) : sC) : -1, rSl = add('sleeve behind the insert', 'nozzle', mC.kind, phen, sC), rCone = add('exit cone', 'nozzle', mC.kind, phen, sC);
    const mat0 = 2, n1 = Math.max(1, Math.round(fine)), node = (x: number, r: number) => { mesh.x.push(x); mesh.r.push(r); return mesh.x.length - 1; };
    /** A block from a line on the gas side to one outside, over the places `xs` (ends and middles of the elements), with the layers `cut` (shares from 0 to 1, ends and middles too). */
    const block = (outer: [number, number][], inner: (x: number) => number, cut: number[] | ((x: number, r0: number, r1: number) => number[]), reg: number) => {
      const row = outer.map(([x, r1]) => { const r0 = Math.min(inner(x), r1 - 0.5), v = typeof cut === 'function' ? cut(x, r0, r1) : cut; return { x, r0, r1, v }; }), ids = row.map((q, i) => q.v.map((v, j) => (i % 2 && j % 2 ? -1 : node(q.x, q.r0 + v * (q.r1 - q.r0)))));
      for (let i = 0; i + 2 < row.length; i += 2) for (let j = 0; j + 2 < ids[0].length; j += 2) { mesh.el.push(ids[i][j], ids[i + 2][j], ids[i + 2][j + 2], ids[i][j + 2], ids[i + 1][j], ids[i + 2][j + 1], ids[i + 1][j + 2], ids[i][j + 1]); mesh.mat.push(mat0 + reg); mesh.group.push(5 + reg); region.push(reg); }
      for (const l of ids) { const a = mesh.r[l[0]], b = mesh.r[l[l.length - 1]]; for (const v of l) if (v >= 0) across.set(v, [a, b]); } return ids;
    };
    const P = (v: number): [number, number] => [mesh.x[v], mesh.r[v]], g = (x: number) => wallAt(path, x), i1 = 2 * (spigot.nu + house[0].nu + house[1].nu), i2 = i1 + 2 * house[2].nu, halves = (a: number[]) => a.flatMap((v, i) => (i ? [(a[i - 1] + v) / 2, v] : [v])), split = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 1)) / n);
    const nI = 3 * n1, nB = share < 1 ? 2 * n1 : 0, nS = 2 * n1, F = T - 36, seatLine = line.slice(i1, i2 + 1).map(P), ins = (x: number, r0: number, r1: number) => Math.min(o.ins(x), r1 - 2), edge = (x: number, r0: number, r1: number) => r0 + share * (ins(x, r0, r1) - r0);
    const cuts = (x: number, r0: number, r1: number) => { const a = (edge(x, r0, r1) - r0) / (r1 - r0), b = (ins(x, r0, r1) - r0) / (r1 - r0); return halves([0, ...split(nI, 0, a), ...(nB ? split(nB, a, b) : []), ...split(nS, b, 1)]); }; // through the insert, what is behind it, and the sleeve
    const r1F = mesh.r[line[i1]], atF = cuts(F, g(F), r1F), r1A = mesh.r[line[i2]], atA = cuts(A, g(A), r1A), kI = 2 * nI, kB = kI + 2 * nB;
    const funnel = block(line.slice(0, i1 + 1).map(P), g, atF, rFun), part = (from: number, to: number) => (x: number, r0: number, r1: number) => cuts(x, r0, r1).slice(from, to + 1);
    const insert = block(seatLine, g, part(0, kI), rIns), back = nB ? block(seatLine, g, part(kI, kB), rBack) : insert, sleeve = block(seatLine, g, part(kB, kB + 2 * nS), rSl);
    const end = mesh.x[line[line.length - 1]], tail = Math.max(0, X - end), nT = tail > 1 ? Math.min(40, Math.max(2, Math.round((n1 * tail) / 10))) : 0, lip = steps(2 * nT).slice(1).map((i): [number, number] => { const x = end + (tail * i) / (2 * nT); return [x, o.out(x)]; }), cone = block([...line.slice(i2).map(P), ...(nT ? lip : [])], g, atA, rCone);
    const grow = (way: 'along' | 'through') => (mI.weak?.way === way ? mI.weak.a : mI.a), roomR = Math.max(ROOM.least, grow('through') * ROOM.hotter * o.ins(F)), roomX = Math.max(ROOM.least, grow('along') * ROOM.hotter * 30), tie = (a: number, b: number) => { if (a >= 0 && b >= 0) tied.push({ dof: [2 * a, 2 * b], c: [1, -1], k: 1e8 }, { dof: [2 * a + 1, 2 * b + 1], c: [1, -1], k: 1e8 }); };
    /** A face of the insert, at `a`, that may press on the part at `b`, which lies to the left of the way along the face. */
    const touch = (a: number, b: number, nx: number, nr: number, gap: number) => { if (a >= 0 && b >= 0) { tied.push({ dof: [2 * b, 2 * b + 1, 2 * a, 2 * a + 1], c: [nx, nr, -nx, -nr], k: 1e8, push: true, gap }); for (const s of [0, 1]) tied.push({ dof: [2 * a + s, 2 * b + s], c: [1, -1], k: 100 }); } }; // and a spring that is far too soft to count keeps a loose insert in its place
    // Phenolic parts are glued in. Parts of graphite or carbon-carbon only sit there: the hot closure grows more than they do, and a bond that cannot give would pull on them, which no real joint can
    const loose = mC.kind === 'brittle', out = (i: number) => { const a = P(line[Math.max(0, i - 1)]), b = P(line[Math.min(line.length - 1, i + 1)]), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; }, hold = (a: number, i: number) => { const [nx, nr] = out(i); if (loose) touch(a, line[i], nx, nr, 0); else tie(a, line[i]); }, join = (a: number, b: number, nx: number) => (loose ? touch(a, b, nx, 0, 0) : tie(a, b));
    funnel.forEach((v, i) => hold(v[atF.length - 1], i)); sleeve.forEach((v, i) => hold(v[2 * nS], i1 + i)); line.slice(i2).forEach((_, i) => hold(cone[i][atA.length - 1], i2 + i));
    if (nB) insert.forEach((_, i) => tie(insert[i][kI], back[i][0])); const outer = nB ? back : insert, jo = nB ? 2 * nB : kI, kk = insert.length - 1; // the insert and its filler are one body: a sleeve of metal is made in its block
    insert.forEach((_, i) => { const a = seatLine[Math.max(0, i - 1)], b = seatLine[Math.min(kk, i + 1)], x = (p: [number, number]) => ins(p[0], g(p[0]), p[1]), dx = b[0] - a[0], dr = x(b) - x(a), l = Math.hypot(dx, dr); touch(outer[i][jo], sleeve[i][0], -dr / l, dx / l, roomR); });
    for (let j = 0; j <= kB; j++) { const of = (i: number) => (j <= kI ? insert[i][j] : back[i][j - kI]); touch(of(0), funnel[funnel.length - 1][j], -1, 0, roomX); touch(of(kk), cone[0][j], 1, 0, roomX); }
    for (let j = 0; j <= 2 * nS; j++) { join(sleeve[0][j], funnel[funnel.length - 1][kB + j], -1); join(sleeve[kk][j], cone[0][kB + j], 1); }
    // The gap in front of the insert is open to the gas, so the pressure of that place stands round it too: on its front, its back and its end, and on the parts that face them. What it adds along the axis cancels
    behind = [...insert[kk].slice(0, kI + 1), ...(nB ? back[kk].slice(1) : []), -1, ...outer.map((v) => v[jo]).reverse(), -1, ...(nB ? back[0].slice(1).reverse() : []), ...insert[0].slice(0, kI + 1).reverse(), -1, ...funnel[funnel.length - 1].slice(0, kB + 1), -1, ...sleeve.map((v) => v[0]), -1, ...cone[0].slice(0, kB + 1).reverse()]; gap = F;
    gas = [...funnel.map((v) => v[0]), -1, ...insert.map((v) => v[0]), -1, ...cone.map((v) => v[0])]; mouth = [...mouth, -1, ...funnel[0].slice().reverse()];
    for (const v of gas) if (v >= 0) sides.set(v, 'inside'); for (const [ids, j] of [[funnel, atF.length - 1], [insert, kI], [sleeve, 2 * nS], [cone, atA.length - 1]] as const) for (const v of ids) sides.set(v[j], 'outside');
    insert.forEach((v, i) => { const x = seatLine[i][0]; for (const n of v) words.set(n, Math.abs(x - T) < 7 ? 'throat insert, at the throat' : x < T ? 'throat insert, in front of the throat' : 'throat insert, behind the throat'); }); cone.forEach((v) => { const x = mesh.x[v[0]]; for (const n of v) words.set(n, x > X - 0.2 * (X - A) ? 'exit cone, at its lip' : x < A + 12 ? 'exit cone, beside the insert' : 'exit cone'); });
  }

  const rule = strengths(drawn, built), of = Uint8Array.from(region), both = [...links, ...tied], matter = (e: number, x: number, r: number) => { const s = stuff[of[e]].matter; return typeof s === 'function' ? s(x, r) : s; }; let one: Solid | null = null, two: Solid | null = null;
  const m: SolidModel = { d, c, size: c.size, mesh, cased, regions, region: of, left: c.left, rule: { p: Math.min(rule.case, rule.dome), why: whyRule(drawn) }, assumed: assumptions(drawn, c, part) }, solve = (of: Mesh, by: Link[]) => { const s = solidOf(of, matter, by); ends.set(s, 4 * cased); return s; }, bench = () => (one ??= solve(c.mesh, links)), fire = () => (two ??= c.left ? bench() : solve(mesh, both)), seen = new Map<number, number>(), kinds = 1 + Math.max(...mesh.mat), point = Int32Array.from(mesh.el, (v, i) => { const k = v * kinds + mesh.mat[i >> 3]; let p = seen.get(k); if (p === undefined) seen.set(k, (p = seen.size)); return p; });
  insides.set(m, { stuff, of, bench, fire, links, tied, bolt, F0, tight: {}, perBolt, flange, unit, plug, bore, stem, mouth, gas, behind, gap, seal, seat: c.left ? [] : line.map((v): Pt => [mesh.x[v], mesh.r[v]]), across, words, sides, point, points: seen.size, paths: new Map() }); return m;
}
function assumptions(d: MotorDesign, c: CaseModel, part: { tube: number; rest: number }): string[] {
  const wound = c.wound, metal = metalWord(closureOf(d)), { route } = makeOf(d), pc = (v: number) => (100 * v).toFixed(0), insert = NOZZLE_SOLID[d.insert ?? 'graphite'], cone = NOZZLE_SOLID[d.coneMat ?? 'cphen'], name = insertOf(d).name.toLowerCase(), rule = whyRule(d), full = Math.abs(part.tube - 1) < 0.005, loose = cone.kind === 'brittle';
  return [
    ...(d.front ? ['This model has a dome in front, and not the front end of this motor. That one is worked out by hand formulas (Full results, Strength).'] : []),
    'The model takes the motor as round, so a flaw, a crack or a bolt hole is not in it. The bolts are a ring with the same area, which stretches but does not yield. In the burn they keep the temperature of the start. After it they count as just as warm as the flange that they hold, so they grow with it.',
    ...(wound ? ['A wound wall does not yield: it holds or its fibres break. So it has no plastic strain, only a share of the strength of its fibres. A knock that broke fibres counts all round it.'] : [route === 'weld' && !full ? `The metal of the tube has ${pc(part.tube)}% of the strength of the library’s, as beside its weld. A real seam is one narrow strip; here the tube is that metal all round.` : full ? '' : `The metal of the case has ${pc(part.tube)}% of the strength of the library’s, by the way it was made.`].filter(Boolean)),
    ...(rule ? [rule] : []),
    `The curve of the metal past its yield point is that of the site’s material cards (Ramberg–Osgood): the first permanent strain, 0.01%, comes a little below the yield strength, which stands for 0.2%. How far it stretches before it necks is worked out from its two strengths${solidMetalMeasured(d) ? ', and for 7075 it was measured' : ''}; a welded, deposited or printed metal has the value of its parent. Above ${100 * LARGE}% of plastic strain the change of shape counts and the model reads low; at ${100 * STOP}% it stops.`,
    ...(c.left ? [] : [`${loose ? `The lining, the sleeve and the exit cone of ${coneOf(d).name.toLowerCase()} sit in the ${metal} closure without glue, and so does the throat insert in them: each can press on its neighbour and come off it, and slides without friction.` : `The phenolic parts are glued to the ${metal} closure and to each other. The throat insert only touches its seat: it can press on it and come off it, and it slides without friction.`} The gas gets round it from the front.`, insert.kind === 'metal' ? `The insert of ${name} yields when it is hot. Under ${insert.brittle} °C it can crack instead, and there its tension counts too. Its yield strength when hot is from tests on other bars, so it is rough.` : insert.stack ? `The insert of ${name} is a stack of loose washers. Here it is one block, so the stress shown in it is too high, and no share of its strength is given. The parts round it hardly notice the difference.` : `Graphite and other brittle parts do not yield. They are judged by the largest tension and compression against what they bear in that direction. A little over 1 means near its limit, not broken: such a part gives a little first.`, `At a corner where two parts of the nozzle meet, the share is rough: there it grows with finer elements${d.coneMat === 'block' ? '. A sleeve of bulk graphite is over its strength near its front end, not only at the corner, and may well crack.' : ', so it says more of the model than of the part.'}`, ...(d.coneMat === 'block' ? ['A cone of bulk graphite is far hotter inside than outside. The cool outside has to stretch with the hot inside, by about as much as graphite can bear, so such a cone may well crack on its outside.'] : []), ...(insert.rough || cone.rough ? ['The strength of fine-grained graphite is from bent bars. A bar that is pulled breaks earlier, so its share is rough and reads low.'] : []), ...(loose && insert.kind !== 'fibre' ? [] : ['A phenolic part is judged along its layers, not by how well they hold to each other. Char at its hot face is not judged.']), 'Heat spreads in the closure, over the joint into the end of the case, and out to the air. What the joint lets through and how much the air takes are typical values. The end of the case can get hotter here than in the heat model, which the checks of the motor use.', bare(d) ? `Nothing insulates the ${metal} closure from this cone, so its thin end overheats in the firing. The wall of the nozzle is worked out together with it. Where the closure is hotter than ${strengthGone(d)} °C it has no strength left, and the stress there says little. Melting is left out${CLOSURE_METAL[d.closureMat ?? 'al'].startsWith('al') ? ', and aluminium melts at 660 °C or less' : ''}. How far the closure stretches for good there changes with the size of the elements, so the picture only says that it is over its yield strength.` : `${slowly(d) ? `Heat spreads slowly in ${metal}, so the closure gets much hotter behind the throat than elsewhere, and then less heat comes through. So the wall of the nozzle is worked out together with it. The size of the elements counts there` : 'The heat that comes through the nozzle is that of the heat model and does not get less as the closure warms up'}. With that, and with the typical values, the rise of the closure and of the end of the case can be about a tenth too high or too low.`, 'After the burn there is no pressure: a small hot place that yields then is not a broken closure.']),
    ...lent(d, !c.left),
    'The insulation and the charge are not bodies here: they only pass on the pressure and hold back the heat.',
  ];
}
/** What is borrowed from another material, in words. */
function lent(d: MotorDesign, nozzle: boolean): string[] {
  const own = metalOf(d).look === 'wound' ? null : lentTo(d.caseMat ?? 'd6ac'), shut = lentTo(d.closureMat ?? 'al', true), both = own === shut, cloth = nozzle && [d.coneMat, d.insert].some((k) => k === 'gphen' || k === 'cotton'), one = (what: string, of: string) => `How much stiffness the metal of the ${what} keeps when hot was not found for it: it has the curve of ${of}.`;
  return [...(own ? [one(both ? 'case and of the closure' : 'case', own)] : []), ...(shut && !both ? [one('closure', shut)] : []), ...(nozzle && d.insert === 'wcu' ? ['The hot stiffness of tungsten-copper is that of tungsten.'] : []), ...(cloth ? ['No values were found for glass or cotton cloth across its layers: there it has those of silica cloth.'] : [])];
}
const solidMetalMeasured = (d: MotorDesign) => (d.caseMat ?? 'd6ac') === 'aluminium' || (metalOf(d).look === 'wound' && (d.closureMat ?? 'al') === 'al');

// ---- what acts on it ----
/** A pressure on a line of nodes with the metal on its left, as press() in fem.ts, but of the place. −1 breaks the line. */
function pressOn(F: Float64Array, m: Mesh, line: number[], p: (x: number, r: number) => number) {
  const g = Math.sqrt(0.6), points = [[-g, 5 / 9], [0, 8 / 9], [g, 5 / 9]]; let from = 0;
  for (let to = 0; to <= line.length; to++) if (to === line.length || line[to] < 0) { for (let i = from; i + 2 < to; i += 2) { const v = [line[i], line[i + 1], line[i + 2]]; for (const [s, w] of points) { const N = [(s * (s - 1)) / 2, 1 - s * s, (s * (s + 1)) / 2], d = [s - 0.5, -2 * s, s + 0.5]; let x = 0, r = 0, dx = 0, dr = 0; for (let k = 0; k < 3; k++) { x += N[k] * m.x[v[k]]; r += N[k] * m.r[v[k]]; dx += d[k] * m.x[v[k]]; dr += d[k] * m.r[v[k]]; } const q = p(x, r) * r * w; for (let k = 0; k < 3; k++) { F[2 * v[k]] -= q * dr * N[k]; F[2 * v[k] + 1] += q * dx * N[k]; } } } from = to + 1; }
}
/**
 * The gas on the walls at a moment, MPa above the air outside, over the places of a 200 mm case. Along the charge the pressure falls as the gas speeds up (constant port, gas added evenly), from that at the front to what the firing has at its end; behind it the gas is nearly at
 * rest again. In the nozzle it is that of a one-dimensional flow without losses for the area there, and past the place where the jet lets go of the wall it is that of the air. `drag`: the push of the gas along the charge, N for one radian, which the charge hands to the tube.
 */
export function gasOn(m: SolidModel, f: Pick<Frame, 'p' | 'pHead'>, outside = P_AMB): { chamber(x: number): number; nozzle(x: number): number; drag: number } {
  const d = m.d, q = at200(d), g = propOf(d).gamma, L = q.grainLength / 2, p0 = Math.max(outside, f.p), pH = Math.max(p0, f.pHead), ratio = p0 / pH, fall = (M: number) => (1 + ((g - 1) / 2) * M * M) ** (g / (g - 1)) / (1 + g * M * M); let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const M = (lo + hi) / 2; if (fall(M) > ratio) lo = M; else hi = M; }
  const Me = ratio < 1 - 1e-9 ? lo : 0, alongPort = steps(16).map((i) => { const M = Me ? portMach(i / 16, Me, g) : 0; return pH / (1 + g * M * M); }), o = oneOf(d), rt = q.throatD / 2, chokes = p0 * throatPressureRatio(g) >= outside, off = chokes ? separatedThrust(g, (q.exitD / q.throatD) ** 2, p0, outside) : null, known = nozzleRatios(m), path = o.path;
  return {
    chamber(x) { if (x <= -L) return pH - outside; if (x >= L) return p0 - outside; const u = ((x + L) / (2 * L)) * 16, i = Math.min(15, Math.floor(u)); return alongPort[i] + (u - i) * (alongPort[i + 1] - alongPort[i]) - outside; },
    nozzle(x) { const s = known(x), after = x > o.throatX; if (!chokes) return after ? 0 : (p0 - outside) * Math.max(0, (s - throatPressureRatio(g)) / (1 - throatPressureRatio(g))); const e = (wallAt(path, x) / rt) ** 2; return after && off!.state !== 'full' && e > off!.epsI ? 0 : p0 * s - outside; },
    drag: ((pH - p0) * m.c.wall.Ri ** 2) / 2,
  };
}
const ratios = new WeakMap<SolidModel, (x: number) => number>();
/** Pressure on the wall of the nozzle ÷ that in the chamber, once for the places along it: the area against that of the throat does not change, as if the whole wall wore alike. */
function nozzleRatios(m: SolidModel) {
  let of = ratios.get(m); if (of) return of; const o = oneOf(m.d), rt = m.d.throatD / 2 / m.size, g = propOf(m.d).gamma, a = o.path[0][0], b = o.exitX, n = 400, v = steps(n).map((i) => { const x = a + ((b - a) * i) / n; return pressureRatio(machFromArea(Math.max(1, (wallAt(o.path, x) / rt) ** 2), g, x > o.throatX), g); });
  ratios.set(m, (of = (x) => { const u = Math.min(n, Math.max(0, ((x - a) / (b - a)) * n)), i = Math.min(n - 1, Math.floor(u)); return v[i] + (u - i) * (v[i + 1] - v[i]); })); return of;
}
/** All forces of a moment of a firing on the nodes, and the thrust that they add up to, N. The stand holds the motor at its front plug. Where the closure is not in the mesh the thrust is that of the firing. */
export function firingLoad(m: SolidModel, f: Pick<Frame, 'p' | 'pHead' | 'F'>, outside = P_AMB): { F: Float64Array; thrust: number } {
  const q = insides.get(m)!, { mesh, c } = m, F = new Float64Array(2 * mesh.x.length), gas = gasOn(m, f, outside), L = at200(m.d).grainLength / 2, { seal, bore, plug } = q, head = gas.chamber(-L);
  pressOn(F, mesh, bore, (x) => (x < seal ? gas.chamber(x) : 0)); for (const v of plug) F[2 * v] -= (head * c.wall.head.bore ** 2) / 2 / plug.length;
  const under = bore.filter((v) => mesh.x[v] >= -L && mesh.x[v] <= L); for (const v of under) F[2 * v] += gas.drag / under.length;
  if (c.left) { for (const v of plug) F[2 * v] += f.F / (2 * Math.PI * m.size ** 2) / plug.length; return { F, thrust: f.F }; } const aft = gas.chamber(L); pressOn(F, mesh, q.mouth, () => aft); pressOn(F, mesh, q.stem.slice().reverse(), (x) => (x < seal ? aft : 0)); pressOn(F, mesh, q.gas, (x) => gas.nozzle(x)); const got = gas.nozzle(q.gap); pressOn(F, mesh, q.behind, () => got);
  let sum = 0; for (let i = 0; i < F.length; i += 2) sum += F[i]; for (const v of plug) F[2 * v] -= sum / plug.length; return { F, thrust: -sum * 2 * Math.PI * m.size ** 2 };
}

/** The heat that has spread: temperatures at some times, of these nodes of the mesh; and J, the heat that was given, that is held at the end, and that has gone to the air. */
export interface Field { times: number[]; T: Float64Array[]; nodes: number[]; given: number; held: number; lost: number }
interface Warmth { (t: number): { mean: Float64Array; hot: Float64Array }; spread?: () => Field }
/** How long after the burn the heat is followed, s. The end of the case is hottest when the closure has shared its heat with it, and that time grows as the square of the size. */
export const followed = (d: MotorDesign) => Math.max(600, 2500 * (d.caseOd / 200) ** 2);
/** The metal of the closure behind the throat insert and its sleeve in that field, at the node where the sensor of the heat model stands: times in s from ignition, and °C. Plain numbers, so they can come from a worker. */
export interface Behind { t: number[]; T: number[] }
export function behindIn(m: SolidModel, q: Field): Behind {
  const s = nozzleStations(m.d).find((w) => w.throat)!, x = nozzlePath(m.d).throatX / m.size, r = (s.r! + s.layers.slice(0, -1).reduce((a, l) => a + l.t, 0)) / m.size; let least = Infinity, at = -1; m.mesh.el.forEach((v, i) => { if (m.regions[m.region[i >> 3]].part !== 'closure') return; const far = Math.hypot(m.mesh.x[v] - x, m.mesh.r[v] - r); if (far < least) { least = far; at = v; } });
  const j = q.nodes.indexOf(at); return { t: q.times, T: q.T.map((T) => T[j]) };
}
/** The temperature of every node at a time of the firing: the mean round the ring, for expansion and stiffness, and the hottest place round it, for the strength. The flame reaches the case behind a star at some angles before others. */
export function warmth(m: SolidModel, h: Heat, o: { /** 0: no heat spreads, as before; else what the contact in the joint is multiplied by. */ joint?: number; /** How many times as many steps. */ fine?: number } = {}): Warmth {
  const { mesh, c, size, d } = m, strip = c.strip, n = mesh.x.length, top = 2 * strip.nv, wall = d.wall, cut = (ins: number) => ins / (ins + wall), slot = (ins: number, v: number) => (cut(ins) + v * (1 - cut(ins))) * (DEPTHS - 1);
  const insOf = (r: number) => (r === RUNS ? endInsulOf(d) : r === AFT ? aftInsulOf(d) : d.insulation), V = [0, 0.5, 1], stations = steps(2 * strip.nu).map((i) => {
    const a = strip.id(i, 0), x = mesh.x[a] * size, e = Math.min(1, Math.max(0, (x - h.x0) / (h.x1 - h.x0))) * (ALONG - 1), k = Math.min(ALONG - 2, Math.floor(e)), of = (q: number) => h.along[4 * k + q] + (e - k) * (h.along[4 * k + 4 + q] - h.along[4 * k + q]), rows = new Map<number, number>();
    for (let j = 0; j < ANGLES; j++) { const r = Math.round(20 * Math.max(0, Math.min(h.angle[2 * j] + of(1) * (h.angle[2 * j + 1] - h.angle[2 * j]), of(0), RUNS - 1))) / 20; rows.set(r, (rows.get(r) ?? 0) + 1 / ANGLES); } return { rows: [...rows], ends: of(2), shut: of(3), end: x > 0 ? AFT : RUNS };
  });
  // The heat model has the thin wall. Metal that is thicker takes up the same heat with more mass: it has one temperature through it, and its rise is smaller by the heat that it holds against that of the wall, rho c t. `one`: how far a station counts as thick metal, all of it from twice the wall on, and `less`: how much smaller. The metal round the end of a wound tube gets what comes through the winding.
  const heavy = (q: { rho: number; cp: number }) => q.rho * q.cp, own = heavy(metalOf(d).heat), added = c.wound ? heavy(closureOf(d).heat) : own, { Ro, x0 } = c.wall, boss = new Set<number>(); mesh.group.forEach((g, e) => { if (g === 0) for (let k = 0; k < 8; k++) boss.add(mesh.el[8 * e + k]); }); const collar = new Set<number>(); if (c.wound) m.region.forEach((g, e) => { if (m.regions[g].name === 'end ring') for (let k = 0; k < 8; k++) collar.add(mesh.el[8 * e + k]); }); // all nodes of the metal round a wound end, those on the winding too: it is the metal that sets the temperature there
  const nodes: { v: number; i: number; k: number; one: number; less: number }[] = []; for (let i = 0; i <= 2 * strip.nu; i++) {
    const a = strip.id(i, 0), b = strip.id(i, top), thick = Math.hypot(mesh.x[b] - mesh.x[a], mesh.r[b] - mesh.r[a]) * size, metal = !c.wound || (mesh.x[a] < x0 && (boss.has(a) || boss.has(b))), one = metal ? Math.min(1, Math.max(0, thick / wall - 1)) : 0, less = Math.min(1, (wall * own) / (thick * added));
    for (let j = 0; j <= top; j++) { const v = strip.id(i, j); if (v < 0) continue; const ring = (mesh.r[b] - Ro) * size, round = collar.has(v) && ring > 0.01; nodes.push({ v, i, k: Math.min(1, ((j / top) * thick) / wall), ...(round ? { one: -1, less: (wall * own) / (wall * own + ring * added) } : { one, less }) }); }
  }
  // The nozzle: the heat model has walls of layers at some stations along it. A node takes the value at the same share of the same layer there, from the stations that have this layer, so that hot graphite never mixes with the cool part behind it
  const rest: { v: number; a: number; b: number; k: number; za: number; zb: number; past: [number, number] }[] = []; if (!c.left) {
    const { path, exitX, throatX } = nozzlePath(d), all = nozzleStations(d), x0 = path[0][0], o = oneOf(d), F = (o.throatX - 36) * size, A = (o.throatX + 24) * size, place = all.map((s, i) => (s.throat && special(d) ? throatX : x0 + ((exitX - x0) * i) / (STATIONS - 1))), inner = insides.get(m)!.seat, group = new Map<number, number>(); mesh.el.forEach((v, i) => { if (!group.has(v)) group.set(v, m.region[i >> 3]); });
    const lists = { front: [] as number[], insert: [] as number[], back: [] as number[], metal: [] as number[] }; all.forEach((s, i) => { const x = place[i]; (x < F - 1e-6 ? lists.front : x > A + 1e-6 ? lists.back : lists.insert).push(i); if (s.layers.length > 1) lists.metal.push(i); });
    const seatEnd = inner[inner.length - 1][0] + 0.01, some = (a: number[]) => (a.length ? a : lists.back), held = some(lists.back.filter((i) => all[i].layers.length > 1)), free = some(lists.back.filter((i) => all[i].layers.length === 1)); // the cone has cool metal behind it up to the end of the closure and air beyond, so the stations of the two never mix
    const metalAt = (i: number) => all[i].layers.slice(0, -1).reduce((t, l) => t + l.t, 0), rows = insides.get(m)!.across;
    for (const [v, g] of group) {
      if (g < 4 || m.regions[g].part === 'case') continue; const x = mesh.x[v] * size, name = m.regions[g].name, list = name === 'aft closure' ? lists.metal : name === 'exit cone' ? (mesh.x[v] <= seatEnd ? held : free) : name === 'lining in front of the throat' ? lists.front : lists.insert, [r0, r1] = rows.get(v) ?? [0, 0], u = r1 > r0 ? (mesh.r[v] - r0) / (r1 - r0) : 0;
      const deep = (i: number) => { const L = all[i].layers; return name === 'aft closure' ? metalAt(i) + Math.max(0, mesh.r[v] - wallAt(inner, mesh.x[v])) * size : name === 'sleeve behind the insert' ? metalAt(i) - L[L.length - 2].t * (1 - u) : name === 'filler behind the insert' ? L[0].t + u * L[1].t : u * L[0].t; }, z = (i: number) => Math.min(DEPTHS - 1.001, Math.max(0, (deep(i) / 60) * (DEPTHS - 1)));
      let j = 0; while (j < list.length - 2 && place[list[j + 1]] < x) j++; const a = list[j], b = list[Math.min(j + 1, list.length - 1)], k = a === b ? 0 : Math.min(1, Math.max(0, (x - place[a]) / (place[b] - place[a]))); // The rows of the heat model end 60 mm deep. In a large motor the metal lies deeper: behind the insert it has the temperature of the metal behind the throat, and behind thick phenolic it is still as cold as at the start. `past`: how much of that a node takes, 1 behind the insert and −1 elsewhere
      const past = (i: number) => (deep(i) <= 60 ? 0 : (lists.insert.includes(i) ? 1 : -1) * (name === 'aft closure' ? 1 : name === 'sleeve behind the insert' ? u : 0)); rest.push({ v, a, b, k, za: z(a), zb: z(b), past: [past(a), past(b)] });
    }
  }
  let rows: Float32Array | undefined, noz: Float32Array | undefined, nozzleAt = h.nozzleAt;
  const plain = (t: number) => {
    rows = h.rowsAt(t, rows); noz = c.left ? undefined : nozzleAt(t, noz); const mean = new Float64Array(n).fill(h.tempC), hot = new Float64Array(n).fill(h.tempC), at = (r: number, v: number) => { const z = slot(insOf(r), v), k = Math.min(DEPTHS - 2, Math.floor(z)); return rows![r * DEPTHS + k] + (z - k) * (rows![r * DEPTHS + k + 1] - rows![r * DEPTHS + k]); };
    const base = V.map((v) => steps(RUNS + 2).map((r) => at(r, v))), wallT = stations.map((s) => V.map((_, b) => { let sum = 0, most = -Infinity; for (const [r, w] of s.rows) { const k = Math.min(RUNS - 2, Math.floor(r)), T = base[b][k] + (r - k) * (base[b][k + 1] - base[b][k]); sum += w * T; most = Math.max(most, T); } const mix = (T: number) => { const e = T + s.ends * (base[b][s.end] - T); return e + s.shut * (base[b][RUNS + 1] - e); }; return [mix(sum), mix(most)]; }));
    for (const { v, i, k, one, less } of nodes) {
      const w = wallT[i], j = k < 0.5 ? 0 : 1, f = 2 * k - j; mean[v] = w[j][0] + f * (w[j + 1][0] - w[j][0]); hot[v] = w[j][1] + f * (w[j + 1][1] - w[j][1]);
      if (one) { const T = h.tempC + less * ((one < 0 ? w[2][0] : (w[0][0] + 4 * w[1][0] + w[2][0]) / 6) - h.tempC); mean[v] += Math.abs(one) * (T - mean[v]); hot[v] += Math.abs(one) * (T - hot[v]); }
    }
    if (noz) { const back = h.behind?.at(t) ?? h.tempC, f = (s: number, z: number, past: number) => { const i = Math.floor(z), o = s * DEPTHS + i, T = noz![o] + (z - i) * (noz![o + 1] - noz![o]); return past ? T + Math.abs(past) * ((past > 0 ? back : h.tempC) - T) : T; }; for (const { v, a, b, k, za, zb, past } of rest) { const T = f(a, za, past[0]); mean[v] = hot[v] = T + k * (f(b, zb, past[1]) - T); } }
    return { mean, hot };
  };
  if (c.left || o.joint === 0) return plain; const all = nozzleStations(d), { path, exitX, throatX } = nozzlePath(d); const full = () => spreading(m, h, plain, (to) => { const late = h.later(to); nozzleAt = late.nozzleAt; return late.intoMetal; }, all.map((s, i) => ({ ...s, x: s.throat && special(d) ? throatX : path[0][0] + ((exitX - path[0][0]) * i) / (STATIONS - 1) })), o.joint ?? 1, o.fine ?? 1);
  // In most motors the closure is still cold when the burn ends. Then the burn goes without the field, as the heat model has it, and the player has it sooner. A long burn or a bare cone needs it from the start
  const shut = new Set(mesh.el.filter((_, j) => m.regions[m.region[j >> 3]].part === 'closure')); let field: Warmth | null = null; const get = () => (field ??= full()), end = h.end > 0 && !bare(d) ? plain(h.end).mean : null, soon = !end || [...shut].some((v) => end[v] > h.tempC + WARM_AT);
  return Object.assign((t: number) => (soon || t > h.end + 1e-9 ? get()(t) : plain(t)), { spread: () => get().spread!() });
}
/** Above this the metal of the closure has no strength left, °C: the value of the game for its family (hotwall.ts). */
export const strengthGone = (d: MotorDesign): number => { const own = CLOSURE_METAL[d.closureMat ?? 'al']; return NOTHING_LEFT[own.startsWith('al') ? 'al' : familyOf(own)]; };
/** Is there a place where only graphite or carbon stands between the gas and the closure? */
export const bare = (d: MotorDesign) => bareWall(nozzleStations(d));
/** Is the closure of a metal in which heat spreads slowly, as in steel and titanium? */
const slowly = (d: MotorDesign) => closureOf(d).heat.k < 60;
/** Is the wall of the nozzle solved together with the closure? */
const together = (d: MotorDesign) => bare(d) || slowly(d);
const WARM_AT = 60; // K: a closure that has no place hotter than this above the start when the burn ends counts as cold in it
const WHOLE = 1e5; // W/m²K: the parts of a nozzle wall touch fully, as in the heat model
const JOINT = 3000, CLEFT = 300; // W/m²K. GAME: two machined faces under bolts or in a thread, where 2,000 to 10,000 is usual, and the closure in the bore, across 0.1 mm of air
/**
 * The same with the heat that spreads in the closure and into the end of the case (spread.ts). What goes into the closure at its inner line is what the heat model lets through there, neither more nor less. The case keeps the temperatures of the heat model, and on top of them comes what crosses the joint and, in a metal case, what runs along it. The phenolic behind the closure's inner line follows
 * that line, less and less over the depth that heat crosses in those minutes. The bolts are left out: they carry a thirtieth of what the faces do.
 * Behind a cone of bulk graphite or carbon-carbon the heat that comes through depends on how hot the metal is. So there the wall of the nozzle is solved together with the metal, from the gas film on.
 * The same behind phenolic where the closure is of steel or titanium: heat spreads slowly in them, so the metal behind the throat gets far hotter than in the heat model, and with the heat of that model it read up to a third too hot. There only the closure and the end of the case take this field, and the parts of the nozzle stay those of the heat model.
 * The rows of the case end some minutes after the burn. From then on the metal is followed by itself, with the air outside: what the insulation still brings is small by then.
 */
function spreading(m: SolidModel, h: Heat, plain: (t: number) => { mean: Float64Array; hot: Float64Array }, follow_: (to: number) => (t: number) => Float64Array, walls: (Station & { x: number })[], joint: number, fine: number): Warmth {
  const { mesh, c, size, d } = m, mm = size / 1000, [strip, ring, , spigot] = c.blocks, { x0, fx } = c.wall, q = insides.get(m)!, line = q.seat, names = m.regions.map((r) => r.name), last = 2 * strip.nu, top = 2 * strip.nv;
  const mine = new Map<number, number>(), nodes: number[] = [], id = (v: number) => { let i = mine.get(v); if (i === undefined) { mine.set(v, (i = nodes.length)); nodes.push(v); } return i; }, shut: number[][] = [], tube: number[][] = [], end: number[][] = [], wall = new Map<string, number[][]>(), whole = together(d), open = bare(d); // open: the parts of the nozzle are shown with this field too. Behind phenolic they keep the heat model, which has many more steps through the thin hot layer than the elements here
 
  m.region.forEach((g, e) => { const v = mesh.el.slice(8 * e, 8 * e + 8), name = names[g]; if (name === 'aft closure') shut.push(v.map(id)); else if (m.regions[g].part === 'nozzle') { if (whole) wall.set(name, [...(wall.get(name) ?? []), v.map(id)]); } else if (m.regions[g].part === 'case' && Math.min(...v.map((i) => mesh.x[i])) >= x0 - 0.01) (c.wound && m.regions[g].kind === 'metal' ? end : tube).push(v.map(id)); });
  const n = nodes.length, x = nodes.map((v) => mesh.x[v] * mm), r = nodes.map((v) => mesh.r[v] * mm), own = new Uint8Array(n); const noz = [...wall.values()].flat(); for (const e of [...shut, ...noz]) for (const i of e) own[i] = 1;
  /** m² of each node on a line of them, ends and middles in turn. */
  const faces = (ids: number[]) => { const o = new Map<number, number>(); for (let i = 0; i + 2 < ids.length; i += 2) { const [a, b, e] = ids.slice(i, i + 3), l = Math.hypot(x[e] - x[a], r[e] - r[a]); for (const [v, w] of [[a, 1 / 6], [b, 4 / 6], [e, 1 / 6]]) o.set(v, (o.get(v) ?? 0) + w * l * r[v]); } return o; };
  const edges = (els: number[][]) => { const o = new Map<string, number[] | null>(); for (const e of els) for (let k = 0; k < 4; k++) { const s = [e[k], e[4 + k], e[(k + 1) % 4]], key = `${Math.min(s[0], s[2])} ${Math.max(s[0], s[2])}`; o.set(key, o.has(key) ? null : s); } return [...o.values()].filter((s) => s !== null); };
  // the joint: the face under the bolts, or the thread; and the part of the closure that stands in the bore
  const joints: Metal['joints'] = [], touching = new Set<number>(), meet = (pairs: [number, number][], g: number) => { const A = faces(pairs.map((p) => p[1])); for (const [a, b] of pairs) { joints.push({ a, b, g: g * joint * (A.get(b) ?? 0) }); touching.add(b); } };
  const bore = steps(last).map((i) => strip.id(i, 0)).filter((v) => mine.has(v)), stem = steps(2 * spigot.nu).map((i) => spigot.id(i, 2 * spigot.nv)).flatMap((v): [number, number][] => { const b = bore.find((i) => Math.abs(mesh.x[i] - mesh.x[v]) < 0.01); return b === undefined ? [] : [[id(b), id(v)]]; });
  if (!c.wall.thread) meet(steps(top).map((j): [number, number] => [id(strip.id(last, top - j)), id(ring.id(j, 0))]), JOINT); const held = stem.findIndex(([, v]) => c.wall.thread && nodes[v] !== undefined && mesh.x[nodes[v]] > fx - 12.1), cut = held < 0 ? stem.length - 1 : held - (held % 2); if (cut > 1) meet(stem.slice(0, cut + 1), CLEFT); if (held >= 0) meet(stem.slice(cut), JOINT);
  // where heat goes in, and where it goes out
  const seats = line.map(([a, b]) => { const v = nodes.findIndex((u, i) => own[i] && Math.abs(mesh.x[u] - a) < 1e-9 && Math.abs(mesh.r[u] - b) < 1e-9); return v; }), inner = new Set(seats), A = faces(seats), lipX = line[line.length - 1][0], mouthX = line[0][0], air = new Float64Array(n);
  for (const s of edges(shut)) { const at = (f: (i: number) => boolean) => s.every(f); if (at((i) => inner.has(i)) || at((i) => touching.has(i)) || at((i) => Math.abs(mesh.x[nodes[i]] - lipX) < 1e-6) || at((i) => Math.abs(mesh.x[nodes[i]] - mouthX) < 1e-6)) continue; for (const [v, w] of faces(s)) air[v] += w; }
  const outside = new Set(steps(last).map((i) => mine.get(strip.id(i, top)))); for (const s of edges([...tube, ...end])) if (s.every((i) => outside.has(i))) for (const [v, w] of faces(s)) air[v] += w;
  const wet = new Float64Array(n); if (whole) { // the parts of the nozzle touch each other and the closure where nodes of two of them lie at one place. What is left of their edges sees the gas, or behind the closure the air
    const face = new Set(q.gas.map((v) => mine.get(v))), twins = new Map<string, number[]>(); for (const i of new Set([...shut, ...noz].flat())) { const k = `${x[i].toFixed(7)} ${r[i].toFixed(7)}`; twins.set(k, [...(twins.get(k) ?? []), i]); }
    const metal = new Set(shut.flat()), mate = (i: number) => twins.get(`${x[i].toFixed(7)} ${r[i].toFixed(7)}`)!.filter((v) => v !== i); for (const els of wall.values()) for (const s of edges(els)) { if (s.every((i) => face.has(i))) { for (const [v, w] of faces(s)) wet[v] += w; } else if (s.every((i) => mate(i).length)) { for (const [v, w] of faces(s)) for (const u of mate(v)) joints.push({ a: v, b: u, g: metal.has(u) ? WHOLE * w : (WHOLE * w) / 2 }); /* two parts of the nozzle each count the place */ } else if (s.every((i) => mesh.x[nodes[i]] > lipX - 1e-6)) for (const [v, w] of faces(s)) air[v] += w; }
  }
  const metal = walls.map((w, i) => i).filter((i) => walls[i].layers.length > 1), gate = seats.map((v, i) => { const X = line[i][0] * size; let j = 0; while (j < metal.length - 2 && walls[metal[j + 1]].x < X) j++; const a = metal[j], b = metal[Math.min(j + 1, metal.length - 1)], k = a === b ? 0 : Math.min(1, Math.max(0, (X - walls[a].x) / (walls[b].x - walls[a].x))), share = (w: Station) => (A.get(v) ?? 0) * (w.r ? w.r / 1000 / r[v] : 1); return { v, a, b, ka: (1 - k) * share(walls[a]), kb: k * share(walls[b]) }; });
  const of = (q_: { k: number; rho: number; cp: number }, el: number[][]) => ({ el, k: q_.k, rc: q_.rho * q_.cp }), off = h.end, N = off > 0 ? (open ? 20 : whole ? 8 : 4) * fine : 0, times = Array.from({ length: N + 1 }, (_, i) => (N ? off * (i / N) ** (open ? 1.5 : 1) : 0)), each = (open ? 8 : 4) * fine, short = 300 / each / 31, last_ = off + followed(d); for (let g = 0; times[times.length - 1] < last_ - 1; g++) for (let i = 0; i < each && times[times.length - 1] < last_ - 1; i++) times.push(times[times.length - 1] + short * 2 ** g); // after the burn groups of steps, each twice as long as those before, as the heat evens out. A motor that bursts at the first moment has no burn to step through
  const collar_ = new Set(end.flat()); const through = steps(last).map((i) => steps(top).map((j) => mine.get(strip.id(i, j))).filter((v): v is number => v !== undefined && !(c.wound && collar_.has(v)))).filter((l) => l.length), rise = (t: number) => { const T = plain(t).mean, o = Float64Array.from(nodes, (v, i) => (own[i] ? 0 : T[v])); for (const l of through) { let sum = 0; for (const i of l) sum += o[i]; for (const i of l) o[i] = sum / l.length; } return o; }; // the heat of the case runs along it too: the mean through the wall, because the step through it is what drives the heat of the heat model into it
  const stop = Math.max(N, times.filter((t) => t <= h.rowsEnd + 1e-6).length - 1), T1 = times[stop]; let into: ((t: number) => Float64Array) | null = null;
  // the case's own temperatures change slowly: at every fourth step, and in between on a straight line
  const at = new Map<number, Float64Array>(), known = (i: number) => { let v = at.get(i); if (!v) at.set(i, (v = rise(times[i]))); return v; }, base = (from: number, to: number) => (t: number) => { const i = times.indexOf(t, from); if ((i - from) % 4 === 0 || i === to) return known(i); const a = i - ((i - from) % 4), b = Math.min(a + 4, to), k = (t - times[a]) / (times[b] - times[a]), A = known(a), B = known(b); return A.map((v, j) => v + k * (B[j] - v)); };
  const skins = [sendsOf(d, 'closure'), sendsOf(d, 'case'), sendsOf(d, 'cone')], kind = new Uint8Array(n).fill(1); for (const e of noz) for (const i of e) kind[i] = 2; for (const e of [...shut, ...end]) for (const i of e) kind[i] = 0; const heatOfPart = (name: string) => (name === 'throat insert' ? insertOf(d).heat : name === 'filler behind the insert' ? walls.find((w) => w.throat)?.layers[1]?.m ?? coneOf(d).heat : coneOf(d).heat);
  const beside = Array.from(wet, (w, i) => { if (!w) return null; const X = mesh.x[nodes[i]] * size; let j = 0; while (j < walls.length - 2 && walls[j + 1].x < X) j++; return { j, k: Math.min(1, Math.max(0, (X - walls[j].x) / (walls[j + 1].x - walls[j].x))) }; });
  const run = conductor({ x, r, parts: [of(closureOf(d).heat, shut), of(metalOf(d).heat, tube), of(closureOf(d).heat, end), ...[...wall].map(([name, el]) => of(heatOfPart(name), el))], air, joints, sends: (i, top) => skins[kind[i]](top), ...(whole ? { hot: { a: wet, h: (t) => { const F = h.films(t); return beside.map((b) => (b ? F[b.j] + b.k * (F[b.j + 1] - F[b.j]) || 5 : 0)); }, T: (t) => (h.films(t).some((v) => v > 0) ? h.flame : T_AIR) } } : {}) });
  const given = whole ? undefined : (t: number) => { const J = (into ?? h.intoMetal)(t), o = new Float64Array(n); for (const { v, a, b, ka, kb } of gate) o[v] += ka * J[a] + kb * J[b]; return o; };
  // The burn first, and what comes after it only when it is asked for: the player sees the burn meanwhile. `U`: a rise above the heat model in the case as long as that has rows, and `field`: the temperatures
  const field: Float64Array[] = [], U: Float64Array[] = [], sum = { given: 0, held: 0, lost: 0 }, take = (from: number, to: number, start: Float64Array, o: Stretch) => { const s = run(times.slice(from, to + 1), start, o); s.T.forEach((v, i) => { field[from + i] = v; U[from + i] = s.u[i]; }); sum.given += s.given; sum.held += s.held; sum.lost += s.lost; }, above = (from: number, to: number): Stretch => ({ given, base: base(from, to), runs: true, ref: (i) => (own[i] ? T_AIR : 0) });
  take(0, N, Float64Array.from(own, (v) => (v ? h.tempC : 0)), above(0, N)); const goOn = () => { if (field.length === times.length) return; into = follow_(times[times.length - 1]); if (stop > N) take(N, stop, U[N], above(N, stop)); const last = U[stop]; if (stop < times.length - 1) take(stop, times.length - 1, field[stop], { given, ref: () => T_AIR }); U[stop] = last; };
  // the rest of the case, its front dome, has no rows after that: it cools in the air as a thin wall does
  const cold = new Set(mesh.el.filter((v, j) => m.regions[m.region[j >> 3]].part === 'case' && !mine.has(v))), slow = ((d.wall / 1000) * metalOf(d).heat.rho * metalOf(d).heat.cp) / film(60, skins[1](100));
  // the parts that lie on the closure's inner line follow it
  const cone = coneOf(d).heat, deep = Math.sqrt((cone.k / cone.rho / cone.cp) * 300) / mm, follow: { v: number; i: number; w: number; name: string; edge: number }[] = [], across = q.across; mesh.el.forEach((v, j) => { const name = names[m.region[j >> 3]], at = across.get(v); if (!at || !/^(lining|sleeve|exit cone)/.test(name) || mesh.x[v] > lipX + 0.01) return; let i = 0; for (let k = 1; k < line.length; k++) if (Math.abs(line[k][0] - mesh.x[v]) < Math.abs(line[i][0] - mesh.x[v])) i = k; if (Math.abs(line[i][1] - at[1]) > 0.5) return; const w = 1 - (at[1] - mesh.r[v]) / Math.min(at[1] - at[0], deep); if (w > 0) follow.push({ v, i, w, name, edge: v }); });
  const rims = new Map<string, number[]>(); for (const f of follow) if (f.w > 1 - 1e-6) rims.set(f.name, [...(rims.get(f.name) ?? []), f.v]); for (const f of follow) for (const v of rims.get(f.name) ?? []) if (f.edge === f.v && f.w <= 1 - 1e-6 || Math.abs(mesh.x[v] - mesh.x[f.v]) < Math.abs(mesh.x[f.edge] - mesh.x[f.v])) f.edge = v; // the outside of its own part there
  const once = [...new Map(follow.map((f) => [f.v, f])).values()];
  return Object.assign((t: number) => {
    if (t > times[N] + 1e-9 || !N) goOn(); const T = plain(t); let a = 0, b = field.length - 1; while (b - a > 1) { const k = (a + b) >> 1; if (times[k] <= t) a = k; else b = k; } const k = Math.min(1, Math.max(0, (t - times[a]) / (times[b] - times[a]))), early = b <= stop, A = (early ? U : field)[a], B = (early ? U : field)[b], now = (i: number) => A[i] + k * (B[i] - A[i]), more = open ? [] : once.map(({ i, edge }) => now(seats[i]) - T.mean[edge]);
    if (!open) once.forEach(({ v, w }, j) => { T.mean[v] += w * more[j]; T.hot[v] += w * more[j]; }); nodes.forEach((v, i) => { if (kind[i] === 2 && !open) return; if (own[i] || !early) T.mean[v] = T.hot[v] = now(i); else { T.mean[v] += now(i); T.hot[v] += now(i); } });
    if (t > T1) { const left = Math.exp((T1 - t) / slow); for (const v of cold) { T.mean[v] = T_AIR + left * (T.mean[v] - T_AIR); T.hot[v] = T_AIR + left * (T.hot[v] - T_AIR); } } return T;
  }, { spread: () => { goOn(); return { times, T: field, nodes, ...sum }; } });
}

// ---- the march from state to state ----
const BITE = 0.003; // the most plastic strain that one step may add
const top = (v: Float64Array) => { let m = 0; for (let i = 0; i < v.length; i++) if (v[i] > m) m = v[i]; return m; };
const mixed = (a: Act, b: Act, k: number): Act => { const f = (x: Float64Array, y: Float64Array) => { const o = new Float64Array(x.length); for (let i = 0; i < o.length; i++) o[i] = x[i] + k * (y[i] - x[i]); return o; }; return { F: f(a.F, b.F), mean: f(a.mean, b.mean), hot: f(a.hot, b.hot), pull: f(a.pull, b.pull) }; };
/** Is a step small enough? A metal insert of the nozzle, which its own heat squeezes, may give more than the case: it cannot stretch on by itself. `ends`: where the points of the case and the closure end. */
const ends = new WeakMap<Solid, number>(), NOZZLE_STOP = 0.3, eases = (s: Solid, a: Rest, b: Rest, bite: number) => { const n = ends.get(s) ?? Infinity; for (let i = 0; i < b.ep.length; i++) { const d = b.ep[i] - a.ep[i]; if (i < n ? d > bite || b.ep[i] > STOP : d > 5 * bite || b.ep[i] > NOZZLE_STOP) return false; } return true; };
/** From one load to the next in steps that are small enough. It gives back how far it got (1 is all the way) and the state there. It rests after each turn of the solution. */
function* march(s: Solid, from: Rest, a: Act, b: Act, bite = BITE): Generator<void, { q: Rest; k: number }> {
  let k = 0, h = 1, q = from; while (k < 1 - 1e-9) { const to = Math.min(1, k + h), r = yield* s.seek(q, to === 1 ? b : mixed(a, b, to)); if (r && eases(s, q, r, bite)) { q = r; k = to; h *= 1.6; } else { h = Math.min(h, to - k) / 2.5; if (h < 0.004) break; } } return { q, k };
}
const run = <T>(g: Generator<unknown, T>): T => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
/** The pull of the bolts when they are as warm as the flange: less than `cold`, what they were tightened with at 20 °C, by what they grow. That the flange grows too, and more where it is of aluminium, comes out of the solution. */
function warmBolts(m: SolidModel, cold: Float64Array, mean: Float64Array): Float64Array { const i = insides.get(m)!; if (!i.flange) return cold; const p = cold.slice(); let T = 0; for (const [v, w] of i.flange.at) T += w * mean[v]; p[i.bolt] -= i.flange.grow * (T - 20); return p; }
/** The motor put together at 20 °C, its bolts tightened, and then brought to its first temperature. The bolts are set so that they pull with their preload once the joint has settled. */
function* assembled(m: SolidModel, on: 'bench' | 'fire', T: { mean: Float64Array; hot: Float64Array }): Generator<void, { q: Rest; act: Act; /** What the bolts were tightened with. */ cold: Float64Array; k: number }> {
  const i = insides.get(m)!, s = i[on](), N = 2 * s.n, count = i.links.length + (on === 'fire' && !m.left ? i.tied.length : 0), cold = new Float64Array(s.n).fill(20), pull = (F: number) => { const p = new Float64Array(count); if (i.bolt >= 0) p[i.bolt] = F; return p; };
  if (i.bolt >= 0 && i.tight[on] === undefined) { const act: Act = { F: new Float64Array(N), mean: cold, hot: cold, pull: pull(i.F0) }, q = s.find(s.start(), act, true); i.tight[on] = q ? i.F0 / s.force(q, act, i.bolt) : 1; yield; }
  const none: Act = { F: new Float64Array(N), mean: cold, hot: cold, pull: pull(0) }, tight = { ...none, pull: pull(i.F0 * (i.tight[on] ?? 1)) }, first = i.bolt >= 0 ? (yield* march(s, s.start(), none, tight)).q : s.start(), act = { ...tight, mean: T.mean, hot: T.hot, pull: warmBolts(m, tight.pull, T.mean) }, w = yield* march(s, first, tight, act); return { q: w.q, act, cold: tight.pull, k: w.k };
}
function stateOf(m: SolidModel, on: 'bench' | 'fire', q: Rest, act: Act, about: Pick<SolidState, 'when' | 't' | 'p' | 'asked'>): SolidState {
  const i = insides.get(m)!, s = i[on](), A = s.atPoints(q), n = m.mesh.x.length, U = new Float64Array(2 * n), S = new Float64Array(4 * i.points).fill(NaN), ep = new Float64Array(i.points).fill(NaN), T = new Float64Array(i.points).fill(NaN), e = new Float64Array(2 * i.points).fill(NaN); S.set(A.S); e.set(A.e); ep.set(A.ep); for (let k = 0; k < i.point.length; k++) { const v = m.mesh.el[k]; if (v < s.n) T[i.point[k]] = act.hot[v]; }
  for (let k = 0; k < q.U.length; k++) U[k] = q.U[k] * m.size; if (s.n < n) { const a = 2 * i.stem[i.stem.length - 1]; for (let v = s.n; v < n; v++) U[2 * v] = U[a]; } // on the bench the nozzle rides along with its closure
  return { ...about, large: top(q.ep.subarray(0, 4 * m.cased)) > LARGE, bolt: i.bolt < 0 ? 0 : s.force(q, act, i.bolt) * i.perBolt, U, S, ep, T, e };
}

interface Path { dp: number; rests: Rest[]; act: Act; end: number } // the states of a rising pressure, dp apart, as far as anybody has asked, and the pressure at which the model stopped
const pressed = (m: SolidModel, base: Act, p: number): Act => { const { unit } = insides.get(m)!; return { ...base, F: unit.map((v) => v * p) }; };
function pathOf(m: SolidModel, tempC: number): Path {
  const i = insides.get(m)!; let w = i.paths.get(tempC); if (w) return w; const T = new Float64Array(m.c.fem.n).fill(tempC), a = run(assembled(m, 'bench', { mean: T, hot: T })), S = strengths({ ...m.d, jointEff: 1 }) /* the steps must not hang on an allowance: two cases of one metal take the same way */; w = { dp: Math.min(S.case, S.dome) / 24, rests: [a.q], act: a.act, end: Infinity }; if (i.paths.size > 3) i.paths.clear(); i.paths.set(tempC, w); return w;
}
/** The state at a pressure on the way up: from the last of the steps below it, so that the answer does not hang on what was asked before. */
function climb(m: SolidModel, w: Path, p: number): { q: Rest; p: number } {
  const s = insides.get(m)!.bench(), n = Math.floor(p / w.dp + 1e-9), go = (from: Rest, a: number, b: number) => run(march(s, from, pressed(m, w.act, a), pressed(m, w.act, b)));
  while (w.rests.length <= n && w.end === Infinity) { const a = (w.rests.length - 1) * w.dp, r = go(w.rests[w.rests.length - 1], a, a + w.dp); if (r.k < 1) w.end = a + r.k * w.dp; else w.rests.push(r.q); }
  const i = Math.min(n, w.rests.length - 1), a = i * w.dp, to = Math.min(p, w.end); if (to - a < 1e-9 * w.dp) return { q: w.rests[i], p: a }; const r = go(w.rests[i], a, to); return { q: r.q, p: a + r.k * (to - a) };
}
/** The bench: a cold pressure test, closed at the nozzle, with the pressure raised from nothing to p (MPa) once, the whole motor at tempC. The parts of the nozzle are not loaded: they have no values (NaN). Quick to ask again for another pressure of the same model. */
export function atPressure(m: SolidModel, p: number, tempC = 20): SolidState { const w = pathOf(m, tempC), r = climb(m, w, Math.max(0, p)); return stateOf(m, 'bench', r.q, pressed(m, w.act, r.p), { when: 'bench', t: NaN, p: r.p, asked: p }); }
/** The pressure let off again after the test: what stays, both the permanent strain and the stress that it leaves behind. */
export function afterPressure(m: SolidModel, p: number, tempC = 20): SolidState { const w = pathOf(m, tempC), r = climb(m, w, Math.max(0, p)), none = pressed(m, w.act, 0), q = run(march(insides.get(m)!.bench(), r.q, pressed(m, w.act, r.p), none)).q; return stateOf(m, 'bench', q, none, { when: 'bench', t: NaN, p: 0, asked: 0 }); }

/**
 * The lowest pressure at which something on the bench reaches the proportional limit of its metal, where it has a permanent strain of 0.01%, and on which side of the wall. It looks at the faces of the wall, where the stress is highest; the solver keeps the strain at points a little under them, so field(…, 'plastic') starts some 4% later. null if nothing does before the
 * model stops, or up to twice the burst pressure. What the tightening of the bolts has brought near to it does not count, nor do the elements of `skip`, 1 for each. It lies below the pressure of firstLimit() in shell.ts, where a place reaches its yield strength: that one stands for a permanent strain of 0.2%.
 */
export function firstYield(m: SolidModel, tempC = 20, skip?: ArrayLike<number>): { p: number; place: string; side: string } | null {
  const w = pathOf(m, tempC), i = insides.get(m)!, s = i.bench(), n = 8 * m.cased, stuff = m.region.slice(0, m.cased), limit = Array.from(stuff, (g) => { const u = i.stuff[g]; return u.flow ? u.flow.y0 * (u.matter as Matter).keep(tempC) : Infinity; });
  const used = (q: Rest) => { const S = s.atPoints(q).S, v = new Float64Array(n); for (let k = 0; k < n; k++) { const o = 4 * i.point[k]; v[k] = vonMises(S[o], S[o + 1], S[o + 2], S[o + 3]) / limit[k >> 3]; } return v; }, rest = used(w.rests[0]);
  const worst = (p: number) => { const r = climb(m, w, p), v = used(r.q); let at = 0; for (let k = 0; k < n; k++) if (!skip?.[k >> 3] && rest[k] < 0.5 && !(rest[at] < 0.5 && !skip?.[at >> 3] && v[at] >= v[k])) at = k; return { p: r.p, at, v: v[at] }; }; let lo = 0, hi = 0; for (let k = 1; k <= 48 && !hi; k++) { const q = worst(k * w.dp); if (q.v >= 1) hi = q.p; else if (q.p < k * w.dp - 1e-6) return null; else lo = q.p; } if (!hi) return null;
  for (let k = 0; k < 9; k++) { const p = (lo + hi) / 2; if (worst(p).v >= 1) hi = p; else lo = p; } const { at } = worst(hi); return { p: hi, place: placeAt(m, at), side: sideAt(m, at) };
}

export interface FiringOptions { heat?: Heat; count?: number; outside?: number; late?: number[]; /** Hears the temperature of the metal behind the throat, once the heat that spreads is worked out. */ behind?: (q: Behind) => void } // late: s from ignition, moments after the burn to solve instead of those that lateOf() picks, for a study. heat: that of heatOf(d, firing, nozzleStations(d), metalOf(d).heat), if the page has it already. count: moments with pressure, 36 by default. outside: MPa, the air outside, as in FiringConditions
/** One slice of the work: `done` of `of` moments are ready, and the newest is `state`. */
export interface Slice { done: number; of: number; state: SolidState | null }
/** The moments of a firing that are worth a state: close together where the pressure moves fast. */
export function momentsOf(f: Firing, count: number): number[] {
  const a = f.frames.filter((q, i, all) => !i || q.t > all[i - 1].t), sum = [0]; for (let i = 1; i < a.length; i++) sum.push(sum[i - 1] + Math.abs(a[i].pHead - a[i - 1].pHead) / f.peak + (1.5 * (a[i].t - a[i - 1].t)) / f.burnTime); const all = sum[sum.length - 1], n = Math.max(2, count), out: number[] = []; let j = 0; if (a.length < 2) return [a[0].t]; // it burst at the first moment
  const peak = a.reduce((m, q) => (q.pHead > m.pHead ? q : m)).t; for (let i = 0; i < n; i++) { const want = (all * i) / (n - 1); while (j < sum.length - 2 && sum[j + 1] < want) j++; out.push(a[j].t + ((want - sum[j]) / (sum[j + 1] - sum[j] || 1)) * (a[j + 1].t - a[j].t)); }
  let near = 1; for (let i = 1; i < n - 1; i++) if (Math.abs(out[i] - peak) < Math.abs(out[near] - peak)) near = i; if (peak > 0 && peak < out[n - 1]) out[near] = peak; return out.sort((x, y) => x - y); // the peak itself is always one of them
}
/**
 * The moments after the burn that are worth a state, s from ignition, apart from the one when the pressure is gone: when the case is hottest, when the closure is, by its mean (its stress goes on rising a little after its hottest place has begun to cool), and when the temperature changes most from place to place in the closure: the difference between a place and the mean within 15 mm of it, 20 mm and more from its two ends, which are free to grow
 * (of a 200 mm case), times the stiffness left ÷ the strength left there. A steel closure has that early. The heat comes to the closure minutes after the burn, and its worst moment is not that of the case. In a large motor that is long after the burn.
 */
function lateOf(m: SolidModel, h: Heat, T: Warmth, off: number): number[] {
  const q = T.spread?.(), last = q ? q.times[q.times.length - 1] : h.end + 290, bond = Math.max(off + 0.5, Math.min(h.bond[h.bond.at].when, last)); if (!q) return [bond];
  const { x, r, el } = m.mesh, set = (name: string) => [...new Set(el.filter((_, i) => m.regions[m.region[i >> 3]].name === name))].map((v) => q.nodes.indexOf(v)).filter((i) => i >= 0), shut = set('aft closure'), shell = [...new Set(el.filter((_, i) => m.regions[m.region[i >> 3]].part === 'case'))].map((v) => q.nodes.indexOf(v)).filter((i) => i >= 0), hottest = (ids: number[], u: Float64Array) => { let v = -Infinity; for (const i of ids) if (u[i] > v) v = u[i]; return v; }, at = q.nodes, s = solidMetal(m.d.closureMat ?? 'al', true), whole = bare(m.d), slow = !whole && slowly(m.d), ends_ = [Math.min(...shut.map((i) => x[at[i]])) + 20, Math.max(...shut.map((i) => x[at[i]])) - 20], round = !slow ? [] : shut.map((i) => (x[at[i]] < ends_[0] || x[at[i]] > ends_[1] ? [] : shut.filter((k) => Math.hypot(x[at[k]] - x[at[i]], r[at[k]] - r[at[i]]) < 15))), mean = (ids: number[], u: Float64Array) => { let v = 0; for (const i of ids) v += u[i] / ids.length; return v; };
  const best = [0, 1, 2].map(() => ({ t: bond, v: -Infinity })), look = (i: number, t: number, v: number) => { if (v > best[i].v) best[i] = { t, v }; }; q.times.forEach((t, n) => {
    if (t < off + 0.5) return; const u = q.T[n]; look(0, Math.min(t, last), mean(shut, u)); look(1, Math.min(t, last), hottest(shell, u)); if (whole) return look(2, Math.min(t, last), hottest(shut, u)); if (!slow) return; let steep = 0; shut.forEach((i, k) => { if (!round[k].length) return; let sum = 0; for (const j of round[k]) sum += u[j]; steep = Math.max(steep, (Math.abs(u[i] - sum / round[k].length) * s.soft(u[i])) / s.keep(u[i])); }); look(2, Math.min(t, last), steep);
  });
  // the early moment counts only where the heat crosses the metal slowly, as in steel and titanium: in aluminium the differences are too small to matter beside the later push of the hot parts inside
  // Behind a bare cone it is the moment at which the thin end of the closure is hottest
  const early = slow || whole ? [best[2].t] : [];
  const out: number[] = []; for (const t of [...(whole ? early : []), best[0].t, ...early, best[1].t]) if (out.every((v) => Math.abs(v - t) > 0.2 * (Math.max(v, t) - off))) out.push(t); // two that are close together are one: the closure comes first
  if (out.length === 1) { const rise = (n: number) => mean(shut, q.T[n]) - h.tempC, top = Math.max(...q.times.map((t, n) => (t <= out[0] ? rise(n) : 0))), n = q.times.findIndex((t, n) => t > off + 0.5 && rise(n) >= 0.7 * top); if (top > 190 && n >= 0 && q.times[n] < 0.8 * out[0]) out.push(q.times[n]); } // one moment alone can be too far from the end of the burn for the solver to reach in one step, where the closure gets hotter by much: also the one at which the closure has 70% of its rise
  return out.sort((a, b) => a - b);
}
/**
 * The states of a firing in order, each from the one before, because a permanent strain stays. A generator: call next() in a pause of the page, once for each slice of work. A slice is a small part of a moment. The return value is the whole list:
 * `before`, the moments of the burn, and, if the case held, `after` (when the pressure is gone, and when the case is at its hottest) and `cold`. A motor that burst has its last state at the burst and nothing after it. The same where the model stops.
 */
export function* alongFiring(m: SolidModel, f: Firing, o: FiringOptions = {}): Generator<Slice, SolidState[]> {
  const out: SolidState[] = [], count = o.count ?? 36, outside = o.outside ?? P_AMB, i = insides.get(m)!, off = f.burnTime + 0.02; yield { done: 0, of: 1 + count, state: null };
  const heat = o.heat ?? heatOf(m.d, f, nozzleStations(m.d), metalOf(m.d).heat); yield { done: 0, of: 1 + count, state: null }; const T = warmth(m, heat), s = i.fire(); let of = 1 + count + (f.burst ? 0 : 4); yield { done: 0, of, state: null };
  const begin = assembled(m, 'fire', T(0)); let b = begin.next(); while (!b.done) { yield { done: 0, of, state: null }; b = begin.next(); } const a = b.value; let act = a.act, q = a.q; out.push(stateOf(m, 'fire', q, act, { when: 'before', t: 0, p: 0, asked: 0 })); yield { done: 1, of, state: out[0] };
  const end = f.burnTime * (1 - 1e-9), plan: { t: number; when: SolidState['when']; p: number; next: () => Act }[] = momentsOf(f, count).map((t) => { const w = f.frames.length > 1 ? frameAt(f, Math.min(t, end)) : f.frames[0]; return { t, when: 'burn', p: Math.max(0, w.pHead - outside), next: () => ({ ...act, ...T(t), F: firingLoad(m, w, outside).F }) }; });
  const none = new Float64Array(act.F.length), air = new Float64Array(s.n).fill(T_AIR), after = () => { const later = o.late ?? lateOf(m, heat, T, off); for (const t of [off, ...later]) plan.push({ t, when: 'after', p: 0, next: () => { const w = T(t); return { ...act, ...w, F: none, pull: warmBolts(m, a.cold, w.mean) }; } }); plan.push({ t: (later.at(-1) ?? off) + 1, when: 'cold', p: 0, next: () => ({ ...act, mean: air, hot: air, F: none, pull: a.cold }) }); if (o.behind && T.spread && !m.left) o.behind(behindIn(m, T.spread())); of = 1 + plan.length; }; // worked out when the burn is done, so that the player has the burn first
  for (const g of plan) {
    const to = g.next(), go = march(s, q, act, to), was = out[out.length - 1].p; let r = go.next(); while (!r.done) { yield { done: out.length, of, state: null }; r = go.next(); } const { k } = r.value; q = r.value.q; act = k < 1 ? mixed(act, to, k) : to;
    const t0 = g.when === 'burn' && out.length === 1 ? 0 : out[out.length - 1].t; out.push(stateOf(m, 'fire', q, act, { when: g.when, t: t0 + k * (g.t - t0), p: was + k * (g.p - was), asked: g.p })); yield { done: out.length, of, state: out[out.length - 1] }; if (k < 1) break; if (!f.burst && plan.length === out.length - 1 && g.when === 'burn') { after(); yield { done: out.length, of, state: null }; }
  }
  return out;
}

// ---- what can be shown ----
/** One value for each node of each element (8 × elements), NaN where the quantity has no meaning: a permanent strain in what cannot yield, a share of the strength in char, or a stress in parts that the bench does not load. */
export function field(m: SolidModel, s: SolidState, q: Show): Float64Array {
  const { point, stuff } = insides.get(m)!, { el, x, r } = m.mesh, out = new Float64Array(el.length), S = s.S;
  for (let i = 0; i < out.length; i++) {
    const g = m.region[i >> 3], k = point[i], o = 4 * k, v = el[i], u = stuff[g], ep = s.ep[k];
    if (q === 'temp') out[i] = s.T[k]; else if (q === 'move') out[i] = Math.hypot(s.U[2 * v], s.U[2 * v + 1]); else if (q === 'plastic') out[i] = u.flow ? ep : NaN; else if (q === 'hoop') out[i] = S[o + 2]; else if (q === 'along') out[i] = S[o]; else if (q === 'principal') out[i] = principals(S, o)[0];
    else { // a metal cannot hold more than its flow stress: where the values carried to the surface pass it, that is an error of the carrying. In the nozzle and the closure that happens without a plastic strain too, where the stress is carried from cool points to a hot face: the closure of a 100 mm motor once read 156% of its yield there, and 102% on a finer mesh
      const vm = vonMises(S[o], S[o + 1], S[o + 2], S[o + 3]), flow = u.flow && (ep > 1e-6 || m.regions[g].part !== 'case') ? flowStress(u.flow, ep) * (u.matter as Matter).keep(s.T[k]) : Infinity; out[i] = q === 'vm' ? Math.min(vm, flow) : u.hold(S, o, s.T[k], x[v], r[v], s.e) * Math.min(1, flow / vm || 1);
    }
  }
  return out;
}

export interface Peak { value: number; at: number; region: string; place: string; side: string } // at: a node of an element, a place in field(). region: its name. place: closer, as in "tube, beside the dome". side: 'inside', 'outside' or ''
const placeAt = (m: SolidModel, i: number) => (m.mesh.group[i >> 3] < 5 ? placeOf(m.c, i) : insides.get(m)!.words.get(m.mesh.el[i]) ?? m.regions[m.region[i >> 3]].name), sideAt = (m: SolidModel, i: number) => insides.get(m)!.sides.get(m.mesh.el[i]) ?? (m.mesh.group[i >> 3] < 5 ? sideOf(m.c, i) : '');
/** The highest value, and where it is. `region`: only there (its name), or in the regions that a function picks. `skip`: elements that are passed over, 1 for each. null where the quantity has no meaning anywhere. */
export function peak(m: SolidModel, s: SolidState, q: Show, region?: string | ((r: Region) => boolean), skip?: ArrayLike<number>): Peak | null {
  const v = field(m, s, q), ok = m.regions.map((r) => (!region ? true : typeof region === 'string' ? r.name === region : region(r))); let at = -1; for (let i = 0; i < v.length; i++) if (ok[m.region[i >> 3]] && !skip?.[i >> 3] && v[i] === v[i] && (at < 0 || v[i] > v[at])) at = i;
  return at < 0 ? null : { value: v[at], at, region: m.regions[m.region[at >> 3]].name, place: placeAt(m, at), side: sideAt(m, at) };
}
/** A state between two others, a share k of the way from a to b, for a picture between two computed moments. */
export function between(a: SolidState, b: SolidState, k: number): SolidState {
  const mix = (x: number, y: number) => x + k * (y - x), all = (x: Float64Array, y: Float64Array) => { const o = new Float64Array(x.length); for (let i = 0; i < o.length; i++) o[i] = x[i] + k * (y[i] - x[i]); return o; }; return { ...(k < 0.5 ? a : b), t: mix(a.t, b.t), p: mix(a.p, b.p), asked: mix(a.asked, b.asked), bolt: mix(a.bolt, b.bolt), U: all(a.U, b.U), S: all(a.S, b.S), ep: all(a.ep, b.ep), T: all(a.T, b.T), e: all(a.e, b.e) };
}
