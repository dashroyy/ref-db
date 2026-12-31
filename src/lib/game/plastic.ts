// The motor as a solid body that can yield: stress and permanent (plastic) strain in the case, the closure and the nozzle, on the bench and through a firing.
// It only shows. No score, burst rule or code reads it: what a motor holds stays with strengths() in motor.ts.
//
// STAND-IN: the types below are the contract, and stay. The numbers behind them are still those of the elastic model of shell.ts, with a rough guess of the plastic strain.
import { caseOf, placeOf, sideOf, type CaseModel } from './shell.ts';
import { vonMises, type Mesh } from './fem.ts';
import { frameAt, metalOf, type Firing, type MotorDesign } from './motor.ts';
import { ELASTIC } from './stock.ts';
import type { Heat } from './heat.ts';

/** How a part is judged. `metal`: it yields, hardens and keeps a permanent strain. `brittle`: graphite and the like, elastic until it cracks. `fibre`: a wound wall or a layered phenolic, elastic, with another stiffness along its layers than across them. */
export type Kind = 'metal' | 'brittle' | 'fibre';
export interface Region { name: string; part: 'case' | 'closure' | 'nozzle'; kind: Kind; made: string } // name: in plain words, as in "case tube" or "throat insert". made: the name of its material
/**
 * What can be shown. `vm`: von Mises stress, MPa. `hoop`, `along`: the stress round the axis and along the wall, MPa, tension above 0. `principal`: the largest principal stress, MPa.
 * `use`: the share of its strength that a place uses, 1 is all of it: in a metal von Mises ÷ the yield strength at its temperature (above 1 it has yielded and hardened), in a brittle part the largest principal stress ÷ the strength in tension, or the
 * smallest ÷ that in compression, in a fibre part the share of the strength of its layers. `plastic`: permanent strain, as a share (0.01 is 1%). `temp`: °C. `move`: how far it has moved, mm.
 */
export type Show = 'vm' | 'hoop' | 'along' | 'principal' | 'use' | 'plastic' | 'temp' | 'move';

export interface SolidModel {
  d: MotorDesign; c: CaseModel; // the design, and the elastic model of the case whose mesh this one starts with
  size: number; // the mesh is that of a 200 mm case: its places × size are mm in the real motor (as in CaseModel)
  mesh: Mesh; // nodes, and 8 for each element, as in fem.ts. The first `cased` elements, and their nodes, are those of c.mesh in the same order. Behind them come the parts of the nozzle
  cased: number;
  regions: Region[]; region: Uint8Array; // region of each element: a number in `regions`
  left: string | null; // what is not in the model, in words, or null. Then the closure and the nozzle are missing (leftOut in shell.ts)
  assumed: string[]; // what the model takes for granted, a sentence each, for the page
}
/** A state of the whole motor. Treat it as opaque, but for these fields: field() and peak() read the rest. */
export interface SolidState {
  when: 'bench' | 'before' | 'burn' | 'after' | 'cold'; // before: at its soak temperature before ignition. burn: with pressure on it, the last of the tail included. after: the pressure is off, the parts still hot. cold: long after, all of it at 20 °C again
  t: number; // s from ignition. On the bench NaN. `cold` has the time of `after` plus 1 s, so that the list stays in order: it is not a real time
  p: number; // MPa above the air outside, at the front of the charge
  asked: number; // MPa that was asked for. Above `p` where the model stopped before it: the case is about to give way, or the strain passed STOP
  large: boolean; // the plastic strain is above LARGE somewhere: the model reads low from there on, because it does not follow the change of shape
  bolt: number; // N in each bolt, 0 where the model has none
  U: Float64Array; // mm in the real size, x and r of each node
  S: Float64Array; ep: Float64Array; T: Float64Array; // stress (4 numbers), permanent strain and temperature at each point of `point` in the model's elements
}
/** Above this plastic strain the change of shape counts (a tube that is 2% wider has a wall that is 2% thinner, so its stress is 4% higher), and the model says so. And where it stops. */
export const LARGE = 0.02, STOP = 0.05;

const made = new WeakMap<MotorDesign, SolidModel | null>();
/** The model of a design, made once for each design. `built`: the wall and the strength of one real motor against the drawing (1 is as drawn), as Built in motor.ts. null if it cannot be meshed. */
export function solidModel(d: MotorDesign, built?: { wall: number; strength: number }): SolidModel | null {
  if (!built) { const m = made.get(d); if (m !== undefined) return m; } const m = make(built ? { ...d, wall: d.wall * built.wall, uts: d.uts * built.strength } : d); if (!built) made.set(d, m); return m;
}
function make(d: MotorDesign): SolidModel | null {
  const c = caseOf(d); if (!c) return null; const kind: Kind = c.wound ? 'fibre' : 'metal', made = metalOf(d).name;
  return { d, c, size: c.size, mesh: c.mesh, cased: c.mesh.mat.length, regions: ['front boss', 'front dome', 'case tube', 'end ring', 'aft closure'].map((name, i): Region => ({ name, part: i === 4 ? 'closure' : 'case', kind: i === 4 || i === 0 ? 'metal' : kind, made })), region: Uint8Array.from(c.mesh.group), left: c.left, assumed: [] };
}

