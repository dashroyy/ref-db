// What a player sees of race day (src/lib/game/raceshow.ts), tried on many races of one field: the captions and overtakings of the film, the place that runs along, the clock, and the report in words. And the page parts that can be read without a page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHOW, heightAt, nth, stageOf, stagingOf, type Flight, type Placed, type Row } from '../src/lib/game/flyoff.ts';
import { readMark } from '../src/lib/game/mark.ts';
import { BODIES, BODY_PARTS, BODY_SAYS, HAPPENINGS, RACE_SAYS, asBody, bodyOn, raceField, type Body, type Happening } from '../src/lib/game/raceday.ts';
import { CAPTION, PASS, WORDS, captionsOf, passesOf, placeAt, placeShown, raceShown, raceTime, sayBody, sayReport, sayRow, share } from '../src/lib/game/raceshow.ts';

const WEEK = '2026-12-28', src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** A flight of the usual shape: a push for some seconds, and then a long way up that gets slower. */
const flight = (top: number, at: number, fail = 0): Flight => { const dt = 0.5, n = Math.ceil(at / dt), h = Array.from({ length: n }, (_, i) => { const u = (i * dt) / at; return Math.round(top * (1 - (1 - u) ** 2) * Math.min(1, 0.25 + 3 * u) * (u ? 1 : 0)); }); for (let i = 1; i < n; i++) h[i] = Math.max(h[i], h[i - 1]); h.push(top); return { top, at, out: 6, fast: 500, fail, dt, h }; };
const row = (id: string, top: number, at: number, more: Partial<Row> = {}): Row => ({ id, name: `Firm ${id}`, mark: readMark({ text: id }), flight: flight(top, at), at: 1, ...more });
const body = (c: string): Body => asBody(c)!, FIELD = (own: Body): Row[] => [row('a', 10380, 38.3), row('b', 10360, 38.4), row('c', 8940, 37.4), row('d', 8910, 36.6), row('e', 8880, 35.6), row('me', 8250, 37.5, { own: true, body: own }), row('f', 7230, 36.8), row('g', 7050, 35.4)];
const RACES = Array.from({ length: 160 }, (_, k) => { const { race, all } = raceField(WEEK, FIELD(BODIES[k % 27]), `seed ${k}`, true), rows = stageOf(all), plan = stagingOf(rows); return { k, race, all, rows, plan, own: rows.findIndex((r) => r.own) }; });

test('the clock of the film on race day: forward only, from the lift-off to the top of the winner, as long as any other film, and back again', () => {
  for (const { plan } of RACES.slice(0, 20)) { let was = -1; for (let s = 0; s <= SHOW.climb + SHOW.last; s += 0.1) { const t = raceTime(plan, s); assert.ok(t > was || (s === 0 && t === 0), `${s}`); was = t; assert.ok(Math.abs(raceShown(plan, t) - s) < 1e-6); } assert.equal(raceTime(plan, 99), plan.end); assert.equal(raceTime(plan, -3), 0); assert.equal(raceShown(plan, plan.end), SHOW.climb + SHOW.last); }
});

test('the captions: never more than two at once, one for a rocket, long enough to be read, short, and the player’s own first', () => {
  let mine = 0, due = 0; for (const { rows, plan, own } of RACES) {
    const caps = captionsOf(rows, plan, own); assert.ok(caps.length >= 1 && caps.every((c, i) => !i || caps[i - 1].at <= c.at));
    for (let s = 0; s < 32; s += 0.05) { const now = caps.filter((c) => s >= c.at && s < c.to); assert.ok(now.length <= CAPTION.most, `${now.length} at ${s.toFixed(2)}`); assert.equal(new Set(now.map((c) => c.row)).size, now.length); }
    for (const c of caps) { assert.ok(c.to - c.at >= CAPTION.least - 1e-9 && c.to - c.at <= CAPTION.stands + 1e-9); assert.ok(c.text.length <= 30, c.text); assert.match(c.text, /^[A-Z][^−+]* [−+]\d+(\.\d)?%$/); assert.equal(c.good, c.gain > 0); const q = rows[c.row].happened!.find((x) => x.key === c.key)!; assert.equal(q.gain, c.gain); if (c.t > 0) assert.ok(c.at >= SHOW.intro + raceShown(plan, c.t) - 1e-9 && c.at <= SHOW.intro + raceShown(plan, c.t) + (c.row === own ? CAPTION.own : CAPTION.late) + 0.01, 'at its moment'); else assert.ok(c.to <= SHOW.intro + 0.41, 'what happens on the pad is told on the pad'); }
    due += rows[own].happened!.filter((q) => Math.abs(q.gain) >= CAPTION.small).length; mine += caps.filter((c) => c.row === own).length;
  } assert.ok(mine > 0.9 * due, `${mine} of ${due} things that happened to the player are told`);
});

