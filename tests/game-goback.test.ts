// Going back to a contract that was begun: its own motor is read, and not the one that was on the bench a moment before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { burnBackOf, makeBurns, review } from '../src/lib/game/contract.ts';
import { startFor } from '../src/lib/game/orders.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), panel = src('game/panel.ts'), look = src('game/looktest.ts');
const lines = (r: ReturnType<typeof review>) => r.checks.map((c) => `${c.key} ${c.value} ${c.pass}`);

test('a motor that comes back with its contract is never read with the burn of the motor before', () => {
  const orders = MISSIONS.map((m) => m.order), motors = orders.map(startFor), burns = makeBurns(); assert.equal(burns.of(motors[0]), null, 'nothing is burned yet'); assert.equal(burns.any, false);
  let wrong = 0; for (const [i, d] of motors.entries()) {
    const j = (i + 1) % motors.length, b = burnBackOf(d); burns.keep(d, b); assert.ok(burns.any); assert.equal(burns.of(d), b, 'the motor on the bench keeps the burn that the page made, also a coarse one in a drag');
    const own = lines(review(motors[j], undefined, orders[j])); assert.deepEqual(lines(review(motors[j], burns.of(motors[j]) ?? undefined, orders[j])), own, `back at contract ${j + 1} from ${i + 1}`);
    try { if (lines(review(motors[j], b, orders[j])).join() !== own.join()) wrong++; } catch { wrong++; /* the page stopped here with “Something went wrong” */ }
  }
  assert.ok(wrong > 4, `with the burn of the motor before, ${wrong} of ${motors.length} are wrong or stop the page`);
});
test('the panel asks for the burn with the motor, everywhere', () => {
  assert.doesNotMatch(panel, /\bbb: BurnBack \| null/, 'no burn is kept without its motor'); assert.match(panel, /const burns = makeBurns\(\), burn = \(\) => burns\.of\(design\);/); assert.match(panel, /const recheck = [^\n]*review\(design, burn\(\) \?\? undefined, order\)/); assert.match(panel, /burned\(b: BurnBack, d: MotorDesign\) \{ burns\.keep\(d, b\);/);
  assert.equal(look.match(/panel\.burned\(/g)?.length, look.match(/panel\.burned\(bb, D\)/g)?.length); assert.match(panel, /if \(begun\) \{[^\n]*?checked = null;[^\n]*?aimed = ''; hand = '';/, 'the row in hand and the advice at a size were those of the contract before');
});
