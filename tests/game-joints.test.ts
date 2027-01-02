// The bolts and pins that the game chooses for a closure. A finite-element check of the aft closure (January 2027) found the flange prying on the bolts, and that the pins of a wide case were cut to their limit with none added.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, boltRoom, fieldsOf, rangeOf, setField, tidy } from '../src/lib/game/contract.ts';
import { closureStrength, type MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { boltsFor, pinsFor } from '../src/lib/game/orders.ts';

const wide = (od: number, joint: string): MotorDesign => choiceOf('joint').set({ ...setField(SANDBOX, 'caseOd', od, true), wall: +(od * 0.00809).toFixed(3) }, joint), range = (d: MotorDesign) => rangeOf(fieldsOf(d, true).find((f) => f.key === 'pins.size')!, d);

test('the pins hold what was asked, in a size that the row allows, also in a wide case', () => {
  for (const od of [130, 200, 250, 300, 400, 500, 800]) for (const p of [10, 22.7]) { const d = pinsFor(wide(od, 'pins'), p), { n, size } = d.pins!; assert.ok(size <= range(d)[1], `${od} mm: ${size}`); assert.deepEqual(tidy(d).pins, d.pins, 'nothing is cut after it'); assert.ok(closureStrength(d) >= p, `${od} mm: ${n} × ${size} hold ${closureStrength(d).toFixed(1)} of ${p} MPa`); }
});
test('the bolts are chosen for what the flange adds by prying: 1.3 times the push, and 1.8 with a submerged nozzle or several', () => {
  for (const od of [150, 200, 300]) { const plain = wide(od, 'flange'); for (const [d, times] of [[plain, 1.3], [{ ...plain, submerged: 0.2 }, 1.8], [{ ...plain, nozzles: 4 }, 1.8]] as const) { const e = boltsFor(d, 12), b = e.bolts!, has = closureStrength(e); assert.ok(has >= 12 * times - 1e-9 || b.n === boltRoom(e, b.size), `${od} mm: ${b.n} × M${b.size} hold ${has.toFixed(1)} MPa`); assert.ok(has < 12 * times * 1.6, `${od} mm: no more than it takes, ${has.toFixed(1)}`); } }
});
