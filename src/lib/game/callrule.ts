// What the temperature of the first firing does to a motor, for a player who has to call it. Every prediction is made for 20 °C, and the customer never sets that (tempOf).
//   callRule(d, tempC)   a rule of thumb for this motor: what ten degrees do to the three numbers, in whole per cent, and how often to count it
//   tempSays(tempC)      which way the three numbers go, in words. The same for every motor (a test fires them)
// The rule is one step of ten degrees from the 20 °C and not the firing itself, and it is rounded, so a call made with it is near and not exact.
import type { BurnBack } from '../grain.ts';
import { CALL_SPAN, burnBackOf } from './contract.ts';
import { T_REF, fire, type MotorDesign } from './motor.ts';

/** `degrees`: how far the firing is from 20 °C. `times`: how many steps of ten that is. The other three in % for one step, with their signs. */
export interface CallRule { warm: boolean; degrees: number; times: number; peak: number; time: number; impulse: number }
const STEP = 10;
export function callRule(d: MotorDesign, tempC: number, bb: BurnBack = burnBackOf(d)): CallRule {
  const warm = tempC > T_REF, at = (T: number) => fire(d, { tempC: T, holds: true }, bb), a = at(T_REF), b = at(T_REF + (warm ? STEP : -STEP)), per = (x: number, y: number) => Math.round(100 * (y / x - 1)) || 0, degrees = Math.abs(tempC - T_REF); // || 0: no −0
  return { warm, degrees, times: degrees / STEP, peak: per(a.peak, b.peak), time: per(a.action, b.action), impulse: per(a.impulse, b.impulse) };
}
const by = (v: number, more: string, less: string) => (v ? `about ${Math.abs(v)}% ${v > 0 ? more : less}` : 'about the same');
/** Two sentences: the rule, and how often it counts here. The sum is left to the player. */
export const ruleSays = (r: CallRule): [string, string] => [
  `${STEP} degrees ${r.warm ? 'warmer' : 'colder'}: peak ${by(r.peak, 'higher', 'lower')}, action time ${by(r.time, 'longer', 'shorter')}, impulse ${by(r.impulse, 'higher', 'lower')}.`,
  `This firing is ${r.degrees} degrees ${r.warm ? 'warmer' : 'colder'} than the predictions, so count that ${+r.times.toFixed(1)} times.`,
];
/** Which way it goes, for the words beside the boxes. */
export const tempSays = (tempC: number): string => { const n = Math.abs(tempC - T_REF), warm = tempC > T_REF; return `${n} degrees ${warm ? 'warmer' : 'colder'} the charge burns ${warm ? 'faster' : 'more slowly'}: the peak is ${warm ? 'higher' : 'lower'}, the burn is ${warm ? 'shorter' : 'longer'}, and the impulse stays about the same.`; };
/** The words in the box of the call, for its own temperature. `rule`: that of this motor. */
export const callSays = (tempC: number, rule?: CallRule): string => `Say what the gauges will read. The predictions are for ${T_REF}\u00a0°C. ${tempSays(tempC)}${rule ? ` A rule of thumb for this motor, for each ${ruleSays(rule)[0]}` : ''} An exact number has 100 points, one that is ${Math.round(100 * CALL_SPAN)}% off has none.`;
