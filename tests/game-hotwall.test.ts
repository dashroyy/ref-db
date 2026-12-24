import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RETENTION, retention } from '../src/lib/allowables.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { pLame } from '../src/lib/pv.ts';
import { CONTRACT, SANDBOX, burnBackOf, caseLimit, choose, randomDesign, setField } from '../src/lib/game/contract.ts';
import { RUBBER, STEEL, bondOf, wall } from '../src/lib/game/heat.ts';
import { LOADED, NOTHING_LEFT, behindThroat, heatRows, hotWall, sayLost, strengthLeft } from '../src/lib/game/hotwall.ts';
import { wallHeat } from '../src/lib/game/make.ts';
import { fire, metalOf, wallStrengths, type MotorDesign } from '../src/lib/game/motor.ts';
import type { Row } from '../src/lib/game/results.ts';
import { CASE_METALS } from '../src/lib/game/stock.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), off = (a: number, b: number, by: number, m = '') => assert.ok(Math.abs(a - b) <= by, `${m} ${a} vs ${b}`);
const of = (mat: string, wallT: number, insulation = 4.8) => ({ ...setField(choose(SANDBOX, 'caseMat', mat), 'wall', wallT, true), insulation }), steel = (t: number) => ({ ...SANDBOX, insulation: t });
const hot = (d: MotorDesign, tempC = 60) => { const bb = burnBackOf(d); return { d, bb, f: fire(d, { tempC, holds: true }, bb) }; }, bare = (d: MotorDesign) => { const { bb, f } = hot(d); return hotWall(d, f, bb.web); };

test('the strength that is left follows the curve of the family of the material library, and then falls to nothing', () => {
  for (const [k, m] of Object.entries(CASE_METALS)) {
    const d = choose(SANDBOX, 'caseMat', k); if (!m.lib) { assert.equal(strengthLeft(d, m.maxT), 1); assert.equal(strengthLeft(d, m.maxT + 0.1), 0); continue; } // wound: whole up to the fixed limit
    const fam = MATERIALS.find((q) => q.name === m.lib)!.family, [end, last] = RETENTION[fam].at(-1)!, none = NOTHING_LEFT[fam]; for (const T of [-40, 20, 60, 130, end]) assert.equal(strengthLeft(d, T), retention(fam, T), `${k} ${T}`);
    assert.ok(Number.isNaN(retention(fam, end + 1))); near(strengthLeft(d, end + 1e-6), last, 1e-6); near(strengthLeft(d, (end + none) / 2), last / 2, 1e-9); assert.equal(strengthLeft(d, none), 0); assert.equal(strengthLeft(d, 3000), 0); assert.ok(none > end);
  }
});

test('bare from ignition on the hottest day: cold when the burn ends, hot in the soak, and only very thin insulation burns through', () => {
  // °C when the burn ends, at the hottest and when (s), and the least strength ÷ pressure. Two other solvers gave the same
  const rows: [string, MotorDesign, number, number, number, number][] = [['steel 4.8', steel(4.8), 59, 247, 107, 1.75], ['steel 2.5', steel(2.5), 117, 391, 41, 1.7], ['steel 1.5', steel(1.5), 358, 526, 20, 1.63], ['steel 1.0', steel(1), 610, 655, 12, 1.5], ['2219', of('al2219', 4, 2.5), 87, 278, 56, 1.3], ['7075', of('aluminium', 3.5), 60, 206, 135, 2.14], ['carbon', of('carbon', 1.2), 59, 284, 87, 2.05], ['titanium', of('titanium', 2), 59, 244, 109, 1.79]];
  for (const [n, d, end, peak, when, least] of rows) { const h = bare(d); off(h.tube.end, end, 2, n); off(h.tube.peak, peak, 2, n); near(h.tube.when, when, 0.03, n); near(h.least, least, 0.01, n); assert.equal(h.tube.through, null, n); assert.equal(h.lost?.how ?? null, h.peak > metalOf(d).maxT ? 'over' : null, n); }
  const h = bare(steel(0.6)); assert.equal(h.lost!.how, 'through'); assert.equal(h.lost!.where, 'tube'); near(h.lost!.t, 3.9, 0.01); off(h.end, 870, 3); off(h.lost!.temp, 526, 5); assert.ok(h.lost!.after < -4 && h.tube.over! < h.lost!.t);
  // at that moment the strength that is left is just the pressure
  near(wallStrengths(steel(0.6)).case * strengthLeft(steel(0.6), h.lost!.temp), h.lost!.p, 1e-4);
});

