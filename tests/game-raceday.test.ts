import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fieldOf, flightTime, heightAt, mayHave, planOf, prizesOf, ranked, readFlight, readListing, readStore, rewardOf, sending, sentRows, settle, stageOf, stagingOf, storeText, taken, unsent, weekAt, withEntry, withPlan, endOf, SHOW, type Flight, type Row } from '../src/lib/game/flyoff.ts';
import { stream } from '../src/lib/game/make.ts';
import { readMark } from '../src/lib/game/mark.ts';
import { HAPPENINGS, MOST, ODDS, PLANS, PLAN_KEYS, RACE_FROM, RACE_SAYS, bent, forecastOf, hasRace, isSeed, newSeed, planFrom, raceField, raceOf, readPlan, weatherOf, type PlanKey, type Weather } from '../src/lib/game/raceday.ts';

// Race day (src/lib/game/raceday.ts): the same seed is the same race, the luck is small and never cruel, the better motor wins most often but not always, and no plan is the best one every week and for everybody.
const WEEK = '2027-01-04', NOW = Date.parse('2027-01-06T12:00Z'), END = endOf(WEEK), DAY = 864e5, MARK = readMark({ text: 'AB' });
/** A plain flight to a height: fast at first, and slower up to the top. */
const fl = (top: number, at = 40, fail = 0): Flight => ({ top, at, out: 6, fast: Math.round((2.2 * top) / at), fail, dt: 1, h: Array.from({ length: Math.ceil(at) + 1 }, (_, i) => Math.round(top * (1 - (1 - Math.min(1, i / at)) ** 2))) });
const row = (id: string, top: number, more: Partial<Row> = {}): Row => ({ id, name: `Firm ${id}`, mark: MARK, flight: fl(top), at: 0, ...more });
const FIELD = [6165, 5659, 5404, 5300, 5119, 4700, 4358, 6300].map((top, i) => ({ id: `m${i}`, flight: fl(top, 34 + 2 * i), plan: PLAN_KEYS[i % 4], at: i })), seeds = (n: number) => Array.from({ length: n }, (_, i) => `seed ${i}`);
const WEEKS = Array.from({ length: 300 }, (_, i) => new Date(Date.parse(WEEK) + 7 * i * DAY).toISOString().slice(0, 10)), weekWith = (w: Weather, share: number) => WEEKS.find((q) => forecastOf(q).share[w] >= share)!;
const sum = (xs: readonly { gain: number }[]) => xs.reduce((s, q) => s + q.gain, 0);

