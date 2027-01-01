// Material selection: property axes, Ashby performance indices, ranking.
// Each index M is "bigger is better"; on log axes y = C·xˢ, materials above the
// guideline through a reference point score higher. Derivations on /materials/selection/.
import { baseFatigueStrength, marin } from './fatigue.ts';
import { curveKey, hotShare, lastShare } from './hotstrength.ts';

export interface Material {
  name: string; family: string; summary: string; spec: string;
  density: number; // g/cm³
  uts: number; yield: number; // MPa
  E?: number; // GPa
  k?: number; // W/m·K
  cte?: number; // µm/m·K
  kic?: number; // MPa·√m
  maxServiceTemp?: number; // °C; some entries have no source for it
  weldable: boolean;
  corrosion: number | null; machinability: number | null; pricePerKg: number | null;
  kicIsFamilyDefault?: boolean;
  /** Marin-corrected fatigue strength (MPa) after withConditions(); absent in the raw data. */
  fatigue?: number;
}

export interface Property { key: string; label: string; unit: string; get: (m: Material) => number | undefined; }

export const PROPERTIES: Property[] = [
  { key: 'density', label: 'Density', unit: 'g/cm³', get: (m) => m.density },
  { key: 'E', label: "Young's modulus", unit: 'GPa', get: (m) => m.E },
  { key: 'yield', label: 'Yield / failure strength', unit: 'MPa', get: (m) => m.yield },
  { key: 'uts', label: 'Ultimate strength', unit: 'MPa', get: (m) => m.uts },
  { key: 'kic', label: 'Fracture toughness K_IC', unit: 'MPa√m', get: (m) => m.kic },
  { key: 'k', label: 'Thermal conductivity', unit: 'W/m·K', get: (m) => m.k },
  { key: 'cte', label: 'Thermal expansion', unit: 'µm/m·K', get: (m) => m.cte },
  { key: 'tmax', label: 'Max service temperature', unit: '°C', get: (m) => m.maxServiceTemp },
  { key: 'price', label: 'Indicative price', unit: '£/kg', get: (m) => m.pricePerKg ?? undefined },
  { key: 'spStrength', label: 'Specific strength σ/ρ', unit: 'kN·m/kg', get: (m) => m.yield / m.density },
  { key: 'spStiffness', label: 'Specific stiffness E/ρ', unit: 'MN·m/kg', get: (m) => (m.E ? m.E / m.density : undefined) },
  { key: 'Ealpha', label: 'Thermal stress per kelvin Eα', unit: 'MPa/K', get: (m) => (m.E && m.cte ? m.E * m.cte * 1e-3 : undefined) },
  { key: 'fatigue', label: 'Fatigue strength (estimated)', unit: 'MPa', get: (m) => m.fatigue },
  { key: 'costVol', label: 'Cost per volume ρC', unit: '£/L', get: (m) => (m.pricePerKg ? m.density * m.pricePerKg : undefined) },
];
export const prop = (key: string) => PROPERTIES.find((p) => p.key === key)!;

export interface Index {
  key: string; name: string; tex: string; x: string; y: string; slope: number;
  value: (m: Material) => number | undefined; use: string;
}

const pos = (v: number | undefined) => (v !== undefined && v > 0 ? v : undefined);

