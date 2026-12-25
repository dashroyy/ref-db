import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { displayed, formulaList, rowOf, written, type Formula, type Offer } from '../src/lib/formulalist.ts';
import { cellOf, fits, hits, sheetText as fill, type Row } from '../src/lib/formulafind.ts';
import { codeName, equations, erfc, pythonText, sheetParts, show, symbolsIn, toPython, toSheet, unitOf, value, type Sym } from '../src/lib/formula.ts';
import { FORMULAS, NOT_LISTED } from '../src/data/formulas.ts';
import { TOOLS } from '../src/data/tools.ts';
// the functions of the calculators
import { chamberTime, equilibriumPressure, massIn, pressureSensitivity, thrust } from '../src/lib/ballistics.ts';
import { drop } from '../src/lib/duty.ts';
import { sealPair } from '../src/lib/risk.ts';
import { diffusionTime, hjP } from '../src/lib/metallurgy.ts';
import { fatigueNotchFactor, marin, notchSensitivity, strainAmplitude, transitionReversals } from '../src/lib/fatigue.ts';
import { circularPlate, column, lugChecks, secantStress, shearStress, shell, type Section } from '../src/lib/handcalc.ts';
import { basisValues } from '../src/lib/allowables.ts';
import { marginOfSafety, reserveFactor } from '../src/lib/margins.ts';
import { galvanicAttack, mmPerYear } from '../src/lib/galvanic.ts';
import { flawK, overstrainPressure, relax } from '../src/lib/residual.ts';
import { motorPerformance } from '../src/lib/massfraction.ts';
import { burnBack, performance } from '../src/lib/grain.ts';
import { aftFlux, constantPort, gammaFn, mukundaPaul, subsonicMach, thresholdFlux } from '../src/lib/erosive.ts';
import { longitudinal, optimumDiameter, transverse } from '../src/lib/instability.ts';
import { steadyCharDepth, thetaMoving } from '../src/lib/insulation.ts';
import * as nozzle from '../src/lib/nozzle.ts';
import * as tvc from '../src/lib/tvc.ts';
import { discLessCircle, filar, G0, trimAngle, weighTwo } from '../src/lib/massprops.ts';
import { aeroHeating } from '../src/lib/aeroheating.ts';
import * as pv from '../src/lib/pv.ts';
import * as load from '../src/lib/loadpath.ts';
import { biot, lumpedTimeTo, timeConstant } from '../src/lib/thermal.ts';
import { bondedOverlap, fitChange, fitPressure, thinLayerStress } from '../src/lib/expansion.ts';
import { externalShearArea, internalShearArea } from '../src/lib/threads.ts';
import { boltStiffness, jointState, loadFactor, memberStiffness, thermalPreload, torquePreload, type Thread } from '../src/lib/bolts.ts';
import { rampTorque, slipCapacity } from '../src/lib/locking.ts';
import { detectableLeak, radialGrowth } from '../src/lib/sealing.ts';
import { stretchedCs } from '../src/lib/oring.ts';
import { bucklingCheck, kdAxial, kdBending, lateralPressure, phi as shellPhi, sigmaClassical } from '../src/lib/buckling.ts';
import { folias, shapeQ, surfaceK, nrF, throughFailStress } from '../src/lib/lbb.ts';
import { miles, segmentArea } from '../src/lib/vibration.ts';
import { beamOnSupports, cradleStresses } from '../src/lib/handling.ts';
import { criticalDepth, gasEnergy, holdDrift, liquidEnergy, parisCycles, vesselEnergy } from '../src/lib/proof.ts';
import { EXAMPLE_FIRING, reduceFiring, syntheticFiring } from '../src/lib/firing.ts';
import { checkFiring, EXAMPLE_CHECK, nextMotor, rss } from '../src/lib/spread.ts';
import { interference, lowerBound } from '../src/lib/reliability.ts';
import { plasticTable, poissonFromEK } from '../src/lib/feacards.ts';
import { richardson, rosette } from '../src/lib/fea.ts';
import { requiredChange } from '../src/lib/correlation.ts';
import { accelerationFactor } from '../src/lib/ageing.ts';
import { penetration } from '../src/lib/thermalcycles.ts';
import { featureOfSize } from '../src/lib/gdt.ts';
import { datumShift } from '../src/lib/datums.ts';
import { clearanceShift, isoFit } from '../src/lib/fits.ts';
import { capability, linearStack } from '../src/lib/stack.ts';
import { smoothingLoss, turnedRoughness } from '../src/lib/surface.ts';
import { budget, gaugeRR, makeStudy, thermalError, tur } from '../src/lib/gauging.ts';
import { routeCost } from '../src/lib/process.ts';
import { unitCost } from '../src/lib/cost.ts';
import { cet, cycles, heatInput, preheat, t85, transverseShrinkage } from '../src/lib/weld.ts';
import { a50, pod } from '../src/lib/ndt.ts';
import { decay, molecularQ, viscousQ, type Gas } from '../src/lib/leak.ts';

const root = new URL('../src/content/docs/', import.meta.url);
const pages = new Map(readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.mdx?$/.test(f)).map((f) => f.replace(/\\/g, '/')).map((f) => [f.replace(/\.mdx?$/, ''), readFileSync(new URL(f, root), 'utf8')]));
const list = formulaList(pages), offers = list.flatMap((f) => f.offers.map((o) => ({ f, o, at: `${f.name}, equation ${o.n}` })));

const sheetText = (w: Parameters<typeof sheetParts>[0], first?: string) => fill(sheetParts(w), first);
type V = Record<string, number>;
const DEG = 180 / Math.PI, ATM = 0.101325;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** the values of the example, each moved by up to 12% */
const near = (o: Offer, hold: string[] = []): V => Object.fromEntries(o.in.map((s) => [s.code, hold.includes(s.code) ? s.eg! : s.eg === 0 ? rnd() * 0.01 : s.eg! * (0.88 + 0.24 * rnd())]));

// ---------- each equation that offers text, and the function of the calculator that must give the same value.
// A function takes values near the example. `cases` gives pairs of its own, for a function that works from other inputs. `tol` is
// wider only where the page rounds a constant or the function integrates in steps.
type Check = ((v: V) => number) | { tol?: number; hold?: string[]; f: (v: V) => number } | { tol?: number; cases: () => [V, number][] };
const gas = { gamma: 1.2, cStar: 1540, tFlame: 3200 }, flat = { rhoP: 1750, a: 5, n: 0.35, cStar: 1540, kn: 1 };
const sect = (v: V): Section => ({ A: v.A, I: v.I ?? 0, r: v.r ?? Math.sqrt(v.I / v.A), c: v.c, Q: v.Q, b: v.b, Z: 0 }) as unknown as Section;
const thread = (v: V): Thread => ({ d: v.d, P: v.P ?? 1.5, d2: v.d_2 ?? 9, d3: 8.16 }) as unknown as Thread;
const gasOf = (v: V) => ({ mu: v.mu ?? 1.96e-5, M: v.M ?? 0.004 }) as Gas;
const motor = (v: V) => motorPerformance({ propellant: v.m_p, inert: v.m_inert, payload: v.m_payload ?? 0, isp: v.I_sp ?? 245 });
const pads = (n: number, te = 1, ts = 0.5) => { const b = { R: 5000, ri: 55, ro: 85, n, te, ts }, L = { pc: 7, pa: 0.1, F: 15000, G: 0.6, K: Infinity, delta: 5 }; return { b, L, r: tvc.bearing(b as never, L as never) }; };
const firing = () => { const s = syntheticFiring(EXAMPLE_FIRING), r = { mp: s.mass, dPre: EXAMPLE_FIRING.d0, dPost: s.dEnd, web: 100 }, x = reduceFiring(s.trace, r as never) as unknown as Record<string, number>; return { mp: r.mp, x }; };