test('the forecast: three shares that make 1, the same for everybody, another one in other weeks, and the weather keeps to it', () => {
  const kinds = new Set<string>(); for (const w of WEEKS) { const { share } = forecastOf(w); assert.ok(Math.abs(share.calm + share.breezy + share.gusty - 1) < 1e-9 && Object.values(share).every((v) => v >= 0.1)); assert.deepEqual(forecastOf(w), forecastOf(w)); kinds.add(JSON.stringify(share)); } assert.ok(kinds.size >= 5, `${kinds.size} forecasts`);
  for (const w of [weekWith('calm', 0.7), weekWith('gusty', 0.7)]) { const n = { calm: 0, breezy: 0, gusty: 0 }; for (const s of seeds(4000)) n[weatherOf(w, s)]++; const { share } = forecastOf(w); for (const k of ['calm', 'breezy', 'gusty'] as const) assert.ok(Math.abs(n[k] / 4000 - share[k]) < 0.03, `${k}: ${n[k] / 4000} for ${share[k]}`); }
});
test('the same seed gives the same race, in whatever order the field is given, and nobody’s luck depends on the others', () => {
  for (const s of seeds(40)) {
    const a = raceOf(WEEK, FIELD, s), b = raceOf(WEEK, [...FIELD].reverse(), s); assert.deepEqual(a, b); assert.deepEqual(a.rows.map((r) => r.flight.top), [...a.rows.map((r) => r.flight.top)].sort((x, y) => y - x)); assert.equal(a.weather, weatherOf(WEEK, s));
    const few = raceOf(WEEK, FIELD.filter((r) => r.id !== 'm2' && r.id !== 'm5'), s); for (const r of few.rows) { const { paperPlace: _, ...q } = r, { paperPlace: __, ...all } = a.rows.find((p) => p.id === r.id)!; assert.deepEqual(q, all); } // the best motor on paper is still there, so those that follow it do as before
    const alone = raceOf(WEEK, FIELD.filter((r) => r.id === 'm3' || r.id === 'm1'), s); for (const r of alone.rows) if (r.plan !== 'follow') assert.deepEqual(r.flight, a.rows.find((p) => p.id === r.id)!.flight);
  }
  const runs = new Set(seeds(60).map((s) => raceOf(WEEK, FIELD, s).rows.map((r) => r.id).join())); assert.ok(runs.size > 40, 'other luck, another order'); assert.equal(new Set(seeds(60).map((s) => raceOf(WEEK, FIELD, s).rows.map((r) => r.flight.top).join())).size, 60); assert.deepEqual(raceOf(WEEK, [], 'x').rows, []); assert.equal(raceOf(WEEK, FIELD.slice(0, 1), 'x').rows[0].paperPlace, 1);
  assert.ok(isSeed(newSeed())); assert.notEqual(newSeed(), newSeed()); for (const bad of ['', 'x', 5, null, 'A'.repeat(32)]) assert.equal(isSeed(bad), false);
});
test('a flight of the day is a flight like any other: it only rises, its top is the last, and it is the one on paper up to the first happening', () => {
  for (const s of seeds(150)) { const q = raceOf(WEEK, FIELD, s); for (const r of q.rows) {
    const f = r.flight, p = FIELD.find((m) => m.id === r.id)!.flight; assert.deepEqual(readFlight(f), f); assert.equal(f.h.length, p.h.length); assert.equal(f.at, p.at); assert.equal(f.h[0], 0); assert.equal(f.h.at(-1), f.top); for (let i = 1; i < f.h.length; i++) assert.ok(f.h[i] >= f.h[i - 1], `${s} ${r.id}`);
    assert.ok(Math.abs(f.top - p.top * (1 + sum(r.happened))) <= 1, 'the top is what the happenings say'); assert.equal(r.paper, p.top); const first = r.happened[0]?.t ?? 99; for (let i = 0; i * f.dt <= first - 1 && i < f.h.length - 1; i++) assert.ok(Math.abs(f.h[i] - p.h[i]) <= 2, 'nothing changes before its moment'); let was = 0; for (let t = 0; t <= f.at; t += 0.5) { const y = heightAt(f, t); assert.ok(y >= was - 1); was = y; }
  }
  const rows = ranked(q.rows.map((r) => ({ id: r.id, name: 'x', mark: MARK, flight: r.flight, at: 0 }))), plan = stagingOf(rows); assert.equal(plan.end, rows[0].flight.at); assert.ok(plan.cues.slice(1).every((c) => c.drop < plan.end)); assert.ok(flightTime(plan, SHOW.climb) <= plan.end); }
  const f = fl(5000); assert.equal(bent(f, []), f, 'no happening, no change');
});
test('the luck is small and never cruel: two or three things for each rocket, none of much more than 10%, all together 25% at most, and no motor fails by it', () => {
  assert.ok(MOST.one <= 0.11 && MOST.all <= 0.25); let most = 0, two = 0, n = 0; const seen = new Set<string>();
  for (const s of seeds(600)) for (const r of raceOf(WEEKS[s.length + Number(s.slice(5)) % 200], FIELD, s).rows) { n++; if (r.happened.length === 2) two++; assert.ok(r.happened.length >= 2 && r.happened.length <= 3, `${r.plan}: ${r.happened.length}`); assert.equal(new Set(r.happened.map((q) => q.key)).size, r.happened.length); for (const [i, q] of r.happened.entries()) { seen.add(q.key); assert.ok(Math.abs(q.gain) <= MOST.one + 1e-9 && q.gain !== 0); assert.equal(q.gain > 0, HAPPENINGS[q.key].good, q.key); assert.ok(q.t >= (r.happened[i - 1]?.t ?? 0) && q.t < 0.7 * r.flight.at, 'early enough to be seen'); } const all = Math.abs(sum(r.happened)); assert.ok(all <= MOST.all + 1e-9); most = Math.max(most, all); assert.equal(r.flight.fail, 0); }
  assert.ok(most > 0.2); assert.ok(two > 0 && two < n); assert.deepEqual([...seen].sort(), Object.keys(HAPPENINGS).sort(), 'everything that can happen does');
  // a motor that fails on paper fails at the same moment on the day, stands behind all that hold, and leads nobody
  const bad = { id: 'f', flight: fl(9000, 40, 3), plan: 'bold' as PlanKey, at: 0 }, q = raceOf(WEEK, [...FIELD, bad], 's'), own = q.rows.at(-1)!; assert.equal(own.id, 'f'); assert.deepEqual(own.flight, bad.flight); assert.deepEqual(own.happened, []); assert.equal(own.paperPlace, 9); for (const r of raceOf(WEEK, FIELD, 's').rows) assert.deepEqual(q.rows.find((p) => p.id === r.id), r);
});
test('the plans: half, double, before the wind, and after the leader; the same luck for the same rocket whatever its plan', () => {
  const calm = weekWith('calm', 0.7), gusty = weekWith('gusty', 0.7), me = (week: string, plan: PlanKey, s: string, top = 5600) => raceOf(week, [{ id: 'best', flight: fl(6400), plan: 'safe', at: 0 }, { id: 'me', flight: fl(top), plan, at: 0 }], s).rows.find((r) => r.id === 'me')!, wind = ['gust', 'turn'];
  for (const s of seeds(300)) for (const week of [calm, gusty]) {
    const safe = me(week, 'safe', s), bold = me(week, 'bold', s), early = me(week, 'early', s), follow = me(week, 'follow', s), w = weatherOf(week, s); assert.deepEqual(safe.happened.map((q) => q.key), bold.happened.map((q) => q.key)); if (Math.abs(sum(bold.happened)) < MOST.all - 0.01) safe.happened.forEach((q, i) => assert.ok(Math.abs(4 * q.gain - bold.happened[i].gain) < 0.0036, `${q.gain} and ${bold.happened[i].gain}`));
    assert.ok(!early.happened.some((q) => wind.includes(q.key))); assert.equal(early.happened.find((q) => q.key === 'before' || q.key === 'cold')?.gain, ODDS.early[w]); if (w === 'gusty') assert.ok(safe.happened.some((q) => wind.includes(q.key)), 'on a gusty day the wind comes to everybody else');
    assert.ok(Math.abs(follow.happened.find((q) => q.key === 'track')!.gain - ODDS.follow.share * (1 - 5600 / 6400)) <= 0.00051); assert.equal(me(week, 'follow', s, 6500).happened.some((q) => q.key === 'track'), false, 'the best motor has nobody to follow');
  }
  assert.ok(ODDS.early.calm < 0 && ODDS.early.gusty > 0); assert.equal(me(calm, 'follow', 'x', 3000).happened.find((q) => q.key === 'track')!.gain, ODDS.follow.most, 'and it is never more than this'); assert.equal(readPlan('bold'), 'bold'); for (const v of ['Bold', '', null, 3, {}, 'constructor']) assert.equal(readPlan(v), undefined);
});

