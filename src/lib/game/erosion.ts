// How the wall of the nozzle is lost during a firing: at the throat, where it changes the burn, and at every other place, for the profile afterwards.
// A careful engineering estimate, not a flow solution: good to a factor of 2 to 3 for a new size or exhaust. Short burns of graphite are the weak spot, because there the start counts most.
//
//   wall      one-dimensional conduction through the ring behind each place, implicit, heated by the Bartz film of nozzle.ts. The cells move inwards with the surface that is lost, so the colder material behind it has to be heated too
//   carbon    the oxidising gases take the surface: their supply through the boundary layer (film ÷ cp × ox) in series with the chemistry at the wall (Arrhenius, order ½)
//   char      a charring liner: the same attack on a lighter, rougher char, with the gas of the resin in the way
//   melt      silica, glass: nothing below the temperature at which the surface lets go, then as the heat allows, whatever the gas is made of
//   metal     a slow oxidation by the same gases, and melting at the melting point
//   particles a frozen deposit while the wall is colder than their oxide melts, and impact where the wall faces the flow. That they go with fewer oxidising gases is in `ox`
//
// Where each constant is from stands at EROSION; tests/game-erosion.test.ts holds the whole against published firings and their thermocouples, and docs/game-plan.md has the table and what the model cannot do.
// Units: mm, MPa and s outside; SI and K inside. Nothing here knows a motor: motor.ts gives it the throat, outline.ts the other places.
import { gasProperties, machFromArea, pressureRatio, throatFilm, type HotGas } from '../nozzle.ts';
import { CONES, INSERTS, PROPELLANTS, type Loss, type Solid } from './stock.ts';

/** The exhaust: what the film needs, the share of particles, and how much carbon its oxidising gases can take (kg for each kg). */
export interface Exhaust extends HotGas { ash: number; ox: number }
/** One place of the wall. `ratio`: A/At. `sup`: behind the throat. `r`: radius of the gas side, mm. `angle`: of the wall to the axis, degrees. `turn`: degrees by which a bell has turned back since its steepest place. `layers`: from the gas outwards, mm. `step`: how many times as fast a groove behind a joint is lost (stepBehind). */
export interface Place { ratio: number; sup: boolean; r: number; angle: number; turn: number; layers: { m: Solid; t: number }[]; loss: Loss; throat?: boolean; step?: number }

/**
 * The constants. GAME marks one that is chosen or fitted for the game; the others are published.
 * CM…: how much of the theoretical supply (film ÷ cp × ox, McDonald and Hedman as NASA CR-72641 p. 19 and A-9 uses it) arrives: CM·(D ÷ D_C)^CM_M between CM_LO and CM_HI, D in mm. GAME fit to three carbon phenolic throats at 3.2 to 3.7 MPa:
 *   0.30 to 0.48 of the line at 44 mm (NASA CR-72641), 0.6 to 1.0 at 0.77 m and 1.8 m (NASA CR-72080). All at one pressure, so it goes by size alone, and the supply keeps the textbook's p^0.8 of the film.
 * LAM, TRANS: under a small throat the boundary layer is not turbulent. Stanton number × Pr^0.6 is LAM·Re^−0.5 where it is laminar and TRANS·Re^0.85 in transition, against 0.026·Re^−0.2 of the Bartz film (NTRS 19690030691, fig. 26): laminar under Re 3.4e5, turbulent from 1.1e6.
 * A, E, N: carbon + steam → CO + hydrogen at the wall, kg/m²·s·atm^½, J/mol and the order, for a dense graphite. As journal papers on graphite throats tabulate them (Thakre and Yang 2008; Turchi and others 2014): read from a SEARCH SUMMARY only, not from the papers.
 * HR: J that this reaction takes for each kg of carbon (131 kJ/mol, standard heats of formation).
 * T_SLAG, K_OX, RHO_OX, K_DEP: where the oxide of the particles melts, K; W/m·K and kg/m³ of its frozen layer; the share of the particle flux that sticks. GAME. DEP_MAX: mm, the thickest layer on a dense insert in NASA TN D-3428, which has 0.04 to 0.27 mm. No law is published (NASA SP-8039, p. 63).
 * K_IMP: m lost for each kg/m² of particles that strike bulk graphite at 1,000 m/s, × (speed ÷ 1,000)². GAME: about a half more just before the throat in a 45° entrance at 12 MPa, 2 to 5 times at the exit of a bell that turns back 12 to 20°
 *   (NASA SP-8115, pp. 34 and 35; NTRS 20230009322, p. 45). The mechanism is not understood (NASA SP-8115, p. 82).
 * STEP: the loss just behind a joint to a softer material: "as much as twice" (NASA SP-8115, p. 56). SUBMERGED: nose, entrance and throat of a submerged nozzle (NASA CR-72641, p. 35). SUB: longest step of the wall, s. CELLS, SKIN: cells of the first layer, and the first of them as a share of the depth that heat reaches in 1 s: within 3% of a mesh three times as fine.
 */
