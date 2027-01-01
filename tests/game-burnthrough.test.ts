import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, SANDBOX, bidOf, burnBackOf, caseLimit, choose, deliver, setField } from '../src/lib/game/contract.ts';
import { LOST_AFTER, counts, getsWarm, heatRows, hotWall, sayLost } from '../src/lib/game/hotwall.ts';
import * as K from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { fire, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { warningsOf } from '../src/lib/game/plan.ts';
import type { Row } from '../src/lib/game/results.ts';
import { WOUND } from './game-samples.ts';

const set = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d), ends = (endInsulation: number) => set(SANDBOX, { endInsulation }), al = (endInsulation: number) => set(choose(SANDBOX, 'caseMat', 'aluminium'), { wall: 3.5, endInsulation }), carbon = (endInsulation: number) => set(choose(SANDBOX, 'caseMat', 'carbon'), { wall: 1.2, endInsulation });
/** A batch at every temperature of the range: what the stand loses, by cause, and what the quick sample says. */
function both(design: MotorDesign, n: number, limit?: number, look: K.Look = 'none') {
  const d = K.setMake(design, { look, charge: 'none' }), b = K.basisOf(d, burnBackOf(d), -40, 60, limit), by: Record<string, number> = {}, says: Record<string, K.Story> = {}; let sound = 0, lost = 0;
  for (let i = 0; i < n; i++) { const u = K.sampleUnit(d, b, K.SAMPLE, i); if (!u.delivered) continue; const r = K.fireUnit(d, u, K.sampleTemp(b, i), b), s = K.explain(d, u, r, b), key = `${r.lost}:${s.cause}`; if (r.lost) { by[key] = (by[key] ?? 0) + 1; says[key] ??= s; } if (!u.crack && !u.truth.flaws.length && !u.truth.loss) { sound++; if (r.lost) lost++; } }
  const q = K.robustness(d, b, { n }); return { d, b, by, says, sound, lost, all: Object.values(by).reduce((a, v) => a + v, 0), of: (k: string) => Object.entries(by).reduce((a, [c, v]) => a + (c.endsWith(k) ? v : 0), 0), paper: { all: q.lost * n, flaw: q.by.flaw * n, charge: q.by.charge * n, design: q.by.design * n, heat: q.by.heat * n } };
}

test('a sound motor whose insulation is too thin burns through on the stand, as its results say, and on paper', () => {
  for (const [name, d, limit] of [['steel', ends(0.6), 180], ['7075', al(0.8), 120], ['carbon', carbon(1.2), 120]] as [string, MotorDesign, number][]) {
    const q = both(d, 60, limit); assert.ok(q.sound > 30 && q.lost === q.sound, `${name}: ${q.lost} of ${q.sound}`); assert.ok(Math.abs(q.paper.all - q.all) <= 1); assert.ok(Math.abs(q.paper.heat - q.of(':heat')) <= 1 && q.paper.design === 0); const s = q.says['burned:heat']; assert.equal(s.title, 'Burned through'); assert.equal(s.page, 'motor/insulation'); assert.match(s.what.join(' '), /the case at the ends was at \d+ °C.*(no flaw|no flaw for that)\. The insulation at the ends is \d\.\d mm thick as drawn/); assert.match(s.decision, /too thin for its burn/); assert.deepEqual(s.finders, []);
    assert.ok(warningsOf(q.d, q.b).some((w) => /Even a sound motor burns through/.test(w)));
  }
  // the limit alone loses a sound motor too, after the burn: the owner of the game decided so, and the plan says the same as the stand
  const warm = both(al(1.6), 80, 120); assert.ok(warm.b.walls[2].sound.lost?.how === 'over' && getsWarm(warm.b.walls[2].sound)); assert.ok(warm.lost > 0.5 * warm.sound); assert.ok(Math.abs(warm.paper.heat - warm.of(':heat')) <= 2, JSON.stringify([warm.by, warm.paper])); assert.match(warm.says['burned:heat'].title, /^It (held|worked), but the case got too hot/); assert.match(warm.says['burned:heat'].what.join(' '), /the heat came through (after the burn|while the pressure was on)/); const fine = both(al(1.6), 40, 400); assert.equal(fine.lost, 0); assert.equal(fine.paper.heat, 0);
});

test('the quick sample loses as many motors to heat as the stand, and for the same reasons', () => {
  for (const [name, d, limit] of [['steel, 1.0 mm', ends(1), 400], ['steel, 0.8 mm', ends(0.8), 400], ['steel, 0.6 mm behind the charge', set(SANDBOX, { insulation: 0.6, endInsulation: 9.6 }), 400], ['wound, which gives way at one temperature', WOUND, 120], ['sandbox', SANDBOX, 400]] as [string, MotorDesign, number][]) {
    const q = both(d, 200, limit), say = `${name}: ${JSON.stringify([q.by, q.paper])}`; assert.ok(Math.abs(q.paper.all - q.all) <= 2, say); assert.ok(Math.abs(q.paper.charge - q.of(':crack') - q.of(':unbond')) <= 1, say); assert.ok(Math.abs(q.paper.heat - q.of(':heat')) <= 2 && Math.abs(q.paper.design - q.of(':thin')) <= 2, say);
  }
  // a flaw that only the heat turns into a failure: the case is weaker for the flaw, and a sound one would have held
  const q = both(ends(1.1), 120, 5000) /* no limit, so only the load counts. 0.8 mm until version 7: the nozzle end gets more heat since then, and at 0.8 mm it takes sound motors too */, s = q.says['burned:flaw']; assert.ok(q.by['burned:flaw'] > 3 && !q.by['burned:heat']); assert.match(s.what.join(' '), /^At \d\.\d s the case at the ends was at \d+ °C.*There was a .*A sound case would have held/); assert.ok(s.decision && s.finders.length > 0);
});