// ---- the odds ----
/** The heights on paper of the seven rivals in eight real weeks, m: what the field looks like that a player meets. */
const REAL = [[6165, 5119, 5659, 5404, 4358, 5663, 5600], [13371, 8561, 10915, 11219, 9466, 12849, 10803], [7857, 6371, 7388, 7388, 6157, 7981, 6964], [11639, 7861, 9484, 10262, 8197, 11291, 9822], [5437, 4148, 4731, 5243, 4535, 5191, 4856], [13421, 8251, 10384, 11555, 9470, 13015, 10692], [8487, 5851, 7220, 7797, 6158, 8076, 7241], [9985, 7429, 8752, 8316, 6846, 10125, 8119]];
type Made = { id: string; top: number }[];
/** Many races: how often "me" wins, is among the first three, and its mean place; and how often the best on paper does. Without a plan of its own "me" draws one, like everybody else. */
function odds(make: (i: number) => Made, n: number, plan?: PlanKey, week?: string) {
  let wins = 0, three = 0, place = 0, lead = 0, lead3 = 0; for (let i = 0; i < n; i++) { const seed = `odds ${i}`, q = raceOf(week ?? WEEKS[i % WEEKS.length], make(i).map((r, j) => ({ id: r.id, flight: { top: r.top, at: 40, out: 6, fast: 300, fail: 0, dt: 10, h: [0, 0.4375, 0.75, 0.9375, 1].map((v) => Math.round(v * r.top)) }, at: j, plan: r.id === 'me' && plan ? plan : planFrom(seed, r.id) })), seed), at = q.rows.findIndex((r) => r.id === 'me'), best = q.rows.findIndex((r) => r.paperPlace === 1); wins += +(at === 0); three += +(at < 3); place += at + 1; lead += +(best === 0); lead3 += +(best < 3); }
  return { wins: wins / n, three: three / n, place: place / n, lead: lead / n, lead3: lead3 / n };
}
const among = (k: number) => (i: number): Made => { const f = REAL[i % REAL.length]; return [...f.map((top, j) => ({ id: `r${j}`, top })), { id: 'me', top: Math.round(k * Math.max(...f)) }]; };
const within = (v: number, from: number, to: number, what: string) => assert.ok(v >= from && v <= to, `${what}: ${(100 * v).toFixed(1)}%, and it should be ${100 * from} to ${100 * to}%`);
test('the odds: the best motor on paper wins about every second race, a good one now and then, and a weak one hardly ever', () => {
  const N = 4000, good = odds(among(1.05), N), less = odds(among(0.9), N), weak = odds(among(0.75), N); within(good.wins, 0.45, 0.56, 'a motor 5% above the rivals wins'); within(good.three, 0.8, 0.93, 'and is in the first three'); within(less.lead, 0.4, 0.52, 'the best rival wins'); within(less.lead3, 0.78, 0.9, 'and is in the first three');
  within(less.wins, 0.06, 0.13, 'a motor 10% below the best wins with any plan'); within(weak.wins, 0, 0.01, 'one 25% below'); for (const p of PLAN_KEYS) within(odds(among(0.75), 1500, p).wins, 0, 0.06, `and with "${PLANS[p].name}"`); within(odds(among(0.9), 2500, 'bold').wins, 0.1, 0.18, 'a motor 10% below that goes for it');
  const r = stream(5, 5), twenty = Array.from({ length: 60 }, () => Array.from({ length: 20 }, (_, j) => ({ id: j ? `p${j}` : 'me', top: Math.round(9000 * (j ? 0.97 - 0.4 * r() ** 1.3 : 1)) }))), many = odds((i) => twenty[i % 60], 2500); within(many.wins, 0.28, 0.45, 'the best of twenty players wins'); within(many.three, 0.6, 0.8, 'and is in the first three');
});
test('no plan is the best one for everybody: it depends on the forecast and on where the motor stands', () => {
  const calm = weekWith('calm', 0.7), gusty = weekWith('gusty', 0.7), N = 2500, best = (k: number, week: string, by: 'wins' | 'place') => { const all = PLAN_KEYS.map((p) => ({ p, o: odds(among(k), N, p, week) })); return all.reduce((a, b) => ((by === 'wins' ? b.o.wins > a.o.wins : b.o.place < a.o.place) ? b : a)).p; };
  assert.equal(best(1.05, calm, 'place'), 'safe', 'the leader on a calm day has only to lose'); assert.equal(best(1.05, gusty, 'place'), 'early'); assert.equal(best(0.9, calm, 'wins'), 'bold', 'the underdog who wants to win'); assert.equal(best(0.9, calm, 'place'), 'follow'); assert.equal(best(0.9, gusty, 'place'), 'early'); assert.equal(best(0.75, calm, 'place'), 'follow');
  const equal = (_: number): Made => Array.from({ length: 8 }, (_, j) => ({ id: j ? `p${j}` : 'me', top: 8000 })), gain = (week: string) => { const o = PLAN_KEYS.map((p) => odds(equal, N, p, week).place); return o.reduce((a, b) => a + b) / 4 - Math.min(...o); }; assert.ok(gain(gusty) > 0.6 && gain(gusty) < 1.6, `among equals in a windy week the best plan is worth ${gain(gusty).toFixed(2)} places`);
});

