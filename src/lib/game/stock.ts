// What the player can build with. Densities, strengths, conductivities and erosion rates are those of the site's material
// library (a test compares them); a value that the library does not give is marked. The propellants are invented for the
// game: a set of performance numbers at textbook level, and nothing about what is in them.

export interface Solid { k: number; rho: number; cp: number; hot?: [number, number]; warm?: [number, number][] } // W/m·K, kg/m³, J/kg·K; `hot`: k and cp as the mean between 20 °C and 1,730 °C, for a wall in the gas (HOT below); `warm`: cp against the temperature, [°C, J/kg·K], for a wall behind insulation (heat.ts)

/** `lib`: the library name of an entry, for the test that compares the values. `game`: which of its numbers are game values, by their keys: the library gives none, or another one. The page marks those that it shows. */
export interface Stock { name: string; lib?: string; game?: string }
/** Is this number of an entry a game value? */
export const isGame = (s: Stock, key: string) => !!s.game && s.game.split(' ').includes(key);
export interface CaseStock extends Stock { uts: number; rho: number; eff: number; heat: Solid; maxT: number; look: 'metal' | 'wound'; color: number; fam?: 'ss' | 'mg' } // fam: where the density alone does not say the family
/**
 * The hoop strength of a filament-wound tube as if it were one material. In netting analysis a closed tube needs 1.5 pR/σ
 * of fibre for both directions, so it carries 2/3 of the fibre stress; 0.6 of the wall is fibre, and 0.8 of the published
 * strength is delivered (both assumed). A tape comes with the strength of the finished layer, so only the 2/3 is left.
 */
export const wound = (fibre: number) => Math.round((2 / 3) * 0.6 * 0.8 * fibre), taped = (layer: number) => Math.round((2 / 3) * layer);
/**
 * The heat capacity of the case metals against the temperature: [°C, J/kg·K]. It rises as a metal warms, so a case gets less hot than its value at 20 °C says: by 1 to 2 °C at the 150 °C of most contracts, and by 8 (titanium), 12 (steel) and 4 °C (718) near 300 °C.
 * `cp` stays the number of the library, for everything but the march of heat.ts. The steels: SA 508, a low-alloy steel (INAC 2011, table 1); 4130 agrees with it within 4%, and 300M has it lowered to its own 448. Titanium and 718: NASA SNP-HDBK-0008.
 * No curve: aluminium and magnesium, whose cases may not get hotter than 200 °C (under 1 °C), and maraging steel and 17-4PH, for which none was found. Nor the phenolics: with the values of NASA CR-72080 the metal behind 7 to 20 mm of carbon phenolic gets 70 to 100 °C
 * hotter than with one number, and behind silica phenolic 10 to 60 °C. But that report counts the heat that the resin takes up when it turns to gas, which is left out here, and the losses of LOSS were fitted with the one number. So the metal behind a thin phenolic can be read too cold.
 */