test('the overtakings: read from the flights, each pair once, among the first three, one after the other', () => {
  let some = 0; for (const { rows, plan, own } of RACES) {
    const all = passesOf(rows, plan, own); if (all.length) some++; assert.ok(all.length <= PASS.most); assert.equal(new Set(all.map((p) => [p.by, p.of].sort().join())).size, all.length);
    all.forEach((p, i) => { if (i) assert.ok(p.at - all[i - 1].at >= PASS.stands - 1e-9); assert.ok(p.place >= 1 && p.place <= 3); const d = (t: number) => heightAt(rows[p.by].flight, t) - heightAt(rows[p.of].flight, t), step = (1 - PASS.from) * plan.end / 400; assert.ok(d(p.t - 1.01 * step) <= 0 && d(p.t) >= 0, 'it was behind, and is ahead'); const end = Math.min(plan.cues[p.by].drop, plan.cues[p.of].drop); assert.ok(p.t < end && d(end) > 0, 'and it stays ahead'); assert.match(p.text, /^(You pass|.+ passes) .+$/); if (p.by === own || p.of === own) assert.match(p.text, /\b[Yy]ou\b/); });
  } assert.ok(some > 0.5 * RACES.length, `${some} of ${RACES.length} races have one`); // most races have something to see
  const calm = [row('a', 9000, 38), row('b', 8000, 38)].map((r, i): Placed => ({ ...r, place: i + 1 })); assert.deepEqual(passesOf(calm, stagingOf(calm), -1), [], 'one that is always ahead passes nobody');
});

test('the place that runs along ends on the place of the day, and a rocket that has dropped off is behind', () => {
  for (const { all, rows, plan, own } of RACES) { assert.equal(placeAt(rows, plan, own, plan.end), rows[own].place); assert.equal(placeShown(rows, plan, own, 99), rows[own].place); for (let t = 1; t < plan.end; t += 1.7) { const p = placeAt(rows, plan, own, t); assert.ok(p >= 1 && p <= all.length); } }
  const big = raceField(WEEK, [...FIELD(body('3np')), ...Array.from({ length: 12 }, (_, i) => row(`x${i}`, 9000 + 90 * i, 37))], 'many', true).all, rows = stageOf(big), plan = stagingOf(rows), own = rows.findIndex((r) => r.own), rest = big.filter((r) => !rows.includes(r)).map((r) => r.flight); assert.equal(rows.length, 8); assert.ok(rest.length === 12); assert.equal(placeShown(rows, plan, own, 99, rest), big.find((r) => r.own)!.place, 'of twenty, with those that are not in the picture');
});

