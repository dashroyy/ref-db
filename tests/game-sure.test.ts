// How far the readings can be trusted, second part: is the ± in the results right? It is held against some hundred firings with every input at random, against the batches of the game, and against a table
// of NASA for real motors. What it says in words, and that a contract gives nothing away, comes after that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gauss, rng } from '../src/lib/stack.ts';
import { powers, rss, type Cause, type Result } from '../src/lib/spread.ts';
import { CONTRACT, OPENING, SANDBOX, SCATTER, burnBackOf, maxExpected, setField, sizeThroat, tidy } from '../src/lib/game/contract.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { basisOf, LOT, makeUnit } from '../src/lib/game/make.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { fire, metalOf, propOf, type FiringConditions, type MotorDesign } from '../src/lib/game/motor.ts';
import { action, resultsOf, type Of } from '../src/lib/game/results.ts';
import { READINGS, inputsOf, largest, modelOf, sureOf, withSure, type Key, type Off, type Reading } from '../src/lib/game/sure.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const of = (e: Partial<MotorDesign>, peak = 7) => sizeThroat(tidy({ ...SANDBOX, ...e } as MotorDesign), peak), made = (key: string) => buildTemplate(TEMPLATES.find((t) => t.key === key)!);
const at = (d: MotorDesign, tempC = 20, cond?: FiringConditions): Of => { const bb = burnBackOf(d); return { d, bb, tempC, f: fire(d, cond ?? { tempC, holds: true }, bb), dry: massOf(d, 0).dry, ...(cond ? { cond } : {}) }; };
const g3 = (r: () => number) => Math.max(-3, Math.min(3, gauss(r))), spreadOf = (v: number[]) => { const mean = v.reduce((a, b) => a + b, 0) / v.length; return { mean, sd: Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length - 1)) }; };
const within = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) <= share, `${what}: ${a} against ${b} (${(100 * (a / b - 1)).toFixed(1)}%)`);

test('each ± is that of 300 firings with every input at random', () => {
  const round = of({ port: { kind: 'circular', d: 70 } } as Partial<MotorDesign>); // the flame gets to all of its case at once, at the end
  for (const [name, d, tempC] of [['sandbox', SANDBOX, 20], ['opening, hot', OPENING, 60], ['round bore', round, 20]] as const) {
    const n = at(d, tempC), s = sureOf(n), m = modelOf(n), r = rng(11), got = Object.fromEntries(READINGS.map((k) => [k, [] as number[]])) as Record<Reading, number[]>;
    for (let i = 0; i < 300; i++) { const v = m.at(Object.fromEntries(m.inputs.map((q) => [q.key, g3(r)])) as Off); for (const k of READINGS) got[k].push(v[k]); }
    for (const k of READINGS) { const q = spreadOf(got[k]); within(s[k].sd, q.sd, 0.15, `${name}, ${k}, one standard deviation`); assert.ok(Math.abs(q.mean - s[k].value) < 0.3 * q.sd, `${name}, ${k}: the middle of the firings lies at ${q.mean}, and the model says ${s[k].value}`); } // 300 firings tell a standard deviation to 4%
  }
});

test('what motors of one drawing differ by is what the motors of the game scatter by, and those of one lot by less', () => {
  const n = at(SANDBOX), s = sureOf(n), b = basisOf(SANDBOX, n.bb, -40, 60), shell = massOf(SANDBOX, 0).parts.case, got: Record<'peak' | 'thrust' | 'time' | 'impulse' | 'mass', number[]> = { peak: [], thrust: [], time: [], impulse: [], mass: [] };
  for (let i = 0; i < 250; i++) { const built = makeUnit(SANDBOX, b, 77, i, undefined, i).built, f = fire(SANDBOX, { tempC: 20, holds: true, built }, n.bb), a = action(f); got.peak.push(f.peak); got.thrust.push(a.F); got.time.push(a.time); got.impulse.push(f.impulse); got.mass.push(n.dry + shell * (built.wall - 1) + f.propMass); }
  for (const k of Object.keys(got) as (keyof typeof got)[]) within(s[k].motors, spreadOf(got[k]).sd, 0.16, k);
  const rates = (lot: (i: number) => number) => spreadOf(Array.from({ length: 2000 }, (_, i) => makeUnit(SANDBOX, b, 77, i, 0, lot(i)).built.rate)).sd; within(rates((i) => i), SCATTER.rate, 0.05, 'the burn rate, each motor of a lot of its own'); within(rates(() => 3), LOT.own * SCATTER.rate, 0.05, 'the burn rate inside a lot');
});