const STEEL_CP: [number, number][] = [[21, 461], [50, 486], [150, 519], [200, 532], [250, 557], [300, 574], [350, 599], [450, 662], [550, 749], [650, 846], [700, 1432], [750, 950], [850, 900]], S300M_CP = STEEL_CP.map(([T, c]): [number, number] => [T, Math.round((448 / 461) * c)]);
const TI_CP: [number, number][] = [[22, 536], [77, 557], [127, 574], [227, 601], [327, 622], [427, 640], [527, 657]], NI_CP: [number, number][] = [[22, 420], [127, 445], [227, 471], [327, 500], [427, 529], [527, 560], [727, 624]];
export const CASE_METALS: Record<string, CaseStock> = {
  d6ac: { name: 'D6AC steel', lib: 'D6AC (AMS 6431)', game: 'cp', uts: 1520, rho: 7850, eff: 0.9, maxT: 400, heat: { k: 43, rho: 7850, cp: 480, warm: STEEL_CP }, look: 'metal', color: 0xb9c2ca },
  maraging: { name: 'Maraging 250 steel', lib: 'Maraging 18Ni-250', uts: 1725, rho: 8000, eff: 0.9, maxT: 400, heat: { k: 25.5, rho: 8000, cp: 450 }, look: 'metal', color: 0xa9b0b8 },
  s300m: { name: '300M steel, no weld', lib: '300M', uts: 1930, rho: 7830, eff: 1, maxT: 245, heat: { k: 37.5, rho: 7830, cp: 448, warm: S300M_CP }, look: 'metal', color: 0xa2abb4 },
  hp9430: { name: 'HP 9-4-30 steel', lib: 'HP 9-4-30', game: 'cp', uts: 1520, rho: 7830, eff: 0.9, maxT: 480, heat: { k: 23, rho: 7830, cp: 480, warm: STEEL_CP }, look: 'metal', color: 0xb3bac0 },
  cdv: { name: '15CDV6 steel', lib: '15CDV6 (1.7734)', game: 'cp', uts: 980, rho: 7800, eff: 0.9, maxT: 400, heat: { k: 46, rho: 7800, cp: 480, warm: STEEL_CP }, look: 'metal', color: 0xb1b9bf },
  s4130: { name: '4130 steel', lib: '4130 (25CrMo4)', uts: 655, rho: 7850, eff: 0.9, maxT: 400, heat: { k: 42, rho: 7850, cp: 477, warm: STEEL_CP }, look: 'metal', color: 0x9aa3ab },
  ph174: { name: '17-4PH stainless steel', lib: '17-4PH (H1025)', uts: 1070, rho: 7800, eff: 0.9, maxT: 300, heat: { k: 17.9, rho: 7800, cp: 460 }, look: 'metal', color: 0xc6cbcd, fam: 'ss' },
  titanium: { name: 'Titanium 6Al-4V', lib: 'Ti-6Al-4V (Gr 5)', uts: 950, rho: 4430, eff: 0.9, maxT: 400, heat: { k: 6.7, rho: 4430, cp: 526, warm: TI_CP }, look: 'metal', color: 0xa89f97 },
  tista: { name: 'Titanium 6Al-4V, aged', lib: 'Ti-6Al-4V (STA)', uts: 1170, rho: 4430, eff: 0.9, maxT: 350, heat: { k: 6.7, rho: 4430, cp: 526, warm: TI_CP }, look: 'metal', color: 0xa39a92 },
  aluminium: { name: 'Aluminium 7075-T6, no weld', lib: 'Al 7075-T6', game: 'cp', uts: 570, rho: 2810, eff: 1, maxT: 120, heat: { k: 130, rho: 2810, cp: 900 }, look: 'metal', color: 0xdfe5ea },
  al7068: { name: 'Aluminium 7068-T6511, no weld', lib: 'Al 7068-T6511', game: 'cp', uts: 683, rho: 2850, eff: 1, maxT: 120, heat: { k: 125, rho: 2850, cp: 900 }, look: 'metal', color: 0xdadfe2 },
  al2219: { name: 'Aluminium 2219-T87', lib: 'Al 2219-T87', uts: 476, rho: 2840, eff: 0.65, maxT: 200, heat: { k: 120, rho: 2840, cp: 864 }, look: 'metal', color: 0xd2d8dc },
  alli: { name: 'Aluminium-lithium 2195', lib: 'Al-Li 2195', game: 'cp', uts: 565, rho: 2710, eff: 0.65, maxT: 150, heat: { k: 90, rho: 2710, cp: 900 }, look: 'metal', color: 0xd5dbd9 },
  al6061: { name: 'Aluminium 6061-T6', lib: 'Al 6061-T6', game: 'cp', uts: 310, rho: 2700, eff: 0.65, maxT: 150, heat: { k: 167, rho: 2700, cp: 900 }, look: 'metal', color: 0xd8dee3 },
  mg: { name: 'Magnesium ZK60A-T5, no weld', lib: 'Mg ZK60A-T5', uts: 340, rho: 1830, eff: 1, maxT: 150, heat: { k: 121, rho: 1830, cp: 1025 }, look: 'metal', color: 0xcfcdc4, fam: 'mg' },
  inconel: { name: 'Inconel 718', lib: 'Inconel 718', uts: 1375, rho: 8190, eff: 0.9, maxT: 700, heat: { k: 11.4, rho: 8190, cp: 435, warm: NI_CP }, look: 'metal', color: 0xb5aa9b },
  carbon: { name: 'Wound carbon/epoxy (T700)', uts: wound(4900), rho: 1560, eff: 1, maxT: 120, heat: { k: 0.8, rho: 1560, cp: 1000 }, look: 'wound', color: 0x3b3f44 },
  t800: { name: 'Wound T800 carbon/epoxy', uts: wound(5880), rho: 1560, eff: 1, maxT: 120, heat: { k: 0.8, rho: 1560, cp: 1000 }, look: 'wound', color: 0x33373c },
  bmi: { name: 'Wound carbon/bismaleimide', lib: 'AS4/5250-3 carbon/BMI UD tape (0°)', game: 'k cp', uts: taped(1740), rho: 1600, eff: 1, maxT: 177, heat: { k: 0.8, rho: 1600, cp: 1000 }, look: 'wound', color: 0x453f38 },
  aramid: { name: 'Wound aramid/epoxy', game: 'cp', uts: wound(3600), rho: 1344, eff: 1, maxT: 150, heat: { k: 0.5, rho: 1344, cp: 1200 }, look: 'wound', color: 0xc9a548 },
  glass: { name: 'Wound S-2 glass/epoxy', game: 'k cp maxT', uts: wound(4000), rho: 1956, eff: 1, maxT: 130, heat: { k: 0.6, rho: 1956, cp: 977 }, look: 'wound', color: 0xb9c7ae },
};

