import test from 'node:test';
import assert from 'node:assert/strict';
import { wearIndex } from '../src/lib/game/erosion.ts';
import { DOT, FIRST, LINE, axesOf, briefOf, chartOf, nextOf, sayValue, withUnit, type Chart } from '../src/lib/game/ashby.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { CASE, CHARGE, HOT } from '../src/lib/game/cost.ts';
import { CHOICES, choiceOf, type Choice, type Option } from '../src/lib/game/options.ts';
import { withMixes } from '../src/lib/game/ownmix.ts';
import { CASE_METALS, INSERTS, INSULATION, TOUGH } from '../src/lib/game/stock.ts';

/** The widths of the signs in the font of the page, at 12 px and weight 500, as the browser measured them. */
const SIGNS: [string, number][] = [[' ', 2.4], ['1', 3.71], ['0', 6.08], ['234569', 6.06], ['78', 5.74], ['-*', 4.55], ['/', 4.74], [',.', 2.86], ['…', 9.7], ['Il', 2.88], ['ij', 2.8], ['AKQRG', 6.49], ['BCDOP', 6.53], ['EFL', 6.18], ['HU', 6.72], ['JSTXYVZ', 6.35], ['MN', 7.48], ['W', 9.14], ['abdeghknopqu', 5.96], ['csxvyz', 5.64], ['frt', 4.09], ['m', 8.9], ['w', 7.91], ['−', 5.62]];
const wide = (text: string) => Array.from(text).reduce((s, q) => s + (SIGNS.find(([some]) => some.includes(q))?.[1] ?? 9.7), 0), lists = CHOICES.filter((c) => axesOf(c).length);
const own = Array.from({ length: 12 }, (_, i) => ({ name: ['Slow grey', 'A name of twenty-eight signs', 'Mix', 'Winter mix 2', 'Long burn', 'WWWWWWWWWWWWWWWW', 'Test 8', 'Kick, first try', 'Cool one', 'Batch 14 of June', 'Second to last', 'Last'][i], base: 'abcdefghijkl'[(i * 5) % 12], burn: { r7: 4 + i * 0.7, n: 0.25 + i * 0.02 }, mix: { cStar: 1420 + i * 12, tFlame: 2500 + 80 * ((i * 7) % 12) } })), many = withMixes(choiceOf('propellant'), own, SANDBOX);
const box = (c: Chart, i: number, k: number) => { const p = c.points[i]; return [p.tx - p.w / 2, p.ty - (LINE * k) / 2, p.tx + p.w / 2, p.ty + (LINE * k) / 2]; }, meet = (a: number[], b: number[]) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01;
const axis = (c: Choice, key: string) => axesOf(c).find((a) => a.key === key) ?? assert.fail(`${c.key} ${key}`), option = (c: Choice, v: string) => c.options.find((o) => o.v === v)!;