// ---- the words ----
test('the words of race day are plain and short, mostly serious, and nothing in them is a weapon', () => {
  const all = [...Object.values(HAPPENINGS).map((q) => q.says), ...Object.values(PLANS).flatMap((p) => [p.name, p.says]), RACE_SAYS]; assert.deepEqual(Object.keys(PLANS).sort(), [...PLAN_KEYS].sort());
  for (const t of all) { assert.ok(!/\b(weapons?|missiles?|warheads?|targets?|guid(ed|ance)|payloads?|thrust|impulse|nozzle|propellants?|trajectory|stages?|boost\w*)\b/i.test(t), t); assert.ok(!/ -\d|--|undefined/.test(t)); assert.ok(t.split(/\s+/).length <= 18, t); } for (const q of Object.values(HAPPENINGS)) assert.ok(q.says.length <= 42, `${q.says}: a caption on a phone`); assert.equal(new Set(all).size, all.length);
  let fun = 0, n = 0; for (const s of seeds(500)) for (const r of raceOf(WEEK, FIELD, s).rows) for (const q of r.happened) { n++; if (['crew', 'seagull', 'hat', 'goose', 'wasp'].includes(q.key)) fun++; } assert.ok(fun / n > 0.05 && fun / n < 0.25, `${((100 * fun) / n).toFixed(0)}% are a joke`);
});

