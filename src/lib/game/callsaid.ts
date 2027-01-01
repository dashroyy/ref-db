// The call on a phone and after the firing: what stands in the boxes before a number is typed, how the − and + keys move it, and the words that name what a call got wrong. Pure.
//   stepped(text, at20, by)       the number of a box after one press of − or +: one per cent of its 20 °C number further. An empty box starts from that number
//   movedBy(text, at20)           how far a box is from its 20 °C number, in %, or null
//   mistakeOf(call, at20, was, T) what the call got wrong, by name: the numbers of 20 °C unchanged, the wrong way, too far, not far enough, or a number that hardly moves
// The sum itself stays with the player: no key takes the numbers to the temperature of the firing.
import { CALL_SPAN, degrees } from './contract.ts';
import { readCall } from './desk.ts';
import { T_REF } from './motor.ts';

/** GAME: one press of − or + moves a number by this share of its 20 °C number. */
export const CALL_STEP = 0.01;
/** The digits after the point of the three boxes, as the gauges show them. */
export const CALL_DIGITS = [1, 2, 1];
const show = (v: number, i: number) => v.toFixed(v >= 1000 ? 0 : CALL_DIGITS[i] ?? 1);
/** The number of a box as text after one press: `by` is +1 or −1. An empty box, or one that holds no number, starts from its 20 °C number and takes the step from there. It never comes to nought or below, and every press changes what stands in the box. */
export function stepped(text: string, at20: number, by: number, i = 0): string {
  if (!(at20 > 0)) return text; const had = readCall(text), n = Math.round(((had || at20) / at20 - 1) / CALL_STEP) + Math.sign(by), v = at20 * (1 + n * CALL_STEP); // whole steps from the 20 °C number, so that + and then − comes back to where it was
  const digits = Math.max(at20 >= 1000 ? 0 : (CALL_DIGITS[i] ?? 1), Math.ceil(-Math.log10((at20 * CALL_STEP) / 2))); // digits enough that rounding is a quarter of a step at most: a press that changed nothing on the screen would also be lost at the next one
  return n > -100 ? v.toFixed(Math.min(6, digits)) : text;
}
/** How far the number of a box is from its 20 °C number, in %. Null for an empty box. */
export const movedBy = (text: string, at20: number): number | null => { const v = readCall(text); return v && at20 > 0 ? 100 * (v / at20 - 1) : null; };
/** A per cent with its sign, to one digit: "+4.8%", "−2.0%", "0.0%". */
export const signed = (v: number) => `${v < -0.05 ? '−' : v > 0.05 ? '+' : ''}${Math.abs(v).toFixed(1)}%`;
/** Are all three boxes still at their 20 °C numbers, and the firing at another temperature? Then that temperature, for the strip (path.ts): it says so before the firing, because the call counts once. '' otherwise. */
export const unmoved = (texts: readonly string[], at20: readonly number[], tempC: number): string => (Math.abs(tempC - T_REF) >= 5 && texts.length > 0 && texts.every((t, i) => { const by = movedBy(t, at20[i]); return by !== null && Math.abs(by) < 100 * SAME; }) ? degrees(tempC) : '');
/** What a call got wrong. `head`: a few words for the folded call. `says`: one or two sentences. Both '' if it was near, or if a box was empty (offBy of callrule.ts says that). */
export interface Mistake { kind: 'near' | 'empty' | 'at20' | 'kept' | 'way' | 'still' | 'far' | 'short'; head: string; says: string }
const NAMES = ['highest pressure', 'time of the push', 'total push'], SHORT = ['Pressure', 'Time', 'Total push'], UP = ['higher', 'longer', 'higher'], DOWN = ['lower', 'shorter', 'lower'];
/** GAME: a number within this share of its 20 °C number, or the same in the digits that are shown, was not moved; a number that the temperature moves by less than `STILL` hardly moves at all. */
const SAME = 0.0075, STILL = 0.01;
/**
 * The mistake of a call, by name. `call`, `at20`, `was`: highest pressure, time and total push as they were called, as the gauges would have read at 20 °C, and as they read at the firing. `tempC`: of the firing.
 * It looks at the number that cost the most points, as offBy does, and compares how far the player moved it from its 20 °C number with how far the temperature moved it.
 */
export function mistakeOf(call: readonly number[], at20: readonly number[], was: readonly number[], tempC: number): Mistake {
  const none = (kind: Mistake['kind'] = 'near'): Mistake => ({ kind, head: '', says: '' }), degrees = Math.abs(tempC - T_REF), warm = tempC > T_REF, than = `${degrees} degrees ${warm ? 'warmer' : 'colder'}`;
  if (!call.every((v, i) => v > 0 && at20[i] > 0 && was[i] > 0)) return none(call.some((v) => !(v > 0)) ? 'empty' : 'near');
  const moved = was.map((v, i) => v / at20[i] - 1), made = call.map((v, i) => v / at20[i] - 1), cost = call.map((v, i) => Math.min(1, Math.abs(v / was[i] - 1) / CALL_SPAN)), worst = cost.indexOf(Math.max(...cost)), pct = (v: number) => `${Math.abs(100 * v).toFixed(1)}%`, went = (i: number) => `${pct(moved[i])} ${moved[i] > 0 ? UP[i] : DOWN[i]}`;
  if (cost[worst] < 0.15) return none(); // it lost next to nothing
  const same = (i: number) => Math.abs(made[i]) < SAME || show(call[i], i) === show(at20[i], i); // typed as the page shows it: a small number has few digits
  if (degrees >= 5 && made.every((_, i) => same(i))) { // nothing was moved: the commonest first call
    const told = [0, 1, 2].filter((i) => Math.abs(moved[i]) >= STILL).map((i) => `the ${NAMES[i]} came out ${went(i)}`);
    return { kind: 'at20', head: `The numbers for ${T_REF} °C, not moved`, says: `These are the numbers for ${T_REF} °C. This firing was ${than}${told.length ? `: ${told.join(' and ')}` : ''}. Next time move them that way before you fire.` };
  }
  const i = worst, m = moved[i], c = made[i], what = NAMES[i];
  if (Math.abs(m) < STILL) return { kind: 'still', head: `${SHORT[i]}: it hardly moves`, says: `The ${what} hardly moves with the temperature: here by ${pct(m)}. You moved it ${pct(c)} from its ${T_REF} °C number. Next time leave it near that number.` };
  if (same(i)) return { kind: 'kept', head: `${SHORT[i]}: not moved from ${T_REF} °C`, says: `The ${what} is still the number for ${T_REF} °C. ${than[0].toUpperCase()}${than.slice(1)} it came out ${went(i)}.` };
  if (Math.sign(c) !== Math.sign(m)) return { kind: 'way', head: `${SHORT[i]}: the wrong way`, says: `Wrong way: ${than} made the ${what} ${m > 0 ? UP[i] : DOWN[i]}, and you called it ${c > 0 ? UP[i] : DOWN[i]} than at ${T_REF} °C.` };
  const k = c / m, both = `the ${what} moved ${pct(m)} from its ${T_REF} °C number, and you moved it ${pct(c)}`;
  if (k > 1.5) return { kind: 'far', head: `${SHORT[i]}: right way, too far`, says: `Right way, ${k >= 1.8 && k <= 2.3 ? 'about twice too far' : k > 2.3 ? 'much too far' : 'too far'}: ${both}.` };
  if (k < 0.67) return { kind: 'short', head: `${SHORT[i]}: right way, not far enough`, says: `Right way, ${k <= 0.55 && k >= 0.45 ? 'about half as far as it went' : 'not far enough'}: ${both}.` };
  return none();
}
