import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { AWARDS, opensOf } from '../src/lib/game/awards.ts';
import { codeOf, readShared } from '../src/lib/game/community.ts';
import { CONTRACT, SANDBOX, choose, idOf, readDesign, setField } from '../src/lib/game/contract.ts';
import { A_DAY, ASKS, DIAMETERS, FIELD, FIRMS, FLYOFF_KEY, G0, SHOW, flightTime, shownAt, stagingOf, KEPT_FINALS, PAIRS, PODIUM_OPENS, PRIZES, REPLAYS, SLENDER, STARTER, STRENGTHS, WINNER_OPENS, airDensity, asksOf, check, classOf, endOf, enterKey, entryNow, failsAt, fieldOf, firmsOf, fly, heightAt, metres, motorFor, nth, openedBy, orderOf, owed, prizesOf, ranked, readFlight, readListing, readStore, rewardOf, rivalRows, rivalsOf, sayClass, sayStanding, seenFinal, sentRows, settle, speedAt, stageOf, standingIn, standingOf, starterOf, storeText, weekAt, weekBefore, withEntry, type Flight, type Placed, type Push, type Rocket, type Row, type Store } from '../src/lib/game/flyoff.ts';
import { stream } from '../src/lib/game/make.ts';
import { usualCheck } from '../src/lib/game/usual.ts';
import { INKS, PANEL, PAPER, RIMS, SHAPES, contrast, layersOf, nearest, readMark, wonRim, type Layer, type Mark } from '../src/lib/game/mark.ts';
import { ARTS } from '../src/lib/game/signs.ts';

