import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SANDBOX, choose, getField, idOf, readDesign, review, setField, toContract } from '../src/lib/game/contract.ts';
import { motorFor } from '../src/lib/game/league.ts';
import { linkOf, readLink, readSaved, sameDesign, sameMotor } from '../src/lib/game/link.ts';
import { propOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { LONGEST } from '../src/lib/game/naming.ts';
import { CHOICES, choiceOf, nameOf, offered, randomMotor, wordsOf } from '../src/lib/game/options.ts';
import { MOST_OWN, UNNAMED_MIX, dropMix, keepMix, mixOf, putMix, readMixes, renameMix, sameMix, useMix, withMixes, type OwnMix } from '../src/lib/game/ownmix.ts';
import { numbers, sketch } from '../src/lib/game/sketch.ts';
import { RULES } from '../src/lib/game/score.ts';
import { factsOf, swap } from '../src/lib/game/swap.ts';

const change = (d: MotorDesign, to: Record<string, number>) => Object.entries(to).reduce((e, [k, v]) => setField(e, k, v, true), d), all = ['r7', 'n', 'rhoP', 'cStar', 'tFlame', 'gamma'], of = (d: MotorDesign) => all.map((k) => getField(d, k));
const GREY: OwnMix = { ...mixOf(change(choose(SANDBOX, 'propellant', 'b'), { r7: 12.3, n: 0.31, cStar: 1500, rhoP: 1760 }))!, name: 'Slow grey' }, choice = choiceOf('propellant');

test('a set of numbers goes into another motor, and comes back out of it', () => {
  assert.equal(mixOf(SANDBOX), null); assert.equal(GREY.base, 'b'); const d = useMix(choose(SANDBOX, 'propellant', 'd'), GREY);
  assert.deepEqual(of(d), [12.3, 0.31, 1760, 1500, 3450, 1.17]); assert.equal(d.propellant, 'b'); assert.equal(d.mixName, 'Slow grey'); assert.equal(propOf(d).name, 'Slow grey'); assert.equal(propOf(d).ash, 0.35); assert.deepEqual(mixOf(d), GREY); assert.ok(sameMix(mixOf(d)!, GREY));
  // everything else of the motor stays, and another set leaves nothing of the first behind
  const { propellant: _a, burn: _b, mix: _c, mixName: _d, ...rest } = d, { propellant: _e, ...was } = choose(SANDBOX, 'propellant', 'd'); assert.deepEqual(rest, was); const only: OwnMix = { name: 'Fast', base: 'e', burn: { r7: 20, n: 0.4 } }; assert.deepEqual(of(useMix(d, only)), [20, 0.4, 1780, 1550, 3200, 1.19]);
  // a number that is moved and moved back is no set of its own
  assert.equal(mixOf(change(change(SANDBOX, { cStar: 1400 }), { cStar: 1540 })), null); assert.ok(!sameMix(GREY, { ...GREY, base: 'a' })); assert.ok(!sameMix(GREY, mixOf(change(d, { n: 0.32 }))!));
});

test('the name travels with a saved design and with a link, and changes no result', () => {
  const d = useMix(SANDBOX, GREY), { mixName: _, ...plain } = d; assert.equal(idOf(d), idOf(plain)); assert.ok(sameMotor(d, plain) && !sameDesign(d, plain)); assert.deepEqual(factsOf(d), factsOf(plain));
  const back = readLink(linkOf(d))!; assert.equal(back.mixName, 'Slow grey'); assert.ok(sameDesign(back, readDesign(d)!)); assert.deepEqual(of(back), of(d)); assert.equal(readSaved(JSON.stringify([{ name: 'Mule', d, mass: { case: 1 } }]))[0].d.mixName, 'Slow grey');
  // a name without numbers of its own means nothing, and a name from outside is made fit to show
  assert.equal(readDesign({ ...SANDBOX, mixName: 'Ghost' })!.mixName, undefined); assert.equal(readDesign({ ...d, mixName: 7 })!.mixName, undefined); assert.equal(readDesign({ ...d, mixName: '\u202e  a\u0000b\n\nc  ' + 'x'.repeat(90) })!.mixName!.length, LONGEST); assert.equal(readDesign({ ...d, mixName: '\u200b \u2028' })!.mixName, undefined);
  // an old link or design, from before there were names, opens as it was
  assert.deepEqual(readDesign(plain), (({ mixName: _m, ...r }) => r)(readDesign(d)!)); assert.equal(Object.hasOwn(readDesign(SANDBOX)!, 'mixName'), false);
});

test('a listed propellant takes the numbers and the name off, and a contract and the weekly table allow only those', () => {
  const d = useMix(SANDBOX, GREY); for (const v of ['a', 'b', 'l']) { const e = choose(d, 'propellant', v); assert.deepEqual([e.burn, e.mix, e.mixName], [undefined, undefined, undefined]); assert.equal(mixOf(e), null); }
  const c = toContract(d); assert.deepEqual([c.design.propellant, c.design.burn, c.design.mix, c.design.mixName], ['b', undefined, undefined, undefined]); assert.equal(c.kept.length, 1); assert.match(c.kept[0], /Training propellant B with its stock values\. A contract allows only the listed ones, so “Slow grey” stays in the sandbox\./);
  assert.match(toContract(change(SANDBOX, { cStar: 1400 })).kept[0], /so your changed values stay in the sandbox/); assert.match(RULES[0], /from the lists, with the numbers that they have there/);
  const fits = toContract(choose(SANDBOX, 'propellant', 'b')).design; assert.ok(motorFor(CONTRACT, fits)); assert.equal(motorFor(CONTRACT, useMix(fits, GREY)), null); assert.equal(motorFor(CONTRACT, { ...useMix(fits, GREY), mixName: undefined }), null); // the service works each motor out again
  for (const k of ['caseMat', 'insul', 'insert', 'coneMat', 'closureMat', 'sealMat', 'propellant']) assert.equal(motorFor(CONTRACT, { ...fits, [k]: 'new' }), null, k); for (const [k, v] of [['caseMat', 'mg'], ['insul', 'cork'], ['insert', 'moly'], ['propellant', 'l']]) assert.equal(motorFor(CONTRACT, { ...fits, [k]: v })?.[k as 'insul'], v); // a name that is on no list is refused, and not read as the usual one
  assert.ok(review(d).checks.length > 5); for (const c of CHOICES) assert.ok(c.options.every((o) => !o.v.startsWith('own')), c.key);
});

test('the list: keep, a name that is taken, new numbers, rename, delete, and full', () => {
  let list: OwnMix[] = [], as: string | null; ({ all: list, as } = keepMix(list, GREY)); assert.equal(as, 'Slow grey'); ({ all: list, as } = keepMix(list, GREY)); assert.equal(as, 'Slow grey 2'); ({ all: list, as } = keepMix(list, { ...GREY, name: ' ' })); assert.equal(as, UNNAMED_MIX);
  const more = { ...GREY, burn: { r7: 14, n: 0.31 } }; list = putMix(list, more); assert.deepEqual(list.map((m) => m.burn!.r7), [14, 12.3, 12.3]); assert.deepEqual(list[0], more);
  let named = renameMix(list, 'Slow grey', '  Tin   roof '); assert.equal(named.as, 'Tin roof'); assert.deepEqual(named.all.map((m) => m.name), ['Tin roof', 'Slow grey 2', UNNAMED_MIX]); named = renameMix(named.all, 'Tin roof', 'Slow grey 2'); assert.equal(named.as, 'Slow grey 3'); assert.equal(renameMix(list, 'Slow grey', ' ').as, 'Slow grey'); assert.equal(renameMix(list, 'Slow grey', 'Slow grey').as, 'Slow grey');
  assert.deepEqual(dropMix(list, 'Slow grey').map((m) => m.name), ['Slow grey 2', UNNAMED_MIX]); while (list.length < MOST_OWN) list = keepMix(list, GREY).all; assert.equal(new Set(list.map((m) => m.name)).size, MOST_OWN); const full = keepMix(list, GREY); assert.equal(full.as, null); assert.equal(full.all.length, MOST_OWN);
  // the longest name leaves room for its number, so that a design with it still means the same one after it was read
  let long: OwnMix[] = []; for (let i = 0; i < 11; i++) long = keepMix(long, { ...GREY, name: 'A name of twenty-eight signs' }).all; assert.deepEqual(long.slice(0, 3).map((m) => m.name), ['A name of twenty-eight signs', 'A name of twenty-eight sig 2', 'A name of twenty-eight sig 3']); assert.equal(new Set(long.map((m) => m.name)).size, 11); for (const m of long) { assert.ok(m.name.length <= LONGEST); assert.equal(readDesign(useMix(SANDBOX, m))!.mixName, m.name); } assert.deepEqual(readMixes(JSON.stringify(long)), long);
  // from the storage: whole, in range, and without what is broken
  assert.deepEqual(readMixes(JSON.stringify(list)), list); assert.deepEqual(readMixes(null), []); assert.deepEqual(readMixes('{'), []); assert.deepEqual(readMixes('{"a":1}'), []);
  const odd = readMixes(JSON.stringify([null, 5, { name: 'No numbers', base: 'b' }, { name: '', base: 'b', burn: { r7: 9, n: 0.2 } }, { name: '<b>x</b>', base: '__proto__', burn: { r7: 1e9, n: -4 }, mix: { cStar: 'x', rhoP: 1500, ash: 7 } }, { ...GREY }, { ...GREY }])); assert.deepEqual(odd.map((m) => m.name), ['<b>x</b>', 'Slow grey', 'Slow grey 2']); assert.deepEqual([odd[0].base, odd[0].burn, odd[0].mix], ['a', { r7: 30, n: 0.1 }, { rhoP: 1500 }]);
});

test('the player’s own stand above the listed ones, are tried and drawn like them, and only the sandbox has them', () => {
  const list = [GREY, { ...GREY, name: 'Quick', burn: { r7: 16, n: 0.4 } }], c = withMixes(choice, list, SANDBOX); assert.equal(withMixes(choiceOf('insul'), list, SANDBOX), choiceOf('insul')); assert.equal(withMixes(choice, [], SANDBOX), choice);
  assert.deepEqual(c.options.slice(0, 3).map((o) => [o.v, o.name, o.group]), [['own0', 'Slow grey', 'Your own'], ['own1', 'Quick', 'Your own'], ['a', 'Propellant A', 'Listed']]); assert.equal(c.options.length, choice.options.length + 2); assert.equal(c.now(SANDBOX), 'a'); for (const o of c.options) assert.ok(o.why.length <= 70 && o.price.length <= 60 && o.why.endsWith('.') && o.price.endsWith('.'));
  const d = c.set(SANDBOX, 'own1'); assert.equal(c.now(d), 'own1'); assert.equal(c.set(d, 'own1'), d); assert.equal(getField(d, 'r7'), 16); assert.equal(c.now(c.set(d, 'b')), 'b'); assert.equal(c.set(d, 'b').burn, undefined); assert.equal(c.set(SANDBOX, 'a'), SANDBOX); assert.equal(c.set(SANDBOX, 'own9'), SANDBOX);
  const fair = swap(SANDBOX, c, 'own0', true, 32); assert.ok(Math.abs(factsOf(fair.design, 32).peak / factsOf(SANDBOX, 32).peak - 1) < 0.02); assert.match(fair.said!, /for the same peak/); assert.equal(c.now(fair.design), 'own0');
  assert.equal(numbers(c, 'own1'), '16.0 mm/s at 7 MPa, exponent 0.4'); assert.doesNotMatch(sketch(c, 'own0', fair.design, SANDBOX), /NaN|undefined/); assert.match(numbers(c, 'b'), /^9\.5 mm\/s/);
  // one that came with a link is in the list too, as long as the motor has it; one with changed numbers is not the one of the list any more
  const guest = useMix(SANDBOX, { ...GREY, name: 'From afar', burn: { r7: 5, n: 0.3 } }), g = withMixes(choice, list, guest); assert.equal(g.options[0].name, 'From afar'); assert.match(g.options[0].price, /not on your list yet/); assert.equal(g.now(guest), 'own0'); assert.equal(withMixes(choice, list, d).options.length, c.options.length); assert.equal(c.now(change(d, { r7: 17 })), 'b');
  assert.ok(offered(c, SANDBOX).every((o) => o.no === null));
});

test('a motor says what it has: the name of the player, or the letter with a word for changed numbers', () => {
  const d = useMix(SANDBOX, GREY), { mixName: _, ...plain } = d; assert.equal(nameOf(choice, d), 'Slow grey'); assert.equal(nameOf(choice, plain), 'Propellant B, changed'); assert.equal(nameOf(choice, SANDBOX), 'Propellant A'); assert.equal(nameOf(choiceOf('insul'), d), 'EPDM, aramid filled');
  assert.equal(wordsOf(SANDBOX, d)[0], 'Propellant: Propellant A to Slow grey'); assert.equal(wordsOf(d, { ...d, mixName: 'Tin roof' })[0], 'Propellant: Slow grey to Tin roof'); assert.equal(wordsOf(d, d).length, 0); assert.equal(wordsOf(plain, d)[0], 'Propellant: Propellant B, changed to Slow grey');
  let i = 5; const r = () => (i = (i * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 40; k++) { const m = randomMotor(r), e = useMix(m, GREY); assert.ok(sameDesign(readDesign(JSON.parse(JSON.stringify(e)))!, e), JSON.stringify(e)); }
});
