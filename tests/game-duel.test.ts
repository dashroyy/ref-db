// A duel by link: does a motor come through a link as it was, does a broken link say so, are the numbers worked out here and not believed, and does nobody see the other motor too early?
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, SANDBOX, idOf, setPort, toContract } from '../src/lib/game/contract.ts';
import { arrived, asked, duelsText, fits, judged, letterText, message, newId, onList, opened, readDuels, readLetter, replyOf, sayLuck, sayOut, sayState, sayTrouble, sayWhy, scored, sentBefore, sentOn, shared, stands, titled, versus, waitingFor, without, wrapped, type Duel, type Judged, type Letter, type Party, type Versus } from '../src/lib/game/duel.ts';
import { randomWall } from '../src/lib/game/handnozzle.ts';
import { DRAWN_MOST } from '../src/lib/grain.ts';
import { addCorner, randomHand } from '../src/lib/game/handport.ts';
import { judge } from '../src/lib/game/league.ts';
import { stream } from '../src/lib/game/make.ts';
import { readMark } from '../src/lib/game/mark.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { pack, unpack } from '../src/lib/game/pack.ts';
import { LOST } from '../src/lib/game/score.ts';

const party = (name: string, d: MotorDesign | null, m: object = { text: name.slice(0, 2), shape: 'disc', hue: 28 }): Party => ({ name, mark: readMark(m), d }), [first, second] = MISSIONS, A = party('Skerrow Thrust Co.', first.chief), B = party('Zoë & Töchter', first.chief);
const letter = (a: Party = A, b: Party | null = null, code = first.code): Letter => ({ id: 'k39x7qa', j: b ? 'p2m8vd1' : '', code, v: GENERATOR, a, b }), read = (l: Letter) => { const q = readLetter(letterText(l)); assert.equal(q.is, 'ok'); return (q as { letter: Letter }).letter; }, WHEN = '2026-12-25T12:00:00.000Z';
/** The most that a hand can draw: twelve points in the port and five in the nozzle, and everything else that comes with it. */
const drawn = (() => { const r = stream(3, 3); let d = randomWall(randomHand(setPort(second.chief, 'drawn'), r), r); for (let i = 0; i < 40 && d.port.kind === 'drawn' && d.port.pts.length < DRAWN_MOST; i++) d = addCorner(d, r())?.d ?? d; return { ...d, profile: { ...d.profile!, pts: [[0.1234, 0.2134], [0.2871, 0.4127], [0.4513, 0.5931], [0.6257, 0.7519], [0.8123, 0.8893]] as [number, number][] } }; })();

test('a text comes back from its packed form, in letters and digits only', () => {
  const r = stream(5, 1); for (const s of ['', 'a', '{}', 'Zoë \u{1f980} & <b>“Söhne”</b>', 'x'.repeat(900), ...Array.from({ length: 60 }, () => Array.from({ length: Math.floor(80 * r()) }, () => String.fromCodePoint(1 + Math.floor((r() < 0.7 ? 126 : 0xd000) * r()))).join(''))]) for (const primer of ['', '{"a":1}\0']) { const p = pack(s, primer); assert.match(p, /^[0-9A-Za-z]+$/); assert.equal(unpack(p, primer), s); }
  assert.equal(unpack('', ''), null); assert.equal(unpack('a-b', ''), null); for (let i = 0; i < 40; i++) assert.doesNotThrow(() => unpack(Array.from({ length: 1 + Math.floor(60 * r()) }, () => Math.floor(36 * r()).toString(36)).join(''), '{"a":1}\0'));
});

test('links that were sent stay readable: this one was written when there were first duels', () => {
  const q = readLetter('#duel=103zNsp45V0Gqd6vjdZAm5Tl81maNmRX06P5bdI0E0ukHoaqTkW3NWHiVtzHiiN3PvMQneOMV9q9lglbCNd2yhE8ElOZO64LzU0WtMg8a1P2P01md1fyTQFunQyCQRNqU47qePUI07g3vcs'); assert.ok(q.is === 'ok' || q.is === 'old', 'it can be read'); if (q.is !== 'ok' && q.is !== 'old') return; assert.equal(q.letter.code, 'c-1'); assert.equal(q.letter.a.name, 'Skerrow Thrust Co.'); assert.equal(q.letter.id, 'k39x7qa'); assert.equal(q.letter.a.d?.caseOd, 180);
});