const CHECK: Record<string, Partial<Record<number, Check>>> = {
  'Burn rate against pressure (Saint-Robert’s law)': { 1: (v) => (massIn({ ...flat, a: v.a, n: v.n }, v.p_c) / flat.rhoP) * 1000 },
  'Chamber pressure from the burning area and the throat': { 2: (v) => equilibriumPressure({ rhoP: v.rho_p * 1e12, kn: v.A_b / v.A_t, a: v.a, n: v.n, cStar: v.c_star / 1000 }) },
  'Filling time of the chamber': { 1: { cases: () => [1.15, 1.2, 1.3].map((g) => [{ V: 0.007, c_star: 1500, A_t: 0.0014, Gamma2: gammaFn(g) ** 2 }, chamberTime(0.007, 0.0014, 1500, g)]) } },
  'Change of pressure from a small change of the burning area': { 1: (v) => pressureSensitivity(v.n) * v.dKn_over_Kn },
  'Thrust from the chamber pressure': { 1: (v) => thrust(v.C_F, v.p_c, v.A_t * 1e-6) },
  'Peak acceleration of a drop': { 1: (v) => drop({ h: v.v ** 2 / (2 * G0), tau: v.tau, e: v.e, mass: 1 }).A },
  'Failure of two redundant barriers with a common cause': { 1: (v) => sealPair({ q: v.Q, d: 0, c: 1, beta: v.beta, port: true }).pair },
  'Tempering parameter (Hollomon-Jaffe)': { 1: (v) => hjP(v.T - 273.15, v.t, v.C) },
  'Concentration under a surface after diffusion': { 1: { tol: 1e-6, cases: () => [0.2, 0.5, 0.8].map((share) => [{ x: 5e-4, D: 2.5e-11, t: diffusionTime(5e-4, 2.5e-11, share) }, share]) } },
  'Endurance limit of a real part (Marin factors)': { 1: { cases: () => ['ground', 'machined'].map((surface) => { const m = marin({ uts: 900, surface, dMm: 25, load: 'axial', kd: 0.9, reliability: '99', sePrime: 450 } as never); return [{ k_a: m.ka, k_b: m.kb, k_c: m.kc, k_d: m.kd, k_e: m.ke, Se_test: 450 }, m.se]; }) } },
  'Fatigue notch factor and notch sensitivity': { 1: (v) => fatigueNotchFactor(v.K_t, v.q), 2: { cases: () => [[1.5, 900, 'steel'], [0.4, 480, 'al']].map(([r, uts, f]) => { const n = notchSensitivity(r as number, uts as number, f as string); return [{ a: n.a, r: r as number }, n.q]; }) } },
  'Bending stress and shear stress of a beam': { 2: (v) => shearStress(v.V, sect(v)) },
  'Circular plate under pressure, edge free to turn': { 1: (v) => circularPlate('ss', v.q, v.a, v.t, 71000, v.nu).sigma },
  'Circular plate under pressure, clamped edge': { 1: (v) => circularPlate('clamped', v.q, v.a, v.t, 71000, 0.33).sigma },
  'Membrane stress of a thin cylinder on its mean radius': { 1: (v) => shell(v.p, v.r, v.t, 71000, 0.33).hoop, 2: (v) => shell(v.p, v.r, v.t, 71000, 0.33).axial },
  'Edge zone of a thin shell': { 1: (v) => shell(10, v.r, v.t, 71000, v.nu).beta },
  'Bending of a shell at a clamped edge': { 1: { cases: () => [[10, 150, 3], [4, 80, 1.2]].map(([p, r, t]) => { const s = shell(p, r, t, 205000, 0.29); return [{ E: 205000, r, nu: 0.29, w: s.growth }, s.edgeBend]; }) } },
  'Bending moment in the pin of a lug': { 1: (v) => (lugChecks({ P: v.P, t: v.t, g: v.g, t2: v.t_2, W: 60, D: 20, d: 20, e: 40, Ftu: 1, Fsu: 1, Fbru: 1, pinFsu: 1, pinFtu: 1 } as never)[4].stress * Math.PI * 20 ** 3) / 32 },
  'Bending stress of a round pin': { 1: (v) => lugChecks({ P: v.M, t: 4, g: 0, t2: 2, W: 60, D: 20, d: v.d, e: 40, Ftu: 1, Fsu: 1, Fbru: 1, pinFsu: 1, pinFtu: 1 } as never)[4].stress },
  'Buckling load of a slender column (Euler)': { 1: (v) => column(sect({ ...v, A: 600 }), v.L, v.K, v.E, 300).PcrEuler },
  'Buckling stress of a short column (Johnson)': { 1: (v) => column(sect({ ...v, A: 600 }), v.L, v.K, v.E, v.F_ty).johnson },
  'Stress of a column with an eccentric load (secant formula)': { 1: (v) => secantStress(v.P, sect(v), (2 * v.r * v.theta) / Math.sqrt(v.P / (205000 * v.A)), 1, 205000, v.e) },
  'Angle of the secant formula': { 1: (v) => { const s = secantStress(v.P, sect({ ...v, c: 20 }), v.L, v.K, v.E, 2); return Math.acos(((2 * 20) / v.r ** 2) / ((s * v.A) / v.P - 1)); } },
  'A-basis or B-basis value from tests': { 1: { cases: () => [[612, 620, 634, 641, 608, 617, 629, 622], [1010, 1032, 1055, 1041, 1018]].map((xs) => { const b = basisValues(xs) as unknown as Record<string, number>; return [{ x_mean: b.mean, k: b.kA, s: b.sd }, b.A]; }) } },
  'Margin of safety against an allowable': { 1: (v) => marginOfSafety(v.allowable, v.applied_stress, v.FS) },
  'Galvanic attack from the ratio of the areas': { 1: (v) => (galvanicAttack({ anode: 'al', cathodeArea: v.A_c, anodeArea: v.A_a, ic: v.i_c, wet: 1, years: 1 }) as unknown as Record<string, number>).ia, 2: (v) => mmPerYear(v.i_a, v.EW, v.rho) },
  'Residual stress that is left after a high load': { 1: { f: (v) => relax(v.sigma_res, v.sigma_max, 0, v.F_ty) } },
  'Stress intensity with a residual stress': { 1: (v) => flawK(v.sigma + v.sigma_res, v.a * 1000, v.Y) },
  'Autofrettage pressure of a thick cylinder': { 1: (v) => overstrainPressure(v.a, v.b, v.F_ty, v.c) },
  'Propellant mass fraction': { 1: (v) => motor(v).fraction },
  'Rocket equation': { 1: { hold: ['g_0'], f: (v) => motorPerformance({ propellant: v.m_0 - v.m_f, inert: 10, payload: v.m_f - 10, isp: v.I_sp }).dv }, 2: (v) => motor(v).m0, 3: (v) => motor({ ...v, m_p: 1 }).mf },
  'What one kilogram of inert mass costs': { 1: { cases: () => [[115, 25, 40], [20, 6, 9]].map(([p, i, l]) => { const m = motorPerformance({ propellant: p, inert: i, payload: l, isp: 245 }); return [{ I_sp: 245, g_0: G0, m_p: p, m_0: m.m0, m_f: m.mf }, -m.dvPerKgInert]; }) } },
  'Burning area of a BATES segment': { 1: { cases: () => { const g = burnBack({ od: 100, length: 150, segments: 1, burningEnds: 2, port: { kind: 'circular', d: 50 } } as never); return [0, 40, 100].map((i) => [{ d: 50, D: 100, L: 150, y: g.steps[i].y }, g.steps[i].burnArea]); } } },
  'Length of a neutral BATES segment': { 1: { tol: 1e-6, cases: () => [[100, 50], [90, 30]].map(([D, d]) => {
    // the length at which the burning area at the end is that at the start, from the calculator
    const diff = (L: number) => { const s = burnBack({ od: D, length: L, segments: 1, burningEnds: 2, port: { kind: 'circular', d } } as never, 4).steps, w = (D - d) / 2; return s[0].burnArea - Math.PI * D * (L - 2 * w); };
    let lo = D - d, hi = 5 * D; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (diff(m) > 0) lo = m; else hi = m; } return [{ D, d }, lo];
  }) } },
  'Pressure, burning time and thrust from the burning area': { 1: (v) => equilibriumPressure({ rhoP: v.rho_p * 1e12, kn: v.A_b / v.A_t, a: v.a, n: v.n, cStar: v.c_star / 1000 }), 2: (v) => flat.rhoP / (massIn({ ...flat, a: v.a, n: v.n }, v.p_c) * 1000), 3: (v) => thrust(v.C_F, v.p_c, v.A_t * 1e-6) },
  'Total impulse from the mass of propellant': { 1.2: { tol: 3e-3, cases: () => { const b = burnBack({ od: 100, length: 175, segments: 1, burningEnds: 2, port: { kind: 'circular', d: 50 } } as never, 400), p = performance(b, { rhoP: 1750, a: 5, n: 0.35, cStar: 1540 } as never, 14, 1.5) as unknown as Record<string, number>; return [[{ C_F: 1.5, c_star: 1540, m_p: b.propVolume * 1750e-9 }, p.impulse ?? p.totalImpulse]]; } } },
  'Mass flux at the end of the port': { 1: (v) => aftFlux(v.p_0 / 1e6, v.c_star, v.A_p / v.A_t) },
  'Pressure drop along the port': { 2: { cases: () => [1.5, 2, 4].map((r) => [{ gamma: 1.2, M_aft: subsonicMach(r, 1.2) }, constantPort(r, 1.2).staticDrop]) } },
  'Erosive burn rate (Mukunda and Paul)': {
    1: { cases: () => [1500, 2500].map((G) => { const m = mukundaPaul(G, 1750, 0.0057, 0.08, 9e-5); return [{ g: m.g, g_th: 35 }, m.eta]; }) },
    3: { cases: () => [1500, 2500].map((G) => { const m = mukundaPaul(G, 1750, 0.0057, 0.08, 9e-5); return [{ g_0: m.g0, Re_0: m.Re0 }, m.g]; }) },
  },
  'Mass flux at which erosive burning starts': { 1: (v) => thresholdFlux(v.rho_p, v.r_0, (v.Re_0 * 9e-5) / (v.rho_p * v.r_0), 9e-5) },
  'Acoustic frequencies of the chamber': { 1: (v) => longitudinal(v.n, v.a, v.L * 1000), 2: (v) => transverse(v.alpha_mn, v.a, v.D * 1000) },
  'Particle size that damps a frequency best': { 1: (v) => optimumDiameter(v.omega / (2 * Math.PI), v.rho_p, v.mu) / 1e6 },
  'Bulk mode and the characteristic length L*': { 2: { cases: () => [[{ L_star: 5, Gamma2: gammaFn(1.2) ** 2, c_star: 1540 }, chamberTime(5, 1, 1540, 1.2)]] }, 3: (v) => chamberTime(v.V, v.A_t, 1540, 1.2) / chamberTime(1, 1, 1540, 1.2) },
  'Heat that soaks into a thick wall': { 1: { tol: 1e-6, f: (v) => thetaMoving(v.x, v.t, 0, v.alpha) } },
  'Heat in a wall that erodes': { 1: { tol: 1e-6, f: (v) => thetaMoving(v.xi, v.t, v.v, v.alpha) } },
  'Steady thickness of the char': { 1: (v) => steadyCharDepth(v.v, v.alpha, v.theta_p) },
  'Pressure change from a change of the throat area': { 2: (v) => -pressureSensitivity(v.n) * v.dAt_over_At },
  'Area ratio, exit Mach number and exit pressure': { 1: { cases: () => [3, 8].map((e) => { const p = nozzle.nozzlePoint({ dt: 43, de: 43 * Math.sqrt(e), pc: 7, pa: ATM, g: 1.2, eps: e } as never) as unknown as Record<string, number>; return [{ A_e: (Math.PI * p.de ** 2) / 4, A_t: p.at }, e]; }) }, 1.2: (v) => nozzle.areaRatio(v.M_e, v.gamma), 2: (v) => nozzle.pressureRatio(v.M_e, v.gamma) },
  'Thrust coefficient of a nozzle': { 1: { cases: () => [[1.2, 8, 7], [1.25, 4, 3]].map(([g, eps, pc]) => { const c = nozzle.thrustCoefficient(g, eps, pc, ATM, 0.983); return [{ lam: 0.983, gamma: g, p_e: c.pe, p_c: pc, p_a: ATM, eps }, c.cf]; }) } },
  'Pressure at which the jet leaves the wall': { 1: { cases: () => [2, 5].map((pc) => [{ p_a: ATM, p_c: pc }, nozzle.separatedThrust(1.2, 30, pc, ATM).pSep]) } },
  'Heat transfer at the throat (Bartz)': { 1: { cases: () => [[7, 43, 1], [3, 120, 4]].map(([p, d, ratio]) => {
    const q = nozzle.gasProperties(gas as never) as unknown as Record<string, number>, w = nozzle.wallHeat({ pc: p, dt: d, gas: gas as never, tw: 2200, rc: 0.8 * d }, ratio, true), s = nozzle.propertyFactor(2200, gas.tFlame, w.M, gas.gamma);
    return [{ D_t: d / 1000, mu: q.mu, c_p: q.cp, Pr: q.Pr, p_c: p * 1e6, c_star: gas.cStar, r_c: (0.8 * d) / 1000, A_t: 1, A: ratio, sigma: s }, w.h];
  }) } },
  'Property factor of the Bartz correlation': { 1: { hold: ['k'], f: (v) => nozzle.propertyFactor(v.T_w, v.T_c, Math.sqrt((v.k - 1) / 0.1), 1.2) } },
  'Radiation from the gas to the wall': { 1: { cases: () => [0.4, 0.8].map((e) => { const w = nozzle.wallHeat({ pc: 7, dt: 43, gas: gas as never, tw: 2200, emissivity: e }, 4, false); return [{ eps: e, sigma_SB: 5.670374e-8, T_c: gas.tFlame, T_w: 2200 }, w.glow]; }) } },
  'Axial loads on the nozzle': { ...Object.fromEntries([1, 2].map((n) => [n, { cases: () => [[43, 122, 7, 120], [60, 130, 4, 150]].map(([dt, de, pc, ds]) => {
    const i = { dt, de, pc, pa: ATM, g: 1.2, thetaDeg: 15, eps: (de / dt) ** 2, ds }, r = nozzle.nozzleLoads(i as never), p = r.point as unknown as Record<string, number>, Ae = p.at * i.eps;
    return n === 1 ? [{ p_c: pc, p_a: ATM, d_s: ds, F: p.thrust }, r.joint] : [{ F_vac: p.thrust + ATM * Ae, I_t: r.It, p_a: ATM, A_e: Ae, A_t: p.at }, r.exitCone];
  }) }])) as Partial<Record<number, Check>> },
  'Side force, moment and axial loss of a turned nozzle': Object.fromEntries((['side', 'moment', 'loss'] as const).map((k, i) => [i + 1, (v: V) => tvc.authority({ F: v.F, delta: v.delta * DEG, L: (v.L ?? 1) * 1000, dm: 1, ycg: 1 })[k]])),
  'Nozzle angle that holds a misalignment': { 1: (v) => tvc.authority({ F: 1, delta: 5, L: v.L, dm: v.d_m, ycg: v.y_cg }).trim / DEG },
  'Axial load on a flexible bearing': { 1: (v) => tvc.blowOff(v.p_c, v.p_a, v.r_m, v.F) },
  'Pressure on the pads of a flexible bearing': { 1: { cases: () => { const { b, r } = pads(1); return [[{ F_ax: r.Fax, r_o: b.ro, r_i: b.ri }, r.pads[0].sigma]]; } } },
  'Compression modulus of a bonded rubber pad': { 1: (v) => tvc.compressionModulus(v.G, v.S) },
  'Shear of a rubber pad from the compression': { 1: { cases: () => pads(3).r.pads.map((p) => [{ S: p.S, sigma: p.sigma, G: 0.6 }, p.gammaC]) } },
  // the pads of a stack are not at the same radius: far from the pivot, that difference is small
  'Shear of a rubber pad from the turn': { 1: { tol: 4e-3, cases: () => [1, 4, 7].map((n) => { const { b, L, r } = pads(n); return [{ R: b.R, delta: L.delta / DEG, n, t_e: b.te }, r.pads[(n - 1) / 2 | 0].gammaR]; }) } },
  'Stiffness of one pad against the turn': { 1: (v) => tvc.padStiffness(v.G, v.R, v.t_e, v.c_1, v.c_2) },
  'Stress of a shim between two pads': { 1: { tol: 2e-3, cases: () => { const { b, r } = pads(3); return [[{ sigma: r.pads[1].sigma, t_e: b.te, t_s: b.ts }, r.shims[0] / 2]]; } } },
  'Largest offset of the centre of gravity, at web burnout': { 1: (v) => (v.rho_p * v.L * Math.abs(discLessCircle(v.R, v.R - v.e, v.e).mom)) / v.m_web },
  'Thrust misalignment and the angle that trims it': { 1: (v) => tvc.authority({ F: v.F, delta: 5, L: 5000, dm: v.d * 1000, ycg: v.y_bar * 1000 }).disturb, 2: (v) => trimAngle(v.d, v.y_bar, v.L) / DEG },
  'Centre of gravity from two scales': { 1: (v) => { const w = weighTwo(v.W_1, v.x_1, v.W_2, v.x_2) as unknown as Record<string, number>; return w.x; } },
  'Moment of inertia from a filar pendulum': { 1: { hold: ['g'], f: (v) => filar(v.m, v.r, v.h, v.T) } },
  'Recovery temperature of a wall in high-speed flow': { 1: { cases: () => [[2, 5, false], [4, 10, true]].map(([M, h, lam]) => { const a = aeroHeating({ mach: M as number, hKm: h as number, x: 1, Tw: 350, laminar: lam as boolean }); return [{ T_inf: a.T, r: a.r, gamma: 1.4, M: M as number }, a.Tr]; }) } },
  'Reference temperature (Eckert)': { 1: { cases: () => [2, 4].map((M) => { const a = aeroHeating({ mach: M, hKm: 10, x: 1, Tw: 350 }); return [{ T_inf: a.T, T_w: 350, T_r: a.Tr }, a.Ts]; }) } },
  'Hoop stress and axial stress of a thin cylinder': { 1: (v) => pv.hoopThin(v.p, v.r, v.t), 2: (v) => shell(v.p, v.r, v.t, 1, 0.3).axial },
  'Thick cylinder: hoop stress at the bore, and the wall (Lamé)': { 1: { hold: ['r_o', 'r_i'], f: (v) => pv.hoopLame(v.p, v.r_i, v.r_o) }, 2: (v) => pv.tLame(v.p, v.r_i, v.sigma) },
  'Thick cylinder: von Mises stress at the bore': { 1: { hold: ['r_o', 'r_i'], f: (v) => pv.misesLame(v.p, v.r_i, v.r_o) } },
  'Critical crack through the wall (Irwin)': { 1: (v) => pv.criticalCrackMm(v.K_IC, v.sigma_h) / 1000 },
  'End load of a closure': { 1: (v) => load.endLoad(v.p, v.D) },
  'Thrust as a load on the structure': { 1: (v) => load.thrust(v.C_F, v.p, Math.sqrt((4 * v.A_t) / Math.PI)) },
  'Thrust that goes through the forward skirt': { 1: (v) => load.flightLoads(v.F, v.m_motor, v.m_ahead).skirt },
  'Bolt with the most load at an attach ring': { 1: { hold: ['n'], f: (v) => load.ringBoltLoads(v.P, v.M, v.n, v.D_b).maxTension } },
  'Load that two paths share': { 1: (v) => load.shareLoad(v.P, { k: v.k_1 } as never, { k: v.k_2 } as never).f1 },
  'Force from a misfit between two paths': { 1: (v) => load.mismatchForce(v.delta, { k: v.k_1 } as never, { k: v.k_2 } as never) },
  'Heating or cooling of a part at one temperature': { 2: { cases: () => [90, 60, 40].map((T) => [{ t: lumpedTimeTo(75, 20, 100, T) as number, tau: 75 }, (T - 100) / (20 - 100)]) }, 3: (v) => timeConstant('slab', [{ mat: { rho: v.rho, cp: v.c, k: 1 }, thickness: v.V / v.A }], v.h), 3.2: (v) => timeConstant('slab', [{ mat: { rho: v.rho, cp: v.c, k: 1 }, thickness: v.L_c }], v.h) },
  'Biot number': { 1: (v) => biot('slab', [{ mat: { rho: 1, cp: 1, k: v.k }, thickness: v.L_c }], v.h) },
  'Thermal stress of a part held in one direction': { 1: (v) => thinLayerStress(v.E, 0, v.alpha, 0, v.dT) },
  'Thermal stress of a part held in a plane': { 1: (v) => thinLayerStress(v.E, v.nu, v.alpha, 0, v.dT) },
  'Change of a fit with temperature': { 1: (v) => fitChange(v.d, v.alpha_inner, v.alpha_outer, v.dT) },
  'Pressure of an interference fit': { 1: (v) => fitPressure(v.delta, { d: v.d, D: v.D, di: v.d_i, Eo: v.E_o, nuo: v.nu_o, Ei: v.E_i, nui: v.nu_i } as never) },
  'Shear at the end of a bonded overlap from temperature': { 1: { cases: () => [30, 60].map((L) => { const b = bondedOverlap(205000, 2, 71000, 3, 1000, 0.2, L, 1.1e-5, 80); return [{ G: 1000, t_a: 0.2, dalpha: 1.1e-5, dT: 80, beta: b.beta, L }, b.tauMax]; }) } },
  'Shear-lag parameter of a bonded overlap': { 1: (v) => bondedOverlap(v.E_1, v.t_1, v.E_2, v.t_2, v.G, v.t_a, 50, 1e-5, 80).beta ** 2 },
  'Shear area of an internal thread': { 1: { hold: ['d_min', 'D_2_max'], f: (v) => internalShearArea(thread({ d: 10, P: v.P }), v.L_e, { dMin: v.d_min, D2Max: v.D_2_max }) } },
  'Shear area of a bolt thread': { 1: { hold: ['D_1_max', 'd_2_min'], f: (v) => externalShearArea(thread({ d: 10, P: v.P }), v.L_e, { D1Max: v.D_1_max, d2Min: v.d_2_min }) } },
  'Tightening torque and preload': { 1: (v) => v.F_i / torquePreload(1, thread({ ...v, d: 10 }), v.mu_t, v.mu_b, v.D_km + 2, v.D_km - 2).F, 1.2: { cases: () => [0.1, 0.16].map((mu) => { const t = thread({ d: 10, P: 1.5, d_2: 9.026 }), r = torquePreload(50000, t, mu, mu, 15.5, 11); return [{ K: r.K, F_i: r.F, d: 10 }, 50000]; }) } },
  'Stiffness of a bolt': { 1: { cases: () => [[30, 20], [45, 0]].map(([grip, ls]) => { const t = thread({ d: 10 }); return [{ E_b: 205000, d: 10, A_d: (Math.PI / 4) * 100, A_d3: (Math.PI / 4) * (t as unknown as V).d3 ** 2, l_s: ls, l_t: grip - ls }, 1 / boltStiffness(t, 205000, grip, ls)]; }) } },
  'Stiffness of the clamped parts': { 1: { hold: ['d', 'd_w'], f: (v) => memberStiffness(v.d, v.d_w, v.l, v.E_m) } },
  'Load factor and separation load of a bolted joint': { 1: (v) => loadFactor(v.k_b, v.k_m), 2: (v) => jointState(v.F_i, 0, v.Phi).Psep },
  'Bolt load and clamp load under an external load': { 1: (v) => jointState(v.F_i, v.P, v.Phi).bolt, 2: (v) => jointState(v.F_i, v.P, v.Phi).clamp },
  'Change of the preload with temperature': { 1: (v) => thermalPreload(v.dT, v.alpha_m, v.alpha_b, v.l, v.k_b, v.k_m) },
  'Loss of preload from embedding': { 1: (v) => thermalPreload(1, v.f_Z, 0, 1, v.k_b, v.k_m) }, // a length f_Z that the two springs lose
  'Load of one bolt of a pressure closure': { 1: { hold: ['n'], f: (v) => load.endLoad(v.p, v.D_s) / v.n } },
  'Torque that turns a nut back during slip': { 1: (v) => rampTorque(v.F_i, thread({ d: 10, P: v.P })) },
  'Transverse load at which a bolted joint slips': { 1: (v) => slipCapacity(jointState(v.F_i_min, v.P, v.Phi).clamp, v.mu_T, v.q) },
  'Growth of the bore of a case under pressure': { 1: (v) => radialGrowth(v.p, v.r, v.t, v.E, v.nu) },
  'Leak rate from the pressure drop at a leak-check port': { 1: (v) => detectableLeak(v.V, v.dp * 101.325, v.t) },
  'Section of a stretched O-ring': { 1: (v) => stretchedCs(v.d, v.stretch) },
  'Margin of safety': { 1: (v) => marginOfSafety(v.allowable, v.applied, v.k) },
  'Interaction of combined loads': { 1: (v) => 1 / reserveFactor(v.allowable, v.applied, v.k) },
  'Classical buckling stress of a cylinder': { 1: (v) => sigmaClassical(v.E, v.t, v.r, v.nu) },
  'Knockdown factors of a cylinder (NASA SP-8007)': { 1: (v) => kdAxial((16 * v.phi) ** 2, 1), 2: (v) => kdBending((16 * v.phi) ** 2, 1), 3: (v) => shellPhi(v.r, v.t) },
  'Bending stress of a thin cylinder': { 1: (v) => bucklingCheck({ E: 71000, nu: 0.3, r: v.r, t: v.t, L: 500, yieldStrength: 300, P: 0, M: v.M, q: 0 } as never).bending.stress },
  'Buckling of a cylinder under external pressure': { 1: (v) => { const L = Math.sqrt((v.Z * v.r * v.t) / Math.sqrt(1 - v.nu ** 2)); return lateralPressure(v.E, v.t, v.r, L, v.nu).pMod * (L / v.L) ** 2; }, 2: (v) => lateralPressure(71000, v.t, v.r, v.L, v.nu).Z },
  'Buckling under combined loads': { 1: { cases: () => { const b = bucklingCheck({ E: 71000, nu: 0.3, r: 300, t: 2, L: 500, yieldStrength: 300, P: 50000, M: 1e7, q: 0.01 } as never); return [[{ applied: b.axial.stress, allowable: b.axial.allow }, b.axial.R], [{ applied: b.bending.stress, allowable: b.bending.allow }, b.bending.R]]; } } },
  'Stress intensity of a surface crack (Newman and Raju)': { 1: { cases: () => [[1, 2], [1.5, 5]].map(([a, c]) => { const K = surfaceK(500, a, c, 3) as unknown as Record<string, number>; return [{ sigma: 500, a: a / 1000, Q: shapeQ(a / c), F_NR: nrF(a / c, a / 3, Math.PI / 2) }, K.KA]; }) }, 2: (v) => shapeQ(v.a / v.c) },
  'Stress intensity of a through crack in a cylinder': { 1: { cases: () => [2, 6].map((c) => { const t = throughFailStress(c, 150, 3, 90, 1000); return [{ M: t.M, sigma: t.lefm, c: c / 1000 }, 90]; }) }, 2: { cases: () => [2, 8, 20].map((c) => [{ z: (2 * c) ** 2 / (300 * 3) }, folias(c, 150, 3)]) }, 3: { tol: 1e-6, cases: () => [6, 20].map((c) => { const y = folias(c, 150, 3) ** 2 - 1; return [{ c: c / 1000, D: 0.3, t: 0.003 }, (0.6275 - Math.sqrt(0.6275 ** 2 - 4 * 0.003375 * y)) / (2 * 0.003375)]; }) } },
  'Mean square of one segment of a random spectrum': { 1: (v) => segmentArea({ f: v.f_1, a: v.a_1 }, { f: v.f_2, a: v.a_1 * (v.f_2 / v.f_1) ** v.n }) },
  'Response of one mode to random vibration (Miles)': { 1: (v) => miles(v.f_n, v.Q, v.ASD) },
  'Strain-life curve and the transition life': { 1: (v) => strainAmplitude(2 * v.N_f, v.sigma_f / v.E, v.b, v.eps_f, v.c), 2: (v) => transitionReversals(v.sigma_f / v.E, v.b, v.eps_f, v.c) },
  'Bending of a motor on two supports': { 1: (v) => beamOnSupports({ mass: (v.w * 1500) / G0, n: 1, L: 1500, A: v.A }).Msup, 2: (v) => beamOnSupports({ mass: (v.w * v.L) / G0, n: 1, L: v.L, A: v.A }).Mmid },
  'Stresses of a shell at a cradle (Zick)': Object.fromEntries([1, 2, 3].map((n) => [n, { cases: () => [120, 150].map((theta) => {
    const b = beamOnSupports({ mass: 200, n: 3, L: 1500, A: 300 }), s = cradleStresses(b, { R: 150, t: 3, b: 50, theta, E: 205000, nu: 0.3 }, 1500, 300), c = { R: 150, t: 3 };
    return n === 1 ? [{ M_support: b.Msup, K_1: s.K1, ...c }, s.saddle] : n === 2 ? [{ K_2: s.K2, V: b.V, ...c }, s.shear] : [{ Q: b.Q, b: 50, K_6: s.K6, ...c }, s.horn];
  }) }])) as Partial<Record<number, Check>>,
  'Crack that a proof test screens, and the critical crack': { 1: (v) => criticalDepth(v.K_IC_proof, v.sigma_proof, v.Y) / 1000, 2: (v) => criticalDepth(v.K_IC_service, v.sigma_MEOP, v.Y) / 1000 },
  'Growth that a proof test leaves': { 1: (v) => criticalDepth(v.K_IC_service, 500, 1.12) / criticalDepth(v.K_IC_proof, 500 * v.R, 1.12) },
  'Crack-growth life after a proof test (Paris law)': { 1: { hold: ['a_crit', 'a_screen'], f: (v) => parisCycles(v.a_screen * 1000, v.a_crit * 1000, v.C, v.m, v.Y, v.dsigma) } },
  'Energy in a proof test with liquid and with gas': { 1: (v) => liquidEnergy(v.p / 1e6, v.V * 1000, v.K / 1e6), 2: { hold: ['p_atm'], f: (v) => gasEnergy(v.p / 1e6 - ATM, v.V * 1000, v.gamma) }, 3: (v) => vesselEnergy(v.p / 1e6, 85, (v.dV / 0.085 / v.p) * 1e6) },
  'Pressure drift of a hold with temperature': { 1: (v) => holdDrift(v.beta_liquid, v.alpha_vessel, v.K, v.C) },
  'Time constant of the chamber, and the flow factor Γ²': { 1: { cases: () => [1.15, 1.25].map((g) => [{ V: 0.0079, Gamma2: gammaFn(g) ** 2, c_star: 1540, A_t: 0.00145 }, chamberTime(0.0079, 0.00145, 1540, g)]) }, 1.2: { cases: () => [1.15, 1.25].map((g) => [{ L_star: 5.4, Gamma2: gammaFn(g) ** 2, c_star: 1540 }, chamberTime(5.4, 1, 1540, g)]) }, 2: { hold: ['gamma'], f: (v) => 1 / chamberTime(1, 1, 1, v.gamma) } },
  'Specific impulse, c* and thrust coefficient from a firing': { 1: { cases: () => { const { mp, x } = firing(); return [[{ I_t: x.impulse, m_p: mp, g_0: G0 }, x.isp]]; } }, 2: { cases: () => { const { mp, x } = firing(); return [[{ int_pAt: x.impulse / x.cf, m_p: mp }, x.cStar]]; } }, 3: { cases: () => { const { mp, x } = firing(); return [[{ I_t: x.impulse, int_pAt: x.cStar * mp }, x.cf]]; } } },
  'Uncertainty of the results of a firing': { 1: (v) => rss(v.u_F, v.u_m), 2: (v) => rss(v.u_p, v.u_A, v.u_erosion, v.u_m) },
  'What a firing says about the inputs': { 1: (v) => checkFiring({ ...EXAMPLE_CHECK, n: v.n, predicted: { p: 7, t: 5, F: 16000, I: 80000 }, measured: { p: 7 * v.p_hat, t: 5 * v.t_hat, F: 16000, I: 80000 } }).were.rate.ratio },
  'Spread of the next motor': { 1: (v) => nextMotor(v.u_motors, v.u_gauges, v.N) ** 2 },
  'Reliability shown by tests with no failure': { 1: { hold: ['C'], f: (v) => lowerBound(v.n, 0, v.C) }, 2: { cases: () => [[8, 0.9], [22, 0.9], [59, 0.95]].map(([n, C]) => [{ C, R: lowerBound(n, 0, C) }, n]) } },
  'Reliability from margin and scatter': Object.fromEntries([1, 2].map((n) => [n, { tol: 1e-6, cases: () => [[600, 0.08, 900, 0.05], [600, 0.15, 750, 0.06]].map(([mL, cL, mS, cS]) => { const r = interference(mL, cL, mS, cS), ln = (c: number) => Math.sqrt(Math.log(1 + c * c)), med = (m: number, c: number) => m / Math.sqrt(1 + c * c); return n === 1 ? [{ S_median: med(mS, cS), L_median: med(mL, cL), sigma_lnS: ln(cS), sigma_lnL: ln(cL) }, r.beta] : [{ beta: r.beta }, r.pf]; }) }])) as Partial<Record<number, Check>>,
  'True stress and true strain': Object.fromEntries([1, 2].map((n) => [n, { cases: () => plasticTable(205000, 1000, 1100, 0.07)!.table.slice(1).map((r) => [{ sigma: r.eng, eps: r.engStrain }, n === 1 ? r.trueStress : r.truePlastic + r.trueStress / 205000]) }])) as Partial<Record<number, Check>>,
  'True plastic strain of a material card': { 1: { cases: () => plasticTable(205000, 1000, 1100, 0.07)!.table.slice(2).map((r) => [{ eps_t: Math.log(1 + r.engStrain), sigma_t: r.trueStress, E: 205000 }, r.truePlastic]) } },
  'Ramberg-Osgood exponent from the tensile properties': { 1: { hold: ['F_tu', 'F_ty'], f: (v) => plasticTable(v.E, v.F_ty, v.F_tu, v.e_u)!.n } },
  'Poisson’s ratio from the bulk modulus': { 1: (v) => poissonFromEK(v.E, v.K) },
  'Order of convergence of three meshes': { 1: { hold: ['f_1', 'f_2', 'f_3'], f: (v) => richardson(v.f_1, v.f_2, v.f_3, 1, v.r, v.r ** 2).p } },
  'Result for an infinitely fine mesh (Richardson)': { 1: { cases: () => [[99, 97, 91, 2], [10, 10.4, 11.5, 1.5]].map(([a, b, c, r]) => { const x = richardson(a, b, c, 1, r, r * r); return [{ f_1: a, f_2: b, r, p: x.p }, x.ext]; }) } },
  'Radius of the strain circle of a rosette': { 1: (v) => { const r = rosette(v.eps_a, v.eps_b, v.eps_c, 205000, 0.3); return (r.e1 - r.e2) / 2; } },
  'Change of a parameter that closes a frequency gap': { 1: (v) => requiredChange(v.f_test, v.f_model, v.S) },
  'Acceleration factor of an ageing test (Arrhenius)': { 1: { hold: ['R'], tol: 1e-3, f: (v) => accelerationFactor(v.E_a / 1000, v.T_service - 273.15, v.T_test - 273.15) } }, // the page rounds R to 8.314
  'Depth to which a daily or a seasonal cycle goes': { 1: (v) => penetration(v.alpha, v.omega) },
  'Position tolerance with the bonus at MMC': { 1: { hold: ['d_actual', 'd_MMC'], f: (v) => featureOfSize('hole', v.d_MMC, v.d_MMC + 0.4, v.t, 'MMC', v.d_actual).allowed } },
  'Virtual condition of a hole': { 1: (v) => featureOfSize('hole', v.MMC, v.MMC + 0.4, v.t, 'MMC', v.MMC).virtual },
  'Virtual condition of a pin': { 1: (v) => featureOfSize('pin', v.MMC - 0.4, v.MMC, v.t, 'MMC', v.MMC).virtual },
  'Datum shift at the maximum material boundary': { 1: { hold: ['MMB', 'd_AME'], f: (v) => datumShift(v.MMB, 0, v.d_AME) } },
  'Largest clearance of a fit': { 1: { cases: () => [[25, 'g'], [80, 'p']].map(([d, s]) => { const f = isoFit(d as number, 'H', 7, s as string, 6); return [{ ES: f.hole.ES, ei: f.shaft.ei }, f.cMax * 1000]; }) } },
  'Smallest clearance of a fit': { 1: { cases: () => [[25, 'g'], [80, 'p']].map(([d, s]) => { const f = isoFit(d as number, 'H', 7, s as string, 6); return [{ EI: f.hole.EI, es: f.shaft.es }, f.cMin * 1000]; }) } },
  'Change of a clearance with temperature': { 1: (v) => clearanceShift(v.d, v.alpha_shaft, v.alpha_hole, v.T) },
  'Gland depth of a plug seal from its stack': { 1: (v) => linearStack([[1, v.D_bore], [-0.5, v.D_pilot], [-0.5, v.D_root], [1, v.e]].map(([sens, x]) => ({ name: 'x', sens, lo: x - 0.1, hi: x + 0.1 }))).nominal },
  'Capability of an assembly': { 1: { hold: ['USL', 'LSL', 'mu'], f: (v) => capability(v.mu, v.sigma_y, v.LSL, v.USL).cpk } },
  'Smallest roughness of a turned surface': { 1: (v) => turnedRoughness(v.f, v.r).Rt / 1000, 2: (v) => turnedRoughness(v.f, v.r).Ra / 1000 },
  'Interference that the roughness takes': { 1: (v) => smoothingLoss(v.Rz_inner, v.Rz_outer) },
  'Combined and expanded uncertainty': { 2: (v) => budget([{ name: 'x', value: v.u_c, kind: 'std' as never }], v.k).U },
  'Length error from temperature': { 1: (v) => thermalError(v.L, v.alpha_part, v.T_part, v.alpha_ref, v.T_ref) },
  'Test uncertainty ratio': { 1: (v) => tur(v.LSL, v.USL, v.U) },
  'Gauge repeatability and reproducibility': Object.fromEntries([1, 2].map((n) => [n, { cases: () => { const g = gaugeRR(makeStudy({ parts: 10, trials: 3, partSd: 9, repSd: 2, bias: [0, 1.5, -1] })) as unknown as Record<string, number>; return [n === 1 ? [{ EV: g.EV, AV: g.AV }, g.GRR] : [{ GRR: g.GRR, PV: g.PV }, g.TV]]; } }])) as Partial<Record<number, Check>>,
  'Cost of one part by a route': { 1: { hold: ['N'], f: (v) => routeCost({ btf: v.BTF, tooling: v.C_tooling, processPerPart: v.C_process, machiningHours: v.h } as never, { qty: v.N, mass: v.m, pricePerKg: v.p, rate: v.r }).total } },
  'Learning curve': { 1: (v) => unitCost(v.T_1, v.n, 2 ** v.b), 2: { hold: ['learning_rate'], f: (v) => Math.log(unitCost(1, 7, v.learning_rate)) / Math.log(7) } },
  'Heat input of a weld pass': { 1: (v) => heatInput(v.U, v.I, v.v, v.k) * 1000 },
  'Carbon equivalent CET': { 1: (v) => cet(v as never) },
  'Preheat temperature of a steel (EN 1011-2, method B)': { 1: (v) => preheat({ cet: v.CET, d: v.d, hd: v.HD, q: v.Q }).tp },
  'Cooling time of a weld in thick plate': { 1: (v) => t85({ q: v.Q, d: 50, t0: v.T_0, f3: v.F_3 }).t3d },
  'Cooling time of a weld in thin plate': { 1: (v) => t85({ q: v.Q, d: v.d, t0: v.T_0, f2: v.F_2 }).t2d },
  'Fatigue life of a welded joint': { 1: (v) => cycles(v.FAT, v.dsigma) },
  'Shrinkage across a butt weld': { 1: (v) => transverseShrinkage(v.A_w, v.t, v.g) },
  'Probability of detection': { 1: { tol: 1e-5, cases: () => [0.6, 1, 2].map((a) => [{ a, mu: Math.log(a50(1.5, 0.4)), sigma: 0.4 }, pod(a, 1.5, 0.4)]) }, 2: { tol: 1e-3, f: (v) => Math.exp(v.mu) / a50(1, v.sigma) } }, // the page rounds 1.2816 to 1.282
  'Leak rate from a pressure decay, corrected for temperature': { 1: (v) => decay({ V: v.V, t: v.t, dp: v.dp, pAbs: v.p_abs, dT: v.dT, T: v.T, resP: 0, resT: 0 }).Q },
  'Leak through a capillary: viscous and molecular flow': { 1: { hold: ['p_1', 'p_2'], f: (v) => viscousQ(v.d, v.L, v.p_1, v.p_2, gasOf(v)) }, 2: { cases: () => [293.15, 350].map((T) => { const g = gasOf({ M: 0.004 }); return [{ v_mean: (molecularQ(1, 1, 1, 0, g, T) * 12) / Math.PI, d: 1e-5, L: 0.01, p_1: 2e5, p_2: 1e5 }, molecularQ(1e-5, 0.01, 2e5, 1e5, g, T)]; }) }, 3: { hold: ['R'], tol: 1e-6, f: (v) => (molecularQ(1, 1, 1, 0, gasOf(v), v.T) * 12) / Math.PI } },
};

