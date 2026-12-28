// Where a measured firing and its prediction part: one step for each reason, from the motor on the bench to what the gauges read. Pure.
//
//   apart(d, bb, firing, conditions, report)    all of it at once
//   apartOf(...)                                the same as a generator that stops after each firing (about 20 ms), for a page that has to stay alive
//
// The motor is fired again and again on a stand without errors, each time with one more thing as it really was: its temperature, the air outside, how it was made, a flaw, what the player has set on the
// stand. The last step, to what was read, is the error of the gauges. The page can do this only because the game has made the motor. On a real stand there are two numbers and one gap, and the notes say so.
// The steps are rounded so that they add up as they are printed.
import type { BurnBack } from '../grain.ts';
import { degrees } from './contract.ts';
import { P_AMB, T_REF, fire, propOf, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';
import { RIG, onTheStand, type Num, type Report } from './record.ts';
import { QUANTITIES, digitsFor, type Quantity } from './sweep.ts';

/** `value`: a line with values. The others are changes. `text`: as printed, and `v` the same as numbers. */
export interface Line { key: 'bench' | 'temp' | 'air' | 'plan' | 'built' | 'flaw' | 'wear' | 'erosion' | 'gauge' | 'read'; label: string; why: string; value: boolean; v: Record<Quantity, number>; text: Record<Quantity, string> }
export interface Apart { lines: Line[]; notes: string[] }

const OF: Record<Quantity, (r: Report) => Num> = { peak: (r) => r.peak, thrust: (r) => r.thrust, time: (r) => r.action, impulse: (r) => r.impulse }, KEYS = QUANTITIES.map((q) => q.key), each = <T>(f: (k: Quantity) => T) => Object.fromEntries(KEYS.map((k) => [k, f(k)])) as Record<Quantity, T>;
const pc = (v: number) => { const s = (100 * Math.abs(v)).toFixed(1); return `${s === '0.0' ? '' : v > 0 ? '+' : '−'}${s}%`; }, some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** `f`: the firing as it was, `c`: its conditions, `read`: the report of the gauges. Null after a burst, because then there is no whole firing to compare. */
/** `sealed`: a motor of an order whose batch is not fired yet. Then how it was made is one step, with no word on a flaw: the player finds out with the batch. */
export function* apartOf(d: MotorDesign, bb: BurnBack, f: Firing, c: FiringConditions, read: Report, sealed = false): Generator<void, Apart | null> {
  if (f.burst || read.burst) return null;
  const out = c.outside ?? P_AMB, steps: { key: Line['key']; label: string; why: string; c: FiringConditions }[] = [], add = (key: Line['key'], label: string, why: string, more: FiringConditions | Partial<FiringConditions>) => { steps.push({ key, label, why, c: (now = { ...now, ...more }) }); }; let now: FiringConditions = { tempC: T_REF, holds: true };
  add('bench', `Predicted at ${degrees(T_REF)}`, 'As drawn, on a stand at sea level that makes no errors.', {});
  if (c.tempC !== T_REF) add('temp', `Motor at ${degrees(c.tempC)}`, `At one pressure the charge burns ${(100 * Math.abs(Math.exp(propOf(d).sigmaP * (c.tempC - T_REF)) - 1)).toFixed(1)}% ${c.tempC > T_REF ? 'faster' : 'more slowly'}.`, { tempC: c.tempC });
  if (Math.abs(out - P_AMB) > 1e-6) add('air', 'Air outside', `${out < 0.01 ? `${(1000 * out).toPrecision(2)} kPa` : `${out.toFixed(3)} MPa`} instead of ${P_AMB.toFixed(3)} MPa, so ${out < P_AMB ? 'less' : 'more'} air pushes back on the nozzle.`, { outside: out });
  const drawn = steps.length; // so many of the steps belong to the prediction
  if (sealed && c.built) add('built', 'This motor, as it was made', 'Burn rate, burning area and throat are never quite as drawn, and there may be a flaw in the charge. The report of the batch tells them apart.', { built: c.built, cracks: c.cracks });
  else if (c.built) add('built', 'Scatter of the build', `Against the drawing: burn rate ${pc(c.built.rate - 1)}, burning area ${pc(c.built.area - 1)}, throat area ${pc(c.built.throat - 1)}.`, { built: c.built });
  if (c.cracks?.count && !sealed) add('flaw', 'Flaw in the charge', `${Number.isInteger(c.cracks.count) ? `${some(c.cracks.count, 'crack')}, ${+c.cracks.depth.toFixed(1)} mm deep. ` : ''}More surface burns at first, and that propellant is missing later.`, { cracks: c.cracks });
  if (c.wear !== undefined && Math.abs(c.wear - 1) > 1e-9) add('wear', 'Wear of the throat', c.wear ? `Set on the stand: ${+c.wear.toFixed(2)} times the wear that the model has.` : 'Set on the stand: a throat that stays as it was made.', { wear: c.wear });
  if (c.erosion !== undefined && Math.abs(c.erosion - 1) > 1e-9) add('erosion', 'Erosive burning', `Set on the stand: ${+c.erosion.toFixed(1)} times that of the model.`, { erosion: c.erosion });

  // fine enough for the ±, which is never printed as nothing
  const digits = each((k) => { const { v, u } = OF[k](read); let n = digitsFor(v); while (u > 0 && n < 6 && !+u.toFixed(n)) n++; return n; }), exact: Record<Quantity, number>[] = []; for (const s of steps) { const r = onTheStand(d, fire(d, s.c, bb), bb, { outside: s.c.outside ?? P_AMB }).report; exact.push(each((k) => +OF[k](r).v.toFixed(digits[k]))); yield; }
  const last = exact[exact.length - 1], got = each((k) => +OF[k](read).v.toFixed(digits[k]));
  const plain = (v: Record<Quantity, number>) => each((k) => v[k].toFixed(digits[k]).replace('-', '−')), line = (key: Line['key'], label: string, why: string, value: boolean, v: Record<Quantity, number>): Line => ({ key, label, why, value, v, text: value ? plain(v) : each((k) => (+Math.abs(v[k]).toFixed(digits[k]) ? `${v[k] > 0 ? '+' : '−'}${Math.abs(v[k]).toFixed(digits[k])}` : '0')) });
  const by = (a: Record<Quantity, number>, b: Record<Quantity, number>) => each((k) => +(b[k] - a[k]).toFixed(digits[k])), lines: Line[] = [];
  steps.forEach((s, i) => { lines.push(i ? line(s.key, s.label, s.why, false, by(exact[i - 1], exact[i])) : line(s.key, s.label, s.why, true, exact[0])); if (i === drawn - 1 && i) lines.push(line('plan', 'Predicted for this firing', 'As drawn, as this firing was set up. The wear of the throat is in it.', true, exact[i])); });
  lines.push(line('gauge', 'Error of the gauges', `Calibration and noise. The pressure gauge is good to ±${(200 * RIG.uP).toFixed(0)}%, and the load cell to ±${(200 * RIG.uF).toFixed(0)}%.`, false, by(last, got)));
  const end = line('read', 'Measured', 'The ± is two standard deviations of the measurement.', true, got); end.text = each((k) => `${end.text[k]} ± ${OF[k](read).u.toFixed(digits[k])}`); lines.push(end);

  // ---- what it shows, and what it cannot ----
  const plan = exact[drawn - 1], far = KEYS.filter((k) => Math.abs(got[k] - plan[k]) > OF[k](read).u), names = far.map((k) => QUANTITIES.find((q) => q.key === k)!.name.toLowerCase()), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] ?? '', own = steps.length > drawn, notes: string[] = [];
  notes.push(!far.length ? `Every reading lies within its ± of the prediction for this firing. So the trace alone does not show ${own ? 'that this motor differs from its drawing, though it does' : 'any difference between this motor and its drawing, and there is none'}.`
    : `${list[0].toUpperCase()}${list.slice(1)} ${far.length > 1 ? 'lie' : 'lies'} further from the prediction for this firing than the ±. ${own ? 'So the trace shows that this motor is not as drawn. It does not show which of the reasons above it was.' : 'This motor is exactly as drawn, so that is the error of the gauges: a good gauge is out by more than its ± about once in 20 firings.'}`);
  if (own) notes.push('On a real stand you have the two lines “Predicted for this firing” and “Measured”, and nothing in between. The steps come from the model, which knows how this motor was made.');
  if (c.built) notes.push('A higher burn rate, more burning area and a smaller throat all raise the pressure and shorten the burn. One trace cannot tell them apart. The throat can be measured before and after the firing. For the other two it takes more motors.');
  else if (steps.length > drawn + 1) notes.push('Several things were changed at once. To see what one of them does, fire again with only that one.');
  if (c.weldFlaw && !sealed) notes.push('This case has a flaw in its wall. It held, so it is in none of these lines: a trace does not show it, only an inspection does.');
  if (steps.length > 2) notes.push('Each step is worked out on top of the ones before it. In another order they would come out a little different, because the pressure goes with the power 1 ÷ (1 − n).');
  return { lines, notes };
}
export function apart(...a: Parameters<typeof apartOf>): Apart | null { const g = apartOf(...a); for (;;) { const r = g.next(); if (r.done) return r.value; } }
