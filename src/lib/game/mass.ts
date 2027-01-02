// What the motor weighs: every solid of outline.ts turned about the axis, times its density. The picture draws the same
// outlines, so the motor weighs what it shows. Left out: the igniter, wires, paint, the washers and the adhesive.
import { boltsOf, frontPinsAt, oringsOf, pinsAt, sizeOf, solidsOf, volumeOfPiece, type PartKey, type Stuff } from './outline.ts';
import { closureOf, coneOf, insertOf, insulOf, type MotorDesign } from './motor.ts';
import { INSERTS } from './stock.ts';
import { barsVolume, holdersOf } from './grid.ts';
import { HOLD } from './mount.ts';

const RUBBER = 1850, STEEL = 7850; // kg/m³: an O-ring of about any rubber (it weighs grams), and bolts and pins
/** Density of a solid, kg/m³. */
export const densityOf = (d: MotorDesign, s: Stuff) => ({ case: d.caseRho, closure: closureOf(d).heat.rho, insulation: insulOf(d).heat.rho, wrap: coneOf(d).heat.rho, insert: insertOf(d).heat.rho, backing: INSERTS.graphite.heat.rho, cone: coneOf(d).heat.rho, grid: STEEL, sleeve: HOLD.rho.sleeve, filler: HOLD.rho.filler, lock: STEEL })[s];

export interface Mass { parts: Record<Exclude<PartKey, 'grid' | 'lid' | 'lock'>, number> & { grid?: number; lid?: number; lock?: number }; dry: number; total: number } // kg. grid: only where something holds the charge: a grid, a sleeve with its rings, or a filler. lid and lock: only for a front that is no dome, and a flat end weighs with the case
/** The mass of every part, of the motor without its charge, and of the loaded motor. The charge comes from its burn-back, as `propMass` of the firing. */
export function massOf(d: MotorDesign, chargeKg: number): Mass {
  const parts: Mass['parts'] = { case: 0, insulation: 0, charge: 0, plug: 0, closure: 0, throat: 0, cone: 0, seal: 0, bolts: 0 }, k = sizeOf(d) ** 3 * 1e-9;
  for (const h of holdersOf(d)) parts.grid = (parts.grid ?? 0) + barsVolume(h) * k * STEEL; // its rings are among the solids
  for (const s of solidsOf(d)) parts[s.part] = (parts[s.part] ?? 0) + volumeOfPiece(s) * k * densityOf(d, s.stuff);
  for (const b of boltsOf(d)) parts[b.part] = (parts[b.part] ?? 0) + b.n * STEEL * (Math.PI / 4) * b.dia ** 2 * (b.length + 2.4 * b.dia) * k; // shank and head, about
  const p = pinsAt(d); if (p) parts.bolts += p.n * STEEL * (Math.PI / 4) * p.dia ** 2 * (p.to - p.from) * k;
  const f = frontPinsAt(d); if (f) parts.lock = (parts.lock ?? 0) + f.n * STEEL * (Math.PI / 4) * f.dia ** 2 * (f.to - f.from) * k;
  for (const o of oringsOf(d)) parts.seal += 2 * Math.PI ** 2 * o.r * o.section ** 2 * k * RUBBER;
  const dry = Object.values(parts).reduce((a, b) => a + b, 0); parts.charge = chargeKg; return { parts, dry, total: dry + chargeKg };
}