export const EROSION = {
  CM: 0.47, D_C: 134, CM_M: 0.15, CM_LO: 0.25, CM_HI: 0.85, LAM: 1 / 3, TRANS: 1.14e-8,
  A: 4.8e5, E: 288e3, N: 0.5, HR: 10.9e6,
  T_SLAG: 2300, K_OX: 5, RHO_OX: 3000, K_DEP: 2.5e-5, DEP_MAX: 0.27, K_IMP: 2.5e-7, STEP: 2, SUBMERGED: 1.5, SUB: 0.05, CELLS: 12, SKIN: 0.1,
  BAND: [1980, 2200] as [number, number], // K: where bulk graphite goes from a quarter to three quarters of the supply in this model, propellant A at 7 MPa. NTRS 20170005288, p. 11, describes the change without these numbers
};
/** mm that have to be gone before the wear of a place counts as begun: a short touch of heat does not. */
export const START = 0.01;
const RGAS = 8.314462, ATM = 0.101325, NX = 3; // J/mol·K; MPa; cells of each layer behind the first

/** How much each cell of a layer is thicker than the one before it, if so many of them are to be `long` times the first. */
const growth = (long: number, cells: number) => { if (long <= cells * 1.001) return 1; let lo = 1.0001, hi = 6; for (let i = 0; i < 40; i++) { const g = (lo + hi) / 2; if ((g ** cells - 1) / (g - 1) < long) lo = g; else hi = g; } return (lo + hi) / 2; };
/** Is the second of two materials the softer one? A metal, then carbon, then a char, then a melting liner; of two alike the lighter. */
const rank = (w: Loss) => ({ metal: 0, carbon: 1, char: 2, melt: 3 })[w.kind] - w.rho * 1e-6;
export const softer = (a: Loss, b: Loss) => a !== b && rank(b) > rank(a);
/** The groove behind a joint to a softer material, at a distance of so many throat diameters: STEP times the loss at the joint, and gone half a throat diameter further on. How fast it runs out is GAME. */
export const stepBehind = (x: number) => 1 + (EROSION.STEP - 1) * Math.max(0, 1 - 2 * x) ** 2;
/** kg/m²·s of carbon at 1 atm of the oxidising gas: the chemistry alone. T in K. `react`: how fast this carbon reacts, a dense graphite is 1. */
const attack = (react: number, T: number) => react * EROSION.A * Math.exp(-EROSION.E / (RGAS * Math.max(300, T)));
/** The chemistry and the supply one after the other, kg/m²·s: m² = k²·p_wall with p_wall = p_edge·(1 − m ÷ lim). `k2`: the square of the rate of the chemistry alone. */
const inSeries = (k2: number, lim: number) => { if (!(lim > 0)) return 0; const b = k2 / Math.max(1e-12, lim); return (-b + Math.sqrt(b * b + 4 * k2)) / 2; };

export interface Eroder {
  /** Go on by dt seconds at a pressure p (MPa) at the nozzle. */
  step(dt: number, p: number): void;
  /** K at a depth, mm, under the surface as it was drawn. */
  at(i: number, depth: number): number;
  /** The throat, mm, with what it has lost and the deposit on it. */
  throatD(): number;
  /** Of the Bartz film, and of the theoretical supply, at a pressure and a throat. */
  share(p: number, D: number): number; supplied(D: number): number;
  /** For every place: mm lost; mm of deposit; K of the surface now and at its hottest; mm/s now; s at which START mm were gone, or −1; mm lost to the gas and to impact; the rate ÷ what the supply alone would give. */
  lost: Float64Array; dep: Float64Array; Tw: Float64Array; hot: Float64Array; rate: Float64Array; onset: Float64Array; chem: Float64Array; mech: Float64Array; regime: Float64Array; t: number;
}

