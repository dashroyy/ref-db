// What the player can build with. Densities, strengths, conductivities and erosion rates are those of the site's material
// library (a test compares them); a value that the library does not give is marked. The propellants are invented for the
// game: a set of performance numbers at textbook level, and nothing about what is in them.

export interface Solid { k: number; rho: number; cp: number } // W/m·K, kg/m³, J/kg·K

/** Library name of an entry, for the test that compares the values. */
interface Stock { name: string; lib?: string }
export interface CaseStock extends Stock { uts: number; rho: number; eff: number; heat: Solid; maxT: number; look: 'metal' | 'wound'; color: number }
/**
 * The hoop strength of a filament-wound tube as if it were one material. In netting analysis a closed tube needs 1.5 pR/σ
 * of fibre for both directions, so it carries 2/3 of the fibre stress; 0.6 of the wall is fibre, and 0.8 of the published
 * strength is delivered (both assumed).
 */
export const wound = (fibre: number) => Math.round((2 / 3) * 0.6 * 0.8 * fibre);
export const CASE_METALS: Record<string, CaseStock> = {
  d6ac: { name: 'D6AC steel', lib: 'D6AC (AMS 6431)', uts: 1520, rho: 7850, eff: 0.9, maxT: 400, heat: { k: 43, rho: 7850, cp: 460 }, look: 'metal', color: 0xb9c2ca },
  maraging: { name: 'Maraging 250 steel', lib: 'Maraging 18Ni-250', uts: 1725, rho: 8000, eff: 0.9, maxT: 400, heat: { k: 25.5, rho: 8000, cp: 450 }, look: 'metal', color: 0xa9b0b8 },
  s4130: { name: '4130 steel', lib: '4130 (25CrMo4)', uts: 655, rho: 7850, eff: 0.9, maxT: 400, heat: { k: 42, rho: 7850, cp: 477 }, look: 'metal', color: 0x9aa3ab },
  titanium: { name: 'Titanium 6Al-4V', lib: 'Ti-6Al-4V (Gr 5)', uts: 950, rho: 4430, eff: 0.9, maxT: 400, heat: { k: 6.7, rho: 4430, cp: 526 }, look: 'metal', color: 0xa89f97 },
  aluminium: { name: 'Aluminium 7075-T6, no weld', lib: 'Al 7075-T6', uts: 570, rho: 2810, eff: 1, maxT: 120, heat: { k: 130, rho: 2800, cp: 900 }, look: 'metal', color: 0xdfe5ea },
  al2219: { name: 'Aluminium 2219-T87', lib: 'Al 2219-T87', uts: 476, rho: 2840, eff: 0.65, maxT: 200, heat: { k: 120, rho: 2840, cp: 864 }, look: 'metal', color: 0xd2d8dc },
  cdv: { name: '15CDV6 steel', lib: '15CDV6 (1.7734)', uts: 980, rho: 7800, eff: 0.9, maxT: 400, heat: { k: 46, rho: 7800, cp: 460 }, look: 'metal', color: 0xb1b9bf },
  tista: { name: 'Titanium 6Al-4V, aged', lib: 'Ti-6Al-4V (STA)', uts: 1170, rho: 4430, eff: 0.9, maxT: 350, heat: { k: 6.7, rho: 4430, cp: 526 }, look: 'metal', color: 0xa39a92 },
  al6061: { name: 'Aluminium 6061-T6', lib: 'Al 6061-T6', uts: 310, rho: 2700, eff: 0.65, maxT: 150, heat: { k: 167, rho: 2700, cp: 900 }, look: 'metal', color: 0xd8dee3 },
  inconel: { name: 'Inconel 718', lib: 'Inconel 718', uts: 1375, rho: 8190, eff: 0.9, maxT: 700, heat: { k: 11.4, rho: 8190, cp: 435 }, look: 'metal', color: 0xb5aa9b },
  carbon: { name: 'Wound carbon/epoxy (T700)', uts: wound(4900), rho: 1560, eff: 1, maxT: 120, heat: { k: 0.8, rho: 1560, cp: 1000 }, look: 'wound', color: 0x3b3f44 },
  aramid: { name: 'Wound aramid/epoxy', uts: wound(3600), rho: 1344, eff: 1, maxT: 150, heat: { k: 0.5, rho: 1344, cp: 1200 }, look: 'wound', color: 0xc9a548 },
  glass: { name: 'Wound S-2 glass/epoxy', uts: wound(4000), rho: 1956, eff: 1, maxT: 130, heat: { k: 0.6, rho: 1956, cp: 977 }, look: 'wound', color: 0xb9c7ae },
};