/** The family of a case metal: the rules of the shop and the strength when hot go by it, not by the key, so a new metal needs no new rule. */
export type Family = 'steel' | 'ss' | 'ti' | 'al' | 'mg' | 'ni' | 'wound';
export const familyOf = (mat: string): Family => { const m = CASE_METALS[mat] ?? CASE_METALS.d6ac; return m.look === 'wound' ? 'wound' : m.fam ? m.fam : m.rho < 3000 ? 'al' : m.rho < 5000 ? 'ti' : m.maxT > 500 ? 'ni' : 'steel'; };

export interface InsulStock extends Stock { heat: Solid; char: number; erosion: number } // °C, onset of charring; mm/s worn away in moderate flow
export const INSULATION: Record<string, InsulStock> = {
  epdm: { name: 'EPDM, aramid filled', lib: 'EPDM insulation (aramid filled)', heat: { k: 0.25, rho: 1100, cp: 2000 }, char: 450, erosion: 0.1 },
  epdmc: { name: 'EPDM, carbon-fibre filled', lib: 'EPDM insulation (carbon-fibre filled)', heat: { k: 0.35, rho: 1150, cp: 1800 }, char: 450, erosion: 0.07 },
  nbr: { name: 'NBR, silica filled', lib: 'NBR insulation (silica filled)', heat: { k: 0.225, rho: 1220, cp: 1675 }, char: 420, erosion: 0.12 },
  silicone: { name: 'Silicone, silica filled', lib: 'Silicone insulation (silica filled)', heat: { k: 0.3, rho: 1400, cp: 1250 }, char: 500, erosion: 0.15 },
  cork: { name: 'Cork phenolic', lib: 'Cork phenolic (Norcoat type)', game: 'cp char erosion', heat: { k: 0.09, rho: 470, cp: 1700 }, char: 200, erosion: 0.8 }, // cp and char: those of the site's heating calculator, for cork on the outside of a case. Inside, its light char goes fast
  cotton: { name: 'Cotton phenolic tube', lib: 'Tufnol Carp cotton/phenolic (PF CC 305)', game: 'char erosion', heat: { k: 0.37, rho: 1360, cp: 1500 }, char: 300, erosion: 0.3 },
};
/**
 * How a part that sees the gas is lost (erosion.ts). All of it GAME, fitted to published firings or chosen; docs/game-plan.md says which firing each stands on.
 * carbon: the oxidising gases of the exhaust take the surface, slowly while it is cool and as fast as they arrive once it is hot. char: the same on the light, rough char of a resin that turns to gas below it.
 * melt: nothing until the surface is at `fail` (K), then as the heat allows, whatever the gas is made of. metal: a slow oxidation, and melting at `fail`.
 * `rho`: kg/m³ of the surface that goes. `react`: speed of the chemistry against a dense graphite. `rough`: what the eroded surface adds to the supply of gas. `block`: what the gas of the resin takes from it.
 * `q`: J for each kg that melts away. `oxid`: a metal's loss against the depth that carbon would lose at its supply limit. `hard`: against particles that strike, 1 for bulk graphite. `flux`: how much the oxide of the particles thins a melt.
 * `most`: the widest throat of one nozzle, mm, that an insert of it has been made for (NASA SP-8115, pp. 43, 93 and 94).
 */