test('a chart is there for the materials and the propellants, and its numbers are those of the lists', () => {
  assert.deepEqual(lists.map((c) => c.key).sort(), ['caseMat', 'closureMat', 'coneMat', 'insert', 'insul', 'propellant', 'sealMat']);
  for (const c of [...lists, many]) { const all = axesOf(c); assert.ok(all.length > 1 && new Set(all.map((a) => a.key)).size === all.length); assert.ok(FIRST[c.key][0] !== FIRST[c.key][1] && FIRST[c.key].every((k) => all.some((a) => a.key === k)), c.key); for (const a of all) for (const o of c.options) { const v = a.of(o); if (a.key === 'tough' && !(o.v in TOUGH)) assert.equal(v, undefined, o.v); else assert.ok(Number.isFinite(v), `${c.key} ${a.key} ${o.v}`); } }
  const c = choiceOf('caseMat'), d6ac = Object.fromEntries(axesOf(c).map((a) => [a.key, a.of(option(c, 'd6ac'))])); assert.deepEqual({ ...d6ac, light: Math.round(d6ac.light!) }, { density: 7850, strength: 1520, light: 194, tough: 70, hot: 400, k: 43, price: CASE.d6ac[0] });
  assert.equal(axis(choiceOf('insert'), 'price').of(option(choiceOf('insert'), 'pyro')), HOT.pyro[0]); assert.equal(axis(choiceOf('insert'), 'wear').of(option(choiceOf('insert'), 'cc')), wearIndex(INSERTS.cc)); assert.equal(axis(choiceOf('coneMat'), 'wear').of(option(choiceOf('coneMat'), 'cphen')), 1); assert.equal(axis(choiceOf('propellant'), 'attack').of(option(choiceOf('propellant'), 'a')), 1);
  const [first] = many.options; assert.ok(first.made && Math.abs(axis(many, 'rate').of(first)! - 4) < 1e-9 && axis(many, 'cstar').of(first) === 1420); assert.equal(axis(many, 'price').of(first), CHARGE.a[0]); // an own propellant has its own numbers, and costs what the listed one costs that it was made from
});

test('a number that is a game value has its star on the chart, and only that one', () => {
  const star = (key: string, a: string) => { const c = choiceOf(key); return c.options.filter((o) => axis(c, a).star?.(o)).map((o) => o.v); };
  assert.deepEqual(star('caseMat', 'hot'), ['glass']); assert.deepEqual(star('caseMat', 'density'), []); assert.deepEqual(star('insul', 'hot'), Object.keys(INSULATION).filter((v) => INSULATION[v].game?.includes('char'))); assert.deepEqual([star('insert', 'wear').length, star('coneMat', 'wear').length, star('propellant', 'attack').length], [9, 6, 12]); /* what the game works out with its own numbers */
  const c = choiceOf('insul'), q = chartOf(c, axis(c, 'density'), axis(c, 'wear'), { W: 303, H: 330 }, wide, 'epdm')!; assert.deepEqual(q.points.filter((p) => p.name.endsWith('*')).map((p) => p.o.v), ['cork', 'cotton']); assert.ok(chartOf(c, axis(c, 'density'), axis(c, 'price'), { W: 303, H: 330 }, wide)!.points.every((p) => !p.name.includes('*')));
  assert.equal(withUnit(axis(c, 'price'), 12), '£12/kg'); assert.equal(withUnit(axis(c, 'wear'), 0.35, true), '0.35* mm/s'); assert.equal(sayValue(-20), '−20'); assert.equal(sayValue(7850), '7850'); assert.equal(sayValue(19300), '19,300'); assert.equal(sayValue(17012.4), '17,012');
});

test('every option is named on every chart, and no name lies on another, on a foreign point or outside', () => {
  let away = 0, n = 0; for (const c of [...lists, many]) for (const [W, H, k] of [[269, 220, 1], [303, 330, 1], [360, 260, 13 / 12]]) for (const x of axesOf(c)) for (const y of axesOf(c)) {
    if (x === y) continue; const now = c.options[(W + n) % c.options.length].v, q = chartOf(c, x, y, { W, H, k }, (s) => k * wide(s), now)!, id = `${c.key} ${x.key} ${y.key} ${W}×${H}`; n++;
    assert.deepEqual([...q.points.map((p) => p.o.v), ...q.without.map((o) => o.v)].sort(), c.options.map((o) => o.v).sort(), id); assert.ok(q.without.every((o) => x.of(o) === undefined || y.of(o) === undefined), id);
    const boxes = q.points.map((_, i) => box(q, i, k)); boxes.forEach((b, i) => {
      assert.ok(b[0] >= q.box[0] && b[2] <= q.box[2] + 0.01 && b[1] >= q.box[1] && b[3] <= q.box[3], `${id}: ${q.points[i].name} is outside`); boxes.forEach((e, j) => j <= i || assert.ok(!meet(b, e), `${id}: ${q.points[i].name} on ${q.points[j].name}`));
      q.points.forEach((p, j) => { if (j !== i) assert.ok(!meet(b, [p.x - DOT * k, p.y - DOT * k, p.x + DOT * k, p.y + DOT * k]), `${id}: ${q.points[i].name} on the point of ${p.name}`); assert.ok(j === i || Math.hypot(p.x - q.points[i].x, p.y - q.points[i].y) > 2 * DOT * k, `${id}: two points as one`); });
      const p = q.points[i], far = Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[2]), Math.max(b[1] - p.y, 0, p.y - b[3])); assert.ok(p.line ? far > 9 * k - 0.01 : far <= 9 * k + 0.01, `${id}: ${p.name} is far from its point, without a line`); if (p.line) away++;
    });
    assert.ok(q.points.every((p) => Math.hypot(p.x - q.x.at(p.vx), p.y - q.y.at(p.vy)) < 26 * k), `${id}: a point far from its place`);
  }
  assert.ok(n > 500 && away > 100, `${n} ${away}`);
});