test('the report: both places, a true reason, and what the body had to do with it; every happening has its short words', () => {
  for (const k of Object.keys(HAPPENINGS)) { assert.ok(WORDS[k], `${k} has a caption`); assert.ok(WORDS[k][0].length <= 23, WORDS[k][0]); } for (const k of Object.keys(WORDS)) assert.ok(k in HAPPENINGS, `${k} is still a happening`);
  let part = 0; for (const { race, rows, own } of RACES) { const me = rows[own], say = sayReport(me, race.weather); assert.ok(say.startsWith(`${nth(me.paperPlace!)} on paper, ${nth(me.place)} on the day`), say); assert.match(say, /\.$/); assert.doesNotMatch(say, /undefined|NaN|\s{2}|: \.|-\d/); assert.ok(say.split(/\s+/).length <= 42, say); const moved = me.paperPlace! - me.place, named = me.happened!.find((q) => say.includes(WORDS[q.key][1])); if (named && moved) assert.equal(Math.sign(named.gain), Math.sign(moved), `it names what did it: ${say}`); const did = /and your (\S+) (fins|nose|igniter) made it (more|less)\.$/.exec(say); if (did) { assert.equal(String(me.body![did[2] as keyof Body]), did[1]); const on = bodyOn(named!.key, me.body!).find((q) => q.part === did[2])!; assert.equal(on.times > 1, did[3] === 'more', say); part++; } }
  assert.ok(part > 20, `${part} reports name a part of the body`);
  const me = (place: number, paperPlace: number, code: string, happened: Happening[], fail = 0) => ({ place, paperPlace, body: body(code), shape: 0, paper: 9000, happened, flight: flight(9000, 37, fail) });
  assert.equal(sayReport(me(1, 3, '4pp', [{ t: 0, key: 'clean', gain: 0.08 }]), 'calm'), '3rd on paper, 1st on the day: a clean start (+8%), and your punchy igniter made it more.'); assert.equal(sayReport(me(3, 1, '4np', [{ t: 14.2, key: 'gust', gain: -0.09 }]), 'gusty'), '1st on paper, 3rd on the day: a gust from the side at 14 s (−9%), and your needle nose made it more.'); assert.equal(sayReport(me(1, 3, '3ps', [{ t: 14.2, key: 'lift', gain: 0.08 }]), 'calm'), '3rd on paper, 1st on the day: warm air at 14 s (+8%).'); assert.equal(sayReport(me(2, 1, '4ps', [{ t: 9, key: 'lift', gain: 0.01 }]), 'calm'), '1st on paper, 2nd on the day: the others had more luck.', 'a good thing is not blamed for a lost place');
  assert.equal(sayReport(me(1, 1, '4ps', []), 'breezy'), '1st on paper, 1st on the day.'); assert.equal(sayBody(body('6np')), '6 fins, needle, punchy'); assert.match(sayReport(me(8, 8, '3np', [], 4), 'calm'), /the motor failed, and no luck helps there\.$/);
  assert.equal(sayRow(me(1, 3, '3np', [{ t: 0, key: 'clean', gain: 0.06 }, { t: 9, key: 'lift', gain: 0.001 }])).replaceAll('\u00a0', ' '), '3rd on paper · 3 fins, needle, punchy · Clean start +6%'); const { body: _, shape: _____, paper: __, paperPlace: ___, happened: ____, ...old } = me(1, 1, '4ps', []); assert.equal(sayRow(old), '', 'a final of before race day has no such line'); assert.equal(sayReport(old, 'calm'), '');
  assert.deepEqual([0.04, -0.04, 0.015, -0.1].map(share), ['+4%', '−4%', '+1.5%', '−10%']);
});

test('the words of race day: plain, and no casino; the honest sentences and the secret stand where the body is chosen', () => {
  const card = src('game/racecard.ts'), page = src('game/flyoff.ts'), all = [...BODY_PARTS.flatMap((p) => p.steps.map((q) => q.says)), BODY_SAYS, ...Object.values(HAPPENINGS).map((q) => q.says), ...Object.values(WORDS).flat(), ...[...card.matchAll(/'([A-Z][^']{20,})'/g)].map((m) => m[1])];
  for (const t of all) { assert.doesNotMatch(t, /\b(dice|casino|bet|bets|gambl\w*|jackpot|odds|random|RNG|probability|percentile|impulse|thrust|apogee|trajectory)\b/i, t); assert.doesNotMatch(t, /\b(weapons?|missiles?|targets?|payloads?|guid(ed|ance)|enem(y|ies))\b/i, t); assert.ok(t.split(/(?<=[.!?])\s+/).every((s) => s.split(/\s+/).length <= 20), t); }
  assert.match(card, /RACE_SAYS/); assert.match(RACE_SAYS, /game, not physics/); assert.match(card, /BODY_SAYS/); assert.match(BODY_SAYS, /made up for the game/); assert.match(card, /Nobody sees (the shape of )?your rocket before the race\./); assert.match(card, /type: 'radio'/); assert.match(card, /h\('legend'/);
  assert.match(page, /raceField\(week, fieldOf\(\[mine, \.\.\.others\], r\), newSeed\(\), true\)/, 'a practice race has new luck each time'); assert.match(page, /hasRace\(week\) \? flyKey\(true, 'card'\)/); const from = page.indexOf('const practice ='), body = page.slice(from, page.indexOf('const watchFinal', from)); assert.doesNotMatch(body, /settle\(|keep\(|rewardNodes/, 'and it brings nothing and is kept nowhere');
});
