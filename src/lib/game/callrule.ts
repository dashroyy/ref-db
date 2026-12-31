// What the temperature of the first firing does to a motor, for a player who has to call it. Every prediction is made for 20 °C, and the customer never sets that (tempOf).
//   callRule(d, tempC)   a rule of thumb for this motor: what ten degrees do to the three numbers, in whole per cent, and how often to count it
//   tempSays(tempC)      which way the three numbers go, in words. The same for every motor (a test fires them)
//   boxSays(texts, at20) what is wrong in the three boxes: empty, no number, or far from the prediction
//   offBy(call, was)     how far a call was off, in per cent, and which number cost the most
//   madeSays(was, drawn) what the motor on the stand did against its own drawing: motors of one batch differ, and no rule knows which one is fired
// The rule is taken over the whole way from 20 °C to the firing and given for ten degrees, in half per cents. In whole per cent, and from one step of ten, it said 4% where the motor moved 3.4%, and counted
// three or seven times that cost a quarter of the points of two numbers (measured over the nine contracts of the campaign and thirty drawn ones: the worst call to the letter 64 points then, 75 now). It is still
// rounded, so a call made with it is near and not exact. What it cannot know is the motor on the stand: see madeSays.
import type { BurnBack } from '../grain.ts';
import { CALL_SPAN, burnBackOf } from './contract.ts';
import { T_REF, fire, type MotorDesign } from './motor.ts';

/** `degrees`: how far the firing is from 20 °C. `times`: how many steps of ten that is. The other three in % for one step, in halves, with their signs. */
export interface CallRule { warm: boolean; degrees: number; times: number; peak: number; time: number; impulse: number }
const STEP = 10, GRAIN = 0.5; // GAME: the rule is given to half a per cent: a tenth would be the answer for the motor as drawn, a whole one is too coarse where it counts seven times
export function callRule(d: MotorDesign, tempC: number, bb: BurnBack = burnBackOf(d)): CallRule {
  const warm = tempC > T_REF, degrees = Math.abs(tempC - T_REF), times = degrees / STEP, at = (T: number) => fire(d, { tempC: T, holds: true }, bb), a = at(T_REF), b = at(times >= 1 ? tempC : T_REF + (warm ? STEP : -STEP)), per = (x: number, y: number) => Math.round((100 * (y / x - 1)) / Math.max(1, times) / GRAIN) * GRAIN || 0; // || 0: no −0. Nearer than ten degrees: one step of ten
  return { warm, degrees, times, peak: per(a.peak, b.peak), time: per(a.action, b.action), impulse: per(a.impulse, b.impulse) };
}
const by = (v: number, more: string, less: string) => (v ? `about ${Math.abs(v)}% ${v > 0 ? more : less}` : 'about the same');
/** Two sentences: the rule, and how often it counts here. The sum is left to the player. */
export const ruleSays = (r: CallRule): [string, string] => [
  `${STEP} degrees ${r.warm ? 'warmer' : 'colder'}: highest pressure ${by(r.peak, 'higher', 'lower')}, time of the push ${by(r.time, 'longer', 'shorter')}, total push ${by(r.impulse, 'higher', 'lower')}.`,
  `This firing is ${r.degrees} degrees ${r.warm ? 'warmer' : 'colder'} than the predictions, so count that ${+r.times.toFixed(1)} times.`,
];
/** Which way it goes, for the words beside the boxes. */
export const tempSays = (tempC: number): string => { const n = Math.abs(tempC - T_REF), warm = tempC > T_REF; return `${n} degrees ${warm ? 'warmer' : 'colder'} the charge burns ${warm ? 'faster' : 'more slowly'}: the pressure is ${warm ? 'higher' : 'lower'}, the push is ${warm ? 'shorter' : 'longer'}, and the total push stays about the same.`; };
/** The words in the box of the call, for its own temperature. `rule`: that of this motor. */
export const callSays = (tempC: number, rule?: CallRule): string => `Say what the gauges will read. The predictions are for ${T_REF}\u00a0°C. ${tempSays(tempC)}${rule ? ` A rule of thumb for this motor, for each ${ruleSays(rule)[0]}` : ''} An exact number has 100 points, one that is ${Math.round(100 * CALL_SPAN)}% off has none.`;