test('a motor that gave its impulse and passed its limit after the burn is lost by the decision of the game, in its own words', () => {
  const h = hotWall(SANDBOX, fire(SANDBOX, { tempC: 60, holds: true }), 99, 120), late = { ...h.lost!, how: 'over' as const, p: 0, after: 130 }, early = { ...late, p: 3, after: -1 }, through = { ...late, how: 'through' as const, p: 3, after: -1 };
  assert.equal(LOST_AFTER, true); for (const after of [true, false]) { assert.equal(counts(through, after), true); assert.equal(counts(early, after), true); assert.equal(counts(late, after), after); assert.equal(counts(null, after), false); } assert.equal(counts(late), LOST_AFTER);
  const s = sayLost({ ...h, lost: late })!; assert.equal(s.title, 'It worked, but the case got too hot afterwards'); assert.match(s.say, /^It gave its impulse, but the case .* passed its limit of 120 °C 2\.2 minutes after the burn\..*counts as lost\.$/);
  // on the stand and on paper: 7075 with a bad bond is over its limit only after the burn, and the story says so
  const q = both(set(choose(SANDBOX, 'caseMat', 'aluminium'), { wall: 5 }), 400, 120), told = Object.entries(q.says).filter(([k]) => /crack|unbond/.test(k)).map(([, v]) => v); assert.ok(told.length > 0, JSON.stringify(q.by)); for (const t of told) assert.equal(t.title, 'It worked, but the case got too hot afterwards'); assert.ok(Math.abs(q.paper.charge - q.of(':crack') - q.of(':unbond')) <= 1);
});

test('the row of the results and the stand agree on a motor that is made as drawn', () => {
  const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  for (const [d, gone] of [[ends(0.5), true], [ends(0.6), true], [ends(1.5), false], [SANDBOX, false], [al(0.8), true], [carbon(1.2), true], [carbon(6), false], [set(SANDBOX, { insulation: 0.5, endInsulation: 6 }), false]] as [MotorDesign, boolean][]) {
    const b = K.basisOf(d, burnBackOf(d), -40, 60), f = fire(d, { tempC: 60, holds: true }, b.bb), value = heatRows({ d, f, hot: f, web: b.bb.web, limit: caseLimit(d), ringTo: Infinity, tHot: '+60 °C' }, row).filter((v) => v.key !== 'ring')[2], r = K.burnsThrough(d, { tempC: 60 }, fire(d, { tempC: 60 }, b.bb), b); assert.equal(+value.value < 1, gone); assert.equal(r?.wall.lost?.how === 'through', gone, value.say); assert.equal(hotWall(d, f, 0).lost?.how === 'through', gone); assert.equal(!!r?.lost, counts(hotWall(d, f, 0).lost));
  }
  // too thin a wall is a burst for both, not a burn-through
  const thin = set(SANDBOX, { wall: 0.6 }), b = K.basisOf(thin, burnBackOf(thin), -40, 60), f = fire(thin, { tempC: 60 }, b.bb); assert.ok(f.burst && strengths(thin).case < b.peak[2]); assert.equal(K.burnsThrough(thin, { tempC: 60 }, f, b), null); assert.ok(b.walls.every((w) => w.sound.lost?.how !== 'through' && w.bare.lost?.how !== 'through'));
});

test('every sensor of the page has its label and its colour', () => {
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), from = page.indexOf('    probes = ['), probes = [...page.slice(from, page.indexOf('    ];', from)).matchAll(/(?:on\(|key: )'(t\d)'/g)].map((m) => m[1]), labels = [...page.match(/tagEls = \[([^\]]*)\]/)![1].matchAll(/'(t\d)'/g)].map((m) => m[1]);
  assert.ok(probes.length >= 5); assert.deepEqual(probes, probes.map((_, i) => `t${i + 1}`)); assert.deepEqual(labels, probes); const colours = probes.map((k) => css.match(new RegExp(`\\.${k} \\{ --c: (#[0-9a-f]{6}); \\}`))?.[1]); assert.ok(colours.every(Boolean)); assert.equal(new Set(colours).size, probes.length);
});

test('a batch is judged by the limit of the customer, in the plan, on the stand and in the rival’s bid', () => {
  const o = CONTRACT, d = set(SANDBOX, { insulation: 3.1 }) /* 3 until version 8: bare metal stays hotter after the burn */, b = bidOf(d, o).basis; assert.equal(b.limit, Math.min(o.tCase, 400)); assert.equal(deliver(d, o).basis.limit, b.limit);
  const t = termsOf(null, o), p = planOf(d, burnBackOf(d), t); assert.ok(p.risk.by.heat > 0.05 && p.risk.by.heat < 0.25, `${p.risk.by.heat}: some of these motors pass 180 °C after a hot firing`); assert.equal(planOf(d, burnBackOf(d), termsOf(12)).risk.by.heat, 0, 'in the sandbox the metal decides');
  const q = both(d, 200, b.limit); assert.ok(Math.abs(Math.round(q.paper.heat) - q.of(':heat')) <= 2, JSON.stringify([q.by, q.paper])); // and at the edge the quick sample still agrees with the stand, to 2 motors of 200. Rounded, because the sample gives 28.999999999999996 for 29
});
