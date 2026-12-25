// Propellant that stands free in the gas: a rod in the middle of a tube, or loose tubes side by side. Where each body stands, how much of it is left after a web, and what a flat cut through the axis shows.
// Every picture starts from here, so they all show the same charge. No DOM and no three.js.
// Units: mm in the size of the design. Angles go from the top of the motor (+y) toward +z, as in the pictures; the first stick of a ring stands at the top.
import { freeAt, isFree, sticksAt } from '../grain.ts';
import { grainOd, segmentsOf, type MotorDesign } from './motor.ts';

/** Is a part of the charge, or all of it, free in the gas? Then a grid holds it (grid.ts). */
export const isLoose = (d: MotorDesign) => isFree(d.port);
/** One body: where its axis stands, and its radii as cast. `solid`: a rod, without a bore. */
export interface Body { y: number; z: number; r: number; b: number; solid: boolean }
export function bodiesOf(d: MotorDesign): Body[] {
  const p = d.port; if (p.kind === 'rod') return [{ y: 0, z: 0, r: p.rodD / 2, b: 0, solid: true }];
  return p.kind === 'sticks' ? sticksAt(p, grainOd(d) / 2).map(([y, z]) => ({ y, z, r: p.stickD / 2, b: p.stickBore / 2, solid: false })) : [];
}
/** What is left of a body after a web y: its radii inside and outside, or null when it is gone. */
export function leftOf(q: Body, y: number): [inside: number, outside: number] | null { const o = q.r - y, b = q.solid ? 0 : q.b + y; return o - b > 1e-6 * q.r ? [b, o] : null; }
/** From where to where the free bodies reach, mm from the middle of the charge. A burning end makes them shorter, and the gas pushes what is left back onto the grid. null when nothing is left of the length. */
export function reachOf(d: MotorDesign, y: number): [from: number, to: number] | null { const L = d.grainLength / 2, a = -L + segmentsOf(d).ends * y; return L - a > 1e-6 * L ? [a, L] : null; }
/** The propellant on the half plane from the axis at the angle `th`, after a web y: from which radius to which, from the axis outward. With a rod the tube round it comes last. */
export function slicesAt(d: MotorDesign, y: number, th: number): [number, number][] {
  const R = grainOd(d) / 2, c = Math.cos(th), s = Math.sin(th), out: [number, number][] = []; for (const q of bodiesOf(d)) {
    const l = leftOf(q, y); if (!l) continue; const [b, o] = l, at = q.y * c + q.z * s, off = Math.abs(q.z * c - q.y * s); if (off >= o - 1e-9) continue; const h = Math.sqrt(o * o - off * off), g = off < b ? Math.sqrt(b * b - off * off) : 0;
    for (const [u, v] of g ? [[at - h, at - g], [at + g, at + h]] : [[at - h, at + h]]) if (v > 1e-9) out.push([Math.max(0, u), v]);
  } if (d.port.kind === 'rod') { const b = d.port.boreD / 2 + y; if (b < R) out.push([b, R]); } return out.sort((a, b) => a[0] - b[0]);
}
/** The gas between them, up to the insulation. */
export function gapsAt(d: MotorDesign, y: number, th: number): [number, number][] { const R = grainOd(d) / 2, out: [number, number][] = []; let at = 0; for (const [a, b] of slicesAt(d, y, th)) { if (a > at + 1e-6) out.push([at, a]); at = Math.max(at, b); } if (at < R - 1e-6) out.push([at, R]); return out; }
/** The web of the thickest free body, mm, and the share of it that is left. */
export const webFree = (d: MotorDesign) => freeAt(d.port, 0).web;