/**
 * The walls of a nozzle and what the gas takes from them. `throatD`: of this one nozzle, mm. `t0`: K at the start. `bend`: (throat ÷ radius of the wall before it)^0.1, as bendOf.
 * `scale`: on what is lost, for a motor that wears more or less than the model has it. `submerged`: the nozzle stands in the chamber. `deposit`, `impact`: false leaves them out. `turbulent`: no transition in a small throat.
 */
export function eroder(gas: Exhaust, places: Place[], throatD: number, o: { t0?: number; bend?: number; scale?: number; submerged?: boolean; deposit?: boolean; impact?: boolean; turbulent?: boolean } = {}): Eroder {
  const K = EROSION, n = places.length, t0 = o.t0 ?? 293.15, g = gasProperties(gas), bend = o.bend ?? 1, it = Math.max(0, places.findIndex((q) => q.throat)), D0 = throatD, more = 1000 * (o.scale ?? 1);
  // the grid of every place: its nodes, the conductances between them and the heat they hold, each for 1 m² of the gas side. The ring widens outwards
  const N1 = K.CELLS, M = places.map((q) => 1 + N1 + NX * (q.layers.length - 1)), off: number[] = []; let total = 0; for (const m of M) { off.push(total); total += m; }
  const T = new Float64Array(total).fill(t0), G = new Float64Array(total), C0 = new Float64Array(total), C1 = new Float64Array(total), W = new Float64Array(total), X0 = new Float64Array(total), cc = new Float64Array(Math.max(0, ...M) + 1), dd = new Float64Array(Math.max(0, ...M) + 1);
  places.forEach((q, i) => {
    const b = off[i], wide = 1000 / q.r, area = (x: number) => 1 + wide * x; let at = 0, x = 0;
    q.layers.forEach((l, j) => { const [k, cp] = l.m.hot ?? [l.m.k, l.m.cp], rc = l.m.rho * cp, cells = j ? NX : N1, t = l.t / 1000, first = j ? t / NX : Math.min(t / N1, K.SKIN * Math.sqrt(k / rc)), grow = j ? 1 : growth(t / first, N1); for (let c = 0; c < cells; c++, at++) { const dx = first * grow ** c, hold = (rc * dx) / 2, to = j ? C1 : C0; X0[b + at] = 1000 * x; G[b + at] = (k / dx) * area(x + dx / 2); to[b + at] += hold * area(x + dx / 4); to[b + at + 1] += hold * area(x + (3 * dx) / 4); if (!j) W[b + at] = rc * area(x + dx / 2) * (1 - (x + dx / 2) / t); x += dx; } });
    X0[b + at] = 1000 * x;
  });
  const lost = new Float64Array(n), dep = new Float64Array(n), Tw = new Float64Array(n).fill(t0), hot = new Float64Array(n).fill(t0), rate = new Float64Array(n), onset = new Float64Array(n).fill(-1), chem = new Float64Array(n), mech = new Float64Array(n), regime = new Float64Array(n), mdot = new Float64Array(n);
  // what stays: Mach number, the static share of the pressure, the speed of the gas and the fall of the film with the area ratio
  const mach = places.map((q) => (q.throat ? 1 : machFromArea(Math.max(1, q.ratio), gas.gamma, q.sup))), ps = mach.map((m) => pressureRatio(m, gas.gamma)), speed = mach.map((m) => m * Math.sqrt((gas.gamma * g.R * gas.tFlame) / (1 + ((gas.gamma - 1) / 2) * m * m))), fall = places.map((q) => Math.max(1, q.ratio) ** -0.9);
  const X = Math.min(0.9, (gas.ox * g.MW) / 12), face = places.map((q, i) => (q.sup ? Math.sin((Math.max(0, q.turn - 8) * Math.PI) / 180) : i === it ? 0 : Math.sin((Math.max(0, q.angle) * Math.PI) / 180))); // the mole share of the oxidising gas, as if all of it were steam; and how squarely the particles meet the wall
  const reOf = (p: number, D: number) => (((p * 1e6) / gas.cStar) * D) / 1000 / g.mu;
  const share = (p: number, D: number) => { const re = reOf(p, D); return o.turbulent ? 1 : Math.min(1, Math.max((K.LAM * re ** -0.5) / (0.026 * re ** -0.2), (K.TRANS * re ** 0.85) / (0.026 * re ** -0.2))); };
  const supplied = (D: number) => Math.min(K.CM_HI, Math.max(K.CM_LO, K.CM * (D / K.D_C) ** K.CM_M));
  const me: Eroder = {
    lost, dep, Tw, hot, rate, onset, chem, mech, regime, t: 0, share, supplied,
    at(i, depth) { const b = off[i], f = 1 - lost[i] / places[i].layers[0].t, x = (j: number) => (j < N1 ? lost[i] + X0[b + j] * f : X0[b + j]); let j = 0; while (j < M[i] - 2 && x(j + 1) < depth) j++; const w = Math.min(1, Math.max(0, (depth - x(j)) / (x(j + 1) - x(j)))); return T[b + j] + w * (T[b + j + 1] - T[b + j]); },
    throatD: () => D0 + 2 * (lost[it] - dep[it]),
    step(dt, p) {
      if (!(dt > 0)) return; const subs = Math.max(1, Math.ceil(dt / K.SUB - 1e-9)), h = dt / subs, D = me.throatD(), film1 = p > 0 ? throatFilm(p, D, gas) * bend * share(p, D) : 0, CM = p > 0 ? supplied(D) : 0, flux = (p * 1e6) / gas.cStar;
      for (let s = 0; s < subs; s++) for (let i = 0; i < n; i++) {
        const q = places[i], w = q.loss, b = off[i], m = M[i], left = Math.max(0.05, 1 - lost[i] / q.layers[0].t), film = film1 * fall[i], supply = (film / g.cp) * gas.ox * CM * (o.submerged && !q.sup ? K.SUBMERGED : 1); // kg/m²·s of carbon, if every oxidising molecule that arrives reacts
        const hw = film > 0 ? 1 / (1 / film + dep[i] / 1000 / K.K_OX) : 5, Tg = film > 0 ? gas.tFlame : t0, sink = mdot[i] * K.HR; // the frozen deposit insulates the wall, and the reaction takes heat from it
        // one implicit step of the wall, by elimination from the back to the gas. The nodes move into the wall with the surface that is lost, so each takes up colder material from behind it: `take`
        const v = rate[i] / 1000; cc[m] = dd[m] = 0; let to = 0; for (let j = m - 1; j > 0; j--) { const first = j < N1, cap = (C0[b + j] * left + C1[b + j]) / h, gl = j <= N1 ? G[b + j - 1] / left : G[b + j - 1], take = first ? W[b + j] * v : 0, ext = j === m - 1 ? 12 : 0, den = cap + gl + (to + take) * (1 - cc[j + 1]) + ext; cc[j] = gl / den; dd[j] = (cap * T[b + j] + ext * t0 + (to + take) * dd[j + 1]) / den; to = gl; }
        const cap = (C0[b] * left) / h, into = (G[b] / left + W[b] * v) * (1 - cc[1]), back = (G[b] / left + W[b] * v) * dd[1], was = T[b]; let Ts = (cap * was + hw * Tg - sink + back) / (cap + hw + into), gone = 0, struck = 0, melts = 0; mdot[i] = 0; // m/s
        if (film > 0 && (w.kind === 'melt' || w.kind === 'metal') && Ts > w.fail) { Ts = w.fail; melts = Math.max(0, hw * (Tg - Ts) + cap * (was - Ts) + back - into * Ts); } // W/m²: the surface gets no hotter, and what the wall does not take away removes material
        T[b] = Ts; for (let j = 1; j < m; j++) T[b + j] = dd[j] + cc[j] * T[b + j - 1];
        if (film > 0) {
          if (w.kind !== 'melt') { // m² = k²·p_wall, and the wall has p_edge·(1 − m ÷ limit) of the gas, because the reaction itself thins it there
            const lim = w.kind === 'metal' ? supply * w.oxid : supply * w.rough * (1 - w.block), md = inSeries(attack(w.react, Ts) ** 2 * ((X * p * ps[i]) / ATM), lim);
            regime[i] = lim > 0 ? md / lim : 0; if (w.kind === 'metal') gone = md / INSERTS.graphite.loss.rho; else { mdot[i] = md; gone = md / w.rho; } // the oxide of a metal leaves as gas: counted as the depth that carbon would lose, × oxid
          }
          gone += (melts / (w.rho * w.q || 1)) * (1 + w.flux * gas.ash);
          if (o.impact !== false && face[i] > 0 && gas.ash > 0) struck = (K.K_IMP * gas.ash * (flux / Math.max(1, q.ratio)) * face[i] * (speed[i] / 1000) ** 2) / w.hard;
          // the deposit grows while the wall is colder than the oxide melts, to the thickness at which its own face is that hot
          if (o.deposit !== false && gas.ash > 0.02 && gas.tFlame > K.T_SLAG) dep[i] = Math.min(Ts < K.T_SLAG ? (1000 * K.K_OX * (K.T_SLAG - Ts)) / (film * (gas.tFlame - K.T_SLAG)) : 0, K.DEP_MAX, dep[i] + ((1000 * K.K_DEP * gas.ash * flux) / Math.max(1, q.ratio) / K.RHO_OX) * h); else dep[i] = 0;
        }
        const e = (gone + struck) * (q.step ?? 1) * more; Tw[i] = Ts; if (Ts > hot[i]) hot[i] = Ts; rate[i] = e; chem[i] += gone * (q.step ?? 1) * more * h; mech[i] += struck * (q.step ?? 1) * more * h; lost[i] += e * h; if (onset[i] < 0 && lost[i] > START) onset[i] = me.t + (s + 1) * h;
      }
      me.t += dt;
    },
  };
  return me;
}

