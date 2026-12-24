// A closure held by radial pins: one row, through a ring on the case and a skirt of the closure. The formulas are those of /motor/closures/ (radialPins).
// The ring is as thick as the case needs under the pins. Too few pins, or too thin ones, fail in the pins or in the skirt, and no ring helps against that.
import { radialPins } from '../closures.ts';

export interface Metal { uts: number; yield: number } // MPa
/** `Ri`: bore of the case. `wall`: metal of the case under the ring. `skirt`: thickness of the closure there. All mm. */
export interface PinJoint { Ri: number; wall: number; skirt: number; n: number; size: number; case: Metal; closure: Metal }
export const PIN: Metal = { uts: 1220, yield: 1098 }; // MPa, as a bolt of class 12.9
/** From the row of pins to the edge of the case and of the skirt, in pin diameters, and the least distance between two pins. */
export const EDGE = 2, PITCH = 2.5;
const checks = (j: PinJoint, rise: number) => radialPins({ ds: 2 * j.Ri, D: 2 * j.Ri, t: j.wall + rise, caseMat: j.case, closureMat: j.closure, n: j.n, d: j.size, e: EDGE * j.size, t2: j.skirt, e2: EDGE * j.size, pinMat: PIN }).checks;
const least = (q: ReturnType<typeof checks>) => Math.min(...q.map((c) => c.allow.u / c.s));
/** The pressure, MPa, at which the joint fails, with a ring that stands out `rise` mm; and what goes first. */
export function pinHolds(j: PinJoint, rise: number) { const q = checks(j, rise), p = least(q); return { p, first: q.find((c) => c.allow.u / c.s === p)!.key }; }
/** The ring with which the case under the pins holds `want` MPa, mm: at least `lo`, at most `hi`. */
export function pinRing(j: PinJoint, want: number, lo: number, hi: number): number {
  const ok = (rise: number) => least(checks(j, rise).filter((c) => c.part === 'case')) >= want; if (ok(lo)) return lo; if (!ok(hi)) return hi; let a = lo, b = hi; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } return b;
}
/** The most pins of a size that fit round the case. */
export const pinRoom = (Ri: number, size: number) => Math.floor((2 * Math.PI * Ri) / (PITCH * size));
