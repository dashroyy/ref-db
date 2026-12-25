import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, burnBackOf, setPort } from '../src/lib/game/contract.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { resultsOf, shapeOf } from '../src/lib/game/results.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const all: [string, MotorDesign][] = [['sandbox', SANDBOX], ['round', setPort(SANDBOX, 'circular')], ['end', setPort(SANDBOX, 'end')], ...TEMPLATES.map((t): [string, MotorDesign] => [t.key, buildTemplate(t)]), ...MISSIONS.flatMap((m): [string, MotorDesign][] => [[`${m.order.code} chief`, m.chief], [`${m.order.code} rival`, m.order.rival.design]])];
const seen = all.map(([name, d]) => { const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), rows = resultsOf({ d, f, bb, tempC: 20, dry: 20 }), on = f.frames.filter((q) => Math.max(q.y, q.yAft) <= 0.97 * bb.web + 1e-9), p = on.map((q) => q.pHead), row = (k: string) => rows.find((r) => r.key === k)!; return { name, d, f, bb, row, start: p[0], end: p[p.length - 1], top: Math.max(...p), low: Math.min(...p), at: on[p.indexOf(Math.max(...p))].t / on[on.length - 1].t, when: on[p.indexOf(Math.max(...p))].t }; });

test('the word for the shape of a trace, and what is said of it, fit the trace', () => {
  const had = new Set<string>();
  for (const q of seen) {
    const word = shapeOf(q.f, q.bb), { value, say } = q.row('shape'), is = `${q.name}: ${word}, starts ${q.start.toFixed(2)}, highest ${q.top.toFixed(2)} at ${(100 * q.at).toFixed(0)}%, lowest ${q.low.toFixed(2)}, ends ${q.end.toFixed(2)} MPa. ${say}`; had.add(word); assert.equal(value.toLowerCase(), word);
    if (word === 'neutral') assert.ok(q.top / q.low < 1.2, is);
    if (word === 'progressive') assert.ok(q.at > 0.5 && q.end > q.start, is);
    if (word === 'regressive') assert.ok(q.end < q.start, is);
    if (word === 'dipped') assert.ok(q.low < 0.95 * Math.min(q.start, q.end), is);
    if (/The peak comes at the start\./.test(say)) assert.ok(q.at < 0.15 || q.top < 1.021 * q.start, is); const after = /The peak comes after ([\d.]+) s\./.exec(say); if (after) { assert.ok(Math.abs(+after[1] - q.when) < 0.051, is); had.add('climbs first'); }
  }
  for (const w of ['neutral', 'progressive', 'regressive', 'dipped', 'climbs first']) assert.ok(had.has(w), w);
});

test('the reasons given for the pressure and for the margin against puffing hold where there is no port, and where the worst moment is not in the tail', () => {
  let early = 0; for (const { name, d, f, row } of seen) {
    const how = row('lstar').how[0], at = /^The worst moment is at ([\d.]+) s/.exec(how); if (at && +at[1] < 0.2 * f.burnTime) { early++; assert.doesNotMatch(how, /in the tail/, name); }
    assert.equal(/along the port/.test(row('peak').how.join(' ')), d.port.kind !== 'end', name); if (d.port.kind === 'end') assert.ok(Math.abs(f.frames[0].pHead / f.frames[0].p - 1) < 1e-3, name);
  }
  assert.ok(early >= 3, String(early));
});