/** The family of a case metal: the rules of the shop and the strength when hot go by it, not by the key, so a new metal needs no new rule. */
export const familyOf = (mat: string): 'steel' | 'ti' | 'al' | 'ni' | 'wound' => { const m = CASE_METALS[mat] ?? CASE_METALS.d6ac; return m.look === 'wound' ? 'wound' : m.rho < 3000 ? 'al' : m.rho < 5000 ? 'ti' : m.maxT > 500 ? 'ni' : 'steel'; };

export interface InsulStock extends Stock { heat: Solid; char: number; erosion: number } // °C, onset of charring; mm/s worn away in moderate flow
export const INSULATION: Record<string, InsulStock> = {
  epdm: { name: 'EPDM, aramid filled', lib: 'EPDM insulation (aramid filled)', heat: { k: 0.25, rho: 1100, cp: 2000 }, char: 450, erosion: 0.1 },
  epdmc: { name: 'EPDM, carbon-fibre filled', lib: 'EPDM insulation (carbon-fibre filled)', heat: { k: 0.35, rho: 1150, cp: 1800 }, char: 450, erosion: 0.07 },
  nbr: { name: 'NBR, silica filled', lib: 'NBR insulation (silica filled)', heat: { k: 0.25, rho: 1250, cp: 1600 }, char: 420, erosion: 0.12 },
  silicone: { name: 'Silicone, silica filled', lib: 'Silicone insulation (silica filled)', heat: { k: 0.3, rho: 1400, cp: 1250 }, char: 500, erosion: 0.15 },
};
/** `wear`: erosion against bulk graphite. The library has no rate for tungsten: 0.1 is a game value. */
export interface HotStock extends Stock { heat: Solid; wear: number; look: 'graphite' | 'weave' | 'metal'; color: number }
export const INSERTS: Record<string, HotStock> = {
  graphite: { name: 'Bulk graphite', lib: 'Bulk graphite (ATJ / POCO)', heat: { k: 95, rho: 1750, cp: 710 }, wear: 1, look: 'graphite', color: 0x3a3d42 },
  fine: { name: 'Fine-grained graphite', lib: 'Graphite SIGRAFINE R4550 (isostatic)', heat: { k: 105, rho: 1830, cp: 710 }, wear: 0.75, look: 'graphite', color: 0x34373c }, // wear: a game value, the library has none
  cc: { name: 'Carbon-carbon', lib: 'Carbon-carbon (2D / 3D)', heat: { k: 40, rho: 1750, cp: 1200 }, wear: 0.4, look: 'weave', color: 0x3c3a3a },
  tungsten: { name: 'Tungsten', lib: 'Tungsten (pure, wrought)', heat: { k: 170, rho: 19300, cp: 134 }, wear: 0.1, look: 'metal', color: 0x8f949a },
  cphen: { name: 'Carbon phenolic', lib: 'Carbon phenolic (ablative)', heat: { k: 0.8, rho: 1450, cp: 1600 }, wear: 1.8, look: 'weave', color: 0x33302e },
};
export const CONES: Record<string, HotStock> = {
  cphen: { name: 'Carbon phenolic', lib: 'Carbon phenolic (ablative)', heat: { k: 0.8, rho: 1450, cp: 1600 }, wear: 1.8, look: 'weave', color: 0x33302e },
  sphen: { name: 'Silica phenolic', lib: 'Silica phenolic (ablative)', heat: { k: 0.6, rho: 1700, cp: 1200 }, wear: 3.2, look: 'weave', color: 0xa98f68 },
  gphen: { name: 'Glass phenolic', lib: 'Glass phenolic (ablative)', heat: { k: 0.6, rho: 1800, cp: 1150 }, wear: 4.4, look: 'weave', color: 0x8b7a4c },
  cc: { name: 'Carbon-carbon', lib: 'Carbon-carbon (2D / 3D)', heat: { k: 40, rho: 1750, cp: 1200 }, wear: 0.4, look: 'weave', color: 0x3c3a3a },
};
/**
 * What the making and the fracture of a case metal need. From the library: yield strength (MPa), K_IC (MPa·√m), E (MPa), Poisson's
 * ratio, expansion (1/K), if it can be welded, and how easy it is to cut (1 hard, 5 easy). `cold` is the share of K_IC that is left
 * at −40 °C: 0.8 for the steels, the example of the proof-testing page, and 1 for the others (a game value).
 */
