// The achievements: every one can be earned and none comes for nothing; their words are plain; earlier work is counted once and quietly; no store, however broken or new, stops the page;
// the hidden ones follow the list of easter eggs; no notice lies on a count; and no two patches are alike in frame, symbol and words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEAD } from '../src/lib/game/acoustics.ts';
import { AWARDS, openedBy, AWARDS_KEY, CALLED, COUNTS, GROUPS, LEAGUE_KEY, LESSONS_KEY, MOST_NOTES, NEAR, STATE_KEYS, WHOLE, awardsOf, deedsOf, grant, heldText, hotNow, mayShow, noState, noteSpot, notesOf, opensOf, opensSays, readHeld, sayDay, sayEarly, sayHeld, sightsOf, stateOf, type Award, type State } from '../src/lib/game/awards.ts';
import { BOX, CLOTHS, RIBBON_TOP, blankOf, inkOn, patchOf } from '../src/lib/game/awardpatch.ts';
import { CAMPAIGN_KEY } from '../src/lib/game/campaign.ts';
import { PARTS } from '../src/lib/game/home.ts';
import { CAREER_KEY, newCareer, type Career, type Done, type Sent } from '../src/lib/game/career.ts';
import { CAUSES_KEY } from '../src/lib/game/cause.ts';
import { COMPANY_KEY, netOf, readMark, type Money } from '../src/lib/game/company.ts';
import { SANDBOX, choose, setField } from '../src/lib/game/contract.ts';
import { PRICE } from '../src/lib/game/cost.ts';
import { DAYS_KEY } from '../src/lib/game/daycurve.ts';
import { DELIVERED_KEY } from '../src/lib/game/delivered.ts';
import { DUELS_KEY, asked, duelsText } from '../src/lib/game/duel.ts';
import { EGGS, EGG_KEY, TALLY_KEY, readTally, type Egg } from '../src/lib/game/eggs.ts';
import { FLYOFF_KEY } from '../src/lib/game/flyoff.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { setMake, waysOf } from '../src/lib/game/make.ts';
import { SHAPES, contrast, type Layer, type Move } from '../src/lib/game/mark.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { GENERATOR, codeFor } from '../src/lib/game/orders.ts';
import { compare, type Score } from '../src/lib/game/score.ts';
import { ARTS } from '../src/lib/game/signs.ts';
import { HALLS, MACHINES, WORKSHOP_KEY } from '../src/lib/game/workshop.ts';

const WHEN = '2026-12-20T10:00:00.000Z', src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** What a delivery came to: `qty` motors at `pays`, a batch that cost `cost`. */
const money = (qty: number, lost: number, pays: number, cost: number, taken = true): Money => ({ pays, qty, lost, bill: { case: cost }, again: 0, taken, total: taken ? 70 : 0, when: WHEN, rate: PRICE });
const done = (code: string, medal: Done['medal'] = 'bronze', m: Money | null = null, customer = 'tessaly'): Done => ({ code, title: 'A motor', customer, level: +code[0] || 0, total: { bronze: 40, silver: 70, gold: 85, platinum: 96 }[medal], medal, when: WHEN, v: GENERATOR, ...(m ? { money: m } : {}) });
const sent = (code: string): Sent => ({ code, title: 'A motor', customer: 'tessaly', level: +code[0] || 0, money: money(10, 4, 5000, 30000, false), v: GENERATOR });
const career = (all: Done[], back: Sent[] = []): Career => ({ ...newCareer(), done: all, ...(back.length ? { back } : {}) });
const withTally = (...names: string[]) => (s: State) => { for (const k of names) s.tally[k] = 1; };
const buy = (...keys: string[]) => keys.map((key) => ({ key, what: 'buy' as const, sum: MACHINES.find((m) => m.key === key)!.price, when: WHEN }));
/** The cheapest machine of each hall. */
const ROOFS = HALLS.map((h) => MACHINES.filter((m) => m.hall === h.key && !m.needs).sort((a, b) => a.price - b.price)[0].key);

/** For each achievement the least that earns it. The hidden ones follow further down. */
const EARNS: Record<string, (s: State) => void> = {
  fired: withTally('fired'), delivered: (s) => { s.career = career([done('1-00001')]); }, named: (s) => { s.company = { name: 'Skerrow Thrust Co.', mark: readMark({ text: 'ST' }), founded: '' }; }, logo: (s) => { s.company = { name: 'Skerrow Thrust Co.', mark: readMark({ text: 'ST', art: 'rocket' }), founded: '' }; },
  lesson: (s) => { s.lessons = [LESSONS[3].key]; }, silver: (s) => { s.career = career([done('1-00001', 'silver')]); }, gold: (s) => { s.career = career([done('1-00001', 'gold')]); },
  twice: withTally('twice-light'), weathers: withTally('cold-hot'), clean: (s) => { s.career = career([done('1-00001', 'bronze', money(WHOLE, 0, 5000, 30000))]); }, sweep: withTally('all-four'), called: withTally('called'), cause: (s) => { s.right = 1; },
  routes: (s) => { s.routes = ['weld', 'flow']; }, printed: (s) => { s.routes = ['waam']; }, curve: (s) => { s.near = NEAR - 0.001; }, study: withTally('study'),
  platinum: (s) => { s.career = career([done('1-00001', 'platinum')]); }, 'c-three': (s) => { s.career = career(MISSIONS.slice(0, 3).map((m) => done(m.code))); }, 'c-five': (s) => { s.career = career(MISSIONS.slice(2, 7).map((m) => done(m.code))); }, 'c-seven': (s) => { s.career = career(MISSIONS.slice(2).map((m) => done(m.code))); },
  'c-first': (s) => { s.career = career([done(MISSIONS[0].code)]); }, 'c-all': (s) => { s.career = career(MISSIONS.map((m) => done(m.code))); }, special: (s) => { s.career = career([done(SPECIALS[0].code)]); }, lessons: (s) => { s.lessons = LESSONS.map((l) => l.key); },
  machine: (s) => { s.shop = { deals: buy('rig'), trial: false }; }, halls: (s) => { s.shop = { deals: buy(...ROOFS), trial: false }; }, sold: (s) => { s.shop = { deals: [...buy('rig'), { key: 'rig', what: 'sell', sum: 11000, when: WHEN }], trial: false }; },
  grow: (s) => { s.career = career([done('1-00001'), done('1-00002', 'bronze', null, 'varrick'), done('1-00003')]); }, profit: (s) => { s.career = career([done('1-00001', 'bronze', money(10, 0, 5000, 30000))]); }, loss: (s) => { s.career = career([done('1-00001', 'bronze', money(10, 0, 2000, 30000))]); },
  league: (s) => { s.table = true; }, duel: (s) => { s.duels = 1; }, keyring: withTally('keyring'), shared: withTally('shared'),
  lost: withTally('lost'), nightday: withTally('night', 'day'), rain: withTally('rain'), infrared: withTally('infrared'), film: withTally('film'), back: (s) => { s.career = career([], [sent('1-00001')]); }, model: withTally('model'), guest: withTally('guest'),
  eggs: (s) => { s.eggs = EGGS.map((e) => e.key); },
  expert: (s) => { s.career = career([{ ...done('4-00001'), level: 4 }]); }, 'expert-gold': (s) => { s.career = career([{ ...done('4-00001', 'gold'), level: 4 }]); }, 'expert-platinum': (s) => { s.career = career([{ ...done('4-00001', 'platinum'), level: 4 }]); },
  flown: (s) => { s.flyoff = { finals: 1, best: 6 }; }, podium: (s) => { s.flyoff = { finals: 1, best: 3 }; }, champion: (s) => { s.flyoff = { finals: 2, best: 1 }; },
};
const earn = (a: Award): State => { const s = noState(), egg = EGGS.find((e) => a.key === `egg-${e.key}`); if (egg) s.eggs = [egg.key]; else EARNS[a.key]?.(s); return s; };