export interface Loss { kind: 'carbon' | 'char' | 'melt' | 'metal'; rho: number; react: number; rough: number; block: number; fail: number; q: number; oxid: number; hard: number; flux: number; most?: number }
const carbon = (rho: number, react: number, rough: number, hard: number, most?: number): Loss => ({ kind: 'carbon', rho, react, rough, block: 0, fail: 0, q: 0, oxid: 0, hard, flux: 0, ...(most ? { most } : {}) }), char = (rho: number, rough: number, block: number, hard: number): Loss => ({ kind: 'char', rho, react: 1, rough, block, fail: 0, q: 0, oxid: 0, hard, flux: 0 });
const melt = (rho: number, fail: number, q: number): Loss => ({ kind: 'melt', rho, react: 0, rough: 1, block: 0, fail, q, oxid: 0, hard: 0.4, flux: 1 }), metal = (rho: number, fail: number, q: number, oxid: number, hard: number, most: number): Loss => ({ kind: 'metal', rho, react: 0.3, rough: 1, block: 0, fail, q, oxid, hard, flux: 0, most });
/** The ways to go of the materials. `react` is against the published chemistry of a dense graphite (A and E of erosion.ts).
 * Bulk graphite: 2, set once so that three firings of moulded graphite come out as well as one number lets them: 1.19 times the loss in a throat of 9 mm at 19 MPa for 4 s (NTRS 20170005288), 0.66 and 0.67 of it in one of 7.3 mm (NASA TN D-3428). Dense graphite: 0.31 and 0.24 mm there (0.52 and 0.46 mm behind the hotter gas), model and report.
 * Carbon-carbon comes close to bulk graphite and is smoother when eroded, and loses a third to a half of what the phenolics lose (NASA SP-8115, pp. 39 and 50). Pyrolytic graphite resists better than both (p. 94), and no number is published. Char of carbon phenolic: 1,207 kg/m³ (NTRS 20230009322).
 * Silica phenolic lets go near 2,200 K (NASA CR-72080, fig. 17) and loses 0.40 to 0.46 mm/s at 3.1 MPa in a 36 mm throat (NASA CR-72641): `q` is fitted to that, with the heating of the material behind left to the march. Glass takes the same share less.
 * Dense tungsten lost 0.09 to 0.13 mm where moulded graphite lost 0.77. Molybdenum lost nothing there, and 1.24 mm behind a flame 1,700 °F above its melting point (NASA TN D-3428): its `react` and `oxid` stand between the two, and no firing here reaches its melting point, so its `q` is only chosen.
 * Low-density carbon phenolic: the char goes with its density, and the depth lost with it. In the entrance and the exit cone of a small motor with a graphite throat it lost 0.23 mm/s, two usual ones 0.11 and 0.13, and the report calls all three equal to the standard (NASA CR-72641, pp. 7 and 10). GAME: half as much again stands between equal and double.
 * Pyrolytic graphite has the chemistry of bulk graphite: what it loses less comes from its conductivity alone, which keeps its face cool. */
const LOSS = { graphite: carbon(1750, 2, 1.15, 1, 203), fine: carbon(1830, 0.6, 1.05, 1.4, 203), cc: carbon(1750, 1.2, 1.05, 1.6), pyro: carbon(2210, 2, 1, 1.3, 381), cphen: char(1200, 1.25, 0.1, 0.6), cotton: char(550, 1.5, 0.15, 0.25), ldphen: char(850, 1.35, 0.1, 0.4), sphen: melt(1700, 2200, 8.1e6), gphen: melt(1940, 1900, 6.6e6),
  tungsten: metal(19300, 3683, 30e6, 0.06, 8, 190), wcu: metal(17000, 3683, 30e6, 0.15, 5, 190), moly: { ...metal(10200, 2896, 6e6, 4, 6, 190), react: 0.15 } };
