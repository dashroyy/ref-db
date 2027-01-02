// The end of the case, heated by what the nozzle and the closure store in the burn: the quick piece of ringheat.ts against an independent program that solves the whole joint in two dimensions, from the gas to the air. That program is not in the
// repository; `field` is what it gives, in °C, for the hottest place of the case beyond the charge. None of the motors with one plain nozzle here was among the 44 that the share was fitted to, and none of the blast tubes among the 15 for theirs.
import test from 'node:test';
import assert from 'node:assert/strict';
import motors from './game-ringheat.json' with { type: 'json' };
import { SANDBOX } from '../src/lib/game/contract.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { fire, metalOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { ringOf } from '../src/lib/game/ringheat.ts';

const ring = (d: MotorDesign, tempC: number) => { const f = fire(d, { tempC, holds: true }), line = bondOf(d, f, metalOf(d).heat).ends; return { ...ringOf(d, f, line), line: line.peak, burn: f.burnTime }; };
// Those with a name in z come from a second program of the same kind, written from nothing for the check of version 9 (January 2027). Of these the four with a closure of titanium were among the 30 that its share was fitted to, and the five z33 with a nozzle of graphite or carbon-carbon were not.
const every = motors.map((m) => ({ ...m, q: ring(m.design as unknown as MotorDesign, m.tHot) })), isBare = (m: { design: object }) => ['block', 'cc'].includes((m.design as { coneMat?: string }).coneMat ?? ''), all = every.filter((m) => !isBare(m)), bare = every.filter(isBare);

test('the quick piece is near the two-dimensional field: 15 °C over all, and nowhere far on the cool side', () => {
  // of the 147 motors compared, those below 260 °C were 24 °C too cool to 42 °C too hot: the piece errs to the strict side, most where the metal joint leads the heat off
  const off = all.map((m) => m.q.peak - m.field), rms = Math.sqrt(off.reduce((a, v) => a + v * v, 0) / off.length); assert.ok(rms < 15, `${rms.toFixed(1)} °C`); all.forEach((m, i) => assert.ok(off[i] > -25 && off[i] < 45, `${m.name}: ${m.q.peak.toFixed(0)}, the field ${m.field}`));
  assert.ok(all.filter((m) => 'tubeL' in m.design).length >= 5); assert.ok(all.length >= 20);
});
test('it says the same as the field about a limit, but for motors within 30 °C of it, and the end insulation alone would not', () => {
  for (const at of [(m: { limit: number }) => m.limit, () => 200, () => 250]) for (const m of all) { const v = Math.max(m.q.line, m.q.peak); if (v > at(m) !== m.field > at(m)) assert.ok(Math.abs(m.field - at(m)) < 30, `${m.name}: ${v.toFixed(0)}, the field ${m.field}, limit ${at(m)}`); }
  assert.ok(all.filter((m) => m.field > m.limit && m.q.line <= m.limit).length >= 5, 'that is why it is there');
});
test('a nozzle of graphite or carbon-carbon insulates nothing: its ring is as hot as the field has it, and no such motor slips far under a limit', () => {
  // each wall for itself (intoMetal) read these up to 134 °C too cold, and passed the first three, which the field has 47 to 117 °C over 250 °C
  const off = bare.map((m) => m.q.peak - m.field), rms = Math.sqrt(off.reduce((a, v) => a + v * v, 0) / off.length); assert.ok(bare.length >= 11 && rms < 45, `${rms.toFixed(1)} °C`); bare.forEach((m, i) => assert.ok(off[i] > -65 && off[i] < 50, `${m.name}: ${m.q.peak.toFixed(0)}, the field ${m.field}`));
  for (const m of bare) assert.ok(m.field > 250 && m.q.peak > 250, `${m.name}: ${m.q.peak.toFixed(0)}`);
});
test('the ring is hottest minutes after the burn, and what keeps the heat from the metal keeps the ring cooler', () => {
  const hot = ring(SANDBOX, 60); assert.ok(hot.when > hot.burn + 60 && hot.end < hot.peak - 20, `${hot.peak.toFixed(0)} °C at ${hot.when.toFixed(0)} s, ${hot.end.toFixed(0)} °C when the burn ends`);
  for (const [what, more] of Object.entries({ 'a thin insert with phenolic behind it': { insertT: 0.4 }, 'a cone of glass phenolic': { coneMat: 'gphen' }, 'a closure of steel': { closureMat: 'steel' } })) { const q = ring({ ...SANDBOX, coneMat: 'cphen', ...more } as MotorDesign, 60), was = ring({ ...SANDBOX, coneMat: 'cphen' } as MotorDesign, 60); assert.ok(q.peak < was.peak - 5, `${what}: ${was.peak.toFixed(0)} → ${q.peak.toFixed(0)}`); }
});
