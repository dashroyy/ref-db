// Predicted against measured: do the steps add up as they are printed, is every reason a real one, and does the page say what one firing cannot show?
import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, type Apart } from '../src/lib/game/apart.ts';
import { CONTRACT, SANDBOX, burnBackOf, deliver, fireOne } from '../src/lib/game/contract.ts';
import { P_AMB, fire, type FiringConditions, type MotorDesign } from '../src/lib/game/motor.ts';
import { onTheStand, reportRows } from '../src/lib/game/record.ts';
import { QUANTITIES, type Quantity } from '../src/lib/game/sweep.ts';

const bb = burnBackOf(SANDBOX), KEYS = QUANTITIES.map((q) => q.key), num = (s: string) => parseFloat(s.replace('−', '-').replace('+', '')), near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const run = (c: FiringConditions, seed = 7, d: MotorDesign = SANDBOX, b = bb) => { const f = fire(d, c, b), outside = c.outside ?? P_AMB, read = onTheStand(d, f, b, { seed, outside }).report, exact = onTheStand(d, f, b, { outside }).report; return { f, read, exact, a: apart(d, b, f, c, read) }; };
/** The printed numbers of a column, added by hand. */
const sums = (a: Apart, k: Quantity, m = '') => {
  let at = 0; for (const l of a.lines) { const v = num(l.text[k]); if (!l.value) { at += v; continue; } if (l.key !== 'bench') near(at, v, 1e-9, `${m} ${k}, ${l.label}`); at = v; }
};
const keysOf = (a: Apart) => a.lines.map((l) => l.key), of = { peak: 'peak', thrust: 'thrust', time: 'action', impulse: 'impulse' } as const;

test('the steps add up as they are printed, from the prediction to the reading', () => {
  const small = { ...SANDBOX, caseOd: 80, wall: 0.5, insulation: 2, grainLength: 100, port: { kind: 'circular' as const, d: 26 }, throatD: 9, exitD: 26 };
  for (const c of [{ tempC: 20 }, { tempC: 44 }, { tempC: -40, outside: 0.0053 }, { tempC: 60, cracks: { count: 3, depth: 12 }, wear: 0.3 }, { tempC: -31, erosion: 1.5, wear: 0, weldFlaw: 0.2 }] as FiringConditions[]) for (const d of [SANDBOX, small]) {
    const { a, read, exact } = run(c, 11, d, d === SANDBOX ? bb : burnBackOf(d)); assert.ok(a, JSON.stringify(c)); assert.doesNotMatch(JSON.stringify(a), /NaN|undefined|Infinity/);
    for (const k of KEYS) { sums(a, k, JSON.stringify(c)); const end = a.lines[a.lines.length - 1], gauge = a.lines[a.lines.length - 2], step = 10 ** -(end.text[k].split(' ')[0].split('.')[1] ?? '').length; near(end.v[k], read[of[k]].v, step / 2 + 1e-9, `the reading, ${k}`); near(end.v[k] - gauge.v[k], exact[of[k]].v, step / 2 + 1e-9, `without the gauges it is the firing itself, ${k}`); assert.ok(num(end.text[k].split('±')[1]) > 0, `the ± of ${k} is not printed as nothing: ${end.text[k]}`); }
  }
});

test('a motor of a batch: its build, its flaw and nothing else', () => {
  const lot = deliver(SANDBOX, CONTRACT, bb); let seen = 0, flawed = 0; for (let i = 0; i < 8; i++) {
    const s = fireOne(lot, i); if (!s.result || s.result.firing.burst) continue; const { conditions: c, firing: f } = s.result, read = onTheStand(SANDBOX, f, bb, { seed: i + 1 }).report, a = apart(SANDBOX, bb, f, c, read)!, flaw = !!c.cracks?.count; seen++; if (flaw) flawed++;
    assert.deepEqual(keysOf(a), ['bench', ...(c.tempC === 20 ? [] : ['temp', 'plan']), 'built', ...(flaw ? ['flaw'] : []), 'gauge', 'read']); for (const k of KEYS) sums(a, k, `motor ${i}`); assert.ok(a.notes.some((t) => t.includes('One trace cannot tell them apart')) && a.notes.some((t) => t.startsWith('On a real stand you have the two lines'))); assert.equal(a.notes.some((t) => t.includes('flaw in its wall')), !!c.weldFlaw);
    const plan = a.lines.find((l) => l.key === 'plan'), drawn = onTheStand(SANDBOX, fire(SANDBOX, { tempC: c.tempC, holds: true }, bb), bb).report; if (plan) for (const r of reportRows(drawn, read).filter((q) => q.key === 'r-peak')) assert.ok(r.predicted.startsWith(plan.text.peak), 'the line is the prediction of the report');
  } assert.ok(seen > 4 && flawed > 0, `${seen} motors, ${flawed} with a flaw in the charge`);
});

test('each thing that the player sets has its own line, and only then', () => {
  assert.deepEqual(keysOf(run({ tempC: 20, outside: P_AMB, wear: 0.1, erosion: 1 }).a!), ['bench', 'gauge', 'read'], 'nothing was changed'); assert.deepEqual(keysOf(run({ tempC: 20, wear: 0.4 }).a!), ['bench', 'wear', 'gauge', 'read']); assert.deepEqual(keysOf(run({ tempC: 20, outside: 0.02 }).a!), ['bench', 'air', 'plan', 'gauge', 'read']);
  const hot = run({ tempC: 60 }).a!.lines.find((l) => l.key === 'temp')!; assert.ok(hot.v.peak > 0 && hot.v.time < 0 && hot.v.thrust > 0 && Math.abs(hot.v.impulse) < 2); assert.match(hot.why, /5\.3% faster/); assert.match(run({ tempC: -40 }).a!.lines[1].why, /7\.5% more slowly/);
  const one = { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 }, plain = fire(SANDBOX, { tempC: 20 }, bb); for (const more of [{ rate: 1.01 }, { area: 1.01 }, { throat: 0.99 }]) { const f = fire(SANDBOX, { tempC: 20, built: { ...one, ...more } }, bb); assert.ok(f.peak > plain.peak && f.action < plain.action, `${JSON.stringify(more)} raises the pressure and shortens the burn, as the page says`); }
  const worn = run({ tempC: 20, wear: 0.5 }).a!.lines.find((l) => l.key === 'wear')!; assert.ok(worn.v.impulse < 0 && worn.v.peak <= 0, 'a throat that opens faster loses thrust'); assert.equal(run({ tempC: 20, wear: 0.3, erosion: 1.5 }).a!.notes.some((t) => t.startsWith('Several things')), true);
});

test('what the trace shows and what it does not: by the ± of the reading', () => {
  let inside = 0, outside = 0; for (let seed = 1; seed <= 12; seed++) { const { a } = run({ tempC: 20 }, seed), t = a!.notes[0]; if (t.startsWith('Every reading lies within')) { inside++; assert.match(t, /there is none\.$/); } else { outside++; assert.match(t, /exactly as drawn, so that is the error of the gauges/); } assert.ok(!a!.notes.some((q) => q.startsWith('On a real stand')), 'nothing stands between the two lines'); }
  assert.ok(inside > outside, `${inside} inside, ${outside} outside`); assert.match(run({ tempC: 20, cracks: { count: 6, depth: 25 } }).a!.notes[0], /this motor is not as drawn/); assert.equal(run({ tempC: 20, weldFlaw: 1.1 }).a, null, 'after a burst there is no whole firing to compare');
});