test('every formula of the pages is in the list, and each letter has a meaning', () => {
  // formulaList stops at a formula without an entry, an entry without a formula and a letter without a meaning
  const shown = [...pages].filter(([p]) => !NOT_LISTED.includes(p)).flatMap(([p, t]) => displayed(t).map((d) => `${p}: ${d.tex}`));
  assert.deepEqual(list.map((f) => `${f.page}: ${f.tex}`).sort(), shown.sort());
  assert.ok(list.length > 200); assert.equal(new Set(list.map((f) => f.id)).size, list.length);
  for (const f of list) assert.ok(f.syms.length && f.syms.every((s) => s.is && !/[<>]/.test(s.is + s.unit)), f.name);
  // and no letter of the data is left over from a formula that is gone
  for (const p of FORMULAS) for (const t of Object.keys(p.sym)) assert.ok(list.some((f) => f.page === p.page && f.syms.some((s) => s.tex === t)), `${p.page}: ${t}`);
  for (const p of NOT_LISTED) assert.equal(list.some((f) => f.page === p), false);
  for (const f of list) if (f.tool) assert.ok(TOOLS.some((t) => t.page === f.page && t.id === f.tool!.id), f.name);
});

test('each text gives the value of the calculator', () => {
  const wrong: string[] = []; let pairs = 0;
  for (const { f, o, at } of offers) {
    const c = CHECK[f.name]?.[o.n]; if (!c) { wrong.push(`${at} offers text and has no check`); continue; }
    const spec = typeof c === 'function' ? { f: c } : c, tol = 'tol' in spec && spec.tol ? spec.tol : 1e-9;
    const cases: [V, number][] = 'cases' in spec ? spec.cases() : Array.from({ length: 12 }, () => { const v = near(o, spec.hold); return [v, spec.f(v)]; });
    for (const [v, want] of cases) {
      pairs++;
      const lost = o.in.filter((s) => !Number.isFinite(v[s.code])).map((s) => s.code); if (lost.length || !Number.isFinite(want)) { wrong.push(`${at}: the calculator gives ${want}, no ${lost} in ${JSON.stringify(v)}`); break; }
      const got = [value(o.expr, (s) => v[s.code]), excel(toSheet(o.expr, (s) => `<${s.code}>`), v), python(toPython(o.expr), v)];
      if (!got.every((g) => Math.abs(g - want) <= tol * Math.max(Math.abs(want), 1e-300))) { wrong.push(`${at}: ${got}, and the calculator gives ${want} for ${JSON.stringify(v)}`); break; }
    }
  }
  for (const [name, c] of Object.entries(CHECK)) for (const n of Object.keys(c)) if (!offers.some((x) => x.f.name === name && x.o.n === +n)) wrong.push(`${name}, ${n}: a check for text that is not offered`);
  assert.equal(wrong.join('\n'), ''); assert.ok(pairs > 1500);
});

