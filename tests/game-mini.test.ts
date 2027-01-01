// The small motor of a phone (src/game/mini.ts), and the words that help to put a broken line right: in the list of options, under a missed line, and in the plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, SANDBOX, review } from '../src/lib/game/contract.ts';
import { curesOf } from '../src/lib/game/begin.ts';
import { setMake } from '../src/lib/game/make.ts';
import { madeBy } from '../src/lib/game/making.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { overall } from '../src/lib/game/outline.ts';
import { startFor } from '../src/lib/game/orders.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), look = src('game/looktest.ts'), mini = src('game/mini.ts');
// scaleOf is plain arithmetic, but its file wants a page: so it is taken out of the file and run on its own
const HIGH = +/const HIGH = (\d+);/.exec(mini)![1], body = /export const scaleOf = \(.*?\) => (\{.*\});/.exec(mini)![1], scaleOf = new Function('d', 'w', 'was', 'overall', 'HIGH', body) as (d: object, w: number, was: number, o: typeof overall, h: number) => number, scale = (d: object, w: number, was: number) => scaleOf(d, w, was, overall, HIGH);

test('the small motor fits its box at every size, and a longer motor looks longer', () => {
  for (const [L, od] of [[200, 60], [900, 200], [4000, 300], [300, 1000]]) for (const w of [320, 390, 430]) { const d = { ...SANDBOX, grainLength: L, caseOd: od }, k = scale(d, w, 0), o = overall(d); assert.ok(o.length * k <= w - 27.9 && o.dia * k <= HIGH - 7.9, `${L} × ${od} on ${w}`); }
  const long = { ...SANDBOX, caseOd: 90, grainLength: 2000 }, k = scale(long, 390, 0), less = { ...long, grainLength: 1900 }; assert.equal(scale(less, 390, k), k, 'the scale stays while the size is moved');
  assert.ok(scale({ ...long, grainLength: 300 }, 390, k) > k, 'a motor that has become small gets a larger scale'); assert.ok(scale({ ...long, grainLength: 2600 }, 390, k) < k, 'and one that no longer fits a smaller one');
});
test('it is wired: only on a phone that stands upright, at the bench, over the sizes, and nothing is drawn while it is hidden', () => {
  assert.match(mini, /phone\(\) && !document\.documentElement\.classList\.contains\('low'\) && hooks\.wanted\(\)/); assert.match(mini, /if \(box\.hidden \|\| !d\) return/); assert.match(look, /wanted: \(\) => mode === 'studio' && !making && !document\.body\.dataset\.pick/); assert.match(look, /KEEN = \['Peak pressure', 'Impulse', 'Total mass'\]/);
  assert.match(page, /html\.phone:not\(\.low\) \.tools\.range \{ order: -5; \}/, 'directly under the picture, so that infrared and strain can be chosen while the motor burns'); assert.match(page, /body\[data-hot='yes'\] :is\(#call, #b-replay\) \{ display: none; \}/); assert.match(look, /document\.body\.dataset\.hot = hot/);
});
test('an option that breaks a line names it, and the rows that can put it right again', () => {
  const pick = src('game/picker.ts'); assert.match(pick, /rowSays\(\{ key: c!\.key, own, d: e\.d!, now: lines\(n\)!, to: e\.lines, bid:/); assert.match(src('lib/game/listed.ts'), /`misses \$\{shorts\(off\)\}`, more: \[limit, moved\]\.filter\(Boolean\)\.join\('; '\),/); // the row names the lines and the rows that move them (listed.ts) assert.match(pick, /This can often be put right afterwards\. What moves/); assert.ok(!/smaller|larger|thicker|thinner|more of|less of/.test(/This can often[^`]*`/.exec(pick)![0]), 'no direction');
  const d = startFor(CONTRACT), c = choiceOf('caseMat'); let seen = 0; for (const o of c.options) { const e = c.set(d, o.v); for (const l of review(e, undefined, CONTRACT).checks) if (!l.pass) { seen++; assert.ok(curesOf(l.key, e).some((q) => q.key !== 'caseMat'), `${o.v}: ${l.key}`); } } assert.ok(seen > 4);
});
test('the plan says what was inspected: the case or the charge', () => {
  assert.match(madeBy(setMake(SANDBOX, { look: 'rt' })), /, case inspected by X-ray, /); assert.match(madeBy(setMake(SANDBOX, { look: 'none' })), /, case not inspected, /); assert.match(madeBy(setMake(SANDBOX, { look: 'both' })), /inspected by X-ray and ultrasonic/); assert.match(src('game/makepage.ts'), /Charge \$\{makeOf\(d\)\.charge === 'none' \? 'not inspected'/);
});
