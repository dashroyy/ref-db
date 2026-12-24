// A rough cost of the motors, for comparing designs in the game. The prices per kg are those of the site's material library (a
// test compares them). The £90 an hour and the learning curve are those of the cost page. The propellant prices, the kg bought
// per kg used, the tooling and the work are game values. Tooling is paid once and shared by the batch; work gets cheaper with
// every motor, and material does not.
import { cumulativeCost, stockMass } from '../cost.ts';
import { CHARGE_LOOKS, LOOKS, PROOF, REPAIR, ROUTES, makeOf, noShop, tooThin, type Shop } from './make.ts';
import type { MotorDesign } from './motor.ts';
import { TOUGH } from './stock.ts';

/** £ per kg bought, kg bought per kg used, and £ of work on the part for a motor of the sample size. */
type Rate = [price: number, buy: number, work: number];
/** £ per kg bought, and the work on the case ÷ that on a D6AC case by the same route. The work, and the days in plan.ts, are set so that no case is the best for most orders: a search over 30 orders checked it. */
export const CASE: Record<string, [price: number, work: number]> = { d6ac: [12, 1], maraging: [40, 1.1], s4130: [4, 1], titanium: [48, 1.4], aluminium: [9, 0.8], cdv: [14, 1], tista: [55, 1.55], al6061: [5, 0.85], al2219: [14, 0.9], inconel: [55, 1.6], carbon: [80, 1.45], aramid: [60, 1.55], glass: [25, 1.35] };
export const INSUL: Record<string, Rate> = { epdm: [25, 1.3, 500], epdmc: [30, 1.3, 520], nbr: [20, 1.3, 480], silicone: [40, 1.3, 460] };
export const HOT: Record<string, Rate> = { graphite: [40, 2.5, 220], fine: [90, 2.5, 240], cc: [500, 1.6, 900], tungsten: [80, 2, 1100], cphen: [120, 1.5, 420], sphen: [60, 1.5, 380], gphen: [90, 1.5, 320] };
export const CLOSURE: Record<string, Rate> = { al: [9, 2.8, 320], ti: [48, 2.8, 760], steel: [4, 2.4, 380] };
const CHARGE: Record<string, Rate> = { a: [24, 1.06, 900], b: [30, 1.06, 950], c: [38, 1.06, 1000], d: [22, 1.06, 900], e: [40, 1.06, 1050], f: [27, 1.06, 900] };
const ASSEMBLY = 2350, CORE = { round: 1500, shaped: 3600 }; // the first motor of a batch, put together and checked; the core that forms the port, once
export const HOUR = 90; // £, the example of the cost page
/** The joint at the aft closure. GAME: £ for each bolt with its two holes; £ for a thread cut in the case and on the closure, and gauged, which goes with the cube of the diameter; and the days that the thread takes, for the set-up and for each case (plan.ts). */
export const JOINT = { bolt: 14, thread: 600, days: [1, 0.1] as [number, number] };
/** cm³ of metal cut away in a minute, by how easy the library says that it is to cut (1 to 5). Game values. */
const CUT = [0, 12, 30, 60, 110, 300];

export interface Cost { total: number; parts: { case: number; insulation: number; charge: number; nozzle: number; closures: number; assembly: number } }
export type Masses = Record<'case' | 'insulation' | 'throat' | 'cone' | 'closure' | 'plug', number>;
export interface Row { key: string; name: string; once: number; each: number }
/** `each`: £ for a motor, on average, without what is paid `once`. `one`: all of it ÷ the number of motors. `newCase` and `newCharge`: another one, for a case or charge that is scrapped. */
export interface Bill { rows: Row[]; once: number; each: number; rework: number; total: number; one: number; newCase: number; newCharge: number }

const own = <T,>(t: Record<string, T>, key: string | undefined, first: string) => (Object.hasOwn(t, key ?? first) ? t[key ?? first] : t[first]);
/** The size of a motor against the sample, for the work on it. */
export const sizeOf = (d: MotorDesign) => (d.caseOd / 200) * (0.5 + d.grainLength / 1720);
/** Solid bar for the tube, 6 mm over the diameter and 80 mm over the length (scaled with the motor): its mass, and the hours to cut it down. Game values. */
export function barStock(d: MotorDesign) {
  const k = d.caseOd / 200, kg = stockMass({ shape: 'bar', d: d.caseOd + 6 * k, l: d.grainLength + 80 * k }, d.caseRho), tube = Math.PI * (d.caseOd - d.wall) * d.wall * d.grainLength * 1e-9 * d.caseRho; return { kg, tube, hours: ((((kg - tube) / d.caseRho) * 1e6) / CUT[own(TOUGH, d.caseMat, 'd6ac').cut] / 60) * tooThin(d, 'bar') };
}

