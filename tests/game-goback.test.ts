// Going back to a contract that was begun: its own motor is read, and not the one that was on the bench a moment before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { readCareer, type Done } from '../src/lib/game/career.ts';
import { CONTRACT, burnBackOf, makeBurns, review } from '../src/lib/game/contract.ts';
import { begunApart, wasDaily } from '../src/lib/game/home.ts';
import { dealtNow, readDealt, type Dealt } from '../src/lib/game/offered.ts';
import { codeFor, dailyOf, expertOf, offersOf, startFor } from '../src/lib/game/orders.ts';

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

// ---- a begun contract whose day is over ----
const at = (iso: string) => Date.parse(iso), codes = (qs: { level: 0 | 1 | 2 | 3 | 4; seed: number }[]) => qs.map((q) => codeFor(q.level, q.seed)), NONE = readCareer(null);
/** The codes that have a row of their own on the board at this moment, with nothing delivered: the contract of the day and the four offers, which are dealt again with a new day. */
const rowsAt = (now: number, dealt: Dealt) => { const day = new Date(now).toISOString().slice(0, 10), d = dealtNow(dealt, day, false).d; return { d, rows: [CONTRACT.code, ...codes([dailyOf(day), ...offersOf(d.seed), expertOf(d.seed)])] }; };
test('a begun contract of the day and a begun offer stay on the board after midnight, also from Sunday to Monday', () => {
  for (const [eve, morning, counts] of [['2027-01-01T23:59:00Z', '2027-01-02T00:01:00Z', true], ['2027-01-03T23:59:00Z', '2027-01-04T00:01:00Z', false]] as const) {
    const before = rowsAt(at(eve), readDealt(null, eve.slice(0, 10))), daily = before.rows[1], offer = before.rows[2], own = [offer, daily, 'c-2', CONTRACT.code];
    assert.deepEqual(begunApart(own, before.rows, NONE), [], 'on its day each has its own row, and none stands there twice');
    const after = rowsAt(at(morning), before.d); assert.ok(!after.rows.includes(daily) && !after.rows.includes(offer), 'with the new day their rows are gone'); assert.deepEqual(begunApart(own, after.rows, NONE), [offer, daily], 'so they stand in the group at the top, the one on the bench first');
    const won = { ...NONE, done: [{ code: daily } as Done] }; assert.deepEqual(begunApart(own, after.rows, won), [offer], 'a delivered one is not begun any more');
    assert.match(wasDaily(daily, at(morning)), counts ? /^Contract of the day, 1 Jan\. Counts this week$/ : /^Contract of the day, 3 Jan$/, 'the weekly table takes it until Sunday night'); assert.equal(wasDaily(offer, at(morning)), '');
  }
});
test('the group “Begun” has the row of each contract and a key that goes back to it', () => {
  const board = src('game/board.ts'); assert.match(board, /begunApart\(hooks\.codes\(\), /); assert.match(board, /\.\.\.begun, \.\.\.\(n \? \[\] : \[lead\('Start here'/, 'before everything else'); assert.match(board, /now \? 'Go on with it' : 'Go back to it'/); assert.match(board, /className: 'begun' \}, job\(q, wasDaily\(/);
});