test('every achievement has a rule that some state earns, and the empty state earns none', () => {
  assert.equal(AWARDS.length, 49 + EGGS.length + (EGGS.length ? 1 : 0), 'the 49 of the list (three came with level 4, four with the paint of the rocket), one for each easter egg, and one for all of them'); assert.equal(awardsOf([]).length, 49); assert.equal(new Set(AWARDS.map((a) => a.key)).size, AWARDS.length);
  for (const a of AWARDS) { assert.ok(a.key.startsWith('egg-') || EARNS[a.key], `${a.key}: say here what earns it`); assert.equal(a.has(noState()), false, `${a.key} comes for nothing`); assert.equal(a.has(earn(a)), true, `${a.key} cannot be earned`); assert.ok(a.group in GROUPS, a.key); }
  for (const k of Object.keys(EARNS)) assert.ok(AWARDS.some((a) => a.key === k), `${k} is no achievement`);
  assert.deepEqual(Object.values(GROUPS), ['First steps', 'Engineering', 'Campaign', 'Workshop and company', 'Range', 'Hidden']); for (const g of Object.keys(GROUPS)) assert.ok(AWARDS.some((a) => a.group === g), g);
  // a rule asks for the thing itself: half of it is not enough
  const of = (key: string) => AWARDS.find((a) => a.key === key)!, with_ = (f: (s: State) => void) => { const s = noState(); f(s); return s; };
  assert.equal(of('nightday').has(with_(withTally('night'))), false); assert.equal(of('nightday').has(with_(withTally('day', 'dusk'))), false);
  assert.equal(of('clean').has(with_((s) => { s.career = career([done('1-00001', 'bronze', money(WHOLE - 1, 0, 5000, 30000))]); })), false, 'a batch that is too small'); assert.equal(of('clean').has(with_((s) => { s.career = career([done('1-00001', 'bronze', money(WHOLE, 1, 5000, 30000))]); })), false, 'one was lost');
  assert.equal(of('logo').has(earn(of('named'))), false, 'letters alone are no symbol'); assert.equal(of('routes').has(with_((s) => { s.routes = ['weld']; })), false); assert.equal(of('printed').has(with_((s) => { s.routes = ['weld', 'flow', 'bar', 'wound']; })), false);
  assert.equal(of('c-all').has(with_((s) => { s.career = career(MISSIONS.slice(1).map((m) => done(m.code))); })), false); assert.equal(of('lessons').has(with_((s) => { s.lessons = LESSONS.slice(1).map((l) => l.key); })), false);
  assert.equal(of('halls').has(with_((s) => { s.shop = { deals: buy(...ROOFS.slice(1)), trial: false }; })), false); assert.equal(of('halls').has(with_((s) => { s.shop = { deals: [...buy(...ROOFS), { key: ROOFS[0], what: 'sell', sum: 1, when: WHEN }], trial: false }; })), false, 'a machine that was sold stands there no longer');
  assert.equal(of('grow').has(with_((s) => { s.career = career([done('1-00001'), done('1-00002'), done('1-00003')]); })), false, 'three contracts for one customer are no works yet'); assert.equal(of('curve').has(with_((s) => { s.near = NEAR; })), false);
  assert.equal(of('profit').has(earn(of('loss'))), false); assert.equal(of('loss').has(earn(of('profit'))), false); assert.ok(netOf(money(10, 0, 2000, 30000)) < 0 && netOf(money(10, 0, 5000, 30000)) > 0);
  // what the books prove counts as well as what was counted
  assert.ok(of('fired').has(earn(of('delivered'))), 'who delivered has fired'); assert.ok(of('fired').has(earn(of('back')))); assert.ok(of('lost').has(with_((s) => { s.career = career([done('1-00001', 'bronze', money(10, 1, 5000, 30000))]); }))); assert.ok(of('lost').has(earn(of('back'))));
  const wide = MISSIONS.filter((m) => m.order.tCold <= -40 && m.order.tHot >= 60); assert.ok(wide.length >= 2); for (const m of wide) assert.ok(of('weathers').has(with_((s) => { s.career = career([done(m.code)]); })), m.code);
  assert.equal(of('weathers').has(with_((s) => { s.career = career([done(MISSIONS[0].code)]); })), false, 'the first contract of the campaign asks for −20 to +50 °C only');
  // a rule that throws has not been met, and stops nothing
  const bad: Award = { ...of('fired'), key: 'bad', has: () => { throw new Error('no'); } }; assert.deepEqual(grant([], noState(), '2026-12-30', [bad]).fresh, []);
});

