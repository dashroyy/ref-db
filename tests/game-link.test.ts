import test from 'node:test';
import assert from 'node:assert/strict';
import { CALL_SPAN, FIELDS, SANDBOX, nameIt, randomDesign, readDesign, review, setField } from '../src/lib/game/contract.ts';
import { linkOf, readLink, readSaved, freeName, sameDesign, MOST_SAVED } from '../src/lib/game/link.ts';
import { LOOK_MOTOR, type MotorDesign } from '../src/lib/game/motor.ts';
import { STANDARD } from '../src/lib/game/record.ts';
import { WORDS, PARTS, minus, pieces, wordFor } from '../src/lib/game/words.ts';

const plain = (d: MotorDesign) => JSON.parse(JSON.stringify(d));

test('a link carries a design and its name in any alphabet', () => {
  for (const name of ['Ракета 7', 'Łódź', '火箭 2', 'Πύραυλος', 'Fusée é', 'ZED', '', '𝔐otor 1']) {
    const d = nameIt(SANDBOX, name), s = linkOf(d); assert.match(s, /^#d=[\w-]+$/); assert.deepEqual(plain(readLink(s)!), plain(readDesign(plain(d))!)); if (name) assert.equal(readLink(s)!.name, d.name);
  }
  let k = 1; const r = () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 12; i++) { const d = randomDesign(r), q = readLink(linkOf(d))!; assert.equal(q.port.kind, d.port.kind); assert.equal(q.throatD, d.throatD); assert.deepEqual(plain(q), plain(readDesign(plain(d))!)); }
});