test('every motor comes through a link as it was, and a link is short enough for any chat', () => {
  const r = stream(11, 2); let one = 0, two = 0; for (let i = 0; i < 40; i++) { const o = MISSIONS[i % MISSIONS.length].order, d = toContract(randomMotor(r), o).design, e = toContract(randomMotor(r), o).design, a = letter(party('Skerrow Thrust Co.', d)), b = letter(a.a, party('Quernby & Sisters', e)); assert.equal(idOf(read(a).a.d!), idOf(d)); const back = read(b); assert.equal(idOf(back.a.d!), idOf(d)); assert.equal(idOf(back.b!.d!), idOf(e)); one = Math.max(one, letterText(a).length); two = Math.max(two, letterText(b).length); }
  const usual = letterText(letter()).length, most = letterText(letter(party('Skerrow Thrust Co.', drawn), party('Quernby & Sisters', drawn))).length, single = letterText(letter(party('Skerrow Thrust Co.', drawn))).length; assert.equal(drawn.port.kind === 'drawn' && drawn.port.pts.length, DRAWN_MOST);
  assert.ok(usual < 260, `a usual motor: ${usual}`); assert.ok(single < 500, `twelve points and a drawn nozzle: ${single}`); assert.ok(one < 420, `any motor: ${one}`); assert.ok(two < 750, `any two motors: ${two}`); assert.ok(most < 1000, `two of the largest: ${most}`);
  assert.deepEqual(read(letter()).a, A); assert.equal(read(letter(party('', null))).a.d, null);
});