test('it is the same wall as that of the heat model, and as wallHeat() of make.ts', () => {
  for (const d of [SANDBOX, CONTRACT.rival.design, steel(1), of('carbon', 1.2)]) { const { bb, f } = hot(d); for (const depth of [0, 0.6 * bb.web, bb.web]) assert.equal(hotWall(d, f, depth).peak, wallHeat(d, f, depth)); const h = hotWall(d, f), b = bondOf(d, f, metalOf(d).heat); for (const at of ['tube', 'ends'] as const) for (const k of ['peak', 'end', 'when', 'worn', 'char', 'skin'] as const) assert.equal(h[at][k], b[at][k]); assert.equal(h.hot, b.at); }
});

test('strength against pressure, moment by moment: what the case holds as built, where it is weakest, and not in the thin tail', () => {
  const { d, bb, f } = hot(SANDBOX), h = hotWall(d, f, bb.web), S = wallStrengths(d), weak = hotWall(d, f, bb.web, 400, { case: 0.9 * S.case, dome: S.dome }); near(weak.tube.least, 0.9 * h.tube.least, 1e-9); near(weak.ends.least, 0.9 * h.ends.least, 1e-9); assert.equal(weak.tube.peak, h.tube.peak);
  near(h.least, (S.case * strengthLeft(d, h.at.temp)) / h.at.p, 1e-9); near(h.at.p, f.peak, 0.01); // while the case is cold, the peak decides
  const flat = hotWall(d, f, 0, 400, { case: S.case, dome: 0.6 * S.dome }); assert.equal(flat.weak, 'ends'); assert.ok(hotWall(d, f, 0, 400, { case: 0.8 * S.case, dome: S.dome }).weak === 'tube'); // the domes count beyond the charge only, and the end of the tube there too
  // a wall that has no strength left when hardly any pressure is on it does not count
  const thin = hot(steel(1)), g = hotWall(thin.d, thin.f, thin.bb.web); assert.ok(g.at.p > LOADED * thin.f.peak); assert.ok(g.end > 600 && !g.tube.through);
  for (const e of [steel(0.6), steel(1)]) { const q = hot(e), a = hotWall(e, q.f, q.bb.web), b = hotWall(e, q.f, q.bb.web, undefined, undefined, 4); near(a.least, b.least, 0.01); assert.equal(a.lost!.how, b.lost!.how); off(a.lost!.t, b.lost!.t, 0.05); } // finer steps and cells change little
});

test('which of the two ends it was, when and where', () => {
  const said = (h: ReturnType<typeof bare>) => { const q = sayLost(h)!; return `${q.title}. ${q.say}`; };
  assert.equal(sayLost(bare(SANDBOX)), null); assert.match(said(bare(steel(0.6))), /^Burned through\. At 3\.9 s the case behind the charge was at 5\d\d °C.* MPa inside it\. The burn would have gone on for 4\.\d s\.$/);
  const al = bare(of('aluminium', 3.5)); assert.ok(al.lost!.after > 20 && al.lost!.p === 0); assert.match(said(al), /^It worked, but the case got too hot afterwards\. \d+ s after the burn the case behind the charge passed its limit of 120 °C\. It got to 20\d °C at 13\d s.*Nothing loaded the case then\.$/);
  const st = bare(steel(1)); assert.ok(st.lost!.how === 'over' && st.lost!.after < 0 && st.lost!.p > 2); assert.match(said(st), /^It held, but the case got too hot\. At 5\.\d s, with the pressure still on it.*always held at least 1\.50 times the pressure on it\.$/);
  // a lower limit of the customer is passed as well, and sooner; a wall under thin insulation at the ends says so
  const { d, bb, f } = hot(SANDBOX); assert.equal(hotWall(d, f, bb.web, 400).lost, null); const low = hotWall(d, f, bb.web, 120).lost!; assert.ok(low.how === 'over' && low.temp === 120); assert.ok(hotWall(d, f, bb.web, 100).lost!.t < low.t); const e = { ...SANDBOX, insulation: 6, endInsulation: 1.5 }, q = hot(e); assert.equal(hotWall(e, q.f).lost!.where, 'ends');
});

