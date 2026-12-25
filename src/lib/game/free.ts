// Propellant that stands free in the gas: a rod in the middle of a tube, or loose tubes side by side. Where each body stands, how much of it is left after a web, and what a flat cut through the axis shows.
// Every picture starts from here, so they all show the same charge. No DOM and no three.js.
// Units: mm in the size of the design. Angles go from the top of the motor (+y) toward +z, as in the pictures; the first stick of a ring stands at the top.
import { isFree, sticksAt } from '../grain.ts';
import { grainOd, segmentsOf, type MotorDesign } from './motor.ts';

/** Is a part of the charge, or all of it, free in the gas? Then a grid holds it (grid.ts). */
export const isLoose = (d: MotorDesign) => isFree(d.port);
/** One body: where its axis stands, and its radii before the burn. `solid`: a rod, without a bore. */
export interface Body { y: number; z: number; r: number; b: number; solid: boolean }
export function bodiesOf(d: MotorDesign): Body[] {
  const p = d.port; if (p.kind === 'rod') return [{ y: 0, z: 0, r: p.rodD / 2, b: 0, solid: true }];
  return p.kind === 'sticks' ? sticksAt(p, grainOd(d) / 2).map(([y, z]) => ({ y, z, r: p.stickD / 2, b: p.stickBore / 2, solid: false })) : [];
}
/** What is left of a body after a web y: its radii inside and outside, or null when it is gone. */
export function leftOf(q: Body, y: number): [inside: number, outside: number] | null { const o = q.r - y, b = q.solid ? 0 : q.b + y; return o - b > 1e-6 * q.r ? [b, o] : null; }
/** From where to where the free bodies reach, mm from the middle of the charge. A burning end makes them shorter, and the gas pushes what is left back onto the grid. null when nothing is left of the length. */
export function reachOf(d: MotorDesign, y: number): [from: number, to: number] | null { const L = d.grainLength / 2, a = -L + segmentsOf(d).ends * y; return L - a > 1e-6 * L ? [a, L] : null; }
/** The burning surfaces across the charge after a web y, as circles: y, z and radius, mm. The first one bounds the gas outside; with the even-odd rule all of them together fill the gas. */
export function circlesOf(d: MotorDesign, y = 0): [y: number, z: number, r: number][] {
  const R = grainOd(d) / 2, p = d.port, out: [number, number, number][] = [[0, 0, p.kind === 'rod' ? Math.min(R, p.boreD / 2 + y) : R]]; for (const q of bodiesOf(d)) { const l = leftOf(q, y); if (l) { out.push([q.y, q.z, l[1]]); if (l[0]) out.push([q.y, q.z, l[0]]); } } return out;
}
/** The web that burns before the last of the charge is gone, mm: the sticks burn from two sides, and in a rod motor it is the thicker one of the tube and the rod. */
export const lastWebOf = (d: MotorDesign) => { const p = d.port; return p.kind === 'rod' ? Math.max(grainOd(d) / 2 - p.boreD / 2, p.rodD / 2) : p.kind === 'sticks' ? (p.stickD - p.stickBore) / 4 : 0; };
/** The thickest rod that leaves the gas twice the area of the throat beside it, as the review asks, mm. A random motor takes no thicker one. */
export const rodRoom = (d: MotorDesign) => (d.port.kind === 'rod' ? Math.sqrt(Math.max(0, d.port.boreD ** 2 - 2 * d.throatD ** 2)) : 0);
/** A circle about a point, on the half plane from the axis at the angle `th`: from which radius to which it is cut, and the hole in it. A ring that the plane only passes gives nothing. */
export function chord(q: { y: number; z: number }, inside: number, outside: number, th: number): [number, number][] {
  const c = Math.cos(th), s = Math.sin(th), at = q.y * c + q.z * s, off = Math.abs(q.z * c - q.y * s); if (off >= outside * (1 - 1e-9)) return []; const h = Math.sqrt(outside * outside - off * off), g = off < inside ? Math.sqrt(inside * inside - off * off) : 0;
  return (g ? [[at - h, at - g], [at + g, at + h]] : [[at - h, at + h]]).filter(([, v]) => v > 1e-9).map(([u, v]): [number, number] => [Math.max(0, u), v]);
}
/** What lies between a list of such stretches, from the axis up to R. */
export function gapsIn(list: [number, number][], R: number): [number, number][] { const out: [number, number][] = []; let at = 0; for (const [a, b] of [...list].sort((p, q) => p[0] - q[0])) { if (a > at + 1e-6) out.push([at, Math.min(a, R)]); at = Math.max(at, b); } if (at < R - 1e-6) out.push([at, R]); return out; }
/** A rectangle on such a half plane: along the axis from the middle of the charge, and from the axis outward, mm. `free`: it stands free, and is not the tube round a rod. */
export interface Patch { x0: number; x1: number; r0: number; r1: number; free?: boolean }
/** The propellant on the half plane at the angle `th` after a web y. */
export function cutOf(d: MotorDesign, y: number, th: number): Patch[] {
  const L = d.grainLength / 2, R = grainOd(d) / 2, x = reachOf(d, y), out: Patch[] = []; if (x) for (const q of bodiesOf(d)) { const l = leftOf(q, y); if (l) for (const [r0, r1] of chord(q, l[0], l[1], th)) out.push({ x0: x[0], x1: x[1], r0, r1, free: true }); }
  if (d.port.kind === 'rod') { const { ends } = segmentsOf(d), b = d.port.boreD / 2 + y, x0 = -L + (ends === 2 ? y : 0), x1 = L - (ends ? y : 0); if (b < R && x1 > x0) out.push({ x0, x1, r0: b, r1: R }); } return out.sort((a, b) => a.r0 - b.r0);
}
/** The gas round it, from the front of the charge to its end, up to the insulation. */
export function gasOf(d: MotorDesign, y: number, th: number): Patch[] {
  const L = d.grainLength / 2, R = grainOd(d) / 2, solid = cutOf(d, y, th), at = [...new Set([-L, L, ...solid.flatMap((p) => [p.x0, p.x1])])].sort((a, b) => a - b);
  return at.slice(1).flatMap((x1, i) => { const x0 = at[i], m = (x0 + x1) / 2; return x1 - x0 < 1e-6 ? [] : gapsIn(solid.filter((p) => p.x0 < m && p.x1 > m).map((p): [number, number] => [p.r0, p.r1]), R).map(([r0, r1]): Patch => ({ x0, x1, r0, r1 })); });
}
