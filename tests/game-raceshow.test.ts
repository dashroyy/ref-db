// What a player sees of race day (src/lib/game/raceshow.ts), tried on many races of one field: the captions and overtakings of the film, the place that runs along, the clock, and the report in words. And the page parts that can be read without a page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHOW, heightAt, nth, stageOf, stagingOf, type Flight, type Placed, type Row } from '../src/lib/game/flyoff.ts';
import { readMark } from '../src/lib/game/mark.ts';
import { BODIES, BODY_PARTS, BODY_SAYS, HAPPENINGS, PLAIN_BODY, RACE_SAYS, asBody, raceField, sameBody, shapeOf, timesOf, type Body, type Happening } from '../src/lib/game/raceday.ts';
import { NOSES, finAngles, noseAt } from '../src/game/rocketbody.ts';
import { CAPTION, PASS, WORDS, captionsOf, passesOf, placeAt, placeShown, raceShown, raceTime, sayReport, sayRow, share } from '../src/lib/game/raceshow.ts';

const WEEK = '2026-12-28', src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** A flight of the usual shape: a push for some seconds, and then a long way up that gets slower. */
const flight = (top: number, at: number, fail = 0): Flight => { const dt = 0.5, n = Math.ceil(at / dt), h = Array.from({ length: n }, (_, i) => { const u = (i * dt) / at; return Math.round(top * (1 - (1 - u) ** 2) * Math.min(1, 0.25 + 3 * u) * (u ? 1 : 0)); }); for (let i = 1; i < n; i++) h[i] = Math.max(h[i], h[i - 1]); h.push(top); return { top, at, out: 6, fast: 500, fail, dt, h }; };
const row = (id: string, top: number, at: number, more: Partial<Row> = {}): Row => ({ id, name: `Firm ${id}`, mark: readMark({ text: id }), flight: flight(top, at), at: 1, ...more });
const FIELD = (body: Body): Row[] => [row('a', 10380, 38.3), row('b', 10360, 38.4), row('c', 8940, 37.4), row('d', 8910, 36.6), row('e', 8880, 35.6), row('me', 8250, 37.5, { own: true, body }), row('f', 7230, 36.8), row('g', 7050, 35.4)];
const RACES = Array.from({ length: 160 }, (_, k) => { const body = BODIES[k % 27], { race, all } = raceField(WEEK, FIELD(body), `seed ${k}`, true), rows = stageOf(all), plan_ = stagingOf(rows); return { k, race, all, rows, plan: plan_, own: rows.findIndex((r) => r.own) }; });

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
  const big = raceField(WEEK, [...FIELD(PLAIN_BODY), ...Array.from({ length: 12 }, (_, i) => row(`x${i}`, 9000 + 90 * i, 37))], 'many', true).all, rows = stageOf(big), plan = stagingOf(rows), own = rows.findIndex((r) => r.own), rest = big.filter((r) => !rows.includes(r)).map((r) => r.flight); assert.equal(rows.length, 8); assert.ok(rest.length === 12); assert.equal(placeShown(rows, plan, own, 99, rest), big.find((r) => r.own)!.place, 'of twenty, with those that are not in the picture');
});

