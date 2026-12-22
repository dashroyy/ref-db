// Charge architecture: a charge bonded to its case, a charge potted into it, and a free-standing (cartridge) charge.
// What fits in the same case, how the gaps move with temperature, what holds the charge, the pressure across a
// free-standing charge while its gap fills, and what the choice does to the vehicle. Closed-form screening for the page
// /motor/charge-design/. Units: mm, MPa, N, kg, s, °C, unless a name says other units.
import { constantPort } from './erosive.ts';

export type Architecture = 'bonded' | 'potted' | 'cartridge';

// ---------------------------------------------------------------------------
// What fits in the case
// ---------------------------------------------------------------------------
export interface Envelope {
  D: number; L: number; // inside diameter and inside length of the bare case
  port: number; // port diameter of the charge
  insulation: number; // case insulation and liner, per side
  layer: number; // potting layer (potted), or radial gas gap (cartridge), per side; 0 for a bonded charge
  sleeve: number; // inhibitor or sleeve on the outside of the charge, per side
  endSpace: number; // length used by supports, springs and end clearance
  rho: number; // density of the propellant, kg/m³
}
/** Outside diameter and mass of the propellant, and the volumetric loading of the bare case. */
export function loading(e: Envelope) {
  const od = e.D - 2 * (e.insulation + e.layer + e.sleeve), len = e.L - e.endSpace;
  const area = (Math.PI / 4) * (od * od - e.port * e.port), vCase = (Math.PI / 4) * e.D * e.D * e.L;
  const vol = Math.max(0, area * len);
  return { od, len, area, web: (od - e.port) / 2, mass: vol * 1e-9 * e.rho, loading: vol / vCase };
}

// ---------------------------------------------------------------------------
// The gaps and the spring against temperature
// ---------------------------------------------------------------------------
export interface Growth { alphaP: number; alphaC: number } // linear expansion of the propellant and the case, 1/K
/** Growth of the charge relative to the case over a length or radius, mm: positive closes a gap. */
export const relativeGrowth = (g: Growth, size: number, dT: number) => (g.alphaP - g.alphaC) * size * dT;
/** The temperature above the assembly temperature at which a free gap closes, K. */
export const closingRise = (g: Growth, size: number, gap: number) => gap / ((g.alphaP - g.alphaC) * size);

export interface Spring { k: number; x0: number } // rate N/mm and compression at the assembly temperature, mm
/** The preload of the end spring (N) at a temperature change dT. It is zero when the charge has shrunk away. */
export const springPreload = (s: Spring, g: Growth, L: number, dT: number) => s.k * Math.max(0, s.x0 + relativeGrowth(g, L, dT));
/** The acceleration, in g, at which a charge held by a preload F leaves its support. */
export const liftOffG = (F: number, mass: number) => F / (mass * 9.80665);

// ---------------------------------------------------------------------------
// The push on the aft support
// ---------------------------------------------------------------------------
/**
 * The axial load on the support of a free-standing charge (N). The pressure at the head end acts on the forward face and
 * the lower static pressure at the aft end acts on the aft face; the inertia of the charge adds to it when the vehicle
 * accelerates. The gas that leaves the bore surface carries almost no friction, so the shear on the bore is left out.
 */
export function supportLoad(i: { pHead: number; portToThroat: number; gamma: number; faceArea: number; mass: number; accelG: number }) {
  const c = constantPort(i.portToThroat, i.gamma), drop = i.pHead * (1 - 1 / c.staticDrop);
  const gas = drop * i.faceArea, inertia = i.mass * 9.80665 * i.accelG;
  return { drop, gas, inertia, total: gas + inertia };
}

// ---------------------------------------------------------------------------
// The pressure across a free-standing charge
// ---------------------------------------------------------------------------
/** Hoop stress at the bore of a free tube with a pressure pi inside and po outside (Lamé), MPa. */
export const boreHoop = (a: number, b: number, pi: number, po: number) => (pi * (b * b + a * a) - 2 * po * b * b) / (b * b - a * a);
/** Outside pressure, above the inside pressure, that buckles a long thin tube, MPa. The wall is t and the mean radius R. */
export const collapsePressure = (E: number, nu: number, t: number, R: number) => (E / (4 * (1 - nu * nu))) * (t / R) ** 3;

/**
 * The gap fills through its entry while the pressure in the port climbs in a straight line to p in the time tRise. The
 * gap is a volume V (mm³) with an entry of area A (mm²); its gas is at the temperature of the port gas (no heat loss).
 * Returns the time (s), the pressure in the port and in the gap, and the largest difference between them.
 */
export function gapFill(i: { p: number; tRise: number; V: number; A: number; cd: number; gamma: number; RT: number; n?: number }) {
  const n = i.n ?? 4000, tEnd = i.tRise * 3, dt = tEnd / n, g = i.gamma, crit = (2 / (g + 1)) ** (g / (g - 1));
  const flow = (up: number, dn: number) => { // mass flow over cd·A·p_up/sqrt(RT)
    const x = Math.max(dn / up, crit);
    return Math.sqrt(Math.max(0, ((2 * g) / (g - 1)) * (x ** (2 / g) - x ** ((g + 1) / g))));
  };
  const t = [0], port = [0.1], gap = [0.1];
  let q = 0.1, peak = 0, tPeak = 0;
  for (let k = 1; k <= n; k++) {
    const p = Math.min(i.p, 0.1 + ((i.p - 0.1) * k * dt) / i.tRise);
    // dp/dt = γ·RT·ṁ/V for an adiabatic fill; SI inside: A in m², V in m³, p in the same unit on both sides
    q = Math.min(p, q + (dt * g * Math.sqrt(i.RT) * i.cd * i.A * 1e-6 * p * flow(p, q)) / (i.V * 1e-9));
    if (p - q > peak) { peak = p - q; tPeak = k * dt; }
    if (k % 20 === 0) { t.push(k * dt); port.push(p); gap.push(q); }
  }
  return { t, port, gap, peak, tPeak };
}

// ---------------------------------------------------------------------------
// The burning area of a tube
// ---------------------------------------------------------------------------
/** Burning area of a tube (mm²) after a web y: bore only, or bore and outside surface; the ends are inhibited. */
export const tubeArea = (a: number, b: number, L: number, y: number, both: boolean) =>
  both ? (y < (b - a) / 2 ? 2 * Math.PI * L * (a + b) : 0) : y < b - a ? 2 * Math.PI * L * (a + y) : 0;

/** The entry area (mm²) that keeps the largest difference between the port and the gap at or below dp (MPa). */
export function entryFor(i: Omit<Parameters<typeof gapFill>[0], 'A'>, dp: number) {
  if (!(dp > 0)) return NaN;
  let lo = 1e-3, hi = 1e6; // on a log scale: the peak falls steadily as the entry grows
  for (let k = 0; k < 40; k++) { const A = Math.sqrt(lo * hi); if (gapFill({ ...i, A, n: 2000 }).peak > dp) lo = A; else hi = A; }
  return Math.sqrt(lo * hi);
}