test('with the spreads of a NASA table for real motors the model gives the rest of that table', () => {
  // SP-8039, table III, p. 53, one standard deviation: burn rate 2.0%, propellant weight 0.15%, specific impulse 0.2%, for n = 0.2. In: these three. Out: pressure 2.0 (at one moment 2.7), thrust 2.1 (2.3), action time 2.0, impulse 0.3
  const d = of({ burn: { r7: 9, n: 0.2 } }), n = at(d), m = modelOf(n), base = m.at({}), z = (e: Off) => { const v = m.at(e); return (k: Reading) => v[k] / base[k] - 1; }, sd = (k: Key) => m.inputs.find((i) => i.key === k)!.sd;
  const parts = [z({ rate: 0.02 / sd('rate') }), z({ area: 0.0015 / sd('area') }), z({ push: 0.002 / sd('push') })], out = (k: Reading) => 100 * rss(...parts.map((p) => p(k)));
  assert.ok(out('peak') > 2 && out('peak') < 2.9, `pressure ${out('peak')}`); assert.ok(out('thrust') > 1.9 && out('thrust') < 2.9, `thrust ${out('thrust')}`); assert.ok(out('time') > 1.7 && out('time') < 2.7, `action time ${out('time')}`); assert.ok(out('impulse') > 0.2 && out('impulse') < 0.4, `impulse ${out('impulse')}`);
  assert.equal(SCATTER.rate, 0.01); // half of the table, and the list of spreads says so
  const says = inputsOf(at(SANDBOX)).find((i) => i.key === 'rate')!.says, own = 2 * maxExpected(SANDBOX, at(SANDBOX).f).sigma * 100; assert.ok(says.includes(`± 2% (a game value). With the two below it makes ± ${own.toFixed(1)}% in the pressure.`), says); assert.ok(own > 3 && own < 4, `${own}`); // the same scatter as in the maximum expected pressure, a little under the 4% of the table
});

test('the shares add up, both kinds of them, and every input does something', () => {
  const seen = new Set<Key>(); for (const n of [at(SANDBOX), at(OPENING, 60), at(made('stack')), at(of({ port: { kind: 'circular', d: 70 } } as Partial<MotorDesign>))]) {
    const s = sureOf(n); for (const k of READINGS) { const q = s[k]; within(q.sd, Math.hypot(q.motors, q.model), 1e-9, k); within(q.sd, rss(...q.shares.map((x) => x.by)), 1e-9, k); for (const x of q.shares) if (Math.abs(x.by) > 1e-3 * q.sd) seen.add(x.input.key); for (let i = 1; i < q.shares.length; i++) assert.ok(Math.abs(q.shares[i].by) <= Math.abs(q.shares[i - 1].by)); const big = largest(q); assert.ok(big.length >= 1 && big.length <= 3); assert.ok(rss(...big.map((x) => x.by)) > 0.8 * q.sd, `${k}: the inputs that are named make only ${rss(...big.map((x) => x.by)) / q.sd} of it`); }
    // what motors differ by in their pressure is in the maximum expected pressure already
    assert.ok(!s.burst.shares.some((x) => ['rate', 'area', 'throat'].includes(x.input.key)));
  }
  assert.deepEqual([...seen].sort(), inputsOf(at(SANDBOX)).map((i) => i.key).sort());
});

test('the table of the static firing page holds for the motors of the game, and a higher pressure gives a little more impulse', () => {
  const all = [SANDBOX, OPENING, ...TEMPLATES.map((t) => made(t.key))], up: number[] = [], of: [Reading, keyof Result][] = [['peak', 'p'], ['time', 't'], ['thrust', 'F'], ['impulse', 'I']]; assert.equal(new Set(all).size, 2 + TEMPLATES.length);
  const cond: FiringConditions = { tempC: 20, holds: true, wear: 0 }, fits = (d: MotorDesign, n: Of, spare: string[] = []) => { const s = sureOf(n), table = powers(propOf(d).n), per = (r: Reading, key: Key) => { const x = s[r].shares.find((q) => q.input.key === key); return x ? x.by / s[r].value / x.input.sd : 0; }; for (const [key, cause] of [['scale', 'rate'], ['throat', 'throat'], ['push', 'cF']] as [Key, Cause][]) for (const [r, k] of of) if (!spare.includes(`${key} ${r}`)) assert.ok(Math.abs(per(r, key) - table[cause][k]) < 0.2, `${key}, ${r}: ${per(r, key)} against ${table[cause][k]}`); return per; };
  // the table is of a throat that stays: with the throat as drawn it holds for every motor. A throat that wears and collects a frozen layer follows the pressure a little. Two motors show it in their peak, which comes late behind a small throat
  const alive: [MotorDesign, [string, number, number][]][] = [
    // a charge that burns on its end, at its peak when the layer is thickest: a quicker burn leaves the layer less time to grow, and on a wider throat it counts for less
    [made('long'), [['scale peak', 0.5, 1.2], ['throat peak', -2.4, -1.7]]],
    // four small throats: at a lower pressure they lose less and keep more of the layer, so a wider throat brings the peak down by less
    [made('four'), [['throat peak', -1.2, -1]]]]; for (const [d] of alive) assert.ok(all.some((q) => JSON.stringify(q) === JSON.stringify(d)));
  for (const d of all) { fits(d, at(d, 20, cond)); const own = alive.find(([q]) => JSON.stringify(q) === JSON.stringify(d))?.[1] ?? [], per = fits(d, at(d), own.map(([k]) => k)); up.push(per('impulse', 'scale')); for (const [k, lo, hi] of own) { const [key, r] = k.split(' ') as [Key, Reading], v = per(r, key); assert.ok(v > lo && v < hi, `${k}: ${v}`); } }
  assert.equal(Math.min(...up).toFixed(2), '0.08'); assert.equal(Math.max(...up).toFixed(2), '0.16');
});