// ---------- the two languages, read by their own rules
/** Excel: a sign comes before a power, and powers go from the left. */
function excel(s: string, v: V): number {
  const l = s.match(/<\w+>|[\d.]+(?:e[-+]?\d+)?|[A-Z][A-Z0-9]*|[-+*/^(),]/gi)!; let i = 0;
  const F: Record<string, (...a: number[]) => number> = { SQRT: Math.sqrt, LN: Math.log, LOG10: Math.log10, EXP: Math.exp, SIN: Math.sin, COS: Math.cos, TAN: Math.tan, TANH: Math.tanh, ASIN: Math.asin, ERFC: erfc, NORMSDIST: (z) => erfc(-z / Math.SQRT2) / 2, ABS: Math.abs, MIN: Math.min, RADIANS: (d) => d / DEG, PI: () => Math.PI };
  const unary = (): number => (l[i] === '-' ? (i++, -unary()) : atom());
  const atom = (): number => {
    const t = l[i++]; if (t === '(') { const x = sum(); assert.equal(l[i++], ')'); return x; }
    if (t[0] === '<') return v[t.slice(1, -1)]; if (/^[\d.]/.test(t)) return +t;
    assert.ok(F[t], `no function ${t}`); assert.equal(l[i++], '('); const a: number[] = []; while (l[i] !== ')') { a.push(sum()); if (l[i] === ',') i++; } i++; return F[t](...a);
  };
  const pow = () => { let a = unary(); while (l[i] === '^') { i++; a = a ** unary(); } return a; };
  const prod = () => { let a = pow(); while (l[i] === '*' || l[i] === '/') a = l[i++] === '*' ? a * pow() : a / pow(); return a; };
  const sum = (): number => { let a = prod(); while (l[i] === '+' || l[i] === '-') a = l[i++] === '+' ? a + prod() : a - prod(); return a; };
  const x = sum(); assert.equal(i, l.length, s); return x;
}
/** The expressions of Python are those of JavaScript, but for the names of its functions. */
const python = (s: string, v: V): number => new Function(...Object.keys(v), 'erfc', `const { sqrt, log, log10, exp, sin, cos, tan, tanh, asin, abs, min } = Math, pi = Math.PI, radians = (d) => d * pi / 180; return ${s};`)(...Object.values(v), erfc);