test('a wound case has no curve: its fixed limit counts in the burn as well', () => {
  const d = { ...of('carbon', 1.2), insulation: 1.2 }, h = bare(d); assert.equal(h.lost!.how, 'through'); near(h.lost!.temp, 120, 1e-3); off(h.tube.over!, h.lost!.t, 0.01); assert.equal(h.least, 0);
});

test('random designs with thin insulation: always one clear answer, and no number is missing', () => {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, seen = new Set<string>();
  for (let i = 0; i < 60; i++) { const e = randomDesign(r), d = { ...e, insulation: Math.max(0.3, e.insulation * (0.15 + 0.85 * r())), endInsulation: undefined }, { bb, f } = hot(d, i % 2 ? 60 : -40);
    for (const depth of [0, bb.web]) { const h = hotWall(d, f, depth); seen.add(h.lost?.how ?? 'held'); for (const v of [h.least, h.end, h.peak, h.when, h.at.t, h.at.temp, h.at.p]) assert.ok(Number.isFinite(v)); assert.ok(h.when >= 0 && h.end <= h.peak + 1e-9 && h.least >= 0);
      assert.equal(h.lost?.how === 'through', h.least < 1); if (h.least >= 1) assert.equal(!!h.lost, h.peak > h.limit); if (h.lost) { near(h.lost.after, h.lost.t - h.burnEnd, 1e-9); assert.ok(sayLost(h)!.say.length > 60); } } }
  assert.deepEqual([...seen].sort(), ['held', 'over', 'through']);
  const boom = fire({ ...SANDBOX, uts: 300 }, { tempC: 20 }); assert.ok(boom.burst); const h = hotWall(SANDBOX, boom, 40); assert.ok(Number.isFinite(h.least) && Number.isFinite(h.peak)); // a motor that burst at once
});

test('the rows of the results: both moments side by side, the least margin of the hot case, and the metal behind the throat for information', () => {
  const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  const rowsOf = (d: MotorDesign, tempC = 20) => { const bb = burnBackOf(d), at = (T: number) => fire(d, { tempC: T, holds: true }, bb); return heatRows({ d, f: at(tempC), hot: at(60), web: bb.web, limit: caseLimit(d), tHot: '+60 °C' }, row); };
  const rows = rowsOf(SANDBOX), by = Object.fromEntries(rows.map((q) => [q.key, q])), b = bondOf(SANDBOX, hot(SANDBOX, 20).f), worst = hotWall(SANDBOX, hot(SANDBOX).f, 0, caseLimit(SANDBOX)); assert.deepEqual(rows.map((q) => q.key), ['bond', 'ends', 'hotwall', 'throatmetal']); assert.ok(rows.every((q) => q.group === 'Heat'));
  assert.equal(by.bond.value, `${b.tube.end.toFixed(0)} °C, then ${b.tube.peak.toFixed(0)} °C`); assert.equal(by.ends.value, `${b.ends.end.toFixed(0)} °C, then ${b.ends.peak.toFixed(0)} °C`); assert.match(by.bond.how[0], /\+60 °C: 59 °C when the burn ends, and 142 °C at 11\d s\. Limit used here: \d+ °C/); assert.equal(by.hotwall.value, worst.least.toFixed(2)); assert.match(by.hotwall.how[1], /0\.80 at 400 °C, 0\.62 at 500 °C, 0\.38 at 600 °C.*900 °C \(a game value\)/); assert.match(by.hotwall.how[2], /no jet of gas/);
  const throat = behindThroat(SANDBOX, hot(SANDBOX, 20).f); assert.equal(by.throatmetal.value, `${throat.peak.toFixed(0)} °C`); assert.equal(by.throatmetal.mark, undefined); assert.match(by.throatmetal.say, /one-dimensional; nothing loads the metal then/); assert.match(by.throatmetal.how[1], /there are 36 mm³ of insert\. A flat plate as thick would have 23\./);
  assert.equal(by.bond.mark, 'ok'); assert.equal(Object.fromEntries(rowsOf(steel(0.6)).map((q) => [q.key, q])).bond.mark, 'bad'); assert.match(rowsOf(of('carbon', 1.2))[2].how[1], /no curve/); assert.match(rowsOf({ ...SANDBOX, insulation: 14 }, 60)[1].say, /before the firing/); assert.match(rowsOf(steel(0.6))[2].how[2], /burns through at \d/);
  for (const d of [SANDBOX, steel(0.6), of('carbon', 1.2), of('inconel', 1.2), CONTRACT.rival.design]) for (const T of [-40, 60]) for (const q of rowsOf(d, T)) assert.doesNotMatch(`${q.value} ${q.say} ${q.how.join(' ')}`, /NaN|Infinity|undefined|null|-\d/, q.key);
});