/** A carbon on its way from 20 to 1,730 °C: on the mean half of its conductivity at room temperature, and 1,720 J/kg·K where the library has 710. Measured on a dense graphite (NTRS 19690030691, figs. 11 and 12); the same share for the other graphites is GAME, and so are three quarters for carbon-carbon. Pyrolytic graphite has 346, 199 and 69 W/m·K in the plane of the washers at 20, 538 and 2,204 °C (NASA SP-8115), so 164 on the mean, and 921 J/kg·K cold. No firing says what a throat of it loses. The metals: NASA SNP-HDBK-0008, tables of 3.1.1 and 3.2.1. */
const HOT = (k: number): [number, number] => [k / 2, 1720];
/** `loss`: how the gas takes it (erosion.ts). The library's erosion rates are not used: the loss comes out of the wall, the gas and these numbers. */
export interface HotStock extends Stock { heat: Solid; loss: Loss; look: 'graphite' | 'weave' | 'metal'; color: number }
export const INSERTS: Record<string, HotStock> = {
  graphite: { name: 'Bulk graphite', lib: 'Bulk graphite (ATJ)', heat: { k: 95, rho: 1750, cp: 710, hot: HOT(95) }, loss: LOSS.graphite, look: 'graphite', color: 0x3a3d42 },
  fine: { name: 'Fine-grained graphite', lib: 'Graphite SIGRAFINE R4550 (isostatic)', game: 'cp', heat: { k: 105, rho: 1830, cp: 710, hot: HOT(105) }, loss: LOSS.fine, look: 'graphite', color: 0x34373c },
  cc: { name: 'Carbon-carbon', lib: 'Carbon-carbon (2D / 3D)', heat: { k: 40, rho: 1750, cp: 1200, hot: [30, 1720] }, loss: LOSS.cc, look: 'weave', color: 0x3c3a3a },
  pyro: { name: 'Pyrolytic graphite washers', lib: 'Pyrolytic graphite (plate, a direction)', heat: { k: 346, rho: 2210, cp: 921, hot: [164, 1720] }, loss: LOSS.pyro, look: 'graphite', color: 0x2c2f35 },
  tungsten: { name: 'Tungsten', lib: 'Tungsten (pure, wrought)', heat: { k: 170, rho: 19300, cp: 134, hot: [123, 152] }, loss: LOSS.tungsten, look: 'metal', color: 0x8f949a },
  wcu: { name: 'Tungsten-copper', lib: 'Tungsten-copper (W-10Cu, infiltrated)', game: 'cp', heat: { k: 180, rho: 17000, cp: 160, hot: [130, 182] }, loss: LOSS.wcu, look: 'metal', color: 0xa08873 },
  moly: { name: 'Molybdenum', lib: 'Molybdenum (pure, stress relieved)', heat: { k: 138, rho: 10200, cp: 249, hot: [110, 310] }, loss: LOSS.moly, look: 'metal', color: 0x9b9fa6 },
  cphen: { name: 'Carbon phenolic', lib: 'Carbon phenolic (ablative)', heat: { k: 0.8, rho: 1450, cp: 1600 }, loss: LOSS.cphen, look: 'weave', color: 0x33302e },
  moulded: { name: 'Moulded silica phenolic', lib: 'Silica phenolic (ablative)', heat: { k: 0.52, rho: 1700, cp: 1200 }, loss: LOSS.sphen, look: 'weave', color: 0xa98f68 },
};
export const CONES: Record<string, HotStock> = {
  cphen: { name: 'Carbon phenolic', lib: 'Carbon phenolic (ablative)', heat: { k: 0.8, rho: 1450, cp: 1600 }, loss: LOSS.cphen, look: 'weave', color: 0x33302e },
  ldphen: { name: 'Low-density carbon phenolic', lib: 'Low-density carbon phenolic (ablative)', heat: { k: 0.67, rho: 1200, cp: 1500 }, loss: LOSS.ldphen, look: 'weave', color: 0x3d3a38 },
  sphen: { name: 'Silica phenolic', lib: 'Silica phenolic (ablative)', heat: { k: 0.52, rho: 1700, cp: 1200 }, loss: LOSS.sphen, look: 'weave', color: 0xa98f68 },
  gphen: { name: 'Glass phenolic', lib: 'Glass phenolic (ablative)', heat: { k: 0.28, rho: 1940, cp: 921 }, loss: LOSS.gphen, look: 'weave', color: 0x8b7a4c },
  cotton: { name: 'Cotton phenolic', lib: 'Tufnol Carp cotton/phenolic (PF CC 305)', heat: { k: 0.37, rho: 1360, cp: 1500 }, loss: LOSS.cotton, look: 'weave', color: 0x8a5a33 },
  block: { name: 'Bulk graphite', lib: 'Bulk graphite (ATJ)', heat: { k: 95, rho: 1750, cp: 710, hot: HOT(95) }, loss: LOSS.graphite, look: 'graphite', color: 0x3a3d42 },
  cc: { name: 'Carbon-carbon', lib: 'Carbon-carbon (2D / 3D)', heat: { k: 40, rho: 1750, cp: 1200, hot: [30, 1720] }, loss: LOSS.cc, look: 'weave', color: 0x3c3a3a },
};
/**
 * What the making and the fracture of a case metal need. From the library: yield strength (MPa), K_IC (MPa·√m), E (MPa), Poisson's
 * ratio, expansion (1/K), if it can be welded, and how easy it is to cut (1 hard, 5 easy). `cold` is the share of K_IC that is left
 * at −40 °C: 0.8 for the steels, the example of the proof-testing page, and 1 for the others (a game value). Where a metal has another share than
 * its family, that is a game value too: less for 300M, which has little toughness to begin with, and more for the nickel steel HP 9-4-30.
 */
