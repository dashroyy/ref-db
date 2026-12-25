// The comparison of four motors on the page about trade studies: its numbers are those of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHOICES } from '../src/lib/game/options.ts';
import { factsOf, swap } from '../src/lib/game/swap.ts';
import { MOST_DELIVERED, allDelivered, putDelivered, readDelivered } from '../src/lib/game/delivered.ts';
import { sameDesign } from '../src/lib/game/link.ts';
import { overall } from '../src/lib/game/outline.ts';
import { sideBySide } from '../src/lib/game/sketch.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const page = readFileSync(new URL('../src/content/docs/materials/trade-study.mdx', import.meta.url), 'utf8');
const base = buildTemplate(TEMPLATES.find((t) => t.key === 'work')!), choice = (k: string) => CHOICES.find((c) => c.key === k)!;
const FOUR = [['Star, steel case', 'port', 'star'], ['Round bore', 'port', 'circular'], ['Slotted', 'port', 'slots'], ['Wound carbon case', 'caseMat', 'carbon']] as const;
const motor = (k: string, v: string, fair: boolean) => { const d = swap(base, choice(k), v, fair).design; return { d, f: factsOf(d) }; };

test('trade study: the tables of the four motors are what the game gives', () => {
  for (const fair of [false, true]) for (const [name, k, v] of FOUR) {
    const { d, f } = motor(k, v, fair), cells = [name, ...(fair ? [d.throatD.toFixed(1), d.wall.toFixed(2)] : []), f.peak.toFixed(1), (f.hold / f.peak).toFixed(2), f.mass.toFixed(1), f.impulse.toFixed(1), (f.impulse / f.mass).toFixed(2 + 1), ...(fair ? [f.mean.toFixed(1), f.time.toFixed(1)] : [])], row = `| ${cells.join(' | ')} |`;
    assert.ok(page.includes(row), row);
  }
});

test('trade study: what the text says of them', () => {
  const each = (fair: boolean) => FOUR.map(([, k, v]) => { const { f } = motor(k, v, fair); return f.impulse / f.mass; }), asIs = each(false), fair = each(true), more = (a: number[], i: number) => `${(100 * (a[i] / a[0] - 1)).toFixed(1).replace('-', '−')}%`;
  assert.ok(asIs[1] < asIs[0] && fair[1] > fair[0], 'the round bore and the star change places');
  for (const s of [more(asIs, 2), more(fair, 2), more(fair, 3)]) assert.ok(page.includes(s), s);
  // the same basis: one peak pressure and one strength
  for (const [, k, v] of FOUR) { const { f } = motor(k, v, true), was = factsOf(base); assert.ok(Math.abs(f.peak / was.peak - 1) < 0.01 && f.hold / was.hold > 0.999 && f.hold / was.hold < 1.02); }
});

test('side by side, all motors are drawn to one scale, or each says how much larger it is drawn', () => {
  const all = [buildTemplate(TEMPLATES.find((t) => t.key === 'bench')!), base, buildTemplate(TEMPLATES.find((t) => t.key === 'giant')!)], box = (s: string) => /viewBox="([^"]+)"/.exec(s)![1].split(' ').map(Number);
  for (const wide of [2, 4, 9]) {
    const one = sideBySide(all, true, wide), each = sideBySide(all, false, wide); assert.equal(new Set(one.map((c) => box(c.svg)[2].toFixed(6))).size, 1); assert.ok(one.every((c) => c.times === 1));
    each.forEach((c, i) => { const [x, , W, H] = box(c.svg), d = all[i], long = overall(d); assert.ok(Math.abs(W / H - wide) < 1e-9); assert.ok(Math.abs(c.times - box(one[i].svg)[2] / W) < 1e-9); assert.ok(W >= long.length && H >= d.caseOd && (W < 1.3 * long.length || H < 1.6 * d.caseOd), `${i}`); assert.ok(x <= long.head && x + W >= long.exitX - 1e-6); }); assert.ok(each[0].times > 10 && each[2].times === 1);
  }
});
test('the motors that customers took are kept once for each order, the better one, and read back', () => {
  const m = (code: string, total: number, d = base) => ({ code, title: 'A motor', total, d }), a = putDelivered(putDelivered([], m('c-1', 60)), m('1-abc', 70)); assert.deepEqual(putDelivered(a, m('c-1', 50)), a); const b = putDelivered(a, m('c-1', 80)); assert.deepEqual(b.map((q) => [q.code, q.total]), [['1-abc', 70], ['c-1', 80]]);
  const back = readDelivered(JSON.stringify(b)); assert.equal(back.length, 2); assert.ok(sameDesign(back[1].d, base)); assert.deepEqual(readDelivered('nonsense'), []); assert.deepEqual(readDelivered(JSON.stringify([null, 3, { code: 'x' }, { code: 'x', total: 1, d: {} }])), []); let many = b; for (let i = 0; i < 70; i++) many = putDelivered(many, m(`2-${i}`, 60)); assert.equal(many.length, MOST_DELIVERED); assert.equal(many[many.length - 1].code, '2-69'); const old = putDelivered([], m('c-1', 80)), now = putDelivered(old, { ...m('c-1', 60), v: 5 }); assert.deepEqual([now.length, now[0].total, readDelivered(JSON.stringify(now))[0].v], [1, 60, 5], 'one from an earlier version makes way'); assert.equal(putDelivered(now, { ...m('c-1', 50), v: 5 })[0].total, 60);
  const list = allDelivered(b, [{ code: 'c-1', title: 'A', total: 80 }, { code: 'c-2', title: 'B', total: 61 }, { code: 'c-3', title: 'C', total: 62 }], [{ code: 'c-2', d: base }, { code: 'c-1', d: base }]); assert.deepEqual(list.map((q) => [q.code, !!q.left]), [['c-2', true], ['1-abc', false], ['c-1', false]]);
});

test('a delivered motor keeps the batch that it was delivered in, and an older one takes the number from the books', () => {
  const made = { qty: 4, cost: 10068.4, days: 71 }, m = (code: string, more = {}) => ({ code, title: 'A motor', total: 70, d: base, ...more }), list = [m('c-7', { made }), m('c-8')];
  assert.deepEqual(readDelivered(JSON.stringify(list)).map((q) => q.made), [made, undefined]);
  for (const bad of [{ qty: 4 }, { ...made, cost: null }, { ...made, days: -1 }, 'four']) assert.equal(readDelivered(JSON.stringify([m('c-7', { made: bad })]))[0].made, undefined, 'half a batch is none');
  const done = ['c-7', 'c-8', 'c-9'].map((code, i) => ({ code, title: 'A motor', total: 70, money: { qty: [99, 10, 30][i] } })), all = allDelivered(list, done, [{ code: 'c-9', d: base }]);
  assert.deepEqual(all.map((q) => [q.code, q.made?.qty, q.qty]), [['c-9', undefined, 30], ['c-7', 4, undefined], ['c-8', undefined, 10]]);
});