test('links from before UTF-8 still open, and broken ones are told from no link at all', () => {
  const old = (d: object) => `#d=${btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  assert.equal(readLink(old({ ...SANDBOX, name: 'Fusée é' }))!.name, 'Fusée é'); assert.equal(readLink(old({ ...SANDBOX, name: 'KESTREL 7' }))!.name, 'KESTREL 7');
  assert.equal(readLink(`${linkOf(SANDBOX)}.`)!.wall, SANDBOX.wall); // a full stop behind a pasted link
  for (const s of ['#d=', '#d=abc', '#d=%%%', linkOf(SANDBOX).slice(0, 90), old({ port: { kind: '__proto__' } }), old([1])]) assert.equal(readLink(s), null, s);
  for (const s of ['', '#still', '#design', 'd=abc']) assert.equal(readLink(s), undefined, s);
});

test('a step that changes nothing is the same design', () => {
  const top = setField(SANDBOX, 'wall', 99, true); assert.ok(sameDesign(setField(top, 'wall', top.wall + 0.05, true), top)); assert.ok(!sameDesign(setField(top, 'wall', 2, true), top)); assert.ok(!sameDesign(nameIt(top, 'A'), top));
});

test('the saved list survives broken entries, and is held to its length', () => {
  const s = { name: 'One', d: SANDBOX, mass: { case: 7, throat: 1 } }, j = (v: unknown) => readSaved(JSON.stringify(v)).map((q) => q.name);
  assert.deepEqual(j([null, 3, 'x', s, { ...s, d: null }, { ...s, mass: null }, { ...s, mass: {} }, { ...s, mass: { case: 'x' } }, { ...s, name: undefined }, { ...s, name: 'Two' }]), ['One', 'Design', 'Two']);
  assert.equal(j(Array(30).fill(s)).length, MOST_SAVED); for (const t of [null, '', '{', '{}', 'null', '7']) assert.deepEqual(readSaved(t), []);
  assert.equal(freeName('One', []), 'One'); assert.equal(freeName('One', [s, { ...s, name: 'One 2' }]), 'One 3'); assert.equal(freeName('Kestrel 7', [{ ...s, name: 'Kestrel 7' }]), 'Kestrel 8');
});

test('every size and every line of the contract is explained, in few words', () => {
  for (const f of FIELDS) assert.ok(wordFor(f.label), f.label);
  for (const c of review(LOOK_MOTOR).checks) assert.ok(wordFor(c.label), c.label);
  for (const w of ['Your call', 'Rival', 'Points', 'Offer', 'Weight', 'Cost', 'Delivery', 'Failures', 'Motors lost', 'Cost of one', 'First firing']) assert.ok(wordFor(w), w); // the terms of an order, its call and its score
  // the words of the firing: what they say is what the model does, and what the game has invented is called a game value
  for (const w of ['Action time', 'Burn time', 'Burn, action and total time', 'Delivered c* and stay time', 'c* efficiency', 'L* and margin against puffing', 'Exit ÷ outside pressure', 'Jet off the wall', 'Combustion not finished', 'Standard specific impulse', 'Hot case: strength ÷ pressure', 'Metal behind the throat', 'Action time, at least', 'Action time, at most']) assert.ok(wordFor(w), w); assert.equal(wordFor('Burn time, at least'), undefined);
  for (const w of ['Delivered c* and stay time', 'c* efficiency', 'Combustion not finished', 'Hot case: strength ÷ pressure', 'Wear, graphite is 1', 'Cost', 'Delivery', 'Motors lost', 'Held by']) assert.match(WORDS[w], /game values?/, w); assert.match(WORDS['Standard specific impulse'], new RegExp(`${STANDARD.p.toFixed(1)} MPa in the chamber.*half-angle of 0°`));
  for (const w of ['Tip diameter', 'Slot tip diameter']) assert.match(WORDS[w], /is the web: when it has burned the flame is at the case, and only the slivers are left\.$/);
  assert.match(WORDS['Your call'], new RegExp(`100 points when exact, and none when it is ${100 * CALL_SPAN}% off`));
  // a label brings its limits along
  assert.equal(wordFor('Peak pressure 6.8 to 7.2 MPa'), WORDS['Peak pressure']); assert.equal(wordFor('Port ÷ throat area ≥ 2.5'), WORDS['Port ÷ throat area']); assert.equal(wordFor('constructor'), undefined); assert.equal(wordFor('Status'), undefined);
  for (const [k, s] of [...Object.entries(WORDS), ...Object.entries(PARTS)]) { assert.ok(s.length > 20 && s.length < 260, `${k}: ${s.length}`); assert.match(s, /\.$/, k); assert.ok(!/ -\d|--/.test(s), k); }
});

test('minus signs stand before numbers only', () => {
  for (const [a, b] of [['-40 °C', '−40 °C'], ['From -40 to -5', 'From −40 to −5'], ['Thin-wall check', 'Thin-wall check'], ['Ti-6Al-4V', 'Ti-6Al-4V'], ['p = -1.5', 'p = −1.5'], ['x (-3)', 'x (−3)'], ['a → -2', 'a → −2'], ['S-2 glass', 'S-2 glass'], ['-', '-']] as const) assert.equal(minus(a), b);
});

test('formulas are cut into subscripts and powers', () => {
  const show = (s: string) => pieces(s).map((p) => (p.as ? `<${p.as} ${p.t}>` : p.t)).join('');
  assert.equal(show('F = C_F · p · A_t:'), 'F = C<sub F> · p · A<sub t>:'); assert.equal(show('σ (r_o² − r_i²)'), 'σ (r<sub o>² − r<sub i>²)'); assert.equal(show('p^0.35, in mm/s'), 'p<sup 0.35>, in mm/s');
  assert.equal(show('p = (ρ · K_n)^(1/(1−n)), with'), 'p = (ρ · K<sub n>)<sup 1/(1−n)>, with'); assert.equal(show('a^n and x^−2.'), 'a<sup n> and x<sup −2>.'); assert.equal(show('no formula, 5 % of 3'), 'no formula, 5 % of 3'); assert.equal(show(''), '');
});

test('a saved design knows where it came from, and one from before that loads unchanged', async () => {
  const { nameFrom, sayFrom, sortSaved } = await import('../src/lib/game/link.ts');
  const old = { name: 'One', d: SANDBOX, mass: { case: 7 } }, at = Date.UTC(2026, 11, 30, 12), full = { ...old, name: 'c-1 Weather rocket', from: { code: 'c-1', title: 'Light motor for a weather rocket', check: { met: 5, of: 6, points: null } }, at };
  const [a, b] = readSaved(JSON.stringify([old, full])); assert.deepEqual(Object.keys(a), ['name', 'd', 'mass'], 'an old entry gets nothing that it did not have'); assert.deepEqual(plain(b as never).from, full.from); assert.equal(b.at, at);
  assert.equal(sayFrom(a), '–'); assert.equal(sayFrom(b), 'c-1 Light motor for a weather rocket · 30 Dec 2026 · 5 of 6 lines'); assert.equal(sayFrom({ ...b, from: { ...b.from!, check: { met: 6, of: 6, points: 78.04 } } }), 'c-1 Light motor for a weather rocket · 30 Dec 2026 · every line met, 78.0 points'); assert.equal(sayFrom({ ...old, at }), 'Sandbox · 30 Dec 2026');
  // what is broken in the origin is left out, and the design stays
  const odd = readSaved(JSON.stringify([{ ...full, from: { code: '<b>', title: 'x' } }, { ...full, from: { code: 'c-2', title: 7, check: { met: 9, of: 6 } }, at: 'x' }, { ...full, name: 'A name of the longest kind 12' }]));
  assert.equal(odd.length, 3); assert.equal(odd[0].from, undefined); assert.deepEqual(odd[1].from, { code: 'c-2', title: '7' }); assert.equal(odd[1].at, undefined); assert.equal(odd[2].name, 'A name of the longest kind 12', 'the number behind a long name is not cut off');
  // the first name of a design saved from a contract
  assert.equal(nameFrom('c-1', 'Light motor for a weather rocket'), 'c-1 Weather rocket'); assert.equal(nameFrom('0-demo', 'Motor for a small test rocket'), '0-demo Small test'); assert.equal(nameFrom('3-k9x2aa', 'Sixty motors for lonely weather stations'), '3-k9x2aa Sixty'); assert.equal(nameFrom('2-abcdefghijklmnop', 'Wonderfully long'), '2-abcdefghijklmnop design');
  for (const [code, title] of [['c-1', 'Light motor for a weather rocket'], ['1-zz', 'The big motor for our research rocket'], ['c-9', 'Rescue rope motor for the coast']]) assert.ok(nameFrom(code, title).length <= 20, title);
  assert.equal(freeName(nameFrom('c-1', 'Light motor for a weather rocket'), [{ name: 'c-1 Weather rocket' }]), 'c-1 Weather rocket 2');
  // the order of the shelf
  const s = (name: string, code: string, t?: number) => ({ ...old, name, ...(code ? { from: { code, title: '' } } : {}), ...(t ? { at: t } : {}) }), all = [s('old', ''), s('b1', 'c-2', 10), s('a1', 'c-1', 20), s('sand', '', 30), s('a2', 'c-1', 40)];
  assert.equal(sortSaved(all, 'saved'), all); assert.deepEqual(sortSaved(all, 'newest').map((q) => q.name), ['a2', 'sand', 'a1', 'b1', 'old']); assert.deepEqual(sortSaved(all, 'contract').map((q) => q.name), ['a2', 'a1', 'b1', 'sand', 'old']); assert.deepEqual(all.map((q) => q.name), ['old', 'b1', 'a1', 'sand', 'a2'], 'the list itself stays as it was');
});

test('a page that is opened from a link to a design starts: what lay() writes to is made before the address is read', async () => {
  const { readFileSync } = await import('node:fs'), s = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), read = s.indexOf(' linked(); addEventListener('), lay = /const lay = [^\n]*\n?[^\n]*/.exec(s)![0]; assert.ok(read > 0);
  assert.match(lay, /\busual = null/); assert.ok(s.indexOf('let usual:') > 0 && s.indexOf('let usual:') < read);
});