export const INDICES: Index[] = [
  { key: 'tie', name: 'Light, strong tie or pressure-vessel wall', tex: '\\sigma_y/\\rho', x: 'density', y: 'yield', slope: 1,
    value: (m) => m.yield / m.density, use: 'Motor cases, tanks, tension members: mass for a given load or pressure.' },
  { key: 'tieStiff', name: 'Light, stiff tie', tex: 'E/\\rho', x: 'density', y: 'E', slope: 1,
    value: (m) => pos(m.E) && m.E! / m.density, use: 'Stiffness-limited struts and rods in tension.' },
  { key: 'beamStiff', name: 'Light, stiff beam', tex: 'E^{1/2}/\\rho', x: 'density', y: 'E', slope: 2,
    value: (m) => pos(m.E) && Math.sqrt(m.E!) / m.density, use: 'Brackets and beams sized by deflection, shape free.' },
  { key: 'panelStiff', name: 'Light, stiff panel', tex: 'E^{1/3}/\\rho', x: 'density', y: 'E', slope: 3,
    value: (m) => pos(m.E) && Math.cbrt(m.E!) / m.density, use: 'Plates and skins sized by bending stiffness or buckling.' },
  { key: 'beamStrong', name: 'Light, strong beam', tex: '\\sigma_y^{2/3}/\\rho', x: 'density', y: 'yield', slope: 1.5,
    value: (m) => Math.pow(m.yield, 2 / 3) / m.density, use: 'Beams and brackets sized by bending strength.' },
  { key: 'panelStrong', name: 'Light, strong panel', tex: '\\sigma_y^{1/2}/\\rho', x: 'density', y: 'yield', slope: 2,
    value: (m) => Math.sqrt(m.yield) / m.density, use: 'Plates sized by bending strength.' },
  { key: 'ybb', name: 'Yield before break', tex: 'K_{IC}/\\sigma_y', x: 'yield', y: 'kic', slope: 1,
    value: (m) => pos(m.kic) && m.kic! / m.yield, use: 'Fracture-critical parts: a crack the size of this index (squared) can be tolerated at yield.' },
  { key: 'lbb', name: 'Leak before break (pressure vessel)', tex: 'K_{IC}^2/\\sigma_y', x: 'yield', y: 'kic', slope: 0.5,
    value: (m) => pos(m.kic) && m.kic! ** 2 / m.yield, use: 'Thin-walled vessels: largest wall that still leaks before it breaks.' },
  { key: 'shock', name: 'Thermal stress resistance', tex: '\\sigma_y/(E\\alpha)', x: 'Ealpha', y: 'yield', slope: 1,
    value: (m) => (m.E && m.cte ? m.yield / (m.E * m.cte * 1e-3) : undefined), use: 'Allowable temperature difference before thermal stress yields the part.' },
  { key: 'distortion', name: 'Low thermal distortion', tex: 'k/\\alpha', x: 'cte', y: 'k', slope: 1,
    value: (m) => (m.k && m.cte ? m.k / m.cte : undefined), use: 'Parts that must stay flat or true with heat flowing through them.' },
  { key: 'fatigueTie', name: 'Light tie or wall in fatigue', tex: 'S_e/\\rho', x: 'density', y: 'fatigue', slope: 1,
    value: (m) => pos(m.fatigue) && m.fatigue! / m.density, use: 'Parts that cycle many times (pressure cycles, vibration): mass for a given fatigue load. Metals only.' },
  { key: 'fatigueBeam', name: 'Light beam in fatigue', tex: 'S_e^{2/3}/\\rho', x: 'density', y: 'fatigue', slope: 1.5,
    value: (m) => pos(m.fatigue) && Math.pow(m.fatigue!, 2 / 3) / m.density, use: 'Brackets and beams sized by bending fatigue. Metals only.' },
  { key: 'costTie', name: 'Cheap, strong tie or wall', tex: '\\sigma_y/(C_m\\rho)', x: 'costVol', y: 'yield', slope: 1,
    value: (m) => (m.pricePerKg ? m.yield / (m.density * m.pricePerKg) : undefined), use: 'Tooling, fixtures, test hardware and ground equipment, where cost and not mass is the driver: strength for each pound spent.' },
  { key: 'costStiff', name: 'Cheap, stiff tie or frame', tex: 'E/(C_m\\rho)', x: 'costVol', y: 'E', slope: 1,
    value: (m) => (m.pricePerKg && m.E ? m.E / (m.density * m.pricePerKg) : undefined), use: 'Rigs, stands and fixtures sized by stiffness: stiffness for each pound spent.' },
  { key: 'conduct', name: 'Heat conduction (cooled liner or heat sink)', tex: 'k', x: 'yield', y: 'k', slope: 0,
    value: (m) => pos(m.k), use: 'A cooled liner or a heat sink is limited by conduction first: rank on k, then keep only the materials strong enough for the load (yield is the other axis).' },
];
export const index = (key: string) => INDICES.find((i) => i.key === key)!;

export interface Filters {
  families: string[]; minServiceTemp: number; weldableOnly: boolean; hideDefaultToughness: boolean;
}

/** True if the material is for use at T. Without a known limit it only stays in the list at room temperature and below. */
export const stands = (m: Pick<Material, 'maxServiceTemp'>, T: number) => (m.maxServiceTemp === undefined ? T <= ROOM.T : m.maxServiceTemp >= T);

export function rank(materials: Material[], idx: Index, f: Filters) {
  return materials
    .filter((m) => f.families.includes(m.family) && stands(m, f.minServiceTemp) && (!f.weldableOnly || m.weldable))
    .filter((m) => !(f.hideDefaultToughness && (idx.key === 'ybb' || idx.key === 'lbb') && m.kicIsFamilyDefault))
    .map((m) => ({ m, v: idx.value(m) }))
    .filter((r): r is { m: Material; v: number } => r.v !== undefined && Number.isFinite(r.v) && r.v > 0)
    .sort((a, b) => b.v - a.v);
}

/** y on the guideline of slope s through (x0, y0), at x. */
export const guideline = (x: number, x0: number, y0: number, s: number) => y0 * Math.pow(x / x0, s);

// ---------- Service conditions ----------

/**
 * The share of its strength that a material keeps at a temperature: the curve of its alloy or of its family in hotstrength.ts. Screening only: design
 * values come from the allowable at temperature. A material above the end of its curve keeps the last share, because the caller filters by the
 * maximum service temperature; a family with no curve keeps its values.
 */
export function retention(m: { name: string; family: string }, T: number, of: 'u' | 'y' = 'u') {
  const k = curveKey(m.name, m.family), f = hotShare(k, T, of);
  return Number.isNaN(f) ? lastShare(k, of) : f;
}

export interface Conditions { T: number; surface: string; load: string; dMm: number; reliability: string; meanStress: number }
export const ROOM: Conditions = { T: 20, surface: 'machined', load: 'axial', dMm: 10, reliability: '50', meanStress: 0 };
const METALS = new Set(['steel', 'ss', 'ti', 'al', 'ni', 'mg', 'cu']);

/**
 * The materials at the design conditions: yield and ultimate each scaled by its own curve at temperature T, and for
 * metals a fatigue strength, Marin-corrected for surface, loading, size and reliability, with a Goodman reduction for a
 * mean stress. Materials above their maximum service temperature keep their values; the caller filters them out.
 */
export function withConditions(materials: Material[], c: Conditions) {
  return materials.map((m) => {
    const f = retention(m, c.T), fy = retention(m, c.T, 'y'), uts = m.uts * f, y = m.yield * fy;
    let fatigue: number | undefined;
    if (METALS.has(m.family) && uts > 0) {
      const base = baseFatigueStrength(m.family, uts);
      const se = marin({ uts, sePrime: base.se, surface: c.surface, load: c.load, dMm: c.dMm, kd: 1, reliability: c.reliability }).se;
      fatigue = Math.max(0, se * (1 - Math.max(0, c.meanStress) / uts));
    }
    return { ...m, uts, yield: y, fatigue: fatigue && fatigue > 0 ? fatigue : undefined, retention: f, yieldRetention: fy };
  });
}