test('at the size of the page a chart reads like one in a book: names beside their points, few lines, and none of them across a name', () => {
  const c = choiceOf('caseMat'), size = { W: 303, H: 313 }, crosses = ([x0, y0, x1, y1]: number[], b: number[]) => Array.from({ length: 41 }, (_, i) => [x0 + ((x1 - x0) * i) / 40, y0 + ((y1 - y0) * i) / 40]).some(([x, y]) => x > b[0] + 0.5 && x < b[2] - 0.5 && y > b[1] + 0.5 && y < b[3] - 0.5); let n = 0, away = 0, over = 0;
  for (const x of axesOf(c)) for (const y of axesOf(c)) { if (x === y) continue; const q = chartOf(c, x, y, size, wide, 'd6ac')!; n++; q.points.forEach((p, i) => { if (!p.line) return; away++; q.points.forEach((_, j) => { if (j !== i && crosses(p.line!, box(q, j, 1))) over++; }); }); }
  assert.ok(away < 4 * n && over < 0.05 * n, `${n} charts, ${away} lines, ${over} across a name`);
  // the steels stand over each other at the heavy end of the first chart, and their names have room to the right of them
  const q = chartOf(c, axis(c, 'density'), axis(c, 'strength'), size, wide, 'd6ac')!, steels = q.points.filter((p) => p.vx > 7000); assert.equal(steels.length, 8); assert.ok(steels.filter((p) => !p.line && p.tx - p.w / 2 > p.x).length >= 6, steels.map((p) => `${p.name} ${(p.tx - p.x).toFixed(0)}`).join()); assert.ok(q.points.filter((p) => p.line).length <= 3);
});

test('names of the player\'s own are cut before they crowd the chart, and a listed one never is', () => {
  const [first, long] = many.options; assert.equal(briefOf(many, first), 'Slow grey'); assert.equal(briefOf(many, long), 'A name of twent…'); assert.equal(briefOf(many, long, 9), 'A name o…'); assert.equal(briefOf(many, option(many, 'a')), 'A');
  for (const c of lists) for (const o of c.options) assert.ok(!briefOf(c, o, 9).includes('…') && Array.from(briefOf(c, o)).length <= 16, `${c.key} ${o.v}`); for (const c of lists) assert.equal(new Set(c.options.map((o) => briefOf(c, o))).size, c.options.length, `${c.key}: two options with one name`);
});