test('a higher burn rate gives more pressure and a shorter burn, thinner insulation a hotter case', () => {
  const s = sureOf(at(SANDBOX)), by = (k: Reading, key: Key) => s[k].shares.find((x) => x.input.key === key)?.by ?? 0; assert.ok(by('peak', 'scale') > 0 && by('time', 'scale') < 0 && by('burst', 'scale') < 0); assert.ok(by('bond', 'rubber') > 0 && by('ends', 'rubber') > 0 && by('bond', 'early') > 0 && by('bond', 'film') > 0 && by('ends', 'film') > 0); assert.equal(by('ends', 'early'), 0); // bare from ignition
  within(by('peak', 'scale') / s.peak.value, 0.03 / (1 - 0.35), 0.05, 'the power 1/(1−n)'); within(by('impulse', 'push') / s.impulse.value, 0.015, 1e-9, 'the efficiency of the nozzle'); assert.ok(by('peak', 'finish') < 0 && by('impulse', 'finish') < 0);
  // the heat that the gas gives to the wall is the least sure input of all, by a factor of two either way: it makes most of the ± of the case behind the charge
  const film = inputsOf(at(SANDBOX)).find((i) => i.key === 'film')!; within(Math.exp(2 * film.sd), 2, 1e-12, 'two standard deviations'); assert.equal(s.bond.shares[0].input.key, 'film'); assert.match(film.says, /twice as much or half as much.*p\. 32.*Radiation is left out.*p\. 35/);
  // outside of the ports that the law was checked with, the erosive burning is only half as sure
  const wide = at(of({ caseOd: 400, wall: 4, insulation: 8, grainLength: 2000, port: { kind: 'circular', d: 150 } } as Partial<MotorDesign>)), flow = (n: Of) => inputsOf(n).find((i) => i.key === 'flow')!; assert.equal(flow(wide).sd, 2 * flow(at(SANDBOX)).sd); assert.match(flow(wide).says, /20 to 90 mm.*150 mm/); assert.doesNotMatch(flow(at(SANDBOX)).says, /20 to 90/);
});

test('the wall solver with nothing off is the one of the game, and it takes thickness and time the right way', () => {
  for (const d of [SANDBOX, made('stack'), made('light')]) { const n = at(d), m = metalOf(d).heat, b = bondOf(d, n.f, m), same = bondOf(d, n.f, m, 1, undefined, undefined, {}); assert.deepEqual(same, b); const thick = bondOf(d, n.f, m, 1, undefined, undefined, { thick: 1.2 }), soon = bondOf(d, n.f, m, 1, undefined, undefined, { sooner: 0.2 }), hot = bondOf(d, n.f, m, 1, undefined, undefined, { heat: 2 }); assert.ok(thick.ends.peak < b.ends.peak && thick.tube.peak <= b.tube.peak); assert.ok(soon.tube.peak >= b.tube.peak); assert.equal(soon.ends.peak, b.ends.peak); assert.ok(hot.ends.peak > b.ends.peak && hot.tube.peak > b.tube.peak); }
});

const WEAK = setField(setField(SANDBOX, 'throatD', 68, true), 'r7', 2, true);
const ODD: [string, Of][] = [['sandbox', at(SANDBOX)], ['opening', at(OPENING, 60)], ['cold', at(SANDBOX, -60)], ['cold, thick insulation', at(tidy({ ...SANDBOX, insulation: 14, endInsulation: 28 }), -60)], ['segments', at(made('stack'))], ['wound case', at(made('light'))], ['end burner', at(made('long'))], ['six nozzles', at({ ...of({}), nozzles: 6 })], ['in a vacuum', at(SANDBOX, 20, { tempC: 20, outside: 0, holds: true })],
  ['burst', at({ ...SANDBOX, wall: 0.6 }, 20, { tempC: 20 })], ['as built, with a crack', at(SANDBOX, 40, { tempC: 40, cracks: { count: 1, depth: 10 }, built: { rate: 1.02, area: 1, throat: 0.995, wall: 1, strength: 1 }, holds: true })], ['a weak motor', at(WEAK)], ['no thrust at all', at(WEAK, 20, { tempC: 20, off: ['separation'], holds: true })], ['far too much pressure', at(tidy({ ...SANDBOX, throatD: 30 }))]];
