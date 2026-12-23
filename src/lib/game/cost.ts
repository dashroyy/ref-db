// A rough cost of one motor, for comparing designs in the game. The prices per kg are those of the site's material library (a
// test compares them). The propellant prices, the kg bought per kg used and the cost of the work are game values.
import type { MotorDesign } from './motor.ts';

/** £ per kg bought, kg bought per kg used, and £ of work on the part for a motor of the sample size. */
type Rate = [price: number, buy: number, work: number];
export const CASE: Record<string, Rate> = { d6ac: [12, 2.2, 1500], maraging: [40, 2.2, 1700], s4130: [4, 2, 1000], titanium: [48, 3, 2600], aluminium: [9, 3.5, 900], al2219: [14, 3, 1300], inconel: [55, 2.4, 2400], carbon: [80, 1.25, 1900], aramid: [60, 1.25, 1900], glass: [25, 1.25, 1700] };
export const INSUL: Record<string, Rate> = { epdm: [25, 1.3, 500], epdmc: [30, 1.3, 520], nbr: [20, 1.3, 480], silicone: [40, 1.3, 460] };
export const HOT: Record<string, Rate> = { graphite: [40, 2.5, 220], cc: [500, 1.6, 900], tungsten: [80, 2, 1100], cphen: [120, 1.5, 420], sphen: [60, 1.5, 380], gphen: [90, 1.5, 320] };
export const CLOSURE: Record<string, Rate> = { al: [9, 2.8, 320], ti: [48, 2.8, 760], steel: [4, 2.4, 380] };
const CHARGE: Record<string, Rate> = { a: [24, 1.06, 900], b: [30, 1.06, 950], c: [38, 1.06, 1000], d: [22, 1.06, 900], e: [40, 1.06, 1050], f: [27, 1.06, 900] };
const ASSEMBLY = 1600; // putting it together and inspecting it

export interface Cost { total: number; parts: { case: number; insulation: number; charge: number; nozzle: number; closures: number; assembly: number } }
export type Masses = Record<'case' | 'insulation' | 'throat' | 'cone' | 'closure' | 'plug', number>;

/** The cost of one motor, £, from the mass of its parts and its charge, kg. */
export function costOf(d: MotorDesign, mass: Masses, charge: number): Cost {
  const size = (d.caseOd / 200) * (0.5 + d.grainLength / 1720), of = ([price, buy, work]: Rate, kg: number, k = size) => kg * price * buy + work * k, own = (t: Record<string, Rate>, key: string | undefined, first: string) => t[key ?? first] ?? t[first];
  const shut = own(CLOSURE, d.closureMat, 'al'), port = d.port.kind === 'circular' ? 0.8 : 1, joint = d.joint === 'thread' ? 260 * (d.caseOd / 200) : 14 * (d.bolts?.n ?? 24);
  const parts = { case: of(own(CASE, d.caseMat, 'd6ac'), mass.case), insulation: of(own(INSUL, d.insul, 'epdm'), mass.insulation), charge: of(own(CHARGE, d.propellant, 'a'), charge, size * port * (1 + 0.15 * ((d.segments ?? 1) - 1))), nozzle: of(own(HOT, d.insert, 'graphite'), mass.throat, d.caseOd / 200) + of(own(HOT, d.coneMat, 'cphen'), mass.cone, d.caseOd / 200), closures: of(shut, mass.closure + mass.plug, d.caseOd / 200) + joint, assembly: ASSEMBLY * size };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}
/** Two figures are all that the estimate is worth. */
export const roughly = (v: number) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.round(v / k) * k; };