// The weekly fly-off (src/lib/game/flyoff.ts): the flight, the class of a week, what may be entered, the rivals, the order of a field, the turn of the week, the rewards, and what opens in the logo maker.
// No height of a real motor is written down here: the firings change a little with each version of the contracts. What is checked is how the numbers stand to each other.
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`);
const ROCKET: Rocket = { mass: 20, d: 0.2, cd: 0.45 }, steady = (F: number, secs: number, m0: number, m1 = m0): Push => ({ t: [0, secs], F: [F, F], m: [m0, m1] });
const WEEK = '2027-01-04', C = classOf(WEEK), flightOf = (top: number, fail = 0): Flight => ({ top, at: 30, out: 5, fast: 500, fail, dt: 15, h: [0, Math.round(top / 2), top] }), row = (id: string, top: number, at = 1, more: Partial<Row> = {}): Row => ({ id, name: `Company ${id}`, mark: readMark({ text: 'AB' }), flight: flightOf(top), at, ...more });

test('the flight without air is that of the textbook: a steady push, then free flight to the top', () => {
  // a rocket of constant mass, pushed steadily: a = F/m − g for the burn, then it coasts. h_b = a t²/2, v_b = a t, top = h_b + v_b²/2g, reached at t + v_b/g
  const m = 30, F = 1500, tb = 4, a = F / m - G0, hb = (a * tb ** 2) / 2, vb = a * tb, top = hb + vb ** 2 / (2 * G0), f = fly(steady(F, tb, m - ROCKET.mass), ROCKET, { air: false });
  near(f.top, top, 1, 'the top'); near(f.at, tb + vb / G0, 0.02, 'its moment'); near(f.fast, vb, 0.6, 'the greatest speed'); assert.equal(f.out, tb); assert.equal(f.fail, 0);
  // energy: the work of the push, F × the height at which it ends, is the weight × the height of the top
  near(F * hb, m * G0 * f.top, m * G0, 'the work of the push in J'); near(heightAt(f, tb), hb, 1.5, 'the height at the end of the burn');
  // a motor that gets lighter as its gas leaves: Tsiolkovsky's equation with gravity. v_b = v_e ln(m0/m1) − g t, h_b = v_e (t − (m1/ṁ) ln(m0/m1)) − g t²/2
  const m0 = 40, m1 = 25, flow = (m0 - m1) / tb, ve = F / flow, vb2 = ve * Math.log(m0 / m1) - G0 * tb, hb2 = ve * (tb - (m1 / flow) * Math.log(m0 / m1)) - (G0 * tb ** 2) / 2, g = fly(steady(F, tb, m0 - ROCKET.mass, m1 - ROCKET.mass), ROCKET, { air: false });
  near(g.fast, vb2, 0.6, 'the speed at the end of the burn'); near(g.top, hb2 + vb2 ** 2 / (2 * G0), 1, 'the top');
  // the moment the motor is spent need not fall on a step
  const odd = 3.337, h = fly(steady(F, odd, m - ROCKET.mass), ROCKET, { air: false }); near(h.top, (a * odd ** 2) / 2 + (a * odd) ** 2 / (2 * G0), 1, 'the top after 3.337 s');
});
test('limits: no push, too little push, more mass, more push, and the air', () => {
  assert.equal(fly({ t: [], F: [], m: [] }, ROCKET).top, 0); assert.equal(fly(steady(0, 5, 10), ROCKET).top, 0); const heavy = fly(steady(0.99 * 30 * G0, 5, 10), ROCKET); assert.equal(heavy.top, 0, 'a push below its weight leaves it on the pad'); assert.deepEqual(heavy.h, [0, 0]); assert.equal(heavy.fast, 0);
  const base = fly(steady(3000, 4, 12), ROCKET), top = (f: Flight) => f.top; assert.ok(top(base) > 1000);
  assert.ok(top(fly(steady(3000, 4, 14), ROCKET)) < top(base), 'a heavier motor is lower'); assert.ok(top(fly(steady(3000, 4, 12), { ...ROCKET, mass: 24 })) < top(base), 'a heavier rocket is lower');
  assert.ok(top(fly(steady(3300, 4, 12), ROCKET)) > top(base), 'a harder push is higher'); assert.ok(top(fly(steady(3000, 4.4, 12), ROCKET)) > top(base), 'a longer push is higher');
  const vacuum = fly(steady(3000, 4, 12), ROCKET, { air: false }); assert.ok(top(vacuum) > 1.2 * top(base), 'the air costs height'); assert.ok(top(fly(steady(3000, 4, 12), { ...ROCKET, d: 0.3 })) < top(base), 'a wider body is lower'); assert.ok(top(fly(steady(3000, 4, 12), { ...ROCKET, cd: 0.01 })) > 0.9 * top(vacuum) && top(fly(steady(3000, 4, 12), { ...ROCKET, cd: 0.01 })) < top(vacuum));
  // a slow start: the push grows from below the weight. The rocket waits on the pad, and does not sink into it
  const slow = fly({ t: [0, 2, 6], F: [0, 2 * 32 * G0, 2 * 32 * G0], m: [12, 12, 12] }, ROCKET); assert.ok(slow.top > 0); assert.equal(heightAt(slow, 0.9), 0); for (const v of slow.h) assert.ok(v >= 0);
  // the standard atmosphere: 1.225 kg/m³ at the ground, 0.364 at 11 km, 0.088 at 20 km, 0.0132 at 32 km, and thinner above
  near(airDensity(0), 1.225, 0.0005); near(airDensity(-50), 1.225, 0.0005); near(airDensity(5000), 0.7364, 0.001); near(airDensity(11000), 0.3639, 0.0005); near(airDensity(20000), 0.088, 0.0005); near(airDensity(32000), 0.01322, 0.0002); assert.ok(airDensity(60000) < airDensity(32000) && airDensity(60000) > 0);
  for (let h = 0; h < 80000; h += 500) assert.ok(airDensity(h + 500) < airDensity(h), `thinner at ${h + 500} m`);
});
test('a flight is kept short and read back as it was: heights that only rise, the top last, the same from the same numbers', () => {
  const push = steady(3000, 4, 12, 7), f = fly(push, ROCKET); assert.deepEqual(fly(push, ROCKET), f, 'the same flight every time'); assert.ok(f.h.length >= 10 && f.h.length <= 82, `${f.h.length} heights`); assert.equal(f.h[0], 0); assert.equal(f.h.at(-1), f.top); assert.ok(f.out < f.at);
  for (let i = 1; i < f.h.length; i++) assert.ok(f.h[i] >= f.h[i - 1], 'it only rises to its top'); for (const v of [f.top, ...f.h]) assert.ok(Number.isInteger(v));
  for (let i = 0; i < f.h.length - 1; i++) near(heightAt(f, i * f.dt), f.h[i], 0.01); assert.equal(heightAt(f, 0), 0); assert.equal(heightAt(f, -3), 0); near(heightAt(f, f.at), f.top, 0.01);
  let last = 0; for (let t = 0; t <= f.at; t += 0.05) { const h = heightAt(f, t); assert.ok(h >= last - 0.5, `it does not fall before its top: ${t.toFixed(2)} s`); assert.ok(h <= f.top + 0.5); last = h; } assert.ok(speedAt(f, f.out) > 0.8 * f.fast); assert.ok(speedAt(f, f.at + 2) < 0); assert.ok(heightAt(f, f.at + 3) < f.top, 'after the top it falls, for the picture');
  assert.deepEqual(readFlight(JSON.parse(JSON.stringify(f))), f); for (const bad of [null, 5, 'x', {}, { ...f, top: -1 }, { ...f, top: NaN }, { ...f, h: [] }, { ...f, h: [0] }, { ...f, h: [0, 'a'] }, { ...f, dt: 0 }, { ...f, at: 1e9 }, { ...f, h: Array(400).fill(1) }, { ...f, dt: 30 }]) assert.equal(readFlight(bad), null, JSON.stringify(bad)?.slice(0, 60));
  // a motor that fails in flight gives no more push from that moment, and gets less high
  const cut = fly(push, ROCKET, { failAt: 1.5 }); assert.equal(cut.fail, 1.5); assert.equal(cut.out, 1.5); assert.ok(cut.top < 0.5 * f.top); assert.equal(fly(push, ROCKET, { failAt: 9 }).fail, 0, 'after the burn nothing can fail');
});

test('the class of a week: the same for everybody, drawn from its Monday, and told in two sentences', () => {
  assert.deepEqual(classOf(WEEK), C); assert.throws(() => classOf('2027-01-05'), /no Monday/); assert.throws(() => classOf('soon'), /no Monday/); assert.equal(weekAt(Date.parse('2027-01-10T23:59:59Z')), WEEK); assert.equal(weekAt(Date.parse('2027-01-11T00:00:00Z')), '2027-01-11'); assert.equal(endOf(WEEK), Date.parse('2027-01-11T00:00:00Z')); assert.equal(weekBefore(WEEK), '2026-12-28');
  const seen = new Set<number>(); for (let i = 0, t = Date.parse('2026-12-28'); i < 60; i++, t += 7 * 864e5) {
    const c = classOf(new Date(t).toISOString().slice(0, 10)); seen.add(c.od); assert.ok(DIAMETERS.includes(c.od)); assert.ok(c.length >= SLENDER[0] * c.od - 25 && c.length <= SLENDER[1] * c.od + 25 && c.length % 50 === 0, `${c.length} mm for ${c.od} mm`); assert.ok(c.mass > 3 && c.mass < 400); assert.ok(c.rocket.mass > 0.4 * c.mass && c.rocket.mass < 0.8 * c.mass); assert.ok(c.rocket.d > c.od / 1000, 'the motor fits into the rocket'); assert.ok(c.least > 0);
    const o = orderOf(c), says = sayClass(c); assert.equal(o.od, c.od); assert.deepEqual(o.extra, [{ key: 'length', limit: c.length }]); assert.equal(o.burstFactor, ASKS.burstFactor); assert.equal(o.tCase, ASKS.tCase); assert.equal(o.level, 1); assert.equal(says.length, 2, 'two sentences'); for (const s of says) { assert.match(s, /^[A-Z].*\.$/); assert.equal(s.split('. ').length, 1); } assert.match(says[1], /^The motor should /); assert.ok(says[0].includes(`${c.rocket.mass}\u00a0kg`));
    // the class as numbered requirements, one “shall” each, with the numbers of the class
    const asks = asksOf(c), of = (key: string) => asks.find((d) => d.key === key)!.shall.replace(/\u00a0/g, ' '); assert.deepEqual(asks.map((d) => d.id), asks.map((_, k) => `R${k + 1}`)); for (const d of asks) { assert.equal((d.shall.match(/\bshall\b/g) ?? []).length, 1, d.shall); assert.doesNotMatch(d.shall, /\b(must|should|will|may)\b/); assert.match(d.shall, /^[A-Z].*\d.*\.$/); }
    assert.ok(of('od').includes(`${c.od} mm`)); assert.ok(of('length').includes(`${c.length.toLocaleString('en-GB')} mm`)); assert.ok(of('mass').includes(`${c.mass} kg`)); assert.ok(of('impulse').includes(`${c.least / 1e3} kN·s`)); assert.ok(of('burst').includes(`${ASKS.burstFactor}`)); assert.ok(of('heat').includes(`${ASKS.tCase} °C`));
  }
  assert.ok(seen.size >= 5, 'the weeks differ'); assert.doesNotMatch(src('lib/game/flyoff.ts') + src('game/flyoff.ts') + src('game/flyoffscene.ts') + src('../service/src/flyoff.ts'), /missile|warhead|weapon|(?<![.\w])targets?\b|payload|guid(ed|ance)/i, 'a plain test rocket, in every word'); // `e.target` of a key press is no word of the game
});

test('what may be entered: a motor of the class that passes every check of a contract, and nothing else', async () => {
  const rivals = rivalsOf(C), good = rivals[0].design, seen = check(C, good); assert.equal(seen.fits, true); assert.equal(seen.why, ''); assert.ok(seen.flight && seen.flight.top > 500); assert.ok(seen.lost >= 0 && seen.lost < 0.2);
  assert.deepEqual(seen.lines.map((l) => l.key), ['od', 'length', 'mass', 'impulse', 'burst', 'heat', 'nozzle', 'port'], 'the class first, then the lines of a contract'); assert.ok(seen.lines.every((l) => asksOf(C).some((d) => d.key === l.key)), 'every line has its requirement'); assert.ok(seen.lines.every((l) => l.pass && l.label && l.is && l.limit));
  assert.equal(idOf(motorFor(C, good)!), idOf(good)); assert.deepEqual(check(C, JSON.parse(JSON.stringify(good))).flight, seen.flight, 'the same motor always gives the same flight'); assert.deepEqual(check(C, readShared(codeOf(good))).flight, seen.flight, 'and so does its code');
  const not = (d: unknown, why: RegExp, key = '') => { const c = check(C, d); assert.equal(c.fits, false); assert.equal(c.flight, null); assert.match(c.why, why); if (key) assert.equal(c.lines.find((l) => !l.pass)?.key, key); };
  not(null, /not a motor/); not({ caseOd: 'wide' }, /not a motor/); not(setField(good, 'caseOd', C.od + 20, true), /class of this week is \d+ mm/, 'od'); not({ ...good, burn: { a: 9, n: 0.3 } }, /stays in the sandbox/); not({ ...good, make: { ...good.make!, proof: 1.37 } }, /no contract allows/);
  not(setField(good, 'grainLength', 1.6 * C.length, true), /Length of the motor|Mass when loaded/); not(setField(good, 'wall', 0.4, true), /Strength against bursting/, 'burst'); not(setField(setField(good, 'insulation', 0.3, true), 'endInsulation', 0.3, true), /Case temperature/, 'heat');
  const fat = { ...C, mass: 0.5 * C.mass }; assert.match(check(fat, good).why, /Mass when loaded/); const short = { ...C, length: 300 }; assert.match(check(short, good).why, /Length of the motor/);
  // its own batch numbers say what share of such motors is lost; the week draws for each motor, the same for everybody
  assert.equal(failsAt(C, good, 0), 0); const when = failsAt(C, good, 1); assert.ok(when >= 0.2 && when <= 0.8, 'somewhere in the burn'); assert.equal(failsAt(C, good, 1), when); let lost = 0; for (let i = 0; i < 600; i++) if (failsAt(C, { ...good, grainLength: 400 + i }, 0.3)) lost++; assert.ok(lost > 140 && lost < 220, `${lost} of 600 at three in ten`);
  const other = classOf('2027-01-11'); let differs = 0; for (let i = 0; i < 60; i++) if (!failsAt(C, { ...good, grainLength: 400 + i }, 0.5) !== !failsAt(other, { ...good, grainLength: 400 + i }, 0.5)) differs++; assert.ok(differs > 10, 'another week, another draw');
});

test('the rivals: seven invented firms with motors of three strengths, each of which could be entered', () => {
  const rivals = rivalsOf(C); assert.equal(rivals.length, STRENGTHS.length); assert.equal(STRENGTHS.length, FIELD - 1, 'room for the player'); assert.deepEqual(rivals.map((r) => r.strength), STRENGTHS); assert.deepEqual(rivals.map((r) => r.firm), firmsOf(C)); assert.equal(new Set(rivals.map((r) => r.firm.key)).size, 7);
  for (const r of rivals) { const c = check(C, r.design); assert.ok(c.fits, `${r.firm.name}: ${c.why}`); assert.deepEqual(c.flight, r.flight); assert.ok(r.flight.top > 300, r.firm.name); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(r.design)))!), idOf(r.design)); }
  const mean = (s: string) => { const all = rivals.filter((r) => r.strength === s && !r.flight.fail).map((r) => r.flight.top); return all.reduce((a, b) => a + b, 0) / all.length; }; assert.ok(mean('strong') > mean('fair') && mean('fair') > mean('modest'), 'a strong motor flies higher than a fair one, and that higher than a modest one');
  assert.ok(new Set(rivals.map((r) => idOf(r.design))).size >= 6, 'they do not all build the same motor'); assert.deepEqual(rivalsOf(C).map((r) => r.flight), rivals.map((r) => r.flight), 'the same week gives the same seven');
  // the firms: invented names, each with a logo of the logo maker's parts, and no two alike
  assert.equal(FIRMS.length, 10); assert.equal(new Set(FIRMS.map((f) => f.name)).size, 10); assert.equal(new Set(FIRMS.map((f) => JSON.stringify(f.mark))).size, 10); for (const f of FIRMS) { assert.deepEqual(readMark(f.mark), f.mark); assert.ok(layersOf(f.mark, PANEL).length > 0); assert.ok(f.mark.art ? Object.hasOwn(ARTS, f.mark.art) : f.mark.text.length === 2); assert.ok(!wonRim(f.mark.rim), 'no rival wears what only a winner opens'); assert.match(f.say, /^[A-Z][^.]*$/); }
  const rows = rivalRows(rivals); assert.ok(rows.every((r) => r.rival && r.id.startsWith('rival:') && r.at === 0));
});

test('the field: every company that entered, filled up to eight with rivals, in the order of their heights', () => {
  const rivals = STRENGTHS.map((s, i) => row(`rival:${i}`, 5000 + 100 * i, 0, { rival: true, say: s }));
  assert.equal(fieldOf([], rivals).length, 7); for (let n = 1; n <= 12; n++) { const mine = Array.from({ length: n }, (_, i) => row(`c${i}`, 4000 + i)), f = fieldOf(mine, rivals); assert.equal(f.length, Math.max(FIELD, n), `${n} companies`); assert.equal(f.filter((r) => r.rival).length, Math.max(0, FIELD - n)); assert.deepEqual(f.filter((r) => r.rival), rivals.slice(0, Math.max(0, FIELD - n)), 'the last rivals are left out first'); }
  assert.deepEqual([...new Set(STRENGTHS.slice(0, 3))].sort(), ['fair', 'modest', 'strong'], 'three rivals are still of three strengths'); assert.deepEqual(STRENGTHS.filter((s) => s === 'strong').length, 2);
  // the order: the greatest height first
  const places = (all: Row[]) => ranked(all).map((r) => `${r.place} ${r.id}`);
  assert.deepEqual(places([row('a', 5000), row('b', 7000), row('c', 6000)]), ['1 b', '2 c', '3 a']);
  // ties, to the metre: the same place, and the next one is left out. In the list the one that entered first stands first
  assert.deepEqual(places([row('a', 5000, 9), row('b', 7000, 5), row('c', 7000, 3), row('d', 5000, 2), row('e', 4000, 1)]), ['1 c', '1 b', '3 d', '3 a', '5 e']); assert.deepEqual(places([row('b', 7000, 5), row('a', 7000, 5)]), ['1 a', '1 b'], 'and with the same moment, by their tags');
  assert.deepEqual(places([row('a', 5000.4), row('b', 5000)]), ['1 a', '2 b'], 'a height is compared as it is kept, in whole metres or not');
  // a motor that failed in flight stands behind every motor that held, however high it got; among those that failed, the higher first
  const failed = (id: string, top: number): Row => ({ ...row(id, top), flight: flightOf(top, 2.1) }); assert.deepEqual(places([failed('x', 9000), row('a', 100), failed('y', 9500), row('b', 200), failed('z', 9000)]), ['1 b', '2 a', '3 y', '4 x', '4 z']);
  assert.deepEqual(places([failed('x', 3000), row('a', 3000)]), ['1 a', '2 x'], 'the same height is no tie when one of the two failed'); assert.deepEqual(ranked([]), []);
  // the cut scene has eight rockets: the first eight, and the player's own wherever it ended
  const many = ranked(Array.from({ length: 30 }, (_, i) => row(`c${String(i).padStart(2, '0')}`, 9000 - 10 * i, 1, i === 22 ? { own: true } : {}))), stage = stageOf(many); assert.equal(stage.length, 8); assert.deepEqual(stage.slice(0, 7), many.slice(0, 7)); assert.equal(stage[7].own, true); assert.equal(stage[7].place, 23);
  const high = ranked(Array.from({ length: 30 }, (_, i) => row(`c${String(i).padStart(2, '0')}`, 9000 - 10 * i, 1, i === 2 ? { own: true } : {}))); assert.deepEqual(stageOf(high), high.slice(0, 8)); assert.equal(stageOf(ranked([row('a', 1)])).length, 1); assert.equal(stageOf(many.map(({ own: _, ...r }) => r as Placed)).length, 8);
});

test('the motor on the bench: where it would stand in the field as it is, in a few words, and when “Enter” is the blue key', () => {
  const rivals = STRENGTHS.map((s, i) => row(`rival:${i}`, 5000 + 100 * i, 0, { rival: true, name: `Firm ${i}`, say: s })), at = (top: number, others: Row[] = [], fail = 0) => standingIn(flightOf(top, fail), others, rivals);
  assert.deepEqual(at(5250), { place: 5, of: 8, top: 5250, fail: 0, near: { name: 'Firm 3', by: 50, ahead: false } }); assert.equal(sayStanding(at(5250)), '5th of 8, 50 m behind Firm 3'); assert.equal(sayStanding(at(4000)), '8th of 8, 1,000 m behind Firm 0');
  assert.equal(sayStanding(at(7000)), '1st of 8, 1,400 m ahead of Firm 6', 'a leader hears who is behind it'); assert.equal(sayStanding(at(5300)), '4th of 8, level with Firm 3', 'a tie shares the place');
  // a motor that fails in the flight stands behind all that hold, and has nobody near it
  assert.deepEqual(at(9000, [], 2.1), { place: 8, of: 8, top: 9000, fail: 2.1, near: null }); assert.equal(sayStanding(at(9000, [], 2.1)), '8th of 8');
  // the companies that entered take the room of the last rivals; this browser's own entry is left out, because the bench motor would replace it
  const others = [row('c1', 6500, 5), row('c2', 5050, 6), row('here', 9999, 7, { own: true })], s = at(5250, others); assert.equal(s.of, 8); assert.equal(s.place, 4); assert.equal(s.near?.name, 'Firm 3', 'rivals 5 and 6 have gone, and the old entry does not count');
  assert.equal(at(5250, Array.from({ length: 11 }, (_, i) => row(`c${i}`, 6000 + i))).of, 12, 'more than eight companies: no rival is left');
  assert.equal(sayStanding(standingIn(flightOf(100), [], [])), '1st of 1'); const behindFailed = standingIn(flightOf(100), [{ ...row('x', 900), flight: flightOf(900, 2) }], []); assert.equal(behindFailed.place, 1); assert.equal(behindFailed.near, null, 'ahead of one that failed is no distance to name');
  // the key: blue when the motor may be entered, holds, and is higher than the entry
  assert.equal(enterKey({ fits: false, top: 9000, fail: 0, same: false, entry: null }), null); assert.deepEqual(enterKey({ fits: true, top: 5000, fail: 0, same: false, entry: null }), { text: 'Enter this motor', main: true, off: false });
  assert.deepEqual(enterKey({ fits: true, top: 5000, fail: 0, same: false, entry: 4000 }), { text: 'Enter it in place of yours', main: true, off: false }); assert.equal(enterKey({ fits: true, top: 4000, fail: 0, same: false, entry: 4000 })!.main, false, 'no higher than the entry: not the next step');
  assert.equal(enterKey({ fits: true, top: 3000, fail: 0, same: false, entry: 4000 })!.off, false, 'a lower one may still be entered'); assert.equal(enterKey({ fits: true, top: 9000, fail: 2.1, same: false, entry: null })!.main, false, 'one that would fail is not offered in blue');
  assert.deepEqual(enterKey({ fits: true, top: 5000, fail: 0, same: true, entry: 5000 }), { text: 'This motor is entered', main: false, off: true });
});

test('the starter of a week may be entered as it is, holds in the flight, is not last and not first, and the sandbox finds nothing wrong with its strength', () => {
  assert.ok(STARTER[0] > 0.42 && STARTER[0] < 0.5, 'between a modest rival and a fair one'); assert.deepEqual([...STARTER].sort((a, b) => b - a), STARTER);
  for (const week of ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-25']) {
    const c = classOf(week), d = starterOf(c)!, seen = check(c, d); assert.ok(seen.fits && seen.flight && !seen.flight.fail, `${week}: ${seen.why}`); assert.equal(d.caseOd, c.od);
    const s = standingIn(seen.flight!, [], rivalRows(rivalsOf(c))); assert.equal(s.of, 8); assert.ok(s.place >= 3 && s.place <= 7, `${week}: the starter would be ${s.place} of 8`);
    const u = usualCheck(d); assert.ok(u.checks.find((q) => q.key === 'burst')!.pass, `${week}: it holds on the hottest day of the usual limits too`); assert.deepEqual(starterOf(c), d, 'the same for everybody');
  }
});

test('the cut scene drops them off in the order of their places, at moments of the flights themselves, and runs through them in one direction', () => {
  const f = (top: number, at: number, out: number, fail = 0): { flight: Flight } => ({ flight: { top, at, out, fast: 500, fail, dt: at / 2, h: [0, Math.round(top / 2), top] } });
  // a usual field: each one tips away at the top of its own flight, the last place first
  const usual = [f(10000, 40, 6), f(9000, 38, 7), f(8000, 36, 5), f(7000, 33, 12), f(6000, 30, 4)], p = stagingOf(usual); assert.equal(p.end, 40); assert.deepEqual(p.cues.map((c) => c.how), ['wins', 'top', 'top', 'top', 'top']); assert.deepEqual(p.cues.map((c) => c.drop), [40, 38, 36, 33, 30]); assert.deepEqual(p.cues.map((c) => c.out), [6, 7, 5, 12, 4]);
  // a slow, long burn that would still climb after better ones have gone: it leaves a moment before the next better one, far below, so that the order of the places is told
  const slow = stagingOf([f(10000, 40, 6), f(9000, 38, 7), f(5000, 39.5, 30), f(4000, 25, 4)]); assert.deepEqual(slow.cues.map((c) => c.how), ['wins', 'top', 'behind', 'top']); for (let i = 2; i < 4; i++) assert.ok(slow.cues[i].drop < slow.cues[i - 1].drop, 'a worse place goes earlier'); assert.ok(slow.cues[2].drop <= 39.5 && slow.cues[2].out <= slow.cues[2].drop);
  // a motor that fails goes when it fails, whatever its place; and whoever is first stays to the end, even if every motor failed
  const failed = stagingOf([f(10000, 40, 6), f(3000, 20, 2.5, 2.5), f(9000, 38, 7)]); assert.deepEqual(failed.cues.map((c) => [c.how, c.drop]), [['wins', 40], ['fail', 2.5], ['top', 38]]); assert.equal(stagingOf([f(900, 12, 2, 2)]).cues[0].how, 'wins'); assert.deepEqual(stagingOf([]), { end: 0, split: 0, cues: [] });
  for (const plan of [p, slow, failed]) { // the clock of the picture: from lift-off to the top of the winner, never backwards, and back again
    assert.equal(flightTime(plan, 0), 0); assert.equal(flightTime(plan, -3), 0); assert.equal(flightTime(plan, SHOW.climb + SHOW.last), plan.end); assert.equal(flightTime(plan, 999), plan.end); assert.ok(plan.split > 0.4 * plan.end && plan.split <= 0.9 * plan.end);
    let last = 0; for (let s = 0; s <= SHOW.climb + SHOW.last; s += 0.05) { const t = flightTime(plan, s); assert.ok(t >= last - 1e-9, `at ${s.toFixed(2)} s`); last = t; near(shownAt(plan, t), s, 1e-6); }
    near(flightTime(plan, SHOW.liftoff[1]), Math.min(SHOW.liftoff[0], 0.5 * plan.split), 1e-9, 'the first seconds nearly as they are'); const drops = plan.cues.map((c) => shownAt(plan, c.drop)); assert.ok(Math.max(...drops) === SHOW.climb + SHOW.last);
  }
  assert.ok(SHOW.intro + SHOW.climb + SHOW.last + SHOW.hold >= 30 && SHOW.intro + SHOW.climb + SHOW.last + SHOW.hold <= 45, 'about 30 to 45 seconds');
});

test('the turn of the week: an entry flies "so far" until Sunday night, then its final is owed once, and the store keeps it', () => {
  const mon = Date.parse('2027-01-04T00:00:00Z'), wed = mon + 2.5 * 864e5, next = mon + 7 * 864e5, blank = readStore(null); assert.deepEqual(blank, { key: '', entry: null, finals: [] }); assert.equal(FLYOFF_KEY, 'refdb-motor-flyoff');
  const s1 = withEntry({ ...blank, key: 'ab'.repeat(16) }, 'abc-DEF_123', 8123.4, wed, true); assert.deepEqual(s1.entry, { week: WEEK, code: 'abc-DEF_123', at: wed, top: 8123, sent: true }); assert.deepEqual(entryNow(s1, wed), s1.entry); assert.deepEqual(entryNow(s1, next - 1), s1.entry); assert.equal(entryNow(s1, next), null, 'on Monday it flies so far no more');
  assert.equal(owed(s1, wed), null); assert.equal(owed(s1, next - 1), null); assert.equal(owed(s1, next), WEEK); assert.equal(owed(s1, next + 30 * 864e5), WEEK, 'whenever the player comes back'); assert.equal(owed(blank, next), null);
  const s2 = withEntry(s1, 'other', 9000, wed + 5); assert.equal(s2.entry?.code, 'other'); assert.equal(s2.entry?.sent, undefined, 'a new motor takes the place of the one before'); assert.deepEqual(readStore(storeText(s1)), s1);
  for (const bad of ['', 'x', '[]', '{"entry":5}', '{"entry":{"week":"2027-01-05","code":"a","at":1}}', '{"entry":{"week":"2027-01-04","code":"a b","at":1}}', '{"finals":[{"week":"2027-01-04"}],"key":"zz"}', '{"finals":"all"}']) assert.deepEqual(readStore(bad), blank, bad);
});

test('rewards are for the final of a week alone: money, a patch, and what opens in the logo maker', () => {
  assert.deepEqual(PRIZES, [250000, 100000, 50000]); assert.deepEqual([1, 2, 3, 4, 8, 0, -1].map((p) => rewardOf(p).prize), [250000, 100000, 50000, 0, 0, 0, 0]); assert.deepEqual(rewardOf(1).opens, [...PODIUM_OPENS, ...WINNER_OPENS]); assert.deepEqual(rewardOf(2).opens, PODIUM_OPENS); assert.deepEqual(rewardOf(3).opens, PODIUM_OPENS); assert.deepEqual(rewardOf(4).opens, []);
  assert.deepEqual(rewardOf(1).opens.map((o) => `${o.kind} ${o.key}`), ['colours white-gold', 'colours black-gold', 'colours champion-red', 'rim laurel', 'rim stars', 'rim ribbon'], 'three pairs of colours and three things to go round a logo');
  const mon = Date.parse('2027-01-04T00:00:00Z'), end = mon + 7 * 864e5, blank = readStore(null), entered = withEntry(blank, 'code', 7000, mon + 864e5), field = (top: number) => ranked([row('me', top, 5, { own: true }), ...STRENGTHS.map((_, i) => row(`rival:${i}`, 5000 + 100 * i, 0, { rival: true }))]);
  // a run "so far" is never settled, however it stands: the store is the same one, to the last minute of the week
  for (const now of [mon, mon + 3 * 864e5, end - 1]) { const s = settle(entered, WEEK, field(9999), now); assert.equal(s, entered, new Date(now).toISOString()); assert.equal(prizesOf(s), 0); assert.deepEqual(standingOf(s), { finals: 0, best: 0 }); assert.deepEqual(openedBy(s), []); }
  assert.equal(settle(entered, WEEK, ranked([row('a', 1), row('b', 2)]), end), entered, 'no final without the player’s own rocket in it'); assert.equal(settle(entered, '2027-01-05', field(9999), end + 9e9), entered);
  // the final: first place
  const won = settle(entered, WEEK, field(9999), end); assert.equal(won.entry, null, 'the entry is settled'); assert.equal(won.finals.length, 1); const f = won.finals[0]; assert.deepEqual({ week: f.week, place: f.place, of: f.of, top: f.top, prize: f.prize }, { week: WEEK, place: 1, of: 8, top: 9999, prize: 250000 }); assert.equal(f.rows.length, 8); assert.equal(f.rows[0].own, true); assert.equal(f.seen, undefined);
  assert.equal(prizesOf(won), 250000); assert.deepEqual(standingOf(won), { finals: 1, best: 1 }); assert.deepEqual(openedBy(won), rewardOf(1).opens); assert.equal(owed(won, end + 5), null, 'it is owed no more'); assert.equal(settle(won, WEEK, field(1), end + 9), won, 'a week is settled once'); assert.equal(seenFinal(won, WEEK).finals[0].seen, true);
  // second, third, and further down
  assert.equal(prizesOf(settle(entered, WEEK, field(5550), end)), 100000); assert.equal(prizesOf(settle(entered, WEEK, field(5450), end)), 50000); const fifth = settle(entered, WEEK, field(5250), end); assert.equal(fifth.finals[0].place, 5); assert.equal(prizesOf(fifth), 0); assert.deepEqual(openedBy(fifth), []); assert.deepEqual(standingOf(fifth), { finals: 1, best: 5 });
  assert.deepEqual(openedBy(settle(entered, WEEK, field(5550), end)), PODIUM_OPENS); const tie = settle(entered, WEEK, ranked([row('me', 5600, 5, { own: true }), ...STRENGTHS.map((_, i) => row(`rival:${i}`, 5000 + 100 * i, 0, { rival: true }))]), end); assert.equal(tie.finals[0].place, 1, 'whoever shares the first place has won it'); assert.equal(prizesOf(tie), 250000);
  // the store: read back as it was; a prize that does not go with its place is not believed; the rockets of the last finals are kept for a replay, older finals keep their place
  assert.deepEqual(readStore(storeText(won)), won); const forged = JSON.parse(storeText(fifth)); forged.finals[0].prize = 250000; assert.equal(prizesOf(readStore(JSON.stringify(forged))), 0);
  let long: Store = blank; for (let i = 0; i < 30; i++) { const week = new Date(mon + 7 * i * 864e5).toISOString().slice(0, 10), at = mon + 7 * i * 864e5; long = settle(withEntry(long, 'code', 1, at + 5), week, field(i % 2 ? 5550 : 5250), at + 7 * 864e5); }
  assert.equal(long.finals.length, KEPT_FINALS); assert.ok(long.finals[0].week > long.finals[1].week, 'the last one first'); const back = readStore(storeText(long)); assert.equal(back.finals.filter((q) => q.rows.length).length, REPLAYS); assert.deepEqual(back.finals.map((q) => q.place), long.finals.map((q) => q.place)); assert.equal(prizesOf(back), prizesOf(long)); assert.deepEqual(standingOf(back), { finals: KEPT_FINALS, best: 2 });
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '103rd', '111th']); assert.equal(metres(12340.4), '12,340 m');
  // the money of a final goes to the accounts of the company, and to the cash that buys machines
  assert.match(src('game/company.ts'), /prizes\(\)/); assert.match(src('game/shopfloor.ts'), /prizes\(\)/);
});

test('what the service says is read without being believed, and the browser’s own row is marked', () => {
  const sent = (tag: string, top: number) => ({ tag, name: `Company ${tag}`, mark: { text: 'ab', shape: 'disc', hue: 4, rim: 'laurel', evil: '<script>' }, flight: flightOf(top), at: 7, code: 'never read' });
  const l = readListing({ week: WEEK, ends: 5, count: 9, final: false, rows: [sent('0123456789ab', 7000), { ...sent('0123456789ac', 6000), flight: { top: 'high' } }, { ...sent('0123456789ad', 6500), name: '\u200b' }, { ...sent('XYZ', 6400) }, sent('0123456789ae', 5000)], mine: sent('0123456789ff', 100) })!;
  assert.equal(l.rows.length, 2, 'a row with something wrong in it is left out whole'); assert.equal(l.count, 9); assert.equal(l.ends, endOf(WEEK), 'the end of a week is worked out here'); assert.equal(l.final, false); assert.deepEqual(l.rows[0].mark, { text: 'AB', shape: 'disc', hue: 4, rim: 'laurel' }); assert.equal('code' in l.rows[0], false);
  const rows = sentRows(l, '0123456789ff'); assert.equal(rows.length, 3); assert.deepEqual(rows.map((r) => !!r.own), [false, false, true]); assert.equal(sentRows(l, '0123456789ab')[0].own, true); assert.equal(sentRows(l, '').some((r) => r.own), false);
  for (const bad of [null, {}, { week: '2027-01-05', rows: [] }, { week: WEEK }, { week: WEEK, rows: 'none' }]) assert.equal(readListing(bad), null); assert.equal(readListing({ week: WEEK, rows: [], final: true })!.final, true); assert.ok(A_DAY.browser >= 5 && A_DAY.line > A_DAY.browser && A_DAY.all > A_DAY.line);
});

// ---- the logo maker ----
const fnv = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v.toString(16).padStart(8, '0'); };
test('what a fly-off opens: locked until it is won, drawn by a page that knows it, and left out by one that does not', () => {
  const WON = ['laurel', 'stars', 'ribbon'] as const; assert.deepEqual((Object.keys(RIMS) as (keyof typeof RIMS)[]).filter(wonRim), [...WON]); assert.deepEqual(Object.keys(RIMS).slice(0, 4), ['line', 'heavy', 'stitch', 'studs'], 'the four that everybody has'); assert.equal(wonRim(undefined), false); assert.equal(wonRim('stitch'), false);
  // locked: nobody holds them at first; the first three of a final hold one pair, and the winner all six
  const day = '2027-01-11', has = (keys: string[]) => opensOf(keys.map((key) => ({ key, day }))).filter((o) => o.kind === 'colours' || o.kind === 'rim').map((o) => o.key); /* for the logo maker; the paint of the rocket is in game-rocketpaint.test.ts */ assert.deepEqual(has([]), []); assert.deepEqual(has(['flown', 'fired', 'gold']), []); assert.deepEqual(has(['podium']), ['white-gold']); assert.deepEqual(has(['champion', 'podium']).sort(), ['black-gold', 'champion-red', 'laurel', 'ribbon', 'stars', 'white-gold']);
  for (const o of [...PODIUM_OPENS, ...WINNER_OPENS]) { assert.ok(o.kind === 'colours' ? Object.hasOwn(PAIRS, o.key) : wonRim(o.key as keyof typeof RIMS), o.key); assert.equal(AWARDS.filter((a) => a.opens && [a.opens].flat().some((q) => q.key === o.key)).length, 1, `${o.key} is opened by one achievement`); }
  // the maker shows them with a lock and a sentence on how to earn them, and takes none that is locked
  const maker = src('game/maker.ts'); assert.match(maker, /opensOf\(/); assert.match(maker, /mk-locked/); assert.match(maker, /openedBy\(/);
  // a pair is two colours of the player's own, as every page and the service have always drawn them
  for (const [key, p] of Object.entries(PAIRS)) { const m = readMark({ text: 'AB', shape: 'disc', fill: 'solid', hue: nearest(p.one), hex: p.one, two: nearest(p.two), hex2: p.two }); /* as the maker sets it: with the nearest colours of the list beside them */ assert.equal(m.hex, p.one, key); assert.equal(m.hex2, p.two, key); assert.ok(contrast(p.one, p.two) >= 2.2, `${key}: the two can be told apart, ${contrast(p.one, p.two).toFixed(1)}`); assert.ok(INKS.some((i) => i.hue === m.hue) && INKS.some((i) => i.hue === m.two)); assert.deepEqual(readMark(JSON.parse(JSON.stringify(m))), m); }
  // every frame, finish and ground: something is drawn, inside the box, and the logo without it stands inside
  const flat = (all: Layer[]): Layer[] => all.flatMap((l) => [l, ...flat(l.all ?? [])]); let n = 0;
  for (const rim of WON) for (const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) for (const ground of [PAPER, PANEL]) for (const fill of ['line', 'solid', 'halves'] as const) {
    const m = readMark({ text: 'ST', shape, hue: 228, two: 50, fill, rim, ...(n++ % 2 ? { art: 'rocket' } : {}) }), all = layersOf(m, ground), plain = layersOf({ ...m, rim: undefined }, ground); assert.equal(m.rim, rim); assert.ok(all.length >= 2);
    const inner = all.find((l) => l.all)!; assert.ok(inner, 'the logo itself is inside'); const parts = (q: Layer[]) => flat(q).filter((l) => l.d !== undefined || l.text !== undefined).length; assert.ok(Math.abs(parts(inner.all!) - parts(plain)) <= 1 && parts(inner.all!) >= 1, `${rim} ${shape}: the same logo, smaller`); /* on the middle of a ribbon a frame may get an edge that it has not on paper, or lose one */ const [k, , , , x, y] = inner.m!; assert.ok(k >= 0.45 && k < 0.75 && x >= 0 && y >= 0 && x + 36 * k <= 36 && y + 36 * k <= 36, `${rim}: the frame stays in the box`);
    for (const l of all.filter((q) => !q.all)) { assert.ok(l.d && !/NaN|undefined/.test(l.d), rim); const nums = l.d!.replace(/A[^A-Za-z]*/g, (a) => `L${a.trim().split(/[ ,]+/).slice(-2).join(' ')}`).match(/-?\d*\.?\d+/g)!.map(Number); assert.ok(Math.min(...nums) >= -0.5 && Math.max(...nums) <= 36.5, `${rim}: drawn inside the box of 36`); assert.ok(l.fill || l.line); for (const c of [l.fill, l.line]) if (c) assert.match(c, /^#[0-9a-f]{6}$/); }
    const seen = all.filter((q) => !q.all).some((l) => contrast((l.fill ?? l.line)!, ground) >= 2.2); assert.ok(seen, `${rim} on ${ground}: it can be seen`);
  }
  // an older page and an older service do not know them: their readMark leaves the rim out, and what is left is the same logo without it
  const m = readMark({ text: 'ST', shape: 'shield', hue: 4, two: 363, fill: 'solid', face: 'slab', rim: 'laurel' }), old = readMark({ ...m, rim: 'no-such-rim' }); assert.equal(old.rim, undefined); assert.deepEqual(old, readMark({ ...m, rim: undefined })); assert.ok(layersOf(old, PAPER).length > 0); assert.ok(JSON.stringify(m).length < 460);
});
test('old logos are unchanged: every logo without one of the new things draws exactly as before', () => {
  // 600 logos from before the fly-off, by the dice of the lockup tests: their layers on paper and on a panel, as one fingerprint. It was taken with mark.ts as it was before this change
  const r = stream(20261230, 5), one = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)], maybe = <T,>(p: number, v: () => T) => (r() < p ? v() : undefined), arts = Object.keys(ARTS) as (keyof typeof ARTS)[]; let all = '';
  for (let i = 0; i < 600; i++) { const m: Mark = readMark({ text: one(['ST', 'A', 'WM', 'Q7']), shape: one(Object.keys(SHAPES)), hue: one(INKS).hue, art: maybe(0.6, () => one(arts)), fill: maybe(0.8, () => one(['solid', 'ring', 'edge', 'halves', 'slant', 'base', 'quarters', 'sash', 'chevron', 'stripes'])), two: maybe(0.7, () => one(INKS).hue), face: maybe(0.5, () => one(['plain', 'stencil', 'italic', 'heavy', 'slab'])), rim: maybe(0.5, () => one(['line', 'heavy', 'stitch', 'studs'])), duo: maybe(0.3, () => one(['lock', 'join', 'stack', 'step', 'cut'])), thick: maybe(0.3, () => one(['fine', 'bold'])), hex: maybe(0.2, () => '#3a6f52'), art2: maybe(0.2, () => one(arts)), size: maybe(0.2, () => 120), turn: maybe(0.2, () => 30) }); all += JSON.stringify([layersOf(m, PAPER), layersOf(m, PANEL)]); }
  assert.equal(fnv(all), '8d5fd142');
});

test('whoever sends a motor reads first what is sent and who sees it: the table, the fly-off and the community', () => {
  assert.match(src('game/flyoff.ts'), /on && checked\?\.fits && !same \? \[h\('p', \{ className: 'hint' \}, 'If you enter, this motor and the name and the logo of your company are sent to the server of the fly-off, with the body and the paint of your rocket\. .* the paint and the flight, and the body only after the race\./);
  assert.match(src('game/league.ts'), /If you join, the name and the logo of your company and the motors that you deliver for these contracts are sent/);
  const said = src('game/community.ts'); assert.match(said, /'What is sent: '/); assert.match(said, /A random key of this browser goes with them/); // shareBody() sends the key
});