test('the marks along the axes are round, in order and apart from each other', () => {
  for (const c of lists) for (const x of axesOf(c)) for (const y of axesOf(c)) { if (x === y) continue; const q = chartOf(c, x, y, { W: 303, H: 300 }, wide)!; for (const [s, a, b, room] of [[q.x, q.box[0], q.box[2], 0], [q.y, q.box[1], q.box[3], 24]] as const) {
    const id = `${c.key} ${s.axis.key}`; assert.ok(s.ticks.length > 1, id); s.ticks.forEach((t, i) => { assert.ok(t.at >= a - 0.01 && t.at <= b + 0.01, id); assert.ok(Math.abs(s.back(t.at) / (t.v || 1) - (t.v ? 1 : 0)) < 1e-6 || t.v === 0, id); assert.ok(String(+t.v.toPrecision(3)) === String(t.v), `${id} ${t.v}`); if (i) assert.ok(Math.abs(t.at - s.ticks[i - 1].at) >= (room || (wide(sayValue(t.v)) + wide(sayValue(s.ticks[i - 1].v))) / 2 + 3), id); });
    assert.ok(s.log === (!s.axis.even && Math.min(...c.options.map((o) => s.axis.of(o) ?? Infinity)) > 0 && (() => { const v = q.points.map((p) => (s === q.x ? p.vx : p.vy)); return Math.max(...v) / Math.min(...v) > 4; })()), id);
  } }
});

test('the dashed line divides the options as the page says', () => {
  const c = choiceOf('caseMat'), line = (x: string, y: string, now: string) => chartOf(c, axis(c, x), axis(c, y), { W: 303, H: 330 }, wide, now)!, worth: [string, string, (o: Option) => number][] = [['density', 'strength', (o) => CASE_METALS[o.v].uts / CASE_METALS[o.v].rho], ['strength', 'tough', (o) => TOUGH[o.v].kic / CASE_METALS[o.v].uts]];
  for (const [x, y, of] of worth) for (const now of ['d6ac', 'aluminium', 'titanium']) { const q = line(x, y, now), g = q.guide!, own = q.points.find((p) => p.o.v === now)!; assert.ok(g.say.includes(briefOf(c, own.o)));
    for (const [px, py] of g.line) assert.ok(Math.abs(q.y.back(py) / q.x.back(px) / (own.vy / own.vx) - 1) < 1e-6); let seen = 0;
    for (const p of q.points) { const px = q.x.at(p.vx), at = g.line.reduce((a, b) => (Math.abs(b[0] - px) < Math.abs(a[0] - px) ? b : a)); if (p === own || Math.abs(at[0] - px) > 1.5 || Math.abs(of(p.o) / of(own.o) - 1) < 0.05) continue; seen++; assert.equal(q.y.at(p.vy) < at[1], of(p.o) > of(own.o), `${p.name} against ${now}`); } assert.ok(seen > 4, `${x} ${y} ${now}: ${seen}`); }
  assert.equal(line('strength', 'tough', 'carbon').guide, null); assert.equal(line('strength', 'density', 'd6ac').guide, null); // a wound case has no toughness, and the other way round the sentence would be wrong
});

test('the arrow keys reach every point, along either axis', () => {
  for (const c of [...lists, many]) { const [x, y] = FIRST[c.key], q = chartOf(c, axis(c, x), axis(c, y), { W: 303, H: 330 }, wide, c.options[0].v)!, n = q.points.length;
    for (const [key, back] of [['ArrowRight', 'ArrowLeft'], ['ArrowUp', 'ArrowDown']]) { let at = key === 'ArrowRight' ? nextOf(q, '', 'Home')! : [...q.points].sort((p, r) => r.y - p.y || q.points.indexOf(p) - q.points.indexOf(r))[0].o.v; const from = at, seen = new Set([at]); for (let i = 1; i < n; i++) { at = nextOf(q, at, key)!; seen.add(at); } assert.equal(seen.size, n, `${c.key} ${key}`); assert.equal(nextOf(q, at, key), at); for (let i = 1; i < n; i++) at = nextOf(q, at, back)!; assert.equal(at, from); }
    assert.equal(nextOf(q, nextOf(q, '', 'Home')!, 'ArrowLeft'), nextOf(q, '', 'Home')); assert.equal(nextOf(q, 'd6ac', 'a'), null); }
});