function elastic(m: SolidModel, p: number, tempC: number, when: SolidState['when'], t: number): SolidState {
  const s = m.c.at(p), n = s.S.length / 8, S = new Float64Array(4 * n), ep = new Float64Array(n), q = ELASTIC[m.d.caseMat ?? 'd6ac'] ?? ELASTIC.d6ac;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) S[4 * i + k] = s.S[8 * i + k]; const v = vonMises(S[4 * i], S[4 * i + 1], S[4 * i + 2], S[4 * i + 3]); ep[i] = Math.max(0, v / q.fy - 1) * (q.fy / q.E); }
  return { when, t, p, asked: p, large: false, bolt: s.bolt, U: s.U, S, ep, T: new Float64Array(n).fill(tempC) };
}
/** The bench: a cold pressure test, closed at the nozzle, with the pressure raised from nothing to p (MPa) once, the whole motor at tempC. The parts of the nozzle are not loaded: they have no values (NaN). Quick to ask again for another pressure of the same model. */
export const atPressure = (m: SolidModel, p: number, tempC = 20): SolidState => elastic(m, p, tempC, 'bench', NaN);

/** The lowest pressure at which something yields on the bench, where, and on which side of the wall. null if nothing does before the model stops, as in a wound case. */
export function firstYield(m: SolidModel, tempC = 20): { p: number; place: string; side: string } | null {
  let lo = 0, hi = 1; const y = (p: number) => peak(m, atPressure(m, p, tempC), 'use')!; while (y(hi).value < 1 && hi < 400) { lo = hi; hi *= 1.5; } for (let i = 0; i < 12; i++) { const a = (lo + hi) / 2; if (y(a).value < 1) lo = a; else hi = a; } const q = y(hi); return { p: hi, place: q.place, side: q.side };
}

export interface FiringOptions { heat?: Heat; count?: number } // heat: that of heatOf(d, firing, nozzleStations(d), metalOf(d).heat), if the page has it already. count: moments with pressure, 36 by default
/** One slice of the work: `done` of `of` moments are ready, and the newest is `state`. */
export interface Slice { done: number; of: number; state: SolidState | null }
/**
 * The states of a firing in order, each from the one before, because a permanent strain stays. A generator: call next() in a pause of the page, once for each slice of work. A slice is a small part of a moment. The return value is the whole list:
 * `before`, the moments of the burn, and, if the case held, `after` and `cold`. A motor that burst has its last state at the burst and nothing after it.
 */
export function* alongFiring(m: SolidModel, f: Firing, o: FiringOptions = {}): Generator<Slice, SolidState[]> {
  const n = o.count ?? 36, out: SolidState[] = [], of = n + (f.burst ? 1 : 3), add = (s: SolidState): Slice => { out.push(s); return { done: out.length, of, state: s }; };
  yield add(elastic(m, 0, f.tempC, 'before', 0)); for (let i = 1; i <= n; i++) { const t = (f.burnTime * i) / n; yield add(elastic(m, Math.max(0, frameAt(f, Math.min(t, f.burnTime * (1 - 1e-9))).pHead - 0.1013), f.tempC, 'burn', t)); }
  if (!f.burst) { yield add(elastic(m, 0, f.tempC, 'after', f.burnTime + 1)); yield add(elastic(m, 0, 20, 'cold', f.burnTime + 2)); } return out;
}

/** The place of a node of an element in the arrays of a state. Nodes on the border of two materials have two. */
const pointOf = (m: SolidModel, i: number) => m.c.fem.point[i];
/** One value for each node of each element (8 × elements), NaN where the quantity has no meaning: a permanent strain in what cannot yield, or a stress in parts that the bench does not load. */
export function field(m: SolidModel, s: SolidState, q: Show): Float64Array {
  const out = new Float64Array(m.mesh.el.length), vals = q === 'use' ? m.c.values(m.c.at(s.p), 'use') : null;
  for (let i = 0; i < out.length; i++) {
    const k = pointOf(m, i), v = m.mesh.el[i], [a, b, c, g] = [S(s, k, 0), S(s, k, 1), S(s, k, 2), S(s, k, 3)];
    out[i] = q === 'plastic' ? (m.regions[m.region[i >> 3]].kind === 'metal' ? s.ep[k] : NaN) : q === 'temp' ? s.T[k] : q === 'move' ? Math.hypot(s.U[2 * v], s.U[2 * v + 1]) : q === 'hoop' ? c : q === 'along' ? a : q === 'principal' ? Math.max(c, (a + b) / 2 + Math.hypot((a - b) / 2, g)) : q === 'vm' ? vonMises(a, b, c, g) : vals![i];
  }
  return out;
}
const S = (s: SolidState, k: number, j: number) => s.S[4 * k + j];

export interface Peak { value: number; at: number; region: string; place: string; side: string } // at: a node of an element, a place in field(). region: its name. place: closer, as in "tube, beside the dome". side: 'inside', 'outside' or ''
/** The highest value, and where it is. `region`: only there (its name), or in one part of the motor. null where the quantity has no meaning anywhere. */
export function peak(m: SolidModel, s: SolidState, q: Show, region?: string | ((r: Region) => boolean)): Peak | null {
  const v = field(m, s, q), ok = m.regions.map((r) => (!region ? true : typeof region === 'string' ? r.name === region : region(r))); let at = -1; for (let i = 0; i < v.length; i++) if (ok[m.region[i >> 3]] && v[i] === v[i] && (at < 0 || v[i] > v[at])) at = i;
  return at < 0 ? null : { value: v[at], at, region: m.regions[m.region[at >> 3]].name, place: placeOf(m.c, at), side: sideOf(m.c, at) };
}
/** A state between two others, a share k of the way from a to b, for a picture between two computed moments. */
export function between(a: SolidState, b: SolidState, k: number): SolidState {
  const mix = (x: number, y: number) => x + k * (y - x), all = (x: Float64Array, y: Float64Array) => x.map((v, i) => mix(v, y[i])); return { ...(k < 0.5 ? a : b), t: mix(a.t, b.t), p: mix(a.p, b.p), asked: mix(a.asked, b.asked), bolt: mix(a.bolt, b.bolt), U: all(a.U, b.U), S: all(a.S, b.S), ep: all(a.ep, b.ep), T: all(a.T, b.T) };
}