test('the report: both places, a true reason, and what the shape of the rocket did; every happening has its short words', () => {
  for (const k of Object.keys(HAPPENINGS)) { assert.ok(WORDS[k], `${k} has a caption`); assert.ok(WORDS[k][0].length <= 23, WORDS[k][0]); } for (const k of Object.keys(WORDS)) assert.ok(k in HAPPENINGS, `${k} is still a happening`);
  let told = 0, plain = 0; for (const { race, rows, own } of RACES) { const me = rows[own], say = sayReport(me, race.weather), body = me.body!; assert.ok(say.startsWith(`${nth(me.paperPlace!)} on paper, ${nth(me.place)} on the day`), say); assert.match(say, /\.$/); assert.doesNotMatch(say, /undefined|NaN|\s{2}|: \.|-\d/); assert.ok(say.split(/\s+/).length <= 42, say);
    const moved = me.paperPlace! - me.place, named = me.happened!.find((q) => say.includes(WORDS[q.key][1])); if (named && moved) assert.equal(Math.sign(named.gain), Math.sign(moved), `it names what did it: ${say}`);
    const mine = say.match(/your (\d) fins|your (\w+) nose|your (\w+) (?:igniter|start)/); if (mine) { told++; assert.ok([String(body.fins), body.nose, body.igniter].includes(mine[1] ?? mine[2] ?? mine[3]), `it names the part that the rocket has: ${say}`); assert.ok(!['4', 'pointed', 'standard'].includes(mine[1] ?? mine[2] ?? mine[3]), 'and never one that does nothing'); } if (sameBody(body, PLAIN_BODY)) { plain++; assert.doesNotMatch(say, /your|shape/, say); } }
  assert.ok(told > 0.4 * RACES.length && plain > 2, `${told} of ${RACES.length} reports tell what a part did`);
  const body = (c: string) => asBody(c)!, me = (place: number, paperPlace: number, code: string, happened: Happening[], fail = 0) => ({ place, paperPlace, body: body(code), shape: shapeOf(body(code)), paper: 9000, happened, flight: flight(9000, 37, fail) }), gust = (v: number): Happening[] => [{ t: 14.2, key: 'gust', gain: v }];
  assert.equal(sayReport(me(3, 1, '4ns', gust(-0.08)), 'gusty'), '1st on paper, 3rd on the day: a gust from the side at 14 s (−8%), and your needle nose caught it.'); assert.match(sayReport(me(3, 1, '4rs', gust(-0.03)), 'gusty'), /your round nose gave it little to push on\.$/); assert.match(sayReport(me(3, 1, '4pg', gust(-0.08)), 'gusty'), /your gentle start gave it time\.$/); assert.match(sayReport(me(3, 1, '4pp', gust(-0.03)), 'gusty'), /your punchy start left it little time\.$/);
  const pad = (v: number): Happening[] => [{ t: 0, key: v > 0 ? 'clean' : 'sticky', gain: v }]; assert.match(sayReport(me(1, 3, '4pp', pad(0.08)), 'calm'), /a clean start \(\+8%\), and your punchy igniter made more of it\.$/); assert.match(sayReport(me(3, 1, '4pp', pad(-0.08)), 'calm'), /your punchy igniter made it worse\.$/); assert.match(sayReport(me(3, 1, '4pg', pad(-0.02)), 'calm'), /your gentle igniter softened it\.$/);
  assert.match(sayReport(me(3, 1, '6ps', [{ t: 9, key: 'wobble', gain: -0.01 }]), 'calm'), /a slow wobble at 9 s \(−1%\), and your 6 fins took the worst out of it\.$/); assert.match(sayReport(me(3, 1, '3ps', [{ t: 9, key: 'wobble', gain: -0.09 }]), 'calm'), /your 3 fins let it count for more\.$/);
  assert.equal(sayReport(me(2, 1, '4ps', [{ t: 9, key: 'lift', gain: 0.01 }]), 'calm'), '1st on paper, 2nd on the day: the others had more luck.', 'a good thing is not blamed for a lost place'); assert.match(sayReport(me(1, 1, '3ns', []), 'calm'), /^1st on paper, 1st on the day\. The shape of your rocket slipped through the air \(\+\d(\.\d)?%\)\.$/); assert.match(sayReport(me(8, 8, '4pp', [], 4), 'calm'), /the motor failed, and no luck helps there\.$/);
  for (const b of BODIES) for (const k of Object.keys(HAPPENINGS)) assert.ok(timesOf(k, b) > 0);
  assert.equal(sayRow(me(1, 4, '6np', [{ t: 14, key: 'gust', gain: -0.03 }, { t: 9, key: 'lift', gain: 0.001 }])).replaceAll('\u00a0', ' '), '4th on paper · 6 fins, needle, punchy · Gust −3%'); const { body: _, shape: _s, paper: __, paperPlace: ___, happened: ____, ...old } = me(1, 1, '4ps', []); assert.equal(sayRow(old), '', 'a final of before race day has no such line'); assert.equal(sayReport(old, 'calm'), '');
  assert.deepEqual([0.04, -0.04, 0.015, -0.1].map(share), ['+4%', '−4%', '+1.5%', '−10%']);
});

