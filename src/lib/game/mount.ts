// How the charge is held in the case. Usually it is bonded to the insulation all along. A loose one comes in a sleeve of its own and slides in, with a gap round it, between two rings.
// A potted one is made apart too, and then a soft filler closes the ring round it. The three ways and what they do to a motor are those of the page motor/charge-design; the numbers here are game values,
// for comparing choices: how hard a real charge is pressed or pulled in any of them is not calculated.
// Units: mm in the size of the design. No DOM and no three.js.
import type { MotorDesign } from './motor.ts';

/** `sleeve`: its thickness, and `gap`: the room round it, on the radius. `fill`: the thickness of the filler. */
export type Mount = { kind: 'loose'; sleeve: number; gap: number } | { kind: 'potted'; fill: number };
/** The sizes that a player starts with, for a case of 200 mm. */
export const MOUNTS: { loose: Extract<Mount, { kind: 'loose' }>; potted: Extract<Mount, { kind: 'potted' }> } = { loose: { kind: 'loose', sleeve: 1.5, gap: 1 }, potted: { kind: 'potted', fill: 3 } };
export const isLooseIn = (d: MotorDesign) => d.mount?.kind === 'loose', isPotted = (d: MotorDesign) => d.mount?.kind === 'potted';
export const scaledMount = (m: Mount, k: number): Mount => (m.kind === 'loose' ? { kind: 'loose', sleeve: m.sleeve * k, gap: m.gap * k } : { kind: 'potted', fill: m.fill * k });

/**
 * GAME, all of it. `still`: the gas that stands in the gap of a loose charge warms the wall with this share of what flowing gas would, from ignition until the flame gets there. `cover`: a filler does the work of this share of its
 * thickness of insulation. `rho`: kg/m³, of the sleeve and of the filler. `gives`: mm of filler, of a 200 mm case, that halve the chance of a crack from the cold. `seen`: a charge that lies on a table is X-rayed from all sides, so
 * flaws of half the size are found. `bad`: how the share of charges with a bad place in the bond rises with a sleeve or filler that is thinner than the usual one.
 */
export const HOLD = { still: 0.01, cover: 0.5, rho: { sleeve: 1800, filler: 1150 }, gives: 2, seen: 0.5, bad: 1.5 };
/** The share of the usual chance of a crack from the cold that is left: none for a loose charge, which can shrink away from its case, and less the thicker the filler is. */
export const easedOf = (d: MotorDesign) => (!d.mount ? 1 : d.mount.kind === 'loose' ? 0 : 1 / (1 + d.mount.fill / (d.caseOd / 200) / HOLD.gives));
/** How often the bond is bad somewhere, against a charge that is bonded into its case: a thin sleeve or a thin filler has more such places. */
export const badOf = (d: MotorDesign) => { const m = d.mount, k = d.caseOd / 200; return !m ? 1 : ((k * (m.kind === 'loose' ? MOUNTS.loose.sleeve : MOUNTS.potted.fill)) / (m.kind === 'loose' ? m.sleeve : m.fill)) ** HOLD.bad; };
/** The work on a sleeve ÷ that on one with the usual gap: the narrower the gap, the closer the sleeve and the insulation have to be made. */
export const closeFit = (d: MotorDesign) => (d.mount?.kind === 'loose' ? 0.6 + (0.4 * MOUNTS.loose.gap * (d.caseOd / 200)) / d.mount.gap : 1);
/** Insulation that the filler stands for, mm. */
export const coverOf = (d: MotorDesign) => (d.mount?.kind === 'potted' ? HOLD.cover * d.mount.fill : 0);
/** The share of the heat of flowing gas that the wall gets before the flame is there. */
export const stillOf = (d: MotorDesign) => (isLooseIn(d) ? HOLD.still : 0);
/** The room round a loose charge that is filled with gas, mm³. */
export const gapVolume = (d: MotorDesign, lining: number) => (d.mount?.kind === 'loose' ? Math.PI * (lining - d.mount.gap) * d.mount.gap * d.grainLength : 0);
/** What the sleeve or the filler takes of the space inside the insulation, mm³. `lining`: the inside diameter of the insulation. */
export const stuffVolume = (d: MotorDesign, lining: number) => { const m = d.mount; if (!m) return 0; const R = lining / 2 - (m.kind === 'loose' ? m.gap : 0), t = m.kind === 'loose' ? m.sleeve : m.fill; return Math.PI * (2 * R - t) * t * d.grainLength; };