test('names and sentences: two to four words, one plain sentence, and nothing that only a clock or a long grind gives', () => {
  const count = (s: string) => s.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length; assert.equal(new Set(AWARDS.map((a) => a.name)).size, AWARDS.length, 'no two with one name');
  for (const a of AWARDS.filter((q) => !q.key.startsWith('egg-'))) {
    assert.ok(count(a.name) >= 2 && count(a.name) <= 4, a.name); assert.match(a.name, /^[A-Z][^.!?]*$/, a.name); assert.match(a.how, /^[A-Z].*[^.]\.$/, a.how); assert.equal(a.how.split(/(?<=[.!?])\s+/).length, 1, `one sentence: ${a.how}`); assert.ok(count(a.how) <= 16, `${count(a.how)} words: ${a.how}`);
    assert.doesNotMatch(`${a.name} ${a.how}`, /(^|[\s(])-\d|--|\s{2}|undefined|NaN|'/, `${a.name}: a true minus and a true apostrophe`);
    assert.doesNotMatch(a.how, /\b(\d{3,}|hundred|thousand) (motors|firings|contracts|times)\b|\btimes in a row\b|\b(minutes?|hours?|o’clock|midnight|weekend|monday|sunday|before \d)\b/i, `${a.name}: no grind and no clock`);
  }
  // the texts are held to the plain words of a contract in tests/game-plainwords.test.ts
  assert.match(readFileSync(new URL('./game-plainwords.test.ts', import.meta.url), 'utf8'), /for \(const a of AWARDS\)[^\n]*put\('an achievement', a\.name, a\.how\)/);
  assert.equal(sayHeld(12, 40), 'Achievements, 12 of 40'); assert.equal(sayEarly(12), 'You already hold 12 achievements'); assert.equal(sayEarly(1), 'You already hold one achievement');
  assert.equal(sayDay({ key: 'fired', day: '2026-12-30' }), '30 Dec 2026'); assert.equal(sayDay({ key: 'fired', day: '2026-12-30', early: true }), 'Before 30 Dec 2026');
});

/** The stores of somebody who has played for a week. */
function played(): Record<string, string> {
  const small = setField(choose(SANDBOX, 'caseMat', 'maraging'), 'caseOd', 150, true), ways = waysOf(small); assert.ok(ways.includes('lpbf') && ways.includes('weld'));
  const all = career([done('0-00001', 'silver', money(10, 0, 5000, 30000)), done(MISSIONS[0].code, 'gold', money(12, 1, 5000, 30000)), done(MISSIONS[2].code, 'bronze', money(40, 0, 2000, 200000), 'quillon')], [sent('2-0000a')]);
  const duel = asked([], { id: 'abcd12', j: '', code: codeFor(1, 5), v: GENERATOR, a: { name: 'Skerrow Thrust Co.', mark: readMark({ text: 'ST' }), d: SANDBOX }, b: null }, WHEN);
  return {
    [CAREER_KEY]: JSON.stringify(all), [CAMPAIGN_KEY]: JSON.stringify(career(all.done.filter((r) => r.code.startsWith('c-')))), [COMPANY_KEY]: JSON.stringify({ name: 'Skerrow Thrust Co.', mark: { text: 'ST', shape: 'shield', hue: 175, art: 'rocket' }, founded: '2026-12-01' }),
    [WORKSHOP_KEY]: JSON.stringify({ deals: [...buy('rig', 'jigs'), { key: 'jigs', what: 'sell', sum: 14000, when: WHEN }], trial: false }), [LESSONS_KEY]: JSON.stringify([LESSONS[0].key, LESSONS[1].key, 'no-such-lesson']), [CAUSES_KEY]: JSON.stringify({ named: 3, right: 2, seen: ['c-1 3'] }),
    [DELIVERED_KEY]: JSON.stringify([{ code: '0-00001', title: 'A motor', total: 70, d: setMake(small, { route: 'weld' }) }, { code: 'c-1', title: 'A motor', total: 85, d: setMake(small, { route: 'lpbf' }) }]), [DAYS_KEY]: JSON.stringify({ '2026-12-27': { off: 0.21, port: null }, '2026-12-28': { off: 0.018, port: null } }),
    [DUELS_KEY]: duelsText(duel), [LEAGUE_KEY]: JSON.stringify({ token: '0123456789abcdef0123456789abcdef', tag: 'ab12', as: '', joined: true, wait: [], lost: [] }), [EGG_KEY]: JSON.stringify(EGGS.map((e) => e.key)), [TALLY_KEY]: JSON.stringify({ fired: 14, night: 12, day: 2, infrared: 1 }),
    [FLYOFF_KEY]: JSON.stringify({ v: 1, key: '', entry: null, finals: [{ week: '2026-12-21', place: 2, of: 8, top: 9100, prize: 10000, rows: [] }, { week: '2026-12-14', place: 5, of: 8, top: 7000, prize: 0, rows: [] }] }), // second in one final of the weekly fly-off, fifth in another
  };
}
const from = (store: Record<string, string>) => stateOf((k) => store[k] ?? null), keys = (all: Award[]) => all.map((a) => a.key);

test('what the browser keeps already is read: the career, the company, the workshop, the lessons, the motors that were delivered', () => {
  const store = played(), s = from(store); for (const k of Object.keys(store)) assert.ok(STATE_KEYS.includes(k), `${k} is read, so a change of it has to be seen`); assert.equal(STATE_KEYS.length, Object.keys(store).length, 'and every store that is read is tried here');
  assert.equal(s.career.done.length, 3); assert.equal(s.career.back?.length, 1); assert.equal(s.company?.mark.art, 'rocket'); assert.equal(s.shop.deals.length, 3); assert.deepEqual(s.lessons, [LESSONS[0].key, LESSONS[1].key]); assert.equal(s.right, 2); assert.deepEqual([...s.routes].sort(), ['lpbf', 'weld']);
  assert.equal(s.near, 0.018); assert.equal(s.duels, 1); assert.equal(s.table, true); assert.deepEqual(s.eggs, EGGS.map((e) => e.key)); assert.equal(s.tally.fired, 14); assert.deepEqual(s.flyoff, { finals: 2, best: 2 });
  const got = keys(AWARDS.filter((a) => a.has(s))).sort(), hidden = keys(AWARDS.filter((a) => a.hidden));
  assert.deepEqual(got, ['fired', 'delivered', 'named', 'logo', 'lesson', 'silver', 'gold', 'weathers', 'clean', 'cause', 'routes', 'printed', 'curve', 'c-first', 'machine', 'sold', 'grow', 'profit', 'loss', 'league', 'duel', 'lost', 'nightday', 'infrared', 'back', 'flown', 'podium', ...hidden.filter((k) => k.startsWith('egg'))].sort());
  // the copy of the campaign counts when a page from before it has dropped those results from the career
  const cut = { ...store, [CAREER_KEY]: JSON.stringify(career([done('0-00001', 'silver')])) }; assert.ok(AWARDS.find((a) => a.key === 'c-first')!.has(from(cut)));
  // not on the table: a token without the word, or the word without a token
  assert.equal(from({ [LEAGUE_KEY]: JSON.stringify({ token: '0123456789abcdef0123456789abcdef', joined: false }) }).table, false); assert.equal(from({ [LEAGUE_KEY]: JSON.stringify({ joined: true }) }).table, false);
});

test('earlier work is granted once and quietly: one notice for all of it, and each later one on its own', () => {
  const s = from(played()), first = grant(readHeld(null), s, '2026-12-30'); assert.equal(first.first, true); assert.ok(first.fresh.length >= 20, `${first.fresh.length}`); assert.ok(first.held.every((h) => h.early === true && h.day === '2026-12-30'));
  const told = notesOf(first); assert.equal(told.length, 1, 'ONE notice, never twelve'); assert.equal(told[0].name, sayEarly(first.fresh.length)); assert.match(told[0].name, /^You already hold \d+ achievements$/); assert.ok(told[0].of.length <= 3 && new Set(told[0].of.map((a) => a.group)).size === told[0].of.length, 'a patch of up to three groups');
  // the same stores again, the next day and from the store: nothing new, nothing told, and the days stay
  const kept = readHeld(heldText(first.held)); assert.deepEqual(kept, first.held); const again = grant(kept, s, '2026-12-31'); assert.deepEqual(again.fresh, []); assert.equal(again.first, false); assert.deepEqual(notesOf(again), []); assert.deepEqual(again.held, first.held);
  // then something new: told by its own name, with its own day, and not as earlier work
  const more = { ...s, tally: { ...s.tally, film: 1, rain: 1 } }, next = grant(kept, more, '2027-01-02'); assert.deepEqual(keys(next.fresh).sort(), ['film', 'rain']); assert.equal(next.first, false);
  assert.deepEqual(notesOf(next).map((q) => [q.name, q.say, q.of.length]), [['Wet test', 'Fire a motor in the rain.', 1], ['Director’s cut', 'Play the plan on Make, and watch the film to its end.', 1]]); assert.deepEqual(next.held.slice(-2), [{ key: 'rain', day: '2027-01-02' }, { key: 'film', day: '2027-01-02' }]);
  // a first visit of all: nothing is held, nothing is said, and the store is written so that what comes next is told
  const fresh = grant(readHeld(null), noState(), '2026-12-30'); assert.equal(fresh.first, true); assert.deepEqual(fresh.held, []); assert.deepEqual(notesOf(fresh), []); assert.deepEqual(readHeld(heldText(fresh.held)), []);
  const one = grant(readHeld(heldText(fresh.held)), earn(AWARDS[0]), '2026-12-30'); assert.equal(one.first, false); assert.deepEqual(notesOf(one).map((q) => q.name), ['Smoke test']);
  // one thing done before is "one achievement", with its patch
  const single = grant(null, earn(AWARDS.find((a) => a.key === 'named')!), '2026-12-30'); assert.deepEqual(notesOf(single).map((q) => [q.name, q.of.length]), [['You already hold one achievement', 1]]);
  // what is held stays held when its rule holds no longer
  const sold = grant(first.held, noState(), '2027-01-03'); assert.deepEqual(sold.held, first.held); assert.deepEqual(sold.fresh, []);
  // the page tells what notesOf says, and writes the store before it does
  const page = src('game/awards.ts'); assert.match(page, /for \(const n of notesOf\(g\)\) tell\(n\)/); assert.ok(page.indexOf('localStorage.setItem(AWARDS_KEY') < page.indexOf('for (const n of notesOf(g)) tell(n)')); assert.equal(AWARDS_KEY, 'refdb-motor-awards');
});

test('a store that is broken, or from a later page, is read without a crash and earns nothing by itself', () => {
  const JUNK = ['', ' ', '{', 'null', 'true', '0', '-1', '1e999', '"text"', '[]', '{}', '[null]', '[[]]', '[1,2,3]', '{"done":null}', '{"done":[null,1,"x",{},[]],"streak":"no","back":[{}]}', '{"done":[{"code":"zz-99999999","total":1e9,"medal":"wood","when":"never","money":{"qty":-1}}]}', '{"deals":[{"key":7,"what":"steal","sum":"x","when":3}]}', '{"held":"all"}', '{"joined":"yes","token":7}',
    '{"named":1e99,"right":-5,"seen":[1,null]}', '{"name":{"first":"x"},"mark":"none"}', '{"2026-13-99":{"off":"near"},"x":null}', JSON.stringify({ fired: -3, 'BAD KEY': 9, ok: 'no', night: 1e30 }), '\u0000\uffff', '['.repeat(2000), JSON.stringify({ a: 'x'.repeat(50000) })];
  for (const text of JUNK) {
    const s = stateOf(() => text); for (const a of AWARDS) assert.equal(typeof a.has(s), 'boolean', `${a.key} with ${text.slice(0, 30)}`);
    const g = grant(readHeld(text), s, '2026-12-30'); assert.ok(Array.isArray(g.held)); const odd = keys(g.fresh).filter((k) => k !== 'nightday'); assert.deepEqual(odd, [], `${text.slice(0, 40)} earns ${odd}`);
    for (const key of STATE_KEYS) { const one = stateOf((k) => (k === key ? text : null)); assert.deepEqual(keys(AWARDS.filter((a) => a.has(one))), [], `${key}: ${text.slice(0, 40)}`); }
  }
  // a career that a later page wrote, with things that this page does not know: it counts for what can be read of it, and no more
  const later_ = '{"v":99,"done":[{"code":"q-7","total":50,"medal":"gold","when":"2031-01-01T00:00:00Z","v":99,"badge":{"new":true}},{"code":"q-8","total":50,"medal":"diamond","when":"2031-01-01T00:00:00Z"}],"streak":{"n":1e9,"best":-1,"last":"2031-13-45"},"later":{"thing":[1,2]}}';
  assert.deepEqual(keys(AWARDS.filter((a) => a.has(stateOf((k) => (k === CAREER_KEY ? later_ : null))))), ['fired', 'delivered', 'silver', 'gold']); assert.deepEqual(keys(AWARDS.filter((a) => a.has(stateOf(() => later_)))), ['fired', 'delivered', 'silver', 'gold']);
  // a window that keeps nothing, and a store that gives something else than text
  assert.deepEqual(stateOf(() => { throw new Error('denied'); }), noState()); assert.deepEqual(stateOf(() => 7 as unknown as string), noState()); assert.deepEqual(stateOf(() => null), noState());
  // what is held: a later page has written more, and nothing of it is lost when this page writes again
  const later = JSON.stringify({ v: 7, held: [{ key: 'fired', day: '2026-12-30', early: true, shine: 3 }, { key: 'from-2031', day: '2031-02-03' }, { key: 'fired', day: '2031-01-01' }, { key: 'BAD', day: '2026-12-30' }, { key: 'film', day: 'soon' }, null, 7], opened: ['gold-thread'] });
  const held = readHeld(later)!; assert.deepEqual(held, [{ key: 'fired', day: '2026-12-30', early: true }, { key: 'from-2031', day: '2031-02-03' }]); const g = grant(held, earn(AWARDS.find((a) => a.key === 'film')!), '2026-12-31'); assert.deepEqual(keys(g.fresh), ['film']); assert.equal(g.first, false); assert.ok(g.held.some((h) => h.key === 'from-2031'), 'a key of a later page stays');
  for (const text of [null, undefined, '', '{', 'null', '7', '"x"', '[]', '{}', '{"held":7}', '{"held":{"fired":1}}']) assert.equal(readHeld(text), null, `${text}: nothing can be read, so the next look is the first one, and it is quiet`);
  assert.deepEqual(readHeld('{"held":[]}'), []); assert.equal(JSON.parse(heldText(held)).v, 1);
});

test('the hidden ones follow the list of easter eggs, however long it is: one for each with its own words, and one for all', () => {
  const eggy = (all: Award[]) => all.filter((a) => a.key.startsWith('egg')), SECRET = ['keyring', 'model', 'expert-platinum'], plain = keys(awardsOf([])), invent = (n: number): Egg[] => Array.from({ length: n }, (_, i) => ({ key: ['kettle', 'tea', 'robot', 'anchor', 'rocket'][i] ?? `thing${i}`, name: `Find number ${i + 1}`, say: `Sentence ${i + 1}.` }));
  assert.equal(plain.length, 49); assert.deepEqual(keys(awardsOf([]).filter((a) => a.group === 'hidden')), SECRET, 'without eggs there is nothing to find, and nothing that asks for all of them');
  for (const list of [EGGS, [...EGGS, ...invent(3)], invent(1), invent(5), invent(12), invent(40), [...invent(20), ...EGGS]]) {
    const all = awardsOf(list), hidden = eggy(all), every = hidden.at(-1)!, name = `a list of ${list.length}`; assert.equal(all.length, 49 + list.length + 1, name); assert.equal(hidden.length, list.length + 1, name);
    assert.deepEqual(keys(all.filter((a) => !a.key.startsWith('egg'))), plain, 'the rest of the list stays as it is'); assert.deepEqual(keys(all.filter((a) => a.hidden)), [...keys(hidden), ...SECRET]); assert.deepEqual(keys(all.filter((a) => a.group === 'hidden')), keys(all.filter((a) => a.hidden)));
    // one for each egg, in the order of the list, with the egg's own name and sentence, earned by that egg alone
    for (const [i, e] of list.entries()) { const a = hidden[i]; assert.equal(a.key, `egg-${e.key}`); assert.equal(a.name, e.name); assert.equal(a.how, e.say); assert.equal(a.has({ ...noState(), eggs: [e.key] }), true); assert.equal(a.has({ ...noState(), eggs: list.filter((q) => q !== e).map((q) => q.key) }), false); assert.equal(a.has(noState()), false); }
    // and one for all of them, which means all of this list
    assert.equal(every.key, 'eggs'); assert.equal(every.has({ ...noState(), eggs: list.map((e) => e.key) }), true); assert.equal(every.has({ ...noState(), eggs: list.slice(1).map((e) => e.key) }), false, `${name}: one is missing`);
    // each on a seal with a symbol that there is, and that nothing else of the whole list has; with words that fit a ribbon; and the same patch every time
    for (const a of hidden) { assert.equal(a.patch.shape, 'seal'); assert.ok(Object.hasOwn(ARTS, a.patch.art), a.key); assert.ok(a.patch.words.split(' ').length <= 2 && a.patch.words.length <= 11 && a.patch.words.length > 0, `${a.key}: “${a.patch.words}”`); }
    assert.equal(new Set(all.map((a) => a.patch.art)).size, all.length, `${name}: one symbol twice`); assert.deepEqual(awardsOf(list).map((a) => a.patch), all.map((a) => a.patch));
  }
  // the eggs of the game have the symbol that fits each
  const art = (key: string) => AWARDS.find((a) => a.key === `egg-${key}`)?.patch.art; assert.deepEqual(EGGS.map((e) => [e.key, art(e.key)]), [['dashlabs', 'liftoff'], ['gnome', 'flower'], ['star', 'comet'], ['newyear', 'sun'], ['cat', 'cat'], ['duck', 'duck'], ['cheat', 'chevrons'], ['cube', 'cube'], ['word', 'chilli']]);
  assert.deepEqual(eggy(AWARDS).slice(0, -1).map((a) => a.patch.words), ['dashlabs', 'gnome', 'star', 'New Year', 'cat', 'duck', 'cheat', 'Dizzy cube', 'Kaboom']);
  // an egg that is named after a free symbol takes it; one that is named after a symbol in use ('anchor', 'rocket') takes another
  const five = eggy(awardsOf(invent(5))).map((a) => a.patch.art); assert.deepEqual(five.slice(0, 3), ['kettle', 'tea', 'robot']); assert.ok(five[3] !== 'anchor' && five[4] !== 'rocket');
  // the 3D-print files stay for those who find their window: the key ring and the 3D model are hidden too, in the cloth of the hidden ones, and nothing in another group names them
  for (const k of SECRET) { const a = AWARDS.find((q) => q.key === k)!; assert.equal(a.hidden, true); assert.equal(a.group, 'hidden'); assert.equal(a.patch.thread, undefined, 'the thread of its group'); }
  for (const a of AWARDS.filter((q) => !q.hidden)) assert.doesNotMatch(`${a.name} ${a.how} ${a.patch.words}`, /key ring|3D model|3D.print(?!ed)|\bSTL\b|\b3MF\b/i, a.key);
  // the page shows a hidden one as "?" until it is held, without its name, its sentence or its patch
  const page = src('game/awards.ts'); assert.match(page, /open \? a\.name : 'Hidden'/); assert.match(page, /\.\.\.\(open \? \[h\('small', \{\}, a\.how\)\] : \[\]\)/); assert.match(page, /held \? patchOf\(a, widthOf\) : blankOf\(a\)/);
});

test('a notice never lies on the medal of a report, nor on the buttons of a small window', () => {
  // the box that the notices take, from where noteSpot puts them
  const W = 1600, H = 900, tall = 170, wide = 360, stage = { left: 296, top: 142, right: 1296, bottom: 632 }, boxOf = (at: ReturnType<typeof noteSpot>, w = W, h = H, t = tall, across = wide) => { const right = w - at.right, left = at.left ?? right - across, top = at.top ?? h - at.bottom! - t; return { left, top, right, bottom: top + t }; }, meets = (a: { left: number; top: number; right: number; bottom: number }, b: typeof a) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  // the plain page: the upper corner of the picture, under the strip, as it was
  assert.deepEqual(noteSpot({ w: W, h: H, stage, under: 141, phone: false, tall }), { left: null, right: 316, top: 154, bottom: null }); assert.deepEqual(noteSpot({ w: W, h: H, stage, under: 0, phone: false, tall }), { left: null, right: 316, top: 154, bottom: null });
  // the report of a batch (1600 x 900 as the page lays it out): the rack on the left, the customer's letter with medal and stamp on the right
  const floor = { left: 296, top: 110, right: 1160, bottom: 878 }, letter = { left: 1160, top: 110, right: 1600, bottom: 878 }, during = { left: 296, top: 78, right: 1600, bottom: 878 }, at = noteSpot({ w: W, h: H, stage: during, floor, under: 78, phone: false, tall }), b = boxOf(at);
  assert.equal(meets(b, letter), false, 'not on the letter'); assert.ok(b.left >= floor.left && b.right <= floor.right && b.bottom <= floor.bottom, 'inside the rack’s part'); assert.ok(b.top > H / 2, 'at its foot'); assert.equal(meets(boxOf(noteSpot({ w: W, h: H, stage: during, under: 78, phone: false, tall })), letter), true, 'which the old place did cover');
  // on a phone the letter takes the width, with the medal at its head: the notices go to the foot of the page
  assert.deepEqual(noteSpot({ w: 390, h: 844, stage: { left: 0, top: 93, right: 390, bottom: 431 }, floor: { left: 0, top: -700, right: 390, bottom: -100 }, under: 83, phone: true, tall }), { left: 8, right: 8, top: null, bottom: 8 });
  // a small window: under it when there is room, or else over it; never on it
  for (const [win, w, h, phone] of [[{ left: 490, top: 198, right: 1110, bottom: 702 }, W, H, false], [{ left: 12, top: 315, right: 378, bottom: 530 }, 390, 844, true], [{ left: 12, top: 440, right: 378, bottom: 800 }, 390, 844, true]] as const) { const q = noteSpot({ w, h, stage, win, under: 0, phone, tall }), nb = boxOf(q, w, h, tall, phone ? w - 2 * 12 : wide); assert.equal(meets(nb, win), false, `beside a window of ${win.bottom - win.top} px`); assert.ok(nb.top >= 0 && nb.bottom <= h, 'and on the page'); }
  // a window that fills the page has no room beside it: its lower corner, as it was
  assert.deepEqual(noteSpot({ w: W, h: H, stage, win: { left: 240, top: 20, right: 1360, bottom: 880 }, under: 0, phone: false, tall }), { left: null, right: 252, top: null, bottom: 32 });
  // the report is no firing: what it earned is told while it is read, even if the stand behind it still says that it is hot
  assert.equal(hotNow({ hot: 'yes', show: 'yes', batch: 'yes' }, { hidden: false, done: 'yes' }), false); assert.equal(hotNow({ hot: 'yes', batch: 'yes' }, { hidden: true, done: 'yes' }), true, 'back at the stand the firing counts again');
  const page = src('game/awards.ts'); assert.match(page, /const at = noteSpot\(\{ w: innerWidth, h: innerHeight, /); assert.match(page, /rack\.dataset\.done === 'yes' \? rack\.querySelector\('\.floor'\) : null/);
});

test('no notice during a count or a firing, and never more than two at once', () => {
  assert.equal(MOST_NOTES, 2); for (let waiting = 0; waiting < 6; waiting++) for (let shown = 0; shown < 4; shown++) { assert.equal(mayShow({ waiting, shown, hot: true }), 0, 'none comes up while something has the picture'); const k = mayShow({ waiting, shown, hot: false }); assert.ok(k >= 0 && k <= waiting && shown + k <= Math.max(shown, MOST_NOTES)); assert.equal(k, Math.max(0, Math.min(waiting, MOST_NOTES - shown))); }
  // what the page writes on its body while a count, a firing or the firing of a batch has the picture
  assert.equal(hotNow({}), false); assert.equal(hotNow({ hot: '', show: '', batch: '' }, { hidden: true }), false); assert.equal(hotNow({ hot: 'yes' }), true); assert.equal(hotNow({ show: 'yes' }), true);
  assert.equal(hotNow({ batch: 'yes' }, { hidden: false, done: '' }), true, 'a batch is being fired'); assert.equal(hotNow({ batch: 'yes' }, { hidden: false, done: 'yes' }), false, 'its last motor has been fired'); assert.equal(hotNow({ batch: 'yes' }, null), false);
  // the count begins inside the time for which the page says "hot": from the first second of the siren on
  const main = src('game/looktest.ts'); assert.match(main, /const hot = firing && t > -20 && !ended\(\) \? 'yes' : ''; if \(\(document\.body\.dataset\.hot \?\? ''\) !== hot\) document\.body\.dataset\.hot = hot;/); assert.ok(LEAD + 1 < 20, 'the whole count is hot');
  // the page asks before each notice, takes down what is up when a count begins, and looks again when the flags change
  const page = src('game/awards.ts'); assert.match(page, /const busy = hot\(\); if \(busy\) for \(const q of \[\.\.\.up\]\.reverse\(\)\) drop\(q\.box, true\)/); assert.match(page, /mayShow\(\{ waiting: waiting\.length, shown: up\.length \+ leaving, hot: busy \}\)/); assert.match(page, /attributeFilter: \['data-hot', 'data-show', 'data-batch'\]/);
  // less movement: it fades, and does not slide
  assert.match(page, /prefers-reduced-motion: reduce/); assert.match(page, /still\(\) \? \[\{ opacity: 0 \}, \{ opacity: 1 \}\] : \[\{ opacity: 0, translate: /);
});

test('what a delivery and a firing tell: the counts that the rules read, under names that the store keeps', () => {
  const lines = (yours: [number, number, number, number]): Score['lines'] => compare({ ...MISSIONS[0].order, rival: { ...MISSIONS[0].order.rival, mass: 50, cost: 10000, days: 80, lost: 0.02 } }, { mass: yours[0], cost: yours[1], days: yours[2], lost: yours[3] });
  const s = (state: Score['state'], yours: [number, number, number, number], call = 0) => ({ state, lines: lines(yours), call }), all: [number, number, number, number] = [40, 9000, 70, 0.01], heavy: [number, number, number, number] = [60, 9000, 70, 0.01];
  assert.deepEqual(deedsOf({ burstFactor: 2.25, tCold: -20, tHot: 50 }, s('accepted', all)), ['twice-light', 'all-four']); assert.deepEqual(deedsOf({ burstFactor: 2.25, tCold: -20, tHot: 50 }, s('accepted', heavy)), [], 'heavier than the rival');
  assert.deepEqual(deedsOf({ burstFactor: 1.99, tCold: -40, tHot: 60 }, s('accepted', heavy)), ['cold-hot']); assert.deepEqual(deedsOf({ burstFactor: 1.5, tCold: -54, tHot: 71 }, s('accepted', heavy, CALLED)), ['cold-hot', 'called']); assert.deepEqual(deedsOf({ burstFactor: 1.5, tCold: -30, tHot: 60 }, s('accepted', heavy, CALLED - 0.1)), []);
  for (const state of ['misses', 'ready', 'rejected'] as const) assert.deepEqual(deedsOf({ burstFactor: 2.25, tCold: -54, tHot: 71 }, s(state, all, 100)), [], `${state}: only a batch that was taken counts`);
  assert.ok(MISSIONS.some((m) => m.order.burstFactor >= 2), 'a contract that asks for 2.0 × the pressure is there to be won');
  assert.deepEqual(sightsOf({ again: false, hour: 0, rain: false }), ['fired', 'night']); assert.deepEqual(sightsOf({ again: false, hour: 1, rain: true }), ['fired', 'dusk', 'rain']); assert.deepEqual(sightsOf({ again: false, hour: 2, rain: false }), ['fired', 'day']); assert.deepEqual(sightsOf({ again: true, hour: 2, rain: true }), [], 'a replay is the same firing again');
  // every name that is told is kept by the store of found.ts, and is one that the rules know
  const told = new Set<string>([...deedsOf({ burstFactor: 2.25, tCold: -54, tHot: 71 }, s('accepted', all, 100)), ...[0, 1, 2].flatMap((hour) => sightsOf({ again: false, hour, rain: true }))]);
  for (const f of ['game/looktest.ts', 'game/hall/view.ts', 'game/printbox.ts', 'game/studyrun.ts']) { const names = [...src(f).matchAll(/\btally\('([^']+)'\)/g)].map((m) => m[1]); assert.ok(names.length > 0, `${f} tells something`); for (const k of names) told.add(k); }
  for (const k of told) assert.ok(COUNTS.includes(k), `${k} is told, and no rule knows it`); for (const k of COUNTS) assert.equal(readTally(JSON.stringify({ [k]: 3 }))[k], 3, `${k}: the store would drop it`);
  for (const k of COUNTS.filter((q) => q !== 'keyring' && q !== 'shared')) assert.ok(told.has(k), `${k}: nobody tells it`);
  // and each count but the dusk is asked for by a rule: with all of them counted, each of those achievements is earned
  const full = noState(); for (const k of COUNTS) full.tally[k] = 1; const got = keys(AWARDS.filter((a) => a.has(full))); assert.deepEqual(got.sort(), ['fired', 'twice', 'weathers', 'sweep', 'called', 'study', 'keyring', 'shared', 'lost', 'nightday', 'rain', 'infrared', 'film', 'model', 'guest'].sort());
  for (const k of COUNTS.filter((q) => q !== 'dusk')) { const less = noState(); for (const q of COUNTS) if (q !== k) less.tally[q] = 1; assert.ok(AWARDS.filter((a) => a.has(less)).length < got.length, `${k}: no rule reads it`); }
});

test('a patch for each: a frame, a symbol and at most two words, and no two alike', () => {
  const wide = (_: unknown, t: string) => 0.52 * Array.from(t).length, texts = (all: Layer[]): Layer[] => all.flatMap((l) => [...(l.text !== undefined ? [l] : []), ...texts(l.all ?? []), ...texts(l.cut ?? [])]), paths = (all: Layer[]): string[] => all.flatMap((l) => [...(l.d ? [l.d] : []), ...paths(l.all ?? [])]);
  for (const a of AWARDS) {
    const p = a.patch, words = p.words.split(' '); assert.ok(Object.hasOwn(SHAPES, p.shape) && p.shape !== 'bare', `${a.key}: ${p.shape}`); assert.ok(Object.hasOwn(ARTS, p.art), `${a.key}: ${p.art}`); assert.ok(words.length >= 1 && words.length <= 2 && p.words.length <= 11 && p.words.trim() === p.words, `${a.key}: “${p.words}”`);
    const all = patchOf(a, wide), letters = texts(all); assert.equal(letters.map((l) => l.text).join(''), p.words.toLocaleUpperCase('en').replace(/ /g, ''), a.key); assert.ok(paths(all).includes(ARTS[p.art].d), `${a.key}: its symbol is drawn`); assert.ok(paths(all).includes(SHAPES[p.shape].d), `${a.key}: its frame is drawn`);
    for (const l of letters) { assert.ok(l.size! >= 3 && l.size! <= 4.7, `${a.key}: letters of ${l.size}`); const [, , , , x, y] = l.m!; assert.ok(x > 5.5 && x < BOX - 5.5 && y > 26 && y < 34, `${a.key}: “${l.text}” at ${x.toFixed(1)}, ${y.toFixed(1)} is off the ribbon`); }
    // not earned: an empty outline, with no symbol and no word. A hidden one shows a seal with "?", whatever it will be
    const blank = blankOf(a); assert.ok(!paths(blank).includes(ARTS[p.art].d)); assert.deepEqual(texts(blank).map((l) => l.text), a.hidden ? ['?'] : []); assert.ok(paths(blank).includes(SHAPES[a.hidden ? 'seal' : p.shape].d)); assert.ok(blank.every((l) => !l.fill || l.text !== undefined), 'lines only');
  }
  // the symbol stands inside its frame and clear of the ribbon, in every frame that there is: where its box of 256 comes to lie, through every move on the way down to it
  const by = (p: Move, q: Move): Move => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
  const find = (all: Layer[], d: string, m: Move = [1, 0, 0, 1, 0, 0]): Move | null => { for (const l of all) { const here = by(by(m, l.m ?? [1, 0, 0, 1, 0, 0]), l.t ?? [1, 0, 0, 1, 0, 0]); if (l.d === d) return by(here, [l.k, 0, 0, l.k, l.x, l.y]); const deep = l.all ? find(l.all, d, here) : null; if (deep) return deep; } return null; };
  for (const shape of Object.keys(SHAPES).filter((k) => k !== 'bare') as (keyof typeof SHAPES)[]) {
    const m = find(patchOf({ group: 'first', patch: { shape, art: 'rocket', words: 'Any' } }, wide), ARTS.rocket.d)!; assert.ok(m, shape); const ys = [0, 256].flatMap((x) => [0, 256].map((y) => m[1] * x + m[3] * y + m[5])), xs = [0, 256].flatMap((x) => [0, 256].map((y) => m[0] * x + m[2] * y + m[4]));
    assert.ok(Math.max(...ys) <= RIBBON_TOP - 0.5, `${shape}: its symbol reaches ${Math.max(...ys).toFixed(2)}, under the ribbon at ${RIBBON_TOP}`); assert.ok(Math.min(...ys) >= 3.5 && Math.min(...xs) >= 3 && Math.max(...xs) <= BOX - 3, `${shape}: its symbol leaves the frame`); assert.ok(Math.max(...ys) - Math.min(...ys) >= 10, `${shape}: a symbol of ${(Math.max(...ys) - Math.min(...ys)).toFixed(1)} is too small to tell`);
  }
  assert.equal(new Set(AWARDS.map((a) => a.patch.art)).size, AWARDS.length, 'no symbol twice'); assert.equal(new Set(AWARDS.map((a) => a.patch.words.toLowerCase())).size, AWARDS.length, 'no words twice');
  for (const g of Object.keys(GROUPS).filter((q) => q !== 'hidden')) { const frames = AWARDS.filter((a) => a.group === g).map((a) => a.patch.shape); assert.equal(new Set(frames).size, frames.length, `${g}: one frame twice in a row of patches`); }
  // a quiet palette: one cloth and one thread for a group, the thread clear on the cloth, and the cloth dark like the panels
  assert.deepEqual(Object.keys(CLOTHS), Object.keys(GROUPS)); assert.equal(new Set(Object.values(CLOTHS).map((c) => c[0])).size, 6);
  for (const [g, [cloth, thread]] of Object.entries(CLOTHS)) { assert.ok(contrast(cloth, thread) >= 4.5, `${g}: ${contrast(cloth, thread).toFixed(1)}`); assert.ok(contrast(cloth, '#ffffff') >= 7, `${g}: a dark cloth`); }
  for (const a of AWARDS) { const cloth = CLOTHS[a.group][0], thread = a.patch.thread ?? CLOTHS[a.group][1]; assert.ok(contrast(cloth, thread) >= 4, `${a.key}: its symbol on the cloth, ${contrast(cloth, thread).toFixed(1)}`); assert.ok(contrast(inkOn(cloth), thread) >= 4.5, `${a.key}: the words on its ribbon, ${contrast(inkOn(cloth), thread).toFixed(1)}`); }
});

test('room for later, and its place on the page', () => {
  // an achievement may open something for the look of a company. The first three of a weekly fly-off open a pair of colours, and the winner two more pairs and three things to go round a frame; the patterns and finishes for the paint of a rocket are in game-rocketpaint.test.ts
  assert.deepEqual(AWARDS.filter((a) => opensSays(a).some((o) => o.where === 'in the logo maker')).map((a) => a.key), ['podium', 'champion']); const of = (key: string) => AWARDS.find((a) => a.key === key)!, day = '2027-01-11';
  assert.deepEqual(opensOf([{ key: 'flown', day }]).map((o) => `${o.kind} ${o.key}`), ['finish metallic']); assert.deepEqual(opensOf([{ key: 'podium', day }]).map((o) => `${o.kind} ${o.key}`), ['colours white-gold', 'pattern dazzle']); assert.deepEqual(opensOf([{ key: 'flown', day }, { key: 'podium', day }, { key: 'champion', day }]).map((o) => `${o.kind} ${o.key}`), ['finish metallic', 'colours white-gold', 'pattern dazzle', 'colours black-gold', 'colours champion-red', 'rim laurel', 'rim stars', 'rim ribbon']);
  assert.equal(openedBy('rim', 'laurel')?.key, 'champion'); assert.equal(openedBy('colours', 'white-gold')?.key, 'podium'); assert.equal(openedBy('rim', 'stitch'), undefined);
  // a place in a final earns them, and nothing else: the fourth has flown and no more, and whoever has not been in a final has none
  const st = (finals: number, best: number) => ({ ...noState(), flyoff: { finals, best } }); assert.deepEqual(['flown', 'podium', 'champion'].map((k) => of(k).has(st(1, 4))), [true, false, false]); assert.deepEqual(['flown', 'podium', 'champion'].map((k) => of(k).has(st(3, 2))), [true, true, false]); assert.deepEqual(['flown', 'podium', 'champion'].map((k) => of(k).has(st(0, 0))), [false, false, false]);
  const gift: Award = { ...AWARDS[0], key: 'cup', opens: { kind: 'colours', key: 'gold-black', name: 'Gold on black' } };
  assert.deepEqual(opensOf([{ key: 'cup', day: '2027-01-10' }], [...AWARDS, gift]), [{ kind: 'colours', key: 'gold-black', name: 'Gold on black' }]); assert.deepEqual(opensOf([], [...AWARDS, gift]), []); assert.deepEqual(opensOf([{ key: 'fired', day: '2027-01-10' }]), []);
  // the page "Company" has the section as a part of its own, right after the career, the page starts the look, and a phone shows three across
  assert.match(src('game/board.ts'), /awards: \(box\) => box\.append\(awardsSection\(\)\)/); assert.deepEqual(PARTS.map((p) => p.key).slice(0, 2), ['career', 'awards']); assert.match(src('game/looktest.ts'), /\n  startAwards\(\);/); const css = src('pages/game/index.astro'); assert.match(css, /\.phone \.aw-list \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/); assert.match(css, /#aw-notes \{ position: fixed;[^}]*pointer-events: none;/);
  // no points and no money, and no line in a share text or on the weekly table
  for (const f of ['lib/game/career.ts', 'lib/game/league.ts', 'game/league.ts', 'lib/game/company.ts']) assert.doesNotMatch(src(f), /awards|achievement/i, f);
});

test('on a phone the notices never lie over the sentences of a report: they wait for a room of their own at its end, and come one at a time', async () => {
  const { waitsForReport, mostNotes, roomTall, NOTE_TALL } = await import('../src/lib/game/awards.ts');
  // they wait while the report is on a phone's page and its room is out of sight; with the room in sight, with the report shut, and on a wide screen they do not
  assert.equal(waitsForReport({ phone: true, report: true, room: false }), true); assert.equal(waitsForReport({ phone: true, report: true, room: true }), false, 'the report has been read to its end');
  assert.equal(waitsForReport({ phone: true, report: false, room: false }), false, 'the report is shut: what it earned is told now'); for (const room of [true, false]) for (const report of [true, false]) assert.equal(waitsForReport({ phone: false, report, room }), false, 'a wide screen has the foot of the rack for them');
  assert.equal(mostNotes({ phone: true, report: true }), 1, 'one at a time in the room'); assert.equal(mostNotes({ phone: true, report: false }), MOST_NOTES); assert.equal(mostNotes({ phone: false, report: true }), MOST_NOTES);
  assert.ok(roomTall() >= NOTE_TALL + 16 && roomTall(131.6) === 148, 'the room is as high as the notice that stands in it, and its gaps');
  // the place that the page had for them on a phone stays what it was: not on the medal, at the foot. The room is there, at the end of the report
  assert.deepEqual(noteSpot({ w: 390, h: 844, stage: { left: 0, top: 93, right: 390, bottom: 431 }, floor: { left: 0, top: -700, right: 390, bottom: -100 }, under: 83, phone: true, tall: 96 }), { left: 8, right: 8, top: null, bottom: 8 });
  const page = src('game/awards.ts'); assert.match(page, /return waitsForReport\(\{ phone: phone\(\), report: !!reportUp\(\), room: roomSeen\(\) \}\) \|\| noPlace\(/, 'while they wait there is no place for them: nothing comes up, and what is up goes and comes again');
  assert.match(page, /rack\.append\(room\)/, 'the room is the last thing of the report'); assert.match(page, /if \(!rack\) \{ room\?\.remove\(\); room = null; return null; \}/, 'and goes with it'); assert.match(page, /s\.top = px\(room\.getBoundingClientRect\(\)\.top \+ 8\)/, 'they stand in it');
});