export interface Toughness { fty: number; kic: number; E: number; nu: number; alpha: number; weld: boolean; cut: number; cold: number }
export const TOUGH: Record<string, Toughness> = {
  d6ac: { fty: 1310, kic: 70, E: 205e3, nu: 0.29, alpha: 13.2e-6, weld: true, cut: 3, cold: 0.8 }, maraging: { fty: 1690, kic: 100, E: 186e3, nu: 0.29, alpha: 9.7e-6, weld: true, cut: 3, cold: 0.8 },
  s4130: { fty: 517, kic: 110, E: 205e3, nu: 0.29, alpha: 12.2e-6, weld: true, cut: 4, cold: 0.8 }, titanium: { fty: 880, kic: 75, E: 114e3, nu: 0.34, alpha: 8.6e-6, weld: true, cut: 2, cold: 1 },
  aluminium: { fty: 500, kic: 26, E: 72e3, nu: 0.33, alpha: 23.4e-6, weld: false, cut: 4, cold: 1 }, al2219: { fty: 393, kic: 29.7, E: 73e3, nu: 0.33, alpha: 22.3e-6, weld: true, cut: 4, cold: 1 },
  cdv: { fty: 790, kic: 90, E: 205e3, nu: 0.29, alpha: 12.5e-6, weld: true, cut: 4, cold: 0.85 }, tista: { fty: 1100, kic: 43, E: 114e3, nu: 0.33, alpha: 8.6e-6, weld: true, cut: 2, cold: 0.9 }, al6061: { fty: 275, kic: 29, E: 69e3, nu: 0.33, alpha: 23.6e-6, weld: true, cut: 5, cold: 1 },
  inconel: { fty: 1100, kic: 110, E: 200e3, nu: 0.29, alpha: 13e-6, weld: true, cut: 1, cold: 1 },
};
/** Stiffness of the fibres of a wound case, MPa: the values of the composite-cases page. */
export const FIBRE_E: Record<string, number> = { carbon: 230e3, aramid: 124e3, glass: 86.9e3 };
export interface ClosureStock extends Stock { uts: number; heat: Solid; color: number }
export const CLOSURES: Record<string, ClosureStock> = {
  al: { name: 'Aluminium 7075-T6', lib: 'Al 7075-T6', uts: 570, heat: { k: 150, rho: 2800, cp: 900 }, color: 0xd8dde0 },
  ti: { name: 'Titanium 6Al-4V', lib: 'Ti-6Al-4V (Gr 5)', uts: 950, heat: { k: 6.7, rho: 4430, cp: 526 }, color: 0xa89f97 },
  steel: { name: '4130 steel', lib: '4130 (25CrMo4)', uts: 655, heat: { k: 42, rho: 7850, cp: 477 }, color: 0x9aa3ab },
};
/** O-ring rubbers, with the usual temperature range of a static seal (typical values, not a limit for a real seal). */
export const SEALS: Record<string, Stock & { min: number; max: number; color: number }> = {
  fkm: { name: 'FKM (Viton)', min: -20, max: 200, color: 0x7a4a2c }, epdm: { name: 'EPDM', min: -45, max: 150, color: 0x5b3f8f }, nbr: { name: 'Nitrile (NBR)', min: -30, max: 100, color: 0x23262a }, vmq: { name: 'Silicone (VMQ)', min: -55, max: 230, color: 0xd8432a },
};
/** Tensile stress area of coarse metric threads, mm², and the strength of the bolt classes, MPa (ISO 898-1). */
export const BOLT_AREA: Record<number, number> = { 5: 14.2, 6: 20.1, 8: 36.6, 10: 58, 12: 84.3, 16: 157, 20: 245, 24: 353 };
export const BOLT_CLASS: Record<string, number> = { '8.8': 800, '10.9': 1040, '12.9': 1220 };

/** Stiffness (MPa), Poisson's ratio and yield strength (MPa) of the metals, for the stress view. The keys are those of CASE_METALS and CLOSURES. */
export interface Springy { E: number; nu: number; fy: number }
export const ELASTIC: Record<string, Springy> = {
  d6ac: { E: 205000, nu: 0.29, fy: 1310 }, maraging: { E: 186000, nu: 0.29, fy: 1690 }, s4130: { E: 205000, nu: 0.29, fy: 517 }, titanium: { E: 114000, nu: 0.34, fy: 880 }, aluminium: { E: 72000, nu: 0.33, fy: 500 }, al2219: { E: 73000, nu: 0.33, fy: 393 }, inconel: { E: 200000, nu: 0.29, fy: 1100 },
  cdv: { E: 205000, nu: 0.29, fy: 790 }, tista: { E: 114000, nu: 0.33, fy: 1100 }, al6061: { E: 69000, nu: 0.33, fy: 275 },
  al: { E: 72000, nu: 0.33, fy: 500 }, ti: { E: 114000, nu: 0.34, fy: 880 }, steel: { E: 205000, nu: 0.29, fy: 517 },
};
/**
 * The layers of a wound case, MPa. The fibre is that of composite.ts and fills 0.6 of the layer, so along it E1 = 0.6 E + 0.4
 * × 3500 (epoxy). `E2`, `G12` and `nu12` are typical textbook values for such a layer, and are not in the site's library.
 */