// ---- the field, the final and what a browser keeps ----
const RIVALS = [6165, 5119, 5659, 5404, 4358, 5663, 5600].map((top, i) => row(`rival:${i}`, top, { rival: true })), OWN = row('0123456789ab', 5900, { own: true, at: 5, plan: 'bold' }), S = 'a'.repeat(32);
test('the field of a race: the rivals draw their plans by the seed, a company that says none plays it safe, and in a practice race the others’ plans are drawn', () => {
  const other = row('ba9876543210', 5800), plans = new Set<string>(); for (const s of seeds(60)) { const { all, race } = raceField(WEEK, fieldOf([OWN, other], RIVALS), s); assert.equal(all.length, 8); assert.equal(race.practice, false); const of = (id: string) => all.find((r) => r.id === id)!; assert.equal(of(OWN.id).plan, 'bold'); assert.equal(of(other.id).plan, 'safe'); plans.add(of('rival:0').plan!); assert.equal(of('rival:0').plan, planFrom(s, 'rival:0')); assert.deepEqual(all.map((r) => r.id), race.rows.map((r) => r.id)); assert.equal(all.filter((r) => r.paperPlace === 1)[0].id, 'rival:0'); assert.equal(of(OWN.id).paper, 5900); assert.ok(of(OWN.id).own); }
  assert.equal(plans.size, 4); const guess = new Set(seeds(60).map((s) => raceField(WEEK, [OWN, other], s, true).all.find((r) => r.id === other.id)!.plan)); assert.equal(guess.size, 4); const p = raceField(WEEK, [OWN, other], 's', true); assert.equal(p.race.practice, true); assert.equal(p.all.find((r) => r.own)!.plan, 'bold');
});
test('the final goes by the day: the place, the prize and the rockets that are kept; and it says how it stood on paper', () => {
  const store = withPlan(withEntry(readStore(null), 'abc', 5900, NOW), 'bold', NOW); let other = 0; for (const s of seeds(40).map((_, i) => i.toString(16).padStart(32, '0'))) {
    const { all, race } = raceField(WEEK, fieldOf([OWN], RIVALS), s), own = all.find((r) => r.own)!, done = settle(store, WEEK, all, END, s), f = done.finals[0]; assert.equal(f.place, own.place); assert.equal(f.top, own.flight.top); assert.equal(f.prize, rewardOf(own.place).prize); assert.equal(prizesOf(done), f.prize); assert.equal(done.entry, null); if (f.place !== f.race!.paperPlace) other++;
    assert.equal(f.race!.seed, s); assert.equal(f.race!.weather, race.weather); assert.equal(f.race!.paper, 5900); assert.equal(f.race!.paperPlace, 2); assert.deepEqual(f.race!.best, { name: 'Firm rival:0', mark: MARK, paper: 6165, place: all.find((r) => r.id === 'rival:0')!.place }); assert.deepEqual(f.rows.map((r) => r.flight), stageOf(all).map((r) => r.flight)); assert.ok(f.rows.every((r) => r.plan && r.paper && r.paperPlace && r.happened!.length >= 1));
    assert.deepEqual(readStore(storeText(done)).finals, done.finals, 'what is kept is read back whole'); assert.equal(settle(done, WEEK, all, END, 'b'.repeat(32)), done, 'settled once'); assert.equal(settle(store, WEEK, all, END - 1, s), store, 'and never before the end');
  } assert.ok(other > 15, `the day changes the place in ${other} of 40`);
});
test('what was kept before race day stays as it was, and a part that cannot be read costs nothing else', () => {
  const old = '{"v":1,"key":"0123456789abcdef0123456789abcdef","entry":{"week":"2027-01-04","code":"abc","at":5,"sent":true,"top":5900},"finals":[{"week":"2026-12-28","place":2,"of":8,"top":6000,"prize":100000,"rows":[{"id":"x","name":"Firm x","mark":{"text":"AB"},"place":1,"flight":{"top":10,"at":3,"out":1,"fast":5,"fail":0,"dt":1.5,"h":[0,7,10]}}],"seen":true}]}', s = readStore(old); assert.equal(s.finals[0].race, undefined); assert.deepEqual(Object.keys(s.finals[0].rows[0]).sort(), ['flight', 'id', 'mark', 'name', 'place']); assert.equal(s.finals[0].place, 2); assert.deepEqual(s.entry, { week: WEEK, code: 'abc', at: 5, sent: true, top: 5900 }); assert.equal(planOf(s.entry), 'safe'); assert.equal(unsent(s.entry!), false, 'an old entry is not sent again'); assert.deepEqual(readStore(storeText(s)), s);
  const paper = ranked(fieldOf([OWN], RIVALS)), f = settle(withEntry(readStore(null), 'abc', 5900, NOW), WEEK, paper, END).finals[0]; assert.equal(f.race, undefined); assert.equal(f.place, 2, 'without a seed a final goes by the paper, as before'); assert.ok(f.rows.every((r) => !('plan' in r)));
  const { all } = raceField(WEEK, fieldOf([OWN], RIVALS), S), text = JSON.parse(storeText(settle(withEntry(readStore(null), 'abc', 5900, NOW), WEEK, all, END, S))); text.finals[0].race.seed = 'x'; text.finals[0].rows[0].plan = 'sideways'; text.finals[0].rows[1].happened = [{ t: 1, key: '<b>', gain: 0.1 }, { t: 2, key: 'lift', gain: 0.1 }, 5]; const r = readStore(JSON.stringify(text)).finals[0]; assert.equal(r.race, undefined); assert.equal(r.rows.length, 8); assert.equal(r.rows[0].plan, undefined); assert.deepEqual(r.rows[1].happened, [{ t: 2, key: 'lift', gain: 0.1 }]);
  assert.equal(hasRace(RACE_FROM), true); assert.equal(new Date(RACE_FROM).getUTCDay(), 1, 'a Monday'); assert.equal(hasRace('2026-12-21'), false);
});
test('the plan of an entry: it stays with the week, and it is sent until a service says that it has it', () => {
  const s = withEntry(readStore(null), 'abc', 5900, NOW), e = s.entry!; assert.equal(unsent(e), true); const sent = taken(s, e, 'safe'); assert.equal(unsent(sent.entry!), false); const bold = withPlan(sent, 'bold', NOW); assert.equal(planOf(bold.entry), 'bold'); assert.equal(unsent(bold.entry!), true); assert.equal(unsent(taken(bold, bold.entry!, 'bold').entry!), false);
  const old = taken(bold, bold.entry!, undefined); assert.equal(old.entry!.sent, true, 'a service from before race day takes the motor'); assert.equal(unsent(old.entry!), true, 'and the plan is sent again later'); assert.deepEqual(readStore(storeText(old)).entry, old.entry);
  const next = withEntry(old, 'def', 6000, NOW + 5); assert.equal(planOf(next.entry), 'bold', 'another motor, the same plan'); assert.equal(next.entry!.sent, undefined); assert.equal(withEntry(old, 'def', 6000, END + 5).entry!.plan, undefined, 'a new week begins without one'); assert.equal(withPlan(old, 'early', END + 5), old); assert.equal(withPlan(readStore(null), 'bold', NOW).entry, null); assert.equal(taken(next, bold.entry!, 'bold'), next, 'an answer about the motor before'); assert.equal(weekAt(NOW), WEEK);
});
test('an answer that is lost on the way: the plan that the player goes back to is sent too, and an entry that the service may have is taken back there', () => {
  const s = taken(withEntry(readStore(null), 'abc', 5900, NOW), withEntry(readStore(null), 'abc', 5900, NOW).entry!, 'safe'), bold = withPlan(s, 'bold', NOW), out = readStore(storeText(sending(bold, bold.entry!))), back = withPlan(out, 'safe', NOW); assert.equal(planOf(back.entry), 'safe'); assert.equal(unsent(back.entry!), true, 'the service may have "bold" now, although it never said so');
  const heard = taken(back, back.entry!, 'safe'); assert.equal(unsent(heard.entry!), false); assert.equal('doubt' in heard.entry!, false); assert.equal(sending(heard, { ...heard.entry!, code: 'other' }), heard);
  const first = withEntry(readStore(null), 'abc', 5900, NOW); assert.equal(mayHave(first.entry!), false, 'nothing has gone out yet'); assert.equal(mayHave(sending(first, first.entry!).entry!), true); const next = withEntry(s, 'def', 6000, NOW + 5); assert.equal(next.entry!.sent, undefined); assert.equal(mayHave(next.entry!), true, 'the service still has the motor before'); assert.equal(mayHave(taken(next, next.entry!, 'safe').entry!), true); assert.equal(withEntry(s, 'def', 6000, END + 5).entry!.doubt, undefined, 'a new week, a new entry');
  const page = readFileSync(new URL('../src/game/flyoff.ts', import.meta.url), 'utf8'); assert.match(page, /keep\(sending\(store\(\), e\)\); try \{ const a = await ask/, 'it is written down before it goes out'); assert.match(page, /if \(on && !shut && mayHave\(e\)\) \{ tries = 0; await takeBack\(\); \}/); assert.match(page, /if \(!c\.reached && mayHave\(e\)\) return;/);
});
test('a listing: no plan and no seed is read out of one that is not final, and one of an older service is read as before', () => {
  const sent = { tag: '0123456789ab', name: 'Firm A', mark: { text: 'AB' }, flight: fl(5000), at: 1, plan: 'bold', stands: [3, 4] }, l = { week: WEEK, count: 1, rows: [sent], final: false, seed: S, best: { ...sent, tag: 'ba9876543210' } }, run = readListing(l)!; assert.ok(!/bold|seed|best|stands/.test(JSON.stringify(run))); const end = readListing({ ...l, final: true })!; assert.equal(end.seed, S); assert.equal(end.rows[0].plan, 'bold'); assert.deepEqual(sentRows(end, '').map((r) => r.id), ['0123456789ab', 'ba9876543210']); assert.deepEqual(sentRows(end, '')[0].stands, [3, 4]);
  const { plan: _, stands: __, ...plain } = sent, old = readListing({ week: WEEK, count: 1, rows: [plain], final: true })!; assert.equal(old.seed, undefined); assert.equal(old.final, true); assert.equal(readListing({ ...l, final: true, seed: 'nonsense' })!.seed, undefined);
});
