// The place that a motor is fired in, by its size. From 100 to 400 mm it is the one that everything was drawn for: a painted bed on a concrete plinth, the head on a load cell 0.42 m in front of a
// thrust block, and a shelter over the head end. A smaller motor gets the same stand made smaller, on a steel bench. A larger one gets it made larger and higher, a thrust block to match, and a shelter
// that has been rolled back: its head end stands further back, so that its nozzle is about where the others have theirs, and the jet has the whole range before it. Doors, trees and people keep their size.
// Lengths in m, x along the axis of the motor and down the range. All of it is a drawing: nothing here is worked out from the thrust.

/** Where the head of the motor stands when nothing is moved back: that of the sample motor, whose middle is at 0. */
export const HOME = -0.576;
/** The shelter: its ends along the axis, half its width, and the height of the roof at the back and at the mouth. */
export interface Roof { x0: number; x1: number; z: number; low: number; high: number }
export const ROOF: Roof = { x0: -7.9, x1: 0.32, z: 3.55, low: 2.72, high: 3.2 };
/** `s`: the stand against that of the usual motors. `axis`: the height of the motor. `head`: x of its head end. `face`: x of the thrust block towards the motor. `bench`: it stands on a bench. `mid` and `half`: the middle of the motor and half its length, for the lamps and the shadows. */
export interface Site { s: number; axis: number; head: number; face: number; bench: boolean; block: { long: number; high: number; wide: number }; roof: Roof; mid: number; half: number }

const SMALL = 100, LARGE = 400, NOZZLE = 3; // mm, mm, and where the nozzle of a long motor ends at the furthest
/** The stand against that of the usual motors, by the diameter of the case, mm. */
export const standScale = (D: number) => (D < SMALL ? D / SMALL : Math.max(1, D / LARGE));
/** How near a camera may stand, against the usual motors: closer to a small one. */
export const nearer = (D: number) => Math.min(1, D / SMALL) ** 0.75;
/** `D`: the diameter of the case, mm. `long`: the whole motor with its load pin, m. */
export function siteFor(D: number, long: number): Site {
  const s = standScale(D), t = Math.max(0, Math.min(1, (D - LARGE) / (1000 - LARGE))), back = Math.max(0, long + HOME - NOZZLE) * Math.min(1, Math.max(0, D - LARGE) / 100), head = HOME - back, bench = D < SMALL, axis = 1.25 + 0.75 * t;
  const block = { long: 1.7 + 1.9 * t, high: 2.1 + 1.25 * t, wide: 1.9 + 1.9 * t }, x1 = ROOF.x1 - back + 1.2 * t, roof = !t ? ROOF : { x0: x1 - (ROOF.x1 - ROOF.x0) - 2.6 * t, x1, z: ROOF.z + 1.35 * t, low: ROOF.low + 1.45 * t, high: ROOF.high + 1.75 * t };
  return { s, axis, head, face: head - (bench ? 1.2 : 0.42 * s), bench, block, roof, mid: head + long / 2, half: long / 2 };
}
/** Two motors that need the same place. */
export const sameSite = (a: Site, b: Site) => a.s === b.s && a.axis === b.axis && a.head === b.head;

/** The figure of a person stands beside a motor by itself where the size would not be seen otherwise. `long`: the whole motor, m. */
export const wantsFigure = (D: number, long: number) => D >= 500 || long >= 3;
/** The squares of the grid under the motor, mm, with a clearer line every fifth one. `fit`: how many times its real size the motor is drawn. */
export const gridFor = (fit: number) => (fit > 6 ? 10 : fit > 3 ? 20 : fit > 0.3 ? 100 : fit > 0.15 ? 200 : 1000);
