// What a first player ran into two days before the first real ones came, held in place: each line here is one thing that they met.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAYS, foundAgain } from '../src/lib/game/bankruptcy.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { pathOf, type Here } from '../src/lib/game/path.ts';
import { versusOf } from '../src/lib/game/versus.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), look = src('game/looktest.ts'), panel = src('game/panel.ts'), page = src('pages/game/index.astro'), floor = src('game/shopfloor.ts'), board = src('game/board.ts');
/** The first contract, on Make, with every line met: most motors are lost to a fault in the charge. */
const ON_MAKE: Here = { tab: 'make', bench: 'contract', who: 'Halden Dynamics', qty: 80, lines: 6, read: true, missed: [], stale: false, row: null, list: false, tries: 0, made: true, call: ['c-peak', 'c-time', 'c-imp'], own: true, gone: 'no', batch: null, nth: 0, won: null, seen: [], draft: false, asked: false, touch: false, back: false, bid: null, lost: { key: 'charge', wound: false, share: '3.1%', any: '33%', lot: 'a motor in a lot of 8', gone: 'about 4 of 80 motors', word: 'high', few: false, back: null, spent: false }, price: { cost: 17050, pays: 18580 } };

test('the strip on Make names what brings points, and no inspection that costs more than it brings', () => {
  const pays = { mine: false, rows: [{ word: 'Charge length' }], all: ['look'] }, on = (o: object, seen: string[] = []) => pathOf({ ...ON_MAKE, seen, bid: { points: 41.8, rival: 45, most: 'reliability', ...o } });
  assert.match(on({}).say, /These rows look for it\.$/, 'while nothing is known, as before'); const dear = on({ pays }); assert.match(dear.say, /Looking for it does not pay here\.$/); assert.ok(!dear.at.some((s) => s.includes('.choice')), dear.at[0]); assert.match(on({ pays: { ...pays, all: ['charge'] } }).say, /These rows look for it\.$/);
  const seen = ['lost charge', 'pays'], last = on({ pays }, seen); assert.equal(last.say, 'Most points are open in the failures. What brings points: Charge length, on Design. Or go to the range.'); assert.equal(last.at[0], '#b-range'); assert.match(on({ pays: { mine: false, rows: [{ word: 'Wall', how: 'thicker: 2.1 mm' }], all: [] } }, seen).say, /What brings points: Wall \(thicker: 2\.1 mm\), on Design\./);
  assert.equal(on({ pays: { mine: false, rows: [], all: [] } }, seen).say, 'Most points are open in the failures. No single change that was tried brings more. Go to the range.'); const mine = on({ pays: { mine: true, rows: [{ word: 'Inspection of the case', make: 'look' }], all: ['look'] } }, seen); assert.match(mine.say, /each row shows the motors lost/); assert.match(mine.over!, /data-k='look'/);
  for (const word of ['Insulation: one thickness or two', 'Insulation at the ends', 'How the charge is held', 'Aft closure material']) for (const most of ['mass', 'cost', 'days', 'reliability']) { const s = on({ most, pays: { ...pays, rows: [{ word }] } }, seen).say; assert.ok(s.length <= 105 && s.split(/\s+/).length <= 20, s); }
  assert.match(on({ pays }, []).say, /^Most losses/); assert.match(pathOf({ ...ON_MAKE, lost: { ...ON_MAKE.lost!, back: 'may' }, bid: { points: 41.8, rival: 45, most: 'reliability', pays } }).say, /sent back|These rows/, 'a batch that would come back is another matter: there the inspection counts whatever it costs');
});
test('a batch that would lose money says so at the range too, over the keys that fire and deliver', () => { assert.match(page, /<div id="range-loss" hidden><\/div>/); assert.match(look, /const tellCall = \(\) => \{\n {4}tellLoss\(\);/); assert.match(look, /\? lossLine\(D, panel\.order, planOf\(D, bb, batchOf\(\)\), batchOf\(\), undefined, firm\(\)\.more\(panel\.order\)\) : \[\]/); });
test('the workshop: the bay that is picked can be read, and the plan opens on the best buy', () => {
  assert.doesNotMatch(page, /\.bay\.on \.bed \{[^}]*fill: var\(--ink\)/, 'ink on ink'); assert.match(page, /\.fl-plan \.bay:is\(\.on, :hover, :focus-visible\) text \{ fill: var\(--ink\); \}/); assert.match(floor, /const opens = \(\) => \{ if \(picked \|\| asks\) return;/); assert.match(floor, /at = buy\(\)\?\.key \?\?/); assert.match(floor, /picked = true; if \(k !== at\)/);
});
test('the call is explained where it is first named', () => { assert.match(panel, /Your call, a forecast of the first firing that you make at the range, can add up to/); });
test('a contract that is taken opens on Design, from Make as from the range', () => { assert.match(look, /bench: \(\) => \{ if \(mode !== 'studio' \|\| making\) go\('studio'\); \}/); assert.match(panel, /const take = \(o: Order, head = '', text = ''\) => \{[^\n]*hooks\.bench\(\); turn\(false\);/); });
test('a lesson that was opened from the card of a contract leads on to that contract', () => { assert.match(look, /closest\?\.<HTMLElement>\('\.deal\[data-code\]'\)\?\.dataset\.code/); assert.match(look, /panel\.learn\(key, from\)/); assert.match(panel, /home\.from && home\.from !== order\.code \? readCode\(home\.from\) : null/); assert.ok(MISSIONS.length === 9); assert.match(board, /'data-code': code/); });
test('the space bar fires after a press on the tab Fire, as after “Take it to the range”', () => { assert.match(look, /m === 'range' && document\.activeElement\.matches\('\[data-go=range\]'\)/); assert.match(look, /\$\(m === 'range' \? 'b-fire' : 'b-check'\)\.focus/); });
test('the sums of a row in Contracts keep their place before they are known', () => { assert.match(board, /pays\.classList\.toggle\('wait', !o\)/); assert.match(board, /terms\.classList\.toggle\('wait', !o\)/); assert.match(page, /:is\(\.pays, \.terms\)\.wait \{ visibility: hidden; \}/); });
test('after a bankruptcy the first contract stands on the bench with its ready draft, and the old motor is saved', () => { assert.match(look, /if \(swapped\?\.what === 'again'\) \{[^}]*shelf\.add\(panel\.design,/); assert.match(panel, /startAgain\(saved: string\) \{[^}]*toContract\(startFor\(CONTRACT\), CONTRACT\)\.design; if \(order\.code !== CONTRACT\.code \|\| sandbox\) bring\(CONTRACT\)/); assert.ok(STAYS.some((t) => /the motor on the bench joins them/.test(t))); });
test('behind the rival costs the medal and nothing else, and the report says so', () => { const v = versusOf(40, 'Quillon Motors', 'Halcyon Thrust'); assert.equal(v.head, 'Behind Halcyon Thrust: 40 to 50'); assert.equal(v.say, 'Quillon Motors took the batch and pays the same. Only the medal is lower: a bronze.'); });
test('the strip names two that pay only together, and says it where one of them stands alone', () => {
  const word = { route: 'Route of the case', look: 'Inspection of the case', proof: 'Proof test', charge: 'Inspection of the charge' } as const, keys = Object.keys(word) as (keyof typeof word)[], fits = (s: string) => assert.ok(s.length <= 105 && s.split(/\s+/).length <= 20, `${s.length}: ${s}`);
  for (const a of keys) for (const b of keys) if (keys.indexOf(a) < keys.indexOf(b)) for (const most of ['mass', 'cost', 'days', 'reliability'] as const) {
    const pays = { mine: true, rows: [{ word: word[a], make: a, and: word[b] }], all: [], two: [[a, word[a]], [b, word[b]]] }, bid = { points: 41.8, rival: 45, most, pays }, on = (seen: string[]) => pathOf({ ...ON_MAKE, seen, bid }), last = on(['lost charge', 'pays']); fits(last.say); assert.match(last.say, new RegExp(`Two pay together: ${word[a]}, ${word[b]}\\.$`)); assert.match(last.over!, new RegExp(`data-k='${a}'`));
    const was = on([]); fits(was.say); if (b === 'charge') { assert.ok(was.say.endsWith(`Looking for it pays only with: ${word[a]}.`), was.say); assert.match(was.at[0], /data-k='charge'/); } else assert.match(was.say, /Looking for it does not pay here\.$/);
  }
});
test('a new company calls the first contract and the campaign again, and a drawn contract keeps its call', () => {
  const call = { call: { peak: 1, time: 1, impulse: 1 }, was: { peak: 1, time: 1, impulse: 1 }, points: 21, v: 8 }, lab = { code: '1-00001', jobs: [], calls: { '0-demo': call, 'c-1': call, '1-00001': call } }, out = JSON.parse(foundAgain({ 'refdb-motor-lab': JSON.stringify(lab) }, new Date('2027-01-03'))['refdb-motor-lab']);
  assert.deepEqual(Object.keys(out.calls), ['1-00001']); assert.equal(out.code, '1-00001'); assert.equal(foundAgain({ 'refdb-motor-lab': '{' }, new Date())['refdb-motor-lab'], '{');
});
test('the window for the name says what a company that has played has, and keeps what was typed when it is closed', () => {
  const firm = src('game/company.ts'), maker = src('game/maker.ts'); assert.match(firm, /cash === CAPITAL \? WHY_NAME : WHY_NAME\.replace\(`It starts with \$\{pounds\(CAPITAL\)\},`, cash < 0 \? `It is \$\{pounds\(-cash\)\} below zero,` : `It has \$\{pounds\(cash\)\} in hand,`\)/); assert.match(firm, /const WHY_NAME = '[^']*It starts with £500,000,/, 'the words that are replaced');
  assert.match(firm, /start: was\?\.name \? was : left,/); assert.match(firm, /if \(saved\) leave\(null\); else if \(!was\?\.name\) leave\(form\?\.left\(\) \?\? left\);/); assert.match(maker, /left: \(\) => \{ const n = called\(\); return past\.length && n \?/);
});
test('what “More” opened on Design does not lie over the rows of Make on a small window, and is open again on the way back', () => {
  assert.match(look, /making = v; document\.body\.dataset\.make = v \? 'yes' : ''; panel\.atMake\(v\);/); assert.match(panel, /atMake\(v: boolean\) \{[^\n]*if \(v && flag\('foot'\) && \['short', 'phone', 'low'\][^\n]*folds\.delete\('foot'\); card\(\); \} else if \(!v && footWas\) \{ footWas = false; folds\.add\('foot'\); card\(\); \}/);
});