/** A plain wall for a number that compares materials or gases: 8 s at 7 MPa behind a throat of 50 mm. At the throat an insert of 30 mm on 7 mm of carbon phenolic; in the cone, where the gas has 2.5 times the area of the throat, 15 mm; both on steel. */
const REF = { D: 50, p: 7, t: 8, throat: [1, 25, 30], cone: [2.5, 39.5, 15], sleeve: { m: CONES.cphen.heat, t: 7 }, steel: { m: { k: 43, rho: 7850, cp: 460 }, t: 25 } } as const;
const reference = (gas: Exhaust, m: { heat: Solid; loss: Loss }, cone = false) => {
  const [ratio, r, t] = cone ? REF.cone : REF.throat, at = { ratio, sup: cone, r, angle: 0, turn: 0, loss: m.loss, layers: [{ m: m.heat, t }, ...(cone ? [] : [REF.sleeve]), REF.steel] }, e = eroder(gas, cone ? [at] : [{ ...at, throat: true }], REF.D, { deposit: false }); for (let i = 0; i < REF.t / 0.05; i++) e.step(0.05, REF.p); return e.lost[0];
};
/** What sets the pace at the surface of a bulk graphite throat of D, mm, at p, MPa: mm/s for a surface at T, K. `chemistry`: if all the gas that it wants arrived. `supply`: if every molecule that arrives took its carbon. */
export function paceAt(gas: Exhaust, p: number, D: number): (T: number) => { rate: number; chemistry: number; supply: number } {
  const g = gasProperties(gas), e = eroder(gas, [], D), w = INSERTS.graphite.loss, X = Math.min(0.9, (gas.ox * g.MW) / 12), part = (X * p * pressureRatio(1, gas.gamma)) / ATM, lim = ((throatFilm(p, D, gas) * e.share(p, D)) / g.cp) * gas.ox * e.supplied(D) * w.rough * (1 - w.block), k = 1000 / w.rho;
  return (T) => { const k2 = attack(w.react, T) ** 2 * part; return { rate: k * inSeries(k2, lim), chemistry: k * Math.sqrt(k2), supply: k * lim }; };
}

const known = new Map<string, number>(), once = (key: string, of: () => number) => { let v = known.get(key); if (v === undefined) known.set(key, (v = of())); return v; }, keyOf = (m: { heat: Solid; loss: Loss }) => JSON.stringify([m.heat, m.loss]);
/** What a material loses in that reference firing behind propellant A ÷ what bulk graphite loses in the same place, as an insert or as a cone. For lists and pictures that compare materials; a real motor differs. */
export const wearIndex = (m: { heat: Solid; loss: Loss }, cone = false): number => once(`${cone} ${keyOf(m)}`, () => reference(PROPELLANTS.a, m, cone) / once(`${cone}`, () => reference(PROPELLANTS.a, INSERTS.graphite, cone)));
/** What an insert of bulk graphite loses behind a propellant ÷ behind propellant A, in the same firing. */
export const gasIndex = (gas: Exhaust): number => once(JSON.stringify([gas.gamma, gas.cStar, gas.tFlame, gas.ash, gas.ox]), () => reference(gas, INSERTS.graphite) / once('false', () => reference(PROPELLANTS.a, INSERTS.graphite)));