test('the words of race day: plain, and no casino; the honest sentences and the secret stand where the rocket is shaped', () => {
  const card = src('game/racecard.ts'), page = src('game/flyoff.ts'), all = [...BODY_PARTS.flatMap((p) => [p.name, ...p.steps.flatMap((q) => [q.name, q.says])]), ...Object.values(HAPPENINGS).map((q) => q.says), ...Object.values(WORDS).flat(), ...[...card.matchAll(/'([A-Z][^']{20,})'/g)].map((m) => m[1])];
  for (const t of all) { assert.doesNotMatch(t, /\b(dice|casino|bet|bets|gambl\w*|jackpot|odds|random|RNG|probability|percentile|impulse|thrust|apogee|trajectory)\b/i, t); assert.doesNotMatch(t, /\b(weapons?|missiles?|targets?|payloads?|guid(ed|ance)|enem(y|ies))\b/i, t); assert.ok(t.split(/(?<=[.!?])\s+/).every((s) => s.split(/\s+/).length <= 20), t); }
  assert.match(card, /RACE_SAYS/); assert.match(RACE_SAYS, /game, not physics/); assert.match(card, /BODY_SAYS/); assert.match(BODY_SAYS, /true in kind/); assert.match(card, /Nobody sees the shape of your rocket before the race\./); assert.match(card, /type: 'radio'/); assert.match(card, /h\('legend'/);
  assert.match(page, /raceField\(week, fieldOf\(\[mine, \.\.\.others\], r\), newSeed\(\), true\)/, 'a practice race has new luck each time'); assert.match(page, /hasRace\(week\) \? flyKey\(true, 'card'\)/); const from = page.indexOf('const practice ='), body = page.slice(from, page.indexOf('const watchFinal', from)); assert.doesNotMatch(body, /settle\(|keep\(|rewardNodes/, 'and it brings nothing and is kept nowhere');
});

test('the rocket on the card: a picture for every step, the noses get narrower, the fins stand evenly, and no trace of the four plans', () => {
  for (const p of BODY_PARTS) for (const q of p.steps) assert.ok(q.says.split(/\s+/).length <= 9, q.says);
  for (const u of [0.2, 0.5, 0.8]) assert.ok(NOSES.round.long < NOSES.pointed.long && NOSES.pointed.long < NOSES.needle.long && noseAt(NOSES.round, u) > noseAt(NOSES.pointed, u) && noseAt(NOSES.pointed, u) > noseAt(NOSES.needle, u), `${u}`); for (const n of Object.values(NOSES)) { assert.equal(noseAt(n, 0), 1); assert.equal(noseAt(n, 1), 0); }
  for (const n of [3, 4, 6] as const) { const a = finAngles(n); assert.equal(a.length, n); assert.ok(Math.abs(a.reduce((s, v) => s + Math.cos(v), 0)) < 1e-9 && Math.abs(a.reduce((s, v) => s + Math.sin(v), 0)) < 1e-9); }
  for (const f of ['game/racecard.ts', 'game/flyoff.ts', 'game/flyoffscene.ts', 'game/rocketbody.ts', 'lib/game/raceshow.ts', 'lib/game/raceday.ts', 'lib/game/glossary.ts', 'pages/game/index.astro']) assert.doesNotMatch(src(f), /Play it safe|Go for it|Follow the leader|PLAN_KEYS|planOf\(|fo-plan|flyoff-plan|plan for (the|race) day/i, f);
  assert.match(src('game/flyoff.ts'), /tally\('flyoff-body'\)/); assert.match(src('game/flyoffscene.ts'), /makeRocket\(r\.mark, r\.name, r\.body \?\? PLAIN_BODY, r\.paint,/, 'in the film every rocket has its own body and its own paint');
});

test('no label of a rocket lies under the corner with the weather and the place', () => {
  const s = src('game/flyoffscene.ts'); assert.match(s, /py - th < lid \+ 3/); assert.match(s, /px = Math\.max\(px, corner\.offsetLeft \+ corner\.offsetWidth \+ 4 \+ 0\.5 \* tw\)/);
});
