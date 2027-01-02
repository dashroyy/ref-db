// The paint of the rockets in the weekly fly-off: its code, what is open, what is read on it, and that nothing which plays reads it.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { AWARDS, grant, heldText, noState, notesOf, openedBy, opensOf, opensSays, readHeld, type Opens, type State } from '../src/lib/game/awards.ts';
import { readCompany } from '../src/lib/game/company.ts';
import { BODIES_A_DAY, FIRMS, readCoat, restFor } from '../src/lib/game/flyoff.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { INKS, contrast, readMark } from '../src/lib/game/mark.ts';
import { FINISHES, INK, PAINT_SAYS, PATTERNS, ROCKET_WHITE, SHADES, colourOf, isPaint, letteringOn, lostPattern, meritFinish, meritPattern, openPaint, ownPaint, paintCode, readPaint, rivalPaint, samePaint, wearable, type FinishKey, type Paint, type PatternKey } from '../src/lib/game/rocketpaint.ts';

const PK = Object.keys(PATTERNS) as PatternKey[], FK = Object.keys(FINISHES) as FinishKey[], mark = readMark({ text: 'ST', hue: 175, two: 30 }), own = ownPaint(mark), WIRE = /^[0-9a-z.-]{1,48}$/, src = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const every = function* (): Generator<Paint> { for (const pattern of PK) for (const finish of FK) for (const logo of ['normal', 'large'] as const) for (const at of ['high', 'middle'] as const) for (const name of ['up', 'band'] as const) yield { nose: 'body', body: '#123abc', fins: '#00ff00', second: pattern === 'plain' ? 'body' : '#ecc22c', pattern, finish, logo, at, name }; };