test('a link that is cut, changed or glued to other text says so, or still works', () => {
  const s = letterText(letter()); for (let n = 6; n < s.length; n++) { const q = readLetter(s.slice(0, n)); assert.equal(q.is, 'cut', `${n} signs`); } const cut = readLetter(s.slice(0, 80)); assert.deepEqual(cut, { is: 'cut', got: 74, of: s.length - 6 });
  for (const tail of ['.', ')', ' and good luck', '\n', 'Thanks']) assert.equal(readLetter(s + tail).is, 'ok', tail);
  let wrong = 0; for (let i = 6; i < s.length; i++) for (const c of ['0', 'a', 'Z']) { if (s[i] === c) continue; const q = readLetter(s.slice(0, i) + c + s.slice(i + 1)); assert.notEqual(q.is, 'ok', `sign ${i} as ${c}`); wrong++; } assert.ok(wrong > 400);
  assert.equal(readLetter(s.toLowerCase()).is, 'changed'); assert.equal(readLetter(s.replace(/^#duel=1/, '#duel=2')).is, 'newer'); for (const no of ['', '#c=c-1', '#d=abc', '#dual=1', '#still']) assert.equal(readLetter(no).is, 'none', no); assert.equal(readLetter('#duel=').is, 'cut'); assert.equal(readLetter('#duel').is, 'cut');
  for (const q of [readLetter(s.slice(0, 80)), { is: 'cut', got: 0, of: 0 }, { is: 'changed' }, { is: 'newer' }, { is: 'old', letter: letter() }] as const) { const t = sayTrouble(q as never); assert.ok(t.head && t.text); }
});

test('a link of another version of the orders is told apart, but the campaign and the demonstration stay what they are', () => {
  const of = (code: string, v: number) => readLetter(letterText({ ...letter(), code, v })).is; assert.equal(of('2-0k3f9', GENERATOR), 'ok'); assert.equal(of('2-0k3f9', GENERATOR - 1), 'old'); assert.equal(of('2-0k3f9', GENERATOR + 1), 'newer'); assert.equal(of('c-1', GENERATOR - 1), 'ok'); assert.equal(of(CONTRACT.code, 1), 'ok'); assert.equal(stands({ code: '1-abcde', v: 1 }), false);
  assert.equal(readLetter(letterText({ ...letter(), code: 'nonsense' })).is, 'changed'); assert.equal(readLetter(letterText(letter(party('X', { ...first.chief, caseMat: 'unobtainium' })))).is, 'newer', 'a metal that this page does not have');
});

test('a hostile letter is held in its ranges, and its words are only a short line of text', () => {
  const evil = '<img src=x onerror=alert(1)>\u202e\u0000\n'.repeat(40), l = read(letter({ name: evil, mark: { text: '<script>', shape: 'constructor', hue: 1e99, art: '__proto__' } as never, d: { ...first.chief, grainLength: 1e9, throatD: -5, name: evil } }));
  assert.ok([...l.a.name].length <= 28); assert.doesNotMatch(l.a.name, /[\u0000-\u001f\u202e]/); assert.equal(l.a.mark.shape, 'plate'); assert.equal(l.a.mark.art, undefined); assert.ok([...l.a.mark.text].length <= 2 && l.a.mark.hue >= 0 && l.a.mark.hue < 360); assert.ok(l.a.d!.grainLength < 5000 && l.a.d!.throatD > 0); assert.doesNotMatch(l.a.d!.name ?? '', /[<>=]/);
  const good = { i: 'k39x7q', c: 'c-1', v: 4, a: { n: 'x', m: {} } }; assert.equal(readLetter(wrapped(good)).is, 'ok'); // a forger can make the sum fit, so what is inside is looked at as well
  for (const bad of [{ ...good, i: '../x' }, { ...good, i: '<b>x</b>' }, { ...good, a: undefined }, { ...good, a: { n: 'x', m: {}, d: { port: { kind: 'toString' } } } }, { ...good, a: { n: 'x', d: 'a text' } }, { ...good, a: 7 }, { ...good, c: 'c-99' }, { ...good, b: { n: 'y', d: first.chief } }, { ...good, j: 'p2m8vd', b: { n: 'y' } }, { ...good, j: 'p2m8vd', b: null }, [], [1, 2]]) assert.equal(readLetter(wrapped(bad)).is, 'changed', JSON.stringify(bad));
});

test('the numbers are worked out here: the points are those of the weekly table, and a motor that cannot be is told', () => {
  for (const m of [first, second]) { const j = judged(m.order, m.chief); assert.equal(j.points, judge(m.order, m.chief)); assert.equal(j.state, 'accepted'); assert.equal(j.ends.length, m.order.qty); assert.equal(fits(m.order, m.chief), 'ok'); }
  const thin = { ...first.chief, grainLength: first.chief.grainLength * 0.8 }; assert.equal(fits(first.order, thin), 'misses'); const j = judged(first.order, thin); assert.equal(j.points, 0); assert.ok(j.missed.length); assert.match(sayOut(j), /misses/); assert.equal(fits(first.order, { ...first.chief, caseOd: 200 }), 'other'); assert.equal(fits(first.order, { ...first.chief, burn: { r7: 40, n: 0.2 } }), 'other');
  assert.equal(sayOut(judged(first.order, first.chief)), '');
});

test('line by line: who is better, by how much, and gains that add up to the lead', () => {
  const o = second.order, heavy = toContract({ ...second.chief, grainLength: second.chief.grainLength + 15, insulation: second.chief.insulation + 0.3 }, o).design, a = judged(o, second.chief), b = judged(o, heavy), v = versus(a, b), mass = v.rows.find((r) => r.key === 'mass')!;
  assert.equal(b.state, 'accepted'); assert.equal(mass.won, 'a'); assert.equal(mass.by, `${(+b.lines[0].yours.toFixed(1) - +a.lines[0].yours.toFixed(1)).toFixed(1)} kg lighter`); assert.equal(v.won, v.lead > 0 ? 'a' : 'b'); assert.equal(Math.round(10 * v.rows.reduce((s, r) => s + r.gain, 0)), Math.round(10 * v.lead)); assert.equal(+(a.points - b.points).toFixed(1), v.lead); assert.ok(sayWhy(v));
  const w = versus(b, a); assert.equal(w.lead, -v.lead); assert.deepEqual(w.rows.map((r) => r.won), v.rows.map((r) => (r.won === 'a' ? 'b' : r.won === 'b' ? 'a' : ''))); const same = versus(a, a); assert.equal(same.won, ''); assert.ok(same.rows.every((r) => r.won === '' && r.by === 'the same' && r.gain === 0)); assert.equal(sayWhy(same), 'No line makes a difference.');
  for (const [parts, whole] of [[[1.24, 1.24, 1.24, -0.6], 3.1], [[0, 0.04, 0.04, 0.04], 0.1], [[-0.05, -0.05, 0, 0], -0.1], [[0, 0, 0, 0], 0]] as [number[], number][]) { const s = shared(parts, whole); assert.equal(Math.round(10 * s.reduce((x, y) => x + y, 0)), Math.round(10 * whole)); s.forEach((q, i) => { assert.ok(Math.abs(q - parts[i]) < 0.1001); if (!parts[i]) assert.equal(q, 0); }); }
});

test('a motor lost by chance counts as in the contract, and it is said', () => {
  const o = first.order, a0 = judged(o, first.chief), a: Judged = { ...a0, ended: { lost: 0, qty: a0.ended.qty } } /* a batch in which none was lost: of the 120 of version 8 the chief's own batch loses one */, kept = 0.5, b: Judged = { ...a, ended: { lost: 1, qty: a.ended.qty }, points: a.points - 5, lines: a.lines.map((l) => (l.key === 'reliability' ? { ...l, points: l.points * kept, note: `1 of ${a.ended.qty} motors was lost, and that takes 50% of these points.` } : l)) }, v = versus(a, b), r = v.rows.find((q) => q.key === 'reliability')!;
  assert.equal(r.won, 'a'); assert.equal(r.by, '1 motor fewer lost'); assert.match(sayLuck(o, a, b, { a: 'You', b: 'Quernby' }, 'a'), new RegExp(`Quernby lost 1 of ${a.ended.qty}, and that took 50% of its points`)); assert.match(sayLuck(o, a, a, { a: 'You', b: 'Quernby' }, 'a'), /No motor was lost on either side/); assert.ok(LOST.best);
});

test('two players: neither sees the other motor before both have delivered, and both end with the same page', () => {
  // one asks with a motor. The other one opens it, delivers, looks, and answers
  const D = { ...first.chief, wall: first.chief.wall + 0.3 }, l = letter(), mineA = asked([], l, WHEN); assert.equal(mineA[0].them, null); assert.equal(sayState(mineA[0]), 'Sent. No answer yet');
  const at = arrived([], read(l), 'p2m8vd1', party('Quernby', null), WHEN); assert.equal(at.at.role, 'b'); assert.equal(at.at.open, false); assert.equal(at.own, false); assert.deepEqual(waitingFor(at.all, first.code), [at.at]); assert.match(sayState(at.at), /still closed/);
  let b = opened(at.all, at.at, D, party('Quernby', null)); assert.equal(b[0].open, true); assert.equal(b[0].owe, true); assert.equal(idOf(b[0].me.d!), idOf(D)); assert.deepEqual(waitingFor(b, first.code), []); const answer = replyOf(b[0]); b = sentOn(b, b[0]); assert.equal(b[0].owe, false); assert.equal(answer.a.name, 'Skerrow Thrust Co.'); assert.equal(answer.b!.name, 'Quernby');
  const back = arrived(mineA, read(answer), 'xxxxxxx', party('Skerrow', null), WHEN); assert.equal(back.at.role, 'a'); assert.equal(back.at.owe, false); assert.equal(back.odd, false); assert.equal(back.all.length, 2, 'the challenge stays, for other answers'); assert.equal(idOf(back.at.them!.d!), idOf(D)); assert.equal(idOf(back.at.me.d!), idOf(first.chief)); assert.equal(sayState(mineA[0], 1), '1 answer has come');
  const same = (q: Duel) => { const [x, y] = q.role === 'b' ? [q.them!, q.me] : [q.me, q.them!]; return [idOf(x.d!), idOf(y.d!)]; }; assert.deepEqual(same(back.at), same(b[0]));
  // the link opened once more keeps its duel, and a motor that was swapped on the way is noticed
  assert.equal(arrived(b, read(l), 'another', party('Q', null), WHEN).at.j, 'p2m8vd1'); assert.equal(arrived(b, read(answer), 'another', party('Q', null), WHEN).own, true, 'an own answer'); assert.equal(arrived(mineA, read(l), 'another', party('S', null), WHEN).own, true, 'an own challenge');
  const swapped = arrived(mineA, read({ ...answer, a: { ...answer.a, d: D } }), '', party('S', null), WHEN); assert.equal(swapped.odd, true); assert.equal(idOf(swapped.at.me.d!), idOf(first.chief), 'the one that was sent counts');
});

test('a challenge without a motor: the answer stays closed until the one who asked has delivered too', () => {
  const l = letter(party('Skerrow', null)), A0 = asked([], l, WHEN), b0 = arrived([], read(l), 'p2m8vd1', party('Quernby', null), WHEN); assert.match(sayState(b0.at), /Waiting for your motor/); const b1 = sentOn(b0.all, { ...b0.at, me: party('Quernby', first.chief) }); assert.equal(idOf(b1[0].me.d!), idOf(first.chief), 'what goes out is fixed');
  const a1 = arrived(A0, read(replyOf(b1[0])), '', party('Skerrow', null), WHEN); assert.equal(a1.at.open, false); assert.equal(a1.at.me.d, null); assert.equal(a1.at.owe, true); assert.equal(waitingFor(a1.all, first.code).length, 1); const two = arrived(a1.all, read({ ...replyOf(b1[0]), j: 'other12' }), '', party('Skerrow', null), WHEN), D = { ...first.chief, wall: first.chief.wall + 0.3 };
  const a2 = opened(two.all, a1.at, D); assert.equal(idOf(a2.find((q) => q.j === 'other12')!.me.d!), idOf(D), 'one motor for all answers, or the second one would be built with the first one in sight'); assert.equal(a2.find((q) => q.j === 'other12')!.open, false);
  const b2 = arrived(b1, read(replyOf(a2.find((q) => q.j === 'p2m8vd1')!)), '', party('Quernby', null), WHEN); assert.equal(b2.own, false); assert.equal(idOf(b2.at.them!.d!), idOf(D)); assert.equal(idOf(b2.at.me.d!), idOf(first.chief));
  const stranger = arrived([], read(replyOf(a2.find((q) => q.j === 'p2m8vd1')!)), '', party('Nobody', null), WHEN); assert.equal(stranger.at.role, 'r'); assert.equal(sayState(stranger.at), 'A duel of two others'); assert.equal(sayState({ ...stranger.at, open: true, points: [77.4, 74.4] }), '77.4 to 74.4', 'nobody here has won or lost it'); assert.equal(waitingFor(stranger.all, first.code).length, 0);
});

test('the list of duels comes back from the store, without what is broken', () => {
  const b = arrived([], read(letter()), 'p2m8vd1', party('Quernby', null), WHEN), all = scored(opened(b.all, b.at, first.chief), b.at, [71.2, 67.8]); assert.deepEqual(readDuels(duelsText(all)), all.map((q) => ({ ...q, me: { ...q.me, d: q.me.d }, them: q.them }))); assert.equal(sayState(all[0]), 'Won, 71.2 to 67.8'); assert.equal(sayState({ ...all[0], points: [1, 1] }), 'Level, 1.0 each');
  for (const t of [null, '', '{', '{}', '[1,null,{}]', '[{"id":"k39x7q","j":"","code":"c-1","role":"b","me":{},"them":null,"when":"x"}]']) assert.deepEqual(readDuels(t), []); assert.equal(readDuels(duelsText([{ ...b.at, open: true }]))[0].open, false, 'nothing opens without a motor of the player');
  assert.equal(readDuels(duelsText(Array.from({ length: 90 }, (_, i) => ({ ...b.at, j: `x${String(i).padStart(4, '0')}` })))).length, 40); assert.match(newId(), /^[0-9a-z]{7}$/); assert.match(message(letter(), 'Boost stage', 'L'), /^Skerrow Thrust Co\. asks you to a duel: Boost stage \(c-1\)/); assert.match(message(letter(party('', null)), 'Boost stage', 'L'), /^I ask you/);
});

test('the same motor for the same contract has the same link, so one challenge can go to a whole office', () => {
  const l = letter(), all = asked([], l, WHEN, 'Boost stage'), D = { ...first.chief, wall: first.chief.wall + 0.3 }; assert.equal(sentBefore(all, first.code, first.chief)?.id, l.id); assert.equal(sentBefore(all, first.code, D), undefined, 'a better motor is a new challenge'); assert.equal(sentBefore(all, first.code, null), undefined); assert.equal(sentBefore(all, second.code, first.chief), undefined); assert.equal(sentBefore([{ ...all[0], code: '2-abc12', v: 1 }], '2-abc12', first.chief), undefined, 'not one for earlier orders');
  assert.equal(all[0].title, 'Boost stage'); assert.equal(titled([{ ...all[0], title: '' }], first.code, 'Boost stage')[0].title, 'Boost stage'); const b = arrived([], read(l), 'p2m8vd1', party('Quernby', null), WHEN); assert.equal(b.at.title, '', 'the title is never taken from a link'); assert.equal(readDuels(duelsText(titled(b.all, first.code, 'Boost stage')))[0].title, 'Boost stage'); assert.deepEqual(without(b.all, b.at), []);
});

test('why it was won: the line that decides it, and what goes the other way if it is worth a sentence', () => {
  const row = (key: 'mass' | 'cost', gain: number, by: string) => ({ key, name: key, weight: 50, said: { a: '', b: '' }, won: gain > 0 ? 'a' : 'b', by, points: { a: 0, b: 0 }, gain }) as Versus['rows'][number], v = (g: number): Versus => ({ rows: [row('cost', -g, '£50 cheaper'), row('mass', 13, '9 kg lighter')], points: { a: 60, b: 47 + g }, lead: 13 - g, won: 'a' });
  assert.equal(sayWhy(v(0.1)), 'The mass decides it: 9 kg lighter, worth 13.0 points.'); assert.equal(sayWhy(v(4)), 'The mass decides it: 9 kg lighter, worth 13.0 points. The cost goes the other way: £50 cheaper, worth 4.0 points.');
});

test('the page: a motor is shown only when the duel is open, names go in as text, and nothing leaves the browser by itself', () => {
  const page = readFileSync(new URL('../src/game/duel.ts', import.meta.url), 'utf8'), looks = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8');
  assert.match(page, /const turnTo = \(q: Duel\) => \(q\.open \? report\(q\) : closed\(q\)\)/); assert.match(page, /keep\(opened\(/); assert.doesNotMatch(page, /fetch\(|WebSocket|sendBeacon|insertAdjacentHTML|outerHTML/); assert.deepEqual(page.match(/\w+\.innerHTML = \w+/g), ['e.innerHTML = inside'], 'only the drawings of motorSection and section');
  assert.match(looks, /motor: \(code\) => \{ const m = readTaken\(\)/, 'only a motor that a customer has taken'); assert.match(looks, /if \(done\) keepTaken\(/); assert.doesNotMatch(looks.slice(looks.indexOf('const duel = makeDuel('), looks.indexOf('const greet = ')), /board\.keep|league\./, 'a duel brings nothing to the career or the weekly table');
});

test('the sandbox motor of today goes through a link as well', () => assert.equal(idOf(read(letter(party('X', SANDBOX))).a.d!), idOf(SANDBOX)));

const D2 = { ...first.chief, wall: first.chief.wall + 0.3 };
test('a duel that is taken off the list keeps the fixed motor of the player: the same link cannot be answered again with a better one', () => {
  const l = read(letter()), b = arrived([], l, 'p2m8vd1', party('Quernby', null), WHEN), seen = opened(b.all, b.at, first.chief), off = readDuels(duelsText(without(seen, seen[0]))); assert.equal(onList(off).length, 0); assert.equal(off.length, 1);
  const again = arrived(off, l, 'another', party('Quernby', null), WHEN); assert.equal(again.at.j, 'p2m8vd1'); assert.equal(idOf(again.at.me.d!), idOf(first.chief)); assert.equal(again.at.open, true); assert.equal(onList(again.all).length, 1);
  assert.equal(without(b.all, b.at).length, 0, 'without a motor of the player nothing is kept'); const sent = asked([], letter(), WHEN); assert.equal(sentBefore(without(sent, sent[0]), first.code, D2), undefined, 'a challenge that was taken off is not used again');
});

test('an answer to the same challenge from somebody else does not open the motor of the challenger for a player who has not delivered', () => {
  const l = read(letter()), cora = arrived([], l, 'c0c0c0c', party('Cora', null), WHEN), ben = arrived([], l, 'p2m8vd1', party('Ben', null), WHEN), sent = opened(ben.all, ben.at, first.chief), got = read(replyOf(sent[0])), at = arrived(cora.all, got, '', party('Cora', null), WHEN);
  assert.equal(at.of?.name, 'Ben'); assert.equal(at.at.j, 'c0c0c0c'); assert.equal(at.at.open, false); assert.equal(at.all.length, 1); const after = arrived(opened(cora.all, cora.at, first.chief), got, '', party('Cora', null), WHEN); assert.equal(after.at.role, 'r', 'once hers is open it is a duel of two others');
});

test('what is as good in print can still decide, and whoever lost fewer motors has the better of the line', () => {
  const j = judged(first.order, first.chief), line = (k: string, c: object) => j.lines.map((l) => (l.key === k ? { ...l, ...c } : l)), near = { ...j, lines: line('mass', { yours: j.lines[0].yours + 0.01, points: j.lines[0].points - 0.5 }), points: j.points - 0.2 }, v = versus(j, near); assert.equal(v.rows[0].by, 'less than 0.1 kg lighter'); assert.equal(v.rows[0].won, 'a'); assert.match(sayWhy(v), /^The mass decides it: less than 0\.1 kg lighter, worth 0\.2 points\.$/);
  const none = { ...j, lines: line('reliability', { points: 0 }), ended: { lost: 0, qty: j.ended.qty } }, worse = { ...none, lines: none.lines.map((l) => (l.key === 'reliability' ? { ...l, yours: 0.2 } : l)), ended: { lost: 1, qty: j.ended.qty } }, w = versus(none, worse).rows.find((r) => r.key === 'reliability')!; assert.deepEqual([w.won, w.by, w.gain], ['a', '1 motor fewer lost', 0]);
});

test('a forged letter is turned away, and all that a worker sends back can be sent', () => {
  for (const i of [{ toString: null }, 5, null, ['abcd']]) assert.equal(readLetter(wrapped({ i, c: first.code, v: GENERATOR, a: { n: 'X', m: {}, d: D2 } })).is, 'changed'); assert.equal(readLetter(wrapped({ i: 'abcdefg', j: { toString: null }, c: first.code, v: GENERATOR, a: { n: 'X', m: {}, d: D2 }, b: { n: 'Y', m: {}, d: D2 } })).is, 'changed');
  const long = `1${(40000).toString(36).padStart(3, '0')}${'a'.repeat(39996)}`, t0 = performance.now(); assert.equal(readLetter(`#duel=${long}`).is, 'changed'); assert.ok(performance.now() - t0 < 50); const j = judged(first.order, first.chief); assert.deepEqual(structuredClone(j), j);
});

test('a link that is copied stands under “Your duels” at once', () => {
  // the line under the heading says “When you copy a link, or open one, its duel stands here”: so the copy redraws the list, and does not wait until the window is opened again
  const page = readFileSync(new URL('../src/game/duel.ts', import.meta.url), 'utf8');
  assert.match(page, /return post\(l, o\.title, \(\) => \{ keep\(asked\(list\(\), l, old\?\.when \?\? iso\(\), o\.title\)\); then\?\.\(\); \}, true\);/, 'what is kept is shown');
  assert.match(page, /\.\.\.challenge\(\{ code: k, title \}, own && put\.checked \? own\.d : null, mine_\)/); assert.match(page, /mine_ = \(\) => \{ const duels = shown\(\), rows = [^;]+; yours\.replaceChildren\(/);
  assert.equal(page.split('None yet. When you copy a link, or open one, its duel stands here.').length, 2, 'said in one place');
});