/** What a batch costs, £. `shop` is what had to be done again; without it nothing had. */
export function billOf(d: MotorDesign, mass: Masses, charge: number, qty: number, shop: Shop = noShop()): Bill {
  const m = makeOf(d), q = ROUTES[m.route], n = Math.max(1, Math.round(qty)), k = d.caseOd / 200, size = sizeOf(d), avg = (first: number, lr: number) => cumulativeCost(first, n, lr) / n, buy = ([price, more, work]: Rate, kg: number, s = size) => kg * price * more + work * s;
  const [price, hard] = own(CASE, d.caseMat, 'd6ac'), bar = m.route === 'bar' ? barStock(d) : null, rest = bar ? Math.max(0, mass.case - bar.tube) : 0; // the domes of a turned case are forgings
  const metal = bar ? bar.kg * price + rest * 2.2 * price : mass.case * q.buy * price, work = avg(bar ? (q.work * size + bar.hours * HOUR) : q.work * hard * size * tooThin(d, m.route), q.lr), newCase = metal + work, look = LOOKS[m.look], seen = CHARGE_LOOKS[m.charge];
  const [per, more, cast] = own(CHARGE, d.propellant, 'a'), round = d.port.kind === 'circular', newCharge = charge * per * more + avg(cast * size * (round ? 0.8 : 1) * (1 + 0.15 * ((d.segments ?? 1) - 1)), 0.95), shut = own(CLOSURE, d.closureMat, 'al'), joint = d.joint === 'thread' ? JOINT.thread * k ** 3 : JOINT.bolt * (d.bolts?.n ?? 24);
  const rows: Row[] = [
    { key: 'case', name: 'Case', once: q.tool * k * (0.5 + 0.5 * hard), each: newCase }, { key: 'look', name: 'Inspection of the case', once: 0, each: look.cost * size }, { key: 'proof', name: 'Proof test', once: m.proof ? PROOF.rig * k : 0, each: m.proof ? PROOF.cost * size : 0 },
    { key: 'insulation', name: 'Insulation', once: 0, each: buy(own(INSUL, d.insul, 'epdm'), mass.insulation) }, { key: 'charge', name: 'Charge', once: (round ? CORE.round : CORE.shaped) * k, each: newCharge }, { key: 'chargeLook', name: 'Inspection of the charge', once: 0, each: seen.cost * size },
    { key: 'nozzle', name: 'Nozzle', once: 0, each: buy(own(HOT, d.insert, 'graphite'), mass.throat, k) + buy(own(HOT, d.coneMat, 'cphen'), mass.cone, k) }, { key: 'closures', name: 'Closures', once: 0, each: buy(shut, mass.closure + mass.plug, k) + joint }, { key: 'assembly', name: 'Assembly', once: 0, each: avg(ASSEMBLY * size, 0.85) },
  ];
  const once = rows.reduce((s, r) => s + r.once, 0), each = rows.reduce((s, r) => s + r.each, 0), rework = shop.repairs * REPAIR.cost * k + shop.scrapped * (newCase + look.cost * size) + (shop.burst + shop.stretched) * (newCase + (look.cost + PROOF.cost) * size) + shop.recast * (newCharge + seen.cost * size), total = once + each * n + rework;
  return { rows, once, each, rework, total, one: total / n, newCase, newCharge };
}
/** The cost of one motor, £, in a batch, from the mass of its parts and its charge, kg: tooling shared, nothing done again. */
export function costOf(d: MotorDesign, mass: Masses, charge: number, qty = 12): Cost {
  const b = billOf(d, mass, charge, qty), of = (...keys: string[]) => b.rows.filter((r) => keys.includes(r.key)).reduce((s, r) => s + r.each + r.once / Math.max(1, Math.round(qty)), 0);
  const parts = { case: of('case', 'look', 'proof'), insulation: of('insulation'), charge: of('charge', 'chargeLook'), nozzle: of('nozzle'), closures: of('closures'), assembly: of('assembly') }; return { total: Object.values(parts).reduce((a, v) => a + v, 0), parts };
}
/** Two figures, for a number that is worth no more. */
export const roughly = (v: number) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.round(v / k) * k; };