const text = (r: { value: string; say: string; how: string[] }) => `${r.value} ${r.say} ${r.how.join(' ')}`, numberIn = (key: string, value: string) => { const q = value.match(key === 'time' ? /, ([\d.]+) and/ : /then/.test(value) ? /then ([−\d.]+) °C/ : /([−\d.]+)/)!; return +q[1].replace('−', '-'); };

test('the ± stands beside the number that it belongs to', () => {
  for (const [name, n] of ODD) { const rows = resultsOf(n), sure = withSure(rows, n), s = sureOf(n), per: Partial<Record<Reading, number>> = { impulse: 1e-3, thrust: 1e-3 }; assert.equal(sure.length, rows.length + 1);
    for (const [i, r] of sure.entries()) { if (!r.sure) { if (i < rows.length) assert.deepEqual(r, rows[i]); continue; }
      const was = rows[i].value, shown = numberIn(r.key, was), v = s[r.key as Reading].value * (per[r.key as Reading] ?? 1); assert.equal(r.sure[0], was); assert.equal(r.value, `${was} (${r.sure[1]})`); assert.match(r.sure[1], /±\u00a0[\d.]+/); assert.doesNotMatch(r.how.join(' '), /± /);
      if (!(n.f.burst && ['impulse'].includes(r.key))) assert.ok(Math.abs(shown - v) <= 0.0501 * 10 ** (r.key === 'burst' ? -1 : ['bond', 'ends', 'loud'].includes(r.key) ? 1 : 0) + 1e-9, `${name}, ${r.key}: the row says ${was}, and the ± belongs to ${v}`);
      const pm = +r.sure[1].match(/([\d.]+)/)![1]; assert.ok(pm > 0 || r.sure[1].includes('0.0'), `${name}, ${r.key}: ${r.sure[1]}`); within(pm, 2 * s[r.key as Reading].sd * (per[r.key as Reading] ?? 1), 0.5, `${name}, ${r.key}: ${r.sure[1]}`); } }
  const keys = (name: string) => { const n = ODD.find(([k]) => k === name)![1]; return withSure(resultsOf(n), n).filter((r) => r.sure).map((r) => r.key); };
  assert.deepEqual(keys('sandbox').sort(), ['bond', 'burst', 'ends', 'impulse', 'loud', 'mass', 'peak', 'thrust', 'time']); assert.ok(!keys('burst').includes('impulse'), 'the impulse up to the burst is no prediction'); for (const k of ['impulse', 'thrust', 'loud']) assert.ok(!keys('no thrust at all').includes(k), k); assert.ok(keys('cold').includes('bond')); assert.ok(!keys('cold, thick insulation').includes('bond'), 'that case only warms up to the air outside');
});

test('no odd motor leaves a hole in the text, and every spread has a source', () => {
  for (const [name, n] of ODD) for (const r of withSure(resultsOf(n), n)) if (r.sure || r.key === 'sure') assert.doesNotMatch(text(r), /NaN|Infinity|undefined|null|−0\b|\(\)|  /, `${name}, ${r.key}: ${text(r)}`);
  for (const [, n] of ODD) for (const i of inputsOf(n)) { assert.match(i.says, /game value|NASA SP-\d+|NTRS \d+|of this site|nozzle page/, i.key); assert.match(i.says, /^[A-Z].*\.$/); if (i.of === 'model') assert.ok(i.cure, i.key); }
  const n = ODD.find(([k]) => k === 'far too much pressure')![1], peak = withSure(resultsOf(n), n).find((r) => r.key === 'peak')!; assert.match(peak.how.join(' '), /burn law is a guess/); assert.doesNotMatch(withSure(resultsOf(at(SANDBOX)), at(SANDBOX)).find((r) => r.key === 'peak')!.how.join(' '), /guess/);
  const thin = at({ ...SANDBOX, wall: 0.75 }), burst = (q: Of) => withSure(resultsOf(q), q).find((r) => r.key === 'burst')!.how.join(' '); assert.match(burst(thin), /may burst.*make the case stronger/); assert.match(burst(at(SANDBOX)), new RegExp(`the ${CONTRACT.burstFactor} that the order asks for`));
});

test('a contract gives nothing away before the design is checked', () => {
  const n = at(OPENING), rows = resultsOf(n); assert.equal(withSure(rows, n, true), rows); for (const r of rows) { assert.equal(r.sure, undefined); assert.doesNotMatch(r.value, /±/); }
});