export interface Toughness { fty: number; kic: number; E: number; nu: number; alpha: number; weld: boolean; cut: number; cold: number }
export const TOUGH: Record<string, Toughness> = {
  d6ac: { fty: 1310, kic: 70, E: 205e3, nu: 0.29, alpha: 13.2e-6, weld: true, cut: 3, cold: 0.8 }, maraging: { fty: 1690, kic: 100, E: 186e3, nu: 0.29, alpha: 9.7e-6, weld: true, cut: 3, cold: 0.8 },
  s300m: { fty: 1586, kic: 65, E: 205e3, nu: 0.29, alpha: 11.3e-6, weld: false, cut: 2, cold: 0.7 }, hp9430: { fty: 1310, kic: 143, E: 200e3, nu: 0.29, alpha: 11.9e-6, weld: true, cut: 3, cold: 0.9 },
  cdv: { fty: 790, kic: 90, E: 205e3, nu: 0.29, alpha: 12.5e-6, weld: true, cut: 4, cold: 0.85 }, s4130: { fty: 517, kic: 110, E: 205e3, nu: 0.29, alpha: 12.2e-6, weld: true, cut: 4, cold: 0.8 },
  ph174: { fty: 1000, kic: 60, E: 196e3, nu: 0.29, alpha: 10.8e-6, weld: true, cut: 3, cold: 0.8 }, titanium: { fty: 880, kic: 75, E: 114e3, nu: 0.34, alpha: 8.6e-6, weld: true, cut: 2, cold: 1 },
  tista: { fty: 1100, kic: 43, E: 114e3, nu: 0.33, alpha: 8.6e-6, weld: true, cut: 2, cold: 0.9 }, aluminium: { fty: 500, kic: 26, E: 72e3, nu: 0.33, alpha: 23.4e-6, weld: false, cut: 4, cold: 1 },
  al7068: { fty: 655, kic: 27.5, E: 73.1e3, nu: 0.33, alpha: 23.4e-6, weld: false, cut: 4, cold: 1 }, al2219: { fty: 393, kic: 29.7, E: 73e3, nu: 0.33, alpha: 22.3e-6, weld: true, cut: 4, cold: 1 },
  alli: { fty: 525, kic: 30, E: 76e3, nu: 0.33, alpha: 22e-6, weld: true, cut: 3, cold: 1 }, al6061: { fty: 275, kic: 29, E: 69e3, nu: 0.33, alpha: 23.6e-6, weld: true, cut: 5, cold: 1 },
  mg: { fty: 260, kic: 14, E: 45e3, nu: 0.35, alpha: 26e-6, weld: false, cut: 5, cold: 1 }, inconel: { fty: 1100, kic: 110, E: 200e3, nu: 0.29, alpha: 13e-6, weld: true, cut: 1, cold: 1 },
};
/** Stiffness of the fibres of a wound case, MPa: the values of the composite-cases page. */
export const FIBRE_E: Record<string, number> = { carbon: 230e3, t800: 294e3, bmi: 181e3, aramid: 124e3, glass: 86.9e3 }; // bmi: read back from the 110 GPa of its tape
/** The metal of a closure in one word, for a sentence. */
export const metalWord = (s: Stock) => (/steel/i.test(s.name) ? 'steel' : s.name.split(/[ ,-]/)[0].toLowerCase());
export interface ClosureStock extends Stock { uts: number; heat: Solid; color: number }
export const CLOSURES: Record<string, ClosureStock> = {
  al: { name: 'Aluminium 7075-T6', lib: 'Al 7075-T6', game: 'cp', uts: 570, heat: { k: 130, rho: 2810, cp: 900 }, color: 0xd8dde0 },
  al7068: { name: 'Aluminium 7068-T6511', lib: 'Al 7068-T6511', game: 'cp', uts: 683, heat: { k: 125, rho: 2850, cp: 900 }, color: 0xd4d9dc },
  al6082: { name: 'Aluminium 6082-T6', lib: 'Al 6082-T6', game: 'cp', uts: 310, heat: { k: 170, rho: 2700, cp: 900 }, color: 0xd2d8dd },
  mg: { name: 'Magnesium ZK60A-T5', lib: 'Mg ZK60A-T5', uts: 340, heat: { k: 121, rho: 1830, cp: 1025 }, color: 0xcac8be },
  ti: { name: 'Titanium 6Al-4V', lib: 'Ti-6Al-4V (Gr 5)', uts: 950, heat: { k: 6.7, rho: 4430, cp: 526, warm: TI_CP }, color: 0xa89f97 },
  steel: { name: '4130 steel', lib: '4130 (25CrMo4)', uts: 655, heat: { k: 42, rho: 7850, cp: 477, warm: STEEL_CP }, color: 0x9aa3ab },
  d6ac: { name: 'D6AC steel', lib: 'D6AC (AMS 6431)', game: 'cp', uts: 1520, heat: { k: 43, rho: 7850, cp: 480, warm: STEEL_CP }, color: 0xa7b0b8 },
};
/** O-ring rubbers, with the usual temperature range of a static seal (typical values, not a limit for a real seal). `code`: the compound of the O-ring page that the range is from. */
export const SEALS: Record<string, Stock & { min: number; max: number; color: number; code?: string }> = {
  fkm: { name: 'FKM (Viton)', code: 'FKM', min: -20, max: 200, color: 0x7a4a2c }, epdm: { name: 'EPDM', code: 'EPDM', min: -50, max: 150, color: 0x5b3f8f }, nbr: { name: 'Nitrile (NBR)', code: 'NBR', min: -34, max: 100, color: 0x23262a }, vmq: { name: 'Silicone (VMQ)', code: 'VMQ', min: -54, max: 204, color: 0xd8432a },
  hnbr: { name: 'HNBR (hydrogenated nitrile)', code: 'HNBR', min: -30, max: 150, color: 0x2f5b46 }, fvmq: { name: 'Fluorosilicone (FVMQ)', code: 'FVMQ', min: -60, max: 175, color: 0x3f6fa8 }, ffkm: { name: 'Perfluoroelastomer (FFKM)', code: 'FFKM', min: -15, max: 275, color: 0x16181a },
};
/** Tensile stress area of coarse metric threads, mm², and the strength of the bolt classes, MPa (ISO 898-1). */
export const BOLT_AREA: Record<number, number> = { 5: 14.2, 6: 20.1, 8: 36.6, 10: 58, 12: 84.3, 16: 157, 20: 245, 24: 353,
  3: 5.03, 4: 8.78, 30: 561, 36: 817, 42: 1120, 48: 1470, 56: 2030 }; // for cases under 80 mm and over 400 mm (threadsFor in span.ts)