test('the insulation page: its retention curves are those of the allowables calculator, and its worked example is this heat model', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/insulation.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), line = (fam: string) => [100, 200, 300, 400, 500, 600].map((T) => { const k = retention(fam, T); return Number.isNaN(k) ? '–' : k.toFixed(2); }).join(' | ');
  for (const [n, fam] of [['Steels', 'steel'], ['Titanium alloys', 'ti'], ['Aluminium alloys', 'al']]) assert.ok(page.includes(`| ${n} | ${line(fam)} |`), `${n} | ${line(fam)}`);
  const cold = pLame(1520 * 0.9, 98.8, 100), te = 8, p = 9; near(cold, 16.5, 0.002); const some = (a: number, b: number, n: number, k: number) => Array.from({ length: n }, (_, i) => a + (b - a) * ((i + 1) / n) ** k);
  const run = (t: number, from: number) => { const times = [0, ...(from ? some(0, from, 10, 1) : []), ...some(from, te, 400, 1.5), ...some(te, 600, 400, 2.2)], T = wall([{ m: RUBBER, t, n: 120 }, { m: STEEL, t: 1.2, n: 8 }], times, (x) => (x >= from && x < te ? 1000 : 0), 60, 120, 0.85, 2800, () => 0.025).map((r) => r[120]), end = times.findIndex((x) => x >= te - 1e-9), top = T.reduce((a, v, i) => (v > T[a] ? i : a), 0), holds = T.slice(0, end + 1).map((v) => (cold * strengthLeft(SANDBOX, v)) / p), gone = holds.findIndex((v) => v < 1); return { end: T[end], peak: T[top], when: times[top], least: Math.min(...holds), gone: times[gone], at: T[gone] }; };
  for (const [t, from, name] of [[4.8, 7.5, '4.8 mm, covered'], [4.8, 0, '4.8 mm, bare'], [2.5, 0, '2.5 mm, bare'], [1.5, 0, '1.5 mm, bare']] as const) { const q = run(t, from), m = page.match(new RegExp(`\\| ${name.replace('.', '\\.')} \\| (\\d+) °C \\| (\\d+) °C, after (\\d+) s \\| ([\\d.]+) \\|`))!; assert.ok(m, name); [q.end, q.peak, q.when, q.least].forEach((v, i) => off(+m[i + 1], v, i === 3 ? 0.006 : 1, name)); }
  const q = run(1, 0), m = page.match(/\| 1\.0 mm, bare \| burns through after ([\d.]+) s, at (\d+) °C \|/)!; off(+m[1], q.gone, 0.06); off(+m[2], q.at, 2); near(strengthLeft(SANDBOX, +m[2]), 0.54, 0.01); assert.ok(page.includes('it keeps 54% of its strength'));
});
