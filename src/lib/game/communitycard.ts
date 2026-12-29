// The numbers and the drawing on the card of a shared motor. All of it is worked out here, on the device of whoever looks, from the code of the design alone:
// the service sends no number and no picture, so nobody can post a motor that claims more than it does. Pure.
import { readShared, type Card } from './community.ts';
import type { MotorDesign } from './motor.ts';
import { motorSection, section } from './sketch.ts';
import { amount } from './span.ts';
import { factsOf } from './swap.ts';

/** `push`: total impulse, kN·s. `time`: how long it pushes, s. `mass`: of the loaded motor, kg. `dia`, `length`: mm. From one firing at 20 °C of a case that holds, as the lists of Start from. */
export interface Numbers { push: number; time: number; mass: number; dia: number; length: number }
export const numbersOf = (d: MotorDesign): Numbers => { const f = factsOf(d); return { push: f.impulse, time: f.time, mass: f.mass, dia: d.caseOd, length: f.length }; };
/** The numbers of a card, or null if its code holds no motor. Nothing else of the card is looked at. */
export const numbersFor = (c: Pick<Card, 'code'>): Numbers | null => { const d = readShared(c.code); return d ? numbersOf(d) : null; };
/** Four numbers in words that a newcomer knows, each with the engineer's word for it second. */
export const sayNumbers = (n: Numbers): { name: string; value: string; term: string }[] => [
  { name: 'Total push', value: `${amount(n.push, n.push < 20 ? 1 : 0)} kN·s`, term: 'Total impulse: the thrust added up over the whole burn' }, { name: 'Burn time', value: `${n.time.toFixed(n.time < 10 ? 1 : 0)} s`, term: 'Action time: how long the motor pushes' },
  { name: 'Weight', value: `${amount(n.mass, n.mass < 10 ? 1 : 0)} kg`, term: 'Mass of the loaded motor' }, { name: 'Size', value: `⌀ ${Math.round(n.dia)} × ${Math.round(n.length).toLocaleString('en-GB')} mm`, term: 'Outside diameter × overall length' }];
/** The two cuts of a motor as drawings: across the charge, and along the axis with the front at the left. Each is the inside of an <svg> and its viewBox. They are made of numbers only. */
export function cutsOf(d: MotorDesign): { across: { box: string; svg: string }; along: { box: string; svg: string } } { const side = 1.06 * d.caseOd, a = motorSection(d), [x, y, w, t] = a.box, f = (v: number) => +v.toFixed(1); return { across: { box: `${f(-side / 2)} ${f(-side / 2)} ${f(side)} ${f(side)}`, svg: section(d) }, along: { box: `${f(x)} ${f(y)} ${f(w)} ${f(t)}`, svg: a.svg } }; }