const PARTS = ['highest pressure', 'time of the push', 'total push'], BOXES = ['Pressure', 'Time', 'Total push'], UNITS = ['MPa', 's', 'kN·s'];
/** No temperature between the coldest and the hottest day moves a number of a motor by this factor (a test fires them). So a call beyond it is a slip of the finger. */
export const FAR = 1.6;
/** GAME: a call that has brought this many points shows that the player has the rule: until one has, the rule of thumb stays unfolded beside the boxes, on the fifth contract as on the first. `best`: the points of the best call so far. */
export const CALL_KNOWN = 80, ruleOpen = (best: number) => best < CALL_KNOWN;
/** What is wrong in the boxes, in the order in which it matters, or ''. `read`: the number of each box, 0 if it holds none. `at20`: the gauges at 20 °C. */
export function boxSays(texts: readonly string[], read: readonly number[], at20: readonly number[]): string {
  const none = texts.filter((t) => !t.trim()).length, said: string[] = []; texts.forEach((t, i) => {
    if (t.trim() && !read[i]) said.push(`“${t.trim().length > 14 ? `${t.trim().slice(0, 13)}…` : t.trim()}” is not a number.`);
    else if (read[i] && at20[i] && Math.max(read[i] / at20[i], at20[i] / read[i]) > FAR) said.push(`${i === 0 ? 'A highest pressure' : i === 1 ? 'A time' : 'A total push'} of ${+read[i].toPrecision(3)} ${UNITS[i]} is far from the ${+at20[i].toPrecision(3)} ${UNITS[i]} at ${T_REF}\u00a0°C. Is the point in the right place?`);
  });
  return [...said, ...(none ? [`${none === 3 ? 'The boxes are' : none === 2 ? 'Two boxes are' : 'One box is'} empty, and score${none > 1 ? '' : 's'} nothing.`] : [])].join(' ');
}
/** For a call that is over: how far each number was off, in %, null for an empty box; and one sentence on the number that cost the most, or '' if none cost much. */
export function offBy(call: readonly number[], was: readonly number[]): { off: (number | null)[]; says: string } {
  const off = call.map((v, i) => (v > 0 && was[i] > 0 ? 100 * (v / was[i] - 1) : null)), cost = off.map((v) => (v === null ? 1 : Math.min(1, Math.abs(v) / (100 * CALL_SPAN)))), worst = cost.indexOf(Math.max(...cost)), v = off[worst];
  if (cost[worst] < 0.15) return { off, says: '' }; const what = PARTS[worst];
  return { off, says: v === null ? `The box “${BOXES[worst]}” was empty, and that cost the most.` : `The ${what} cost the most: called ${Math.abs(v).toFixed(1)}% too ${worst === 1 ? (v > 0 ? 'long' : 'short') : v > 0 ? 'high' : 'low'}.` };
}
/** GAME: from this many per cent between the motor on the stand and its drawing the page says so. Under it the gauges' own digits say as much. */
export const MADE_SAYS = 1.5;
/**
 * What the motor that was fired did against its own drawing, at the temperature of the firing: '' if it read as drawn. `was`, `drawn`: highest pressure, time, total push. Motors of one batch differ by a few
 * per cent (the lot of propellant, the throat), so a call that follows the rule to the letter can be right for the drawing and still lose points. This says so, and how much of the miss it was.
 */
export function madeSays(was: readonly number[], drawn: readonly number[]): string {
  if (!(was[0] > 0 && drawn[0] > 0 && was[1] > 0 && drawn[1] > 0)) return ''; const p = 100 * (was[0] / drawn[0] - 1), t = 100 * (was[1] / drawn[1] - 1), big = Math.abs(p) >= Math.abs(t); if (Math.max(Math.abs(p), Math.abs(t)) < MADE_SAYS) return '';
  const quick = big ? p > 0 : t < 0, v = big ? p : t, k = big ? 1 : 2, unit = UNITS[big ? 0 : 1];
  return `The motor on the stand burned a little ${quick ? 'faster' : 'more slowly'} than its drawing: ${(big ? was[0] : was[1]).toFixed(k)} ${unit} where the drawing gives ${(big ? drawn[0] : drawn[1]).toFixed(k)} ${unit} at this temperature, ${Math.abs(v).toFixed(1)}% ${v > 0 ? (big ? 'higher' : 'longer') : big ? 'lower' : 'shorter'}. Motors of one batch differ like that, and no rule can know which one is fired.`;
}