export const BOLT_CLASS: Record<string, number> = { '8.8': 800, '10.9': 1040, '12.9': 1220 };
/** Above M16 class 8.8 is rolled from a steel that hardens deeper, and the norm gives it more. */
export const boltUts = (cls: string, size: number): number => (cls === '8.8' && size > 16 ? 830 : BOLT_CLASS[cls]);

/** Stiffness (MPa), Poisson's ratio and yield strength (MPa) of the metals, for the stress view. The keys are those of CASE_METALS and CLOSURES. */
export interface Springy { E: number; nu: number; fy: number }
export const ELASTIC: Record<string, Springy> = {
  d6ac: { E: 205000, nu: 0.29, fy: 1310 }, maraging: { E: 186000, nu: 0.29, fy: 1690 }, s4130: { E: 205000, nu: 0.29, fy: 517 }, titanium: { E: 114000, nu: 0.34, fy: 880 }, aluminium: { E: 72000, nu: 0.33, fy: 500 }, al2219: { E: 73000, nu: 0.33, fy: 393 }, inconel: { E: 200000, nu: 0.29, fy: 1100 },
  cdv: { E: 205000, nu: 0.29, fy: 790 }, tista: { E: 114000, nu: 0.33, fy: 1100 }, al6061: { E: 69000, nu: 0.33, fy: 275 }, s300m: { E: 205000, nu: 0.29, fy: 1586 }, hp9430: { E: 200000, nu: 0.29, fy: 1310 }, ph174: { E: 196000, nu: 0.29, fy: 1000 }, al7068: { E: 73100, nu: 0.33, fy: 655 }, alli: { E: 76000, nu: 0.33, fy: 525 }, mg: { E: 45000, nu: 0.35, fy: 260 },
  al6082: { E: 70000, nu: 0.33, fy: 260 }, al: { E: 72000, nu: 0.33, fy: 500 }, ti: { E: 114000, nu: 0.34, fy: 880 }, steel: { E: 205000, nu: 0.29, fy: 517 },
};
/**
 * The layers of a wound case, MPa. The fibre is that of composite.ts and fills 0.6 of the layer, so along it E1 = 0.6 E + 0.4
 * × 3500 (epoxy). `E2`, `G12` and `nu12` are typical textbook values for such a layer, and are not in the site's library. The fibre of the
 * bismaleimide tape is read back from the finished layer in the library, 1740 MPa and 110 GPa, with the same shares.
 */
export interface Layer { fibre: number; Ef: number; E1: number; E2: number; G12: number; nu12: number } // fibre: its strength
const layer = (fibre: number, Ef: number, E2: number, G12: number, nu12: number): Layer => ({ fibre, Ef, E1: 0.6 * Ef + 0.4 * 3500, E2, G12, nu12 });
export const LAYERS: Record<string, Layer> = { carbon: layer(4900, 230000, 8500, 4500, 0.3), t800: layer(5880, 294000, 8000, 4500, 0.3), bmi: layer(3625, 181000, 9000, 4500, 0.3), aramid: layer(3600, 124000, 5500, 2100, 0.34), glass: layer(4000, 86900, 13000, 5000, 0.28) };

/** Colours for the case. They change the look only. */
export const PAINTS: Record<string, { name: string; color: number }> = {
  bare: { name: 'Bare', color: 0 }, white: { name: 'White', color: 0xb9bdbc }, grey: { name: 'Light grey', color: 0x8d989f }, green: { name: 'Olive green', color: 0x4d5636 }, sand: { name: 'Sand', color: 0xb59b6c },
  blue: { name: 'Blue', color: 0x1f4f86 }, red: { name: 'Red', color: 0xb3261b }, orange: { name: 'Orange', color: 0xe0701a }, yellow: { name: 'Yellow', color: 0xe3b51f }, black: { name: 'Black', color: 0x191b1d },
};