test('a paint goes into its code and comes back the same, and the code has the form that the service takes', () => {
  const seen = new Set<string>(); for (const p of every()) { const c = paintCode(p); assert.match(c, WIRE); assert.equal(readCoat(c), c); assert.ok(isPaint(c)); assert.deepEqual(readPaint(c, mark), p); seen.add(c); } assert.equal(seen.size, PK.length * FK.length * 8);
  for (const list of [PATTERNS, FINISHES]) { const cs = Object.values(list).map((q) => q.c); assert.equal(new Set(cs).size, cs.length, 'a letter for each'); }
  assert.equal(paintCode({ ...own, pattern: 'flames', finish: 'gold', nose: '#b4251c', fins: 'body', second: '#1f2326' }), '1.b4251c.e6e5df.-.1f2326.jf.lhu', 'the code of a paint that is stored somewhere may never change');
});
test('whatever is no paint is the one made from the logo', () => {
  for (const x of [undefined, null, '', 7, {}, [], 'gold', '1.b4251c.e6e5df.-.1f2326.zf.lhu', '1.b4251c.e6e5df.-.1f2326.jz.lhu', '1.b4251c.-.-.1f2326.ja.lhu', '2.b4251c.e6e5df.-.1f2326.jf.lhu', '1.B4251C.e6e5df.-.1f2326.jf.lhu', `1.b4251c.e6e5df.-.1f2326.jf.lhu${'x'.repeat(40)}`]) { assert.deepEqual(readPaint(x, mark), own, String(x)); assert.equal(isPaint(x), false); }
  assert.ok(samePaint(own, readPaint(undefined, mark))); assert.equal(own.body, ROCKET_WHITE); assert.equal(own.pattern, 'roll'); assert.equal(own.finish, 'gloss');
  for (const a of INKS) for (const b of INKS) { const p = ownPaint(readMark({ text: 'AB', hue: a.hue, two: b.hue })); assert.ok(contrast(p.nose, p.body) >= 1.25, `${a.name}: seen on white`); assert.ok(!lostPattern(p), `${a.name} and ${b.name}`); }
});
test('the company keeps its paint, a file from before it loads as it was, and a broken one is left out', () => {
  const was = { name: 'Skerrow', mark: { text: 'ST' }, founded: '2026-12-01' }, code = paintCode({ ...own, pattern: 'bands' }); assert.equal('paint' in readCompany(JSON.stringify(was))!, false); assert.equal(readCompany(JSON.stringify({ ...was, paint: code }))!.paint, code);
  for (const paint of ['gold', 5, null, {}]) assert.equal('paint' in readCompany(JSON.stringify({ ...was, paint }))!, false); assert.equal(readCompany(JSON.stringify(readCompany(JSON.stringify({ ...was, paint: code }))))!.paint, code);
  assert.match(src('src/game/company.ts'), /put\(\{ \.\.\.now, name, mark: m,/, 'a new logo leaves the paint as it is'); assert.match(src('src/lib/game/bankruptcy.ts'), /JSON\.stringify\(\{ \.\.\.co, again:/, 'and so does a new start');
});

const all = (...keys: string[]) => opensOf(keys.map((key) => ({ key, day: '2027-01-04' })));
test('everything free is open from the start, and every locked look is opened by one achievement that is not hidden', () => {
  const none = openPaint([]); assert.deepEqual(PK.filter((k) => none.pattern(k)), ['plain', 'bands', 'roll', 'stripes', 'halves']); assert.deepEqual(FK.filter((k) => none.finish(k)), ['gloss', 'matt']);
  const by = (kind: Opens['kind'], k: string) => AWARDS.filter((a) => a.opens && [a.opens].flat().some((o) => o.kind === kind && o.key === k));
  for (const k of PK) assert.equal(by('pattern', k).length, meritPattern(k) ? 1 : 0, k); for (const k of FK) assert.equal(by('finish', k).length, meritFinish(k) ? 1 : 0, k);
  assert.deepEqual(Object.fromEntries([...PK.filter(meritPattern).map((k) => [k, openedBy('pattern', k)!.key]), ...FK.filter(meritFinish).map((k) => [k, openedBy('finish', k)!.key])]), { pins: 'c-three', chequers: 'c-five', spiral: 'c-seven', sunburst: 'gold', flames: 'expert', dazzle: 'podium', metallic: 'flown', copper: 'clean', chrome: 'platinum', gold: 'c-all' });
  for (const a of AWARDS.filter((q) => opensSays(q).some((o) => /paint/.test(o.where)))) { assert.ok(!a.hidden, a.key); assert.doesNotMatch(a.how, /£|buy|spend/i); }
  const some = openPaint(all('c-all', 'podium')); assert.ok(some.finish('gold') && some.pattern('dazzle')); assert.ok(!some.pattern('spiral') && !some.finish('chrome'));
  const p: Paint = { ...own, pattern: 'flames', finish: 'gold' }; assert.deepEqual(wearable(p, none, own), { ...p, pattern: 'roll', finish: 'gloss' }); assert.deepEqual(wearable(p, some, { ...own, pattern: 'bands' }), { ...p, pattern: 'bands' }); assert.deepEqual(wearable(p, openPaint(all('expert', 'c-all')), own), p);
});
test('the campaign opens step by step, in any order of its contracts, and whoever has done it already gets it at the next look', () => {
  const s = (n: number): State => { const q = noState(); q.career = { ...q.career, done: MISSIONS.slice(9 - n).map((m) => ({ code: m.code, medal: 'bronze' })) as State['career']['done'] }; return q; };
  const at = (n: number) => { const o = openPaint(opensOf(grant([], s(n), '2027-01-04').held)); return [...PK.filter((k) => meritPattern(k) && o.pattern(k)), ...FK.filter((k) => meritFinish(k) && o.finish(k))].join(' '); };
  assert.deepEqual([0, 2, 3, 4, 5, 6, 7, 8, 9].map(at), ['', '', 'pins', 'pins', 'pins chequers', 'pins chequers', 'pins chequers spiral', 'pins chequers spiral', 'pins chequers spiral gold']);
  const before = readHeld(heldText([{ key: 'c-first', day: '2026-12-30' }, { key: 'c-all', day: '2026-12-31' }]))!, g = grant(before, s(9), '2027-01-04'); assert.ok(openPaint(opensOf(before)).finish('gold'), 'gold is there at once'); assert.ok(['c-three', 'c-five', 'c-seven'].every((k) => g.fresh.some((a) => a.key === k)));
  const five = notesOf(grant([], s(5), '2027-01-04')).find((n) => n.name === 'Past the middle')!; assert.equal(five.say, 'Deliver five contracts of the campaign. Opens chequers for the paint of your rocket.');
});
test('the logo and the name stand on something on which they are read, on every paint', () => {
  for (const shade of SHADES) for (const pattern of PK) for (const finish of FK) for (const at of ['high', 'middle'] as const) for (const name of ['up', 'band'] as const) for (const second of SHADES) {
    const p: Paint = { ...own, body: shade.hex, second: second.hex, pattern, finish, at, name }; for (const what of ['logo', 'name'] as const) { const q = letteringOn(p, mark, what); assert.ok(contrast(q.ink, q.ground) >= 4.2, `${what} on ${shade.name}, ${pattern}, ${finish}: ${contrast(q.ink, q.ground).toFixed(1)}`); }
    if (finish === 'gold' || finish === 'chrome' || finish === 'copper') assert.ok(letteringOn(p, mark, 'logo').plate || (pattern === 'halves' && at === 'middle'), 'never on a mirror: the lower half is paint');
  }
  for (const i of INKS) for (const body of SHADES) { const m = readMark({ text: 'AB', hue: i.hue }), q = letteringOn({ ...own, body: body.hex }, m, 'logo'); assert.ok(contrast(q.ground, i.full) >= 1.5, `a ${i.name} logo on ${body.name}`); }
  assert.ok(INK.dark < INK.light);
});
test('the colours of the shelf, the colour of the body, and bare metal', () => {
  assert.equal(SHADES.length, 16); for (const a of SHADES) { assert.match(a.hex, /^#[0-9a-f]{6}$/); assert.match(a.name, /^[A-Z][a-z]+( [a-z]+)?$/); } assert.equal(new Set(SHADES.map((a) => a.hex)).size, 16); assert.equal(new Set(SHADES.map((a) => a.name)).size, 16);
  const p: Paint = { ...own, nose: 'body', body: '#1c2d63', finish: 'gloss' }; assert.deepEqual(colourOf(p, 'nose'), { hex: '#1c2d63', metal: false }); assert.deepEqual(colourOf({ ...p, finish: 'gold' }, 'nose'), colourOf({ ...p, finish: 'gold' }, 'body')); assert.equal(colourOf({ ...p, finish: 'gold' }, 'body').metal, true); assert.equal(colourOf({ ...p, finish: 'gold' }, 'fins').metal, false);
  assert.ok(lostPattern({ ...p, second: '#1c2d63', pattern: 'bands' })); assert.ok(!lostPattern({ ...p, second: '#1c2d63', pattern: 'plain' })); assert.ok(!lostPattern({ ...p, second: '#d8a63c', pattern: 'bands', finish: 'gold' }), 'paint on metal is seen');
});
test('nothing that plays reads the paint', () => {
  const may = ['rocketpaint.ts', 'company.ts', 'awards.ts']; for (const f of readdirSync(new URL('../src/lib/game/', import.meta.url)).filter((q) => q.endsWith('.ts') && !may.includes(q))) assert.doesNotMatch(src(`src/lib/game/${f}`), /rocketpaint\.ts'/, f);
  for (const f of ['raceday.ts', 'score.ts', 'cost.ts']) assert.doesNotMatch(src(`src/lib/game/${f}`), /\bpaint\b.*\.paint/, f);
});
test('every invented firm has a paint of its own, on which its logo is read; none wears bare gold', () => {
  const codes = FIRMS.map((f) => rivalPaint(`rival:${f.key}`)); assert.ok(codes.every(isPaint)); assert.equal(new Set(codes).size, FIRMS.length); assert.equal(rivalPaint('kestrel'), undefined); assert.equal(rivalPaint('0123456789ab'), undefined);
  FIRMS.forEach((f, i) => { const p = readPaint(codes[i], f.mark); assert.ok(!['gold', 'chrome', 'copper'].includes(p.finish)); assert.ok(!lostPattern(p), f.key); for (const what of ['logo', 'name'] as const) { const q = letteringOn(p, f.mark, what); assert.ok(contrast(q.ink, q.ground) >= 4.5, `${f.key}: ${what}`); } });
});
test('the paint shop wears what is open and only shows what is locked; the card says that the paint is for looks, and a change of paint alone is sent', () => {
  const shop = src('src/game/paintshop.ts'), card = src('src/game/flyoff.ts'); assert.match(shop, /wearable\(p, open, worn\)/); assert.match(shop, /hooks\.show\(locked\(\) \? paintCode\(shown\) : null\)/); assert.match(shop, /PAINT_SAYS/); assert.match(PAINT_SAYS, /changes no flight, no score and no price/);
  assert.match(card, /wear: \(code\) => \{ hooks\.wear!\(code\); tally\('flyoff-paint'\); repaint\(\); \}/); assert.match(src('src/game/looktest.ts'), /wear: \(code\) => firm\(\)\.paint\(code\)/);
  assert.doesNotMatch(shop, /pounds|£/, 'no look is for sale');
});
test('a change of body or paint is sent when the hand has rested, and at once when the window or the page closes', () => {
  const s = src('src/game/flyoff.ts'); assert.match(s, /setTimeout\(sendRocket, restFor\(outs, endOf\(weekAt\(now\(\)\)\) - now\(\)\)\)/); assert.match(s, /soon = undefined; outs\+\+;/); assert.match(s, /sendWaiting = \(\) => \{ if \(soon\) sendRocket\(\); \}/);
  for (const when of [/document\.addEventListener\('close', sendWaiting, true\)/, /visibilityState === 'hidden'\) sendWaiting\(\)/, /addEventListener\('pagehide', sendWaiting\)/]) assert.match(s, when); assert.match(s, /keepalive: sent\.length < 20_000/);
});

test('an hour at the paint shop stays far under what the service takes in a day, whatever the rhythm of the hand', () => {
  assert.equal(restFor(0), 5000); assert.equal(restFor(99), 120_000); assert.equal(restFor(99, 60_000), 40_000); assert.equal(restFor(99, 10_000), 5000); // on Sunday night it does not wait past midnight
  for (let n = 0; n < 20; n++) assert.ok(restFor(n + 1) >= restFor(n)); let seed = 5; const u = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const mean of [1, 2, 4.5, 6, 10, 20]) { let t = 0, sent = 0; while (t < 3600) { const gap = -Math.log(1 - u()) * mean * 1000; t += gap / 1000; if (gap > restFor(sent)) sent++; } assert.ok(sent + 1 <= 0.5 * BODIES_A_DAY.browser, `a change every ${mean} s: ${sent} sendings`); }
});

test('a company whose books claim a look that it has not earned does not wear it, on the card, in a practice race or in an entry', () => {
  const mark = readMark(null), gold = readPaint('1.b4251c.e6e5df.b4251c.23272a.gf.lhu', mark), none = openPaint([]); assert.ok(!samePaint(wearable(gold, none, ownPaint(mark)), gold)); assert.equal(wearable(gold, none, ownPaint(mark)).nose, gold.nose); assert.equal(wearable(gold, none, ownPaint(mark)).finish, 'gloss');
  assert.ok(samePaint(wearable(gold, openPaint([{ kind: 'pattern', key: 'chequers' }, { kind: 'finish', key: 'gold' }]), ownPaint(mark)), gold)); assert.match(src('src/game/looktest.ts'), /makeFlyoff\(\{[^\n]*paint = earnedPaint\(c\?\.paint, mark\)/); assert.match(src('src/game/paintshop.ts'), /wearable\(p, open0, ownPaint\(mark\)\)/);
});

test('a name on the band can be read to its last letter from the front', () => {
  const wide = Number(/const NAME_WIDE = ([\d.]+);/.exec(src('src/game/rocketskin.ts'))![1]); assert.match(src('src/game/rocketskin.ts'), /w = band \? NAME_WIDE :/); assert.ok(Math.cos(wide / 2) > 0.5, 'a letter at the end is drawn at less than half its width'); assert.ok(wide > 1.8);
});