export interface Layer { fibre: number; Ef: number; E1: number; E2: number; G12: number; nu12: number } // fibre: its strength
const layer = (fibre: number, Ef: number, E2: number, G12: number, nu12: number): Layer => ({ fibre, Ef, E1: 0.6 * Ef + 0.4 * 3500, E2, G12, nu12 });
export const LAYERS: Record<string, Layer> = { carbon: layer(4900, 230000, 8500, 4500, 0.3), aramid: layer(3600, 124000, 5500, 2100, 0.34), glass: layer(4000, 86900, 13000, 5000, 0.28) };

/** Colours for the case. They change the look only. */
export const PAINTS: Record<string, { name: string; color: number }> = {
  bare: { name: 'Bare', color: 0 }, white: { name: 'White', color: 0xb9bdbc }, grey: { name: 'Light grey', color: 0x8d989f }, green: { name: 'Olive green', color: 0x4d5636 }, sand: { name: 'Sand', color: 0xb59b6c },
  blue: { name: 'Blue', color: 0x1f4f86 }, red: { name: 'Red', color: 0xb3261b }, orange: { name: 'Orange', color: 0xe0701a }, yellow: { name: 'Yellow', color: 0xe3b51f }, black: { name: 'Black', color: 0x191b1d },
};

export interface Propellant { name: string; about: string; rhoP: number; a: number; n: number; cStar: number; gamma: number; sigmaP: number; tFlame: number; ash: number; vapour: number; glow: number; range: [number, number]; attack: number }
const mix = (name: string, about: string, rhoP: number, r7: number, n: number, cStar: number, gamma: number, sigmaP: number, tFlame: number, ash: number, vapour: number, glow: number, range: [number, number], attack: number): Propellant => ({ name, about, rhoP, a: r7 / 7 ** n, n, cStar, gamma, sigmaP, tFlame, ash, vapour, glow, range, attack });
/** Density kg/m³, rate mm/s, c* m/s, flame K. `ash` is the share of the exhaust that is solid particles,
 * `vapour` the share that can turn to droplets in humid air (both game values), and `glow` is for the picture: 1 is propellant A.
 * `range`: the pressures, MPa, over which the burn law counts as measured, also game values. Outside them it is a guess.
 * `attack`: how fast the gas wears a throat against propellant A at the same pressure. A game value that stands for heat and chemistry together:
 * what wears a carbon throat is the part of the gas that reacts with it, and these propellants say nothing about what is in them. */
export const PROPELLANTS: Record<string, Propellant> = {
  a: { name: 'Training propellant A', about: 'Balanced', rhoP: 1770, a: 4, n: 0.35, cStar: 1540, gamma: 1.2, sigmaP: 0.0013, tFlame: 3100, ash: 0.28, vapour: 0.05, glow: 1, range: [2, 15], attack: 1 },
  b: mix('Training propellant B', 'High energy, very smoky', 1820, 9.5, 0.38, 1590, 1.17, 0.0014, 3450, 0.35, 0.05, 1.35, [2, 20], 1.3),
  c: mix('Training propellant C', 'Low smoke', 1690, 8.5, 0.4, 1510, 1.22, 0.0018, 2950, 0.015, 0.12, 0.7, [3, 20], 0.9),
  d: mix('Training propellant D', 'Slow burning', 1760, 4.5, 0.25, 1520, 1.2, 0.001, 3000, 0.25, 0.05, 0.9, [1.5, 15], 0.95),
  e: mix('Training propellant E', 'Fast burning', 1780, 18, 0.45, 1550, 1.19, 0.002, 3200, 0.3, 0.06, 1.15, [3, 15], 1.1),
  f: mix('Training propellant F', 'Cool gas, easy on the nozzle', 1620, 6, 0.3, 1330, 1.26, 0.0022, 2150, 0.05, 0.02, 0.45, [1.5, 12], 0.4),
};