export interface Propellant { name: string; about: string; rhoP: number; a: number; n: number; cStar: number; gamma: number; sigmaP: number; tFlame: number; ash: number; vapour: number; glow: number; range: [number, number]; ox: number }
const mix = (name: string, about: string, rhoP: number, r7: number, n: number, cStar: number, gamma: number, sigmaP: number, tFlame: number, ash: number, vapour: number, glow: number, range: [number, number], ox: number): Propellant => ({ name, about, rhoP, a: r7 / 7 ** n, n, cStar, gamma, sigmaP, tFlame, ash, vapour, glow, range, ox });
/** Density kg/m³, rate mm/s, c* m/s, flame K. `ash` is the share of the exhaust that is solid particles,
 * `vapour` the share that can turn to droplets in humid air (both game values), and `glow` is for the picture: 1 is propellant A.
 * `range`: the pressures, MPa, over which the burn law counts as measured, also game values. Outside them it is a guess.
 * `ox`: how much carbon the oxidising gases in the exhaust can take, kg for each kg of exhaust: the one number of the gas that the wear of a carbon throat needs (erosion.ts). A game value: these propellants say nothing about
 * what is in them. It goes with the character of each: an exhaust full of particles has given its oxygen to them and has little left (0.065 to 0.1), a clean one has much (0.15 to 0.17), about 0.17 − 0.36 × `ash` and never under 0.065.
 * A is 0.07, so that bulk graphite behind it settles near 0.12 mm/s at 7 MPa, where published graphite inserts lie (0.08 to 0.10 mm/s); a published test exhaust with particles had 0.11 (NASA CR-72641, p. 19). */
export const PROPELLANTS: Record<string, Propellant> = {
  a: { name: 'Training propellant A', about: 'Balanced', rhoP: 1770, a: 4, n: 0.35, cStar: 1540, gamma: 1.2, sigmaP: 0.0013, tFlame: 3100, ash: 0.28, vapour: 0.05, glow: 1, range: [2, 15], ox: 0.07 },
  b: mix('Training propellant B', 'High energy, very smoky', 1820, 9.5, 0.38, 1590, 1.17, 0.0014, 3450, 0.35, 0.05, 1.35, [2, 20], 0.065),
  c: mix('Training propellant C', 'Low smoke', 1690, 8.5, 0.4, 1510, 1.22, 0.0018, 2950, 0.015, 0.12, 0.7, [3, 20], 0.16),
  d: mix('Training propellant D', 'Slow burning', 1760, 4.5, 0.25, 1520, 1.2, 0.001, 3000, 0.25, 0.05, 0.9, [1.5, 15], 0.08),
  e: mix('Training propellant E', 'Fast burning', 1780, 18, 0.45, 1550, 1.19, 0.002, 3200, 0.3, 0.06, 1.15, [3, 15], 0.07),
  f: mix('Training propellant F', 'Cool gas, easy on the nozzle', 1620, 6, 0.3, 1330, 1.26, 0.0022, 2150, 0.05, 0.02, 0.45, [1.5, 12], 0.15),
  g: mix('Training propellant G', 'Dense and hot: much push from a short case', 1870, 8, 0.36, 1580, 1.16, 0.0016, 3600, 0.4, 0.05, 1.45, [2, 18], 0.07),
  h: mix('Training propellant H', 'No smoke to see, and little energy', 1650, 7, 0.48, 1450, 1.25, 0.0017, 2550, 0.004, 0.02, 0.4, [4, 20], 0.17),
  i: mix('Training propellant I', 'Slow and cool, for a long burn', 1680, 3, 0.3, 1400, 1.25, 0.0014, 2350, 0.1, 0.03, 0.5, [1, 12], 0.13),
  j: mix('Training propellant J', 'Hardly reacts to the temperature', 1740, 6.5, 0.2, 1510, 1.21, 0.0008, 2900, 0.22, 0.05, 0.85, [2, 18], 0.09),
  k: mix('Training propellant K', 'High energy with little smoke, and dear', 1700, 11, 0.5, 1555, 1.2, 0.0019, 3400, 0.03, 0.12, 0.9, [5, 20], 0.16),
  l: mix('Training propellant L', 'Cheap, with less energy', 1720, 5.5, 0.42, 1485, 1.21, 0.0019, 2800, 0.18, 0.08, 0.8, [2, 12], 0.1),
};