test('the reader of Excel in this file has the rules of Excel', () => {
  assert.equal(excel('-2^2', {}), 4); assert.equal(excel('2^3^2', {}), 64); assert.equal(excel('0-2^2', {}), -4); assert.equal(excel('8/4*2', {}), 4); assert.ok(Math.abs(excel('PI()', {}) - Math.PI) < 1e-15);
});

test('the whole Python text runs, and gives the number that its last line says', () => {
  if (spawnSync('python3', ['--version']).status !== 0) return; // not on every computer; the test above has checked the expressions
  const code = offers.map(({ f, o }, i) => { const t = pythonText(written(f, o, 'https://example.org/')), m = /^# (\w+\(.*\)) gives (\S+)$/m.exec(t)!; return `${t}\nif abs(${m[1]} - ${m[2]}) > 1.01e-4*abs(${m[2]}): print(${i})\n`; }).join('\n');
  const r = spawnSync('python3', ['-I', '-'], { input: code, encoding: 'utf8' });
  assert.equal(r.stderr, ''); assert.equal(r.stdout, '');
});

test('the units beside a formula are those with which it holds, with no hidden factor', () => {
  for (const { f, o, at } of offers) {
    const all = [...o.in, o.out]; if (f.def.fixed) continue;
    const u = new Map(all.map((s) => [s, unitOf(s.unit)])); for (const s of all) assert.ok(u.get(s), `${at}: unit "${s.unit}" of ${s.code}`);
    // the same value in SI units, and in units of which each base unit has another size
    for (const size of [[1, 1, 1, 1, 1, 1], [2, 3, 0.5, 1.7, 0.3, 4]]) {
      const k = (s: Sym) => { const x = u.get(s)!; return x.f * x.d.reduce((a, e, i) => a * size[i] ** e, 1); };
      const a = value(o.expr, (s) => s.eg!) * k(o.out), b = value(o.expr, (s) => s.eg! * k(s));
      assert.ok(Math.abs(a - b) <= 1e-9 * Math.abs(a), `${at}: ${a} in these units is ${b} in SI`);
    }
  }
  assert.equal(unitOf('W/(m·K)')!.f, 1); assert.equal(unitOf('kJ/mm')!.f, 1e6); assert.equal(unitOf('apples'), null);
});

test('the example values are complete, and the names are names in both languages', () => {
  const taken = new Set('sqrt log log10 exp sin cos tan tanh asin erfc pi radians abs min lambda in is not def and or if as for'.split(' '));
  for (const { o, at } of offers) {
    for (const s of o.in) assert.ok(Number.isFinite(s.eg), `${at}: no example for ${s.code}`);
    const names = [...o.in, o.out].map((s) => s.code); assert.equal(new Set(names).size, names.length, `${at}: ${names}`);
    for (const n of names) { assert.match(n, /^[A-Za-z]\w*$/, at); assert.ok(!taken.has(n), `${at}: ${n}`); }
    assert.ok(Number.isFinite(value(o.expr, (s) => s.eg!)), at);
  }
});

test('the rows for a spreadsheet refer to their own cells, wherever they are pasted', () => {
  const f = list.find((x) => x.name === 'Hoop stress and axial stress of a thin cylinder')!, w = written(f, f.offers[0], 'https://rocketengdatabase.com/');
  assert.equal(sheetText(w), 'Hoop stress and axial stress of a thin cylinder\t\t\thttps://rocketengdatabase.com/motor/case-sizing/#the-intuition-why-cylinders-split-lengthwise\np\t10\tMPa\tinternal pressure\nr\t150\tmm\tinner radius\nt\t3\tmm\twall thickness\nsigma_h\t=B2*B3/B4\tMPa\thoop stress\n');
  assert.match(sheetText(w, 'D10'), /\t=E11\*E12\/E13\t/); assert.match(sheetText(w, 'Z1'), /\t=AA2\*AA3\/AA4\t/);
  assert.deepEqual(cellOf('nonsense'), { col: 1, row: 1 }); assert.deepEqual(cellOf(' $aa$7 '), { col: 27, row: 7 });
  for (const { f, o, at } of offers) {
    const rows = sheetText(written(f, o, 'https://x.org/')).trimEnd().split('\n').map((r) => r.split('\t'));
    assert.ok(rows.every((r) => r.length === 4), at); assert.equal(rows.length, o.in.length + 2);
    // a cell that starts with one of these is read as a formula
    for (const r of rows) for (const [i, c] of r.entries()) assert.ok(!/^[=@+]/.test(c) || (i === 1 && r === rows.at(-1)), `${at}: ${c}`);
  }
  assert.match(pythonText(w), /^def sigma_h\(p, r, t\):\n {4}"""Hoop stress and axial stress of a thin cylinder: hoop stress, MPa\./);
});

test('a formula that can be read in two ways, or not at all, is refused', () => {
  const s = (...l: string[]): Sym[] => l.map((tex) => ({ tex, is: tex, unit: '', code: codeName(tex), eg: 1 })), rhs = (tex: string, syms: Sym[]) => { const e = equations(tex, syms)[0]; return typeof e === 'string' ? e : e.rhs[0]; };
  const abc = s('a', 'b', 'c', 'x', '\\mathbf{F}', 'a_1');
  for (const t of ['x = a/b c', 'x = \\sum a', 'x = a \\pm b', 'x = \\int a', 'x = a + x', 'x = q', 'x = a_2', 'x = \\ln a^2', 'x = \\mathbf{F} a', 'x = \\sqrt[3]{a}', "x = b'"]) assert.equal(typeof rhs(t, abc), 'string', t);
  assert.equal(typeof equations('a x = b', abc)[0], 'string');
  const n = (t: string, v: V) => value(rhs(t, abc) as never, (q) => v[q.code]);
  assert.equal(n('x = -a^2', { a: 3 }), -9); assert.equal(n('x = \\frac{a}{2}b', { a: 3, b: 4 }), 6); assert.equal(n('x = a\\,b/2', { a: 3, b: 4 }), 6); assert.equal(n('x = 2\\times10^{-3} a', { a: 5 }), 0.01);
  assert.equal(excel(toSheet(rhs('x = -a^2', abc) as never, (q) => `<${q.code}>`), { a: 3 }), -9);
  assert.deepEqual(symbolsIn('x = a + y', abc).unknown, ['y']);
  assert.equal(codeName('\\sigma_h'), 'sigma_h'); assert.equal(codeName('c^*'), 'c_star'); assert.equal(codeName('\\lambda'), 'lam'); assert.equal(codeName('\\Delta T'), 'dT');
  assert.equal(show(0.00001234567), '1.2346E-5'); assert.equal(show(12345.678), '12346');
  for (const x of [-1.5, 0, 0.3, 2.4, 2.6, 5]) assert.ok(Math.abs(erfc(x) - { '-1.5': 1.9661051464753108, 0: 1, 0.3: 0.6713732405408726, 2.4: 0.0006885138966450789, 2.6: 0.0002360344165293492, 5: 1.5374597944280347e-12 }[String(x)]!) < 1e-13);
});

// ---------- finding
const rows: Row[] = list.map((f) => rowOf(f, TOOLS.find((t) => t.page === f.page && t.id === f.tool?.id)?.words ?? '', 'https://x.org/')), found = (q: string) => rows.filter((r) => hits(r, q)).map((r) => r.name);
test('a formula is found by its name, by a word and by a letter', () => {
  assert.ok(found('hoop stress').includes('Hoop stress and axial stress of a thin cylinder')); assert.ok(found('torque').includes('Tightening torque and preload'));
  for (const q of ['K_IC', 'kic', 'σ_h', 'sigma_h', 'c*', 'c_star']) assert.ok(found(q).length > 0 && found(q).length < 40, `${q}: ${found(q).length}`);
  assert.ok(found('E').includes('Classical buckling stress of a cylinder')); assert.ok(!found('E').includes('Peak acceleration of a drop')); assert.ok(found('e').includes('Peak acceleration of a drop')); // one letter is a symbol, and E is not e
  assert.ok(found('preload temperature').includes('Change of the preload with temperature')); assert.deepEqual(found('zzz'), []); assert.equal(found(' ').length, rows.length);
});
test('what a reader knows and what they look for put the right formula first', () => {
  const rank = (look: string, know: string[]) => rows.map((r) => ({ r, f: fits(r, look, know) })).filter((x) => x.f).sort((a, b) => a.f!.order - b.f!.order).map((x) => ({ name: x.r.name, ...x.f! }));
  const a = rank('hoop stress', ['pressure', 'radius', 'wall thickness']); assert.match(a[0].name, /^(Hoop stress and axial stress|Membrane stress) of a thin cylinder/); assert.deepEqual(a[0].missing, []); assert.equal(a[0].solve, false);
  const b = rank('wall', ['pressure', 'inner radius', 'allowable stress']); assert.equal(b[0].name, 'Thick cylinder: hoop stress at the bore, and the wall (Lamé)');
  const c = rank('preload', ['tightening torque']); assert.ok(c.some((x) => x.name === 'Tightening torque and preload' && x.solve)); // the formula gives the torque: it must be turned round
  assert.ok(rank('', ['depth of the crack', 'stress'])[0].missing.length <= 2); assert.deepEqual(rank('zzz', []), []);
});
