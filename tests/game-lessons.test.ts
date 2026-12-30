import { LINE_NAMES, type LineName } from '../src/lib/game/linenames.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { massOf } from '../src/lib/game/mass.ts';
import { SANDBOX, burnBackOf, choose, readDesign, review, setField, setPort, startOf, toContract, type ChoiceKey } from '../src/lib/game/contract.ts';
import { handOf, moveCorner, setArms, splitOf, startFrom } from '../src/lib/game/handport.ts';
import { LESSONS, seen } from '../src/lib/game/lessons.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { lessonOfLine, taughtOf } from '../src/lib/game/next.ts';
import { pathOf, type Here } from '../src/lib/game/path.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { overall } from '../src/lib/game/outline.ts';
import { action, losses, resultsOf, shapeOf, whatIf } from '../src/lib/game/results.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { setMake } from '../src/lib/game/make.ts';
import { fire, grainOd, propOf, segmentsOf, type MotorDesign } from '../src/lib/game/motor.ts';

// for the lessons on time, wear, checks, size, height and days
import { sizeThroat } from '../src/lib/game/contract.ts';
import { shareLost } from '../src/lib/game/making.ts';
import { atSize } from '../src/lib/game/options.ts';
import { linerOf, throatOf } from '../src/lib/game/liner.ts';

const at = (d: MotorDesign) => { const bb = burnBackOf(d); return { d, bb, f: fire(d, { tempC: 20, holds: true }, bb) }; }, near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const page = (p: string) => existsSync(new URL(`../src/content/docs/${p}.mdx`, import.meta.url));

for (const l of LESSONS) test(`lesson "${l.title}": the start misses a goal, and the answer meets them all`, () => {
  const show = (d: MotorDesign) => { const { f, bb } = at(d), s = seen(d, f, bb); return l.goals.map((g) => ({ g: g.label, now: g.now(s), ok: g.ok(s) })); };
  const a = show(l.start), b = show(l.answer); assert.ok(a.some((g) => !g.ok), JSON.stringify(a)); assert.ok(b.every((g) => g.ok), JSON.stringify(b)); assert.ok([...a, ...b].every((g) => !/NaN|Infinity/.test(g.now)));
  assert.ok(page(l.page), l.page); assert.deepEqual(readDesign(JSON.parse(JSON.stringify(l.start))), readDesign(readDesign(l.start))); // it survives being stored
});

const round = setPort(SANDBOX, 'circular'), cut = (n: number, ends: number) => setField(setField(round, 'segments', n, true), 'ends', ends, true);
test('segments hold the propellant that is left between the gaps, and burning ends level a round bore', () => {
  const one = at(round), three = at(cut(3, 2)); near(three.f.propMass / one.f.propMass, 1 - 16 / 900, 1e-6); assert.deepEqual(segmentsOf(round), { n: 1, ends: 0, gap: 0, each: 900 });
  assert.ok(one.f.areaRatio > 2.2 && three.f.areaRatio < 1.25); near(at(cut(3, 0)).f.areaRatio, one.f.areaRatio, 1e-6);
  // the first area of a tube with burning ends, by hand: bores and faces
  const s = segmentsOf(three.d), R = Math.sqrt(three.bb.caseArea / Math.PI); near(three.bb.steps[0].burnArea, 3 * (Math.PI * 80 * s.each + 2 * Math.PI * (R * R - 1600)), 0.001);
  assert.ok(seen(cut(3, 2), three.f, three.bb).bond.tube.peak > seen(round, one.f, one.bb).bond.tube.peak + 50); // the gaps leave the insulation bare
});
test('the numbers that the lessons and the results say are those of their motors', () => {
  const of = (k: string) => LESSONS.find((q) => q.key === k)!, show = (d: MotorDesign) => { const { f, bb } = at(d); return seen(d, f, bb); };
  // the goal weighs the insulation of the tube alone. The panel weighs that of the ends as well, and shows more
  const cool = of('insulation'), s = show(cool.answer), goal = cool.goals.find((g) => g.label.startsWith('Insulation'))!; assert.ok(massOf(cool.answer, s.f.propMass).parts.insulation > 1.1 * parseFloat(goal.now(s))); assert.match(goal.label, /on the tube/); assert.match(cool.task, /no more than 3 kg of insulation on the tube\./);
  const slow = of('endburner'), times = show(slow.answer).f.action / show(slow.start).f.action; assert.ok(times > 4.5 && times < 6, String(times)); assert.match(slow.hint, /has to last five times as long/);
  // what the row of the maximum expected pressure multiplies out is what it shows
  for (const { v: k } of choiceOf('propellant').options) for (const throat of [40, 44, 48]) { const d = setField(choose(SANDBOX, 'propellant', k), 'throatD', throat, true), { f, bb } = at(d), how = resultsOf({ d, f, bb, tempC: 20, dry: 20 }).find((r) => r.key === 'most')!.how[0], [, hot, sigma, most] = /^Hot peak ([\d.]+) MPa × \(1 \+ 3 × ([\d.]+)%\) = ([\d.]+) MPa\.$/.exec(how)!.map(Number); assert.ok(Math.abs(hot * (1 + 0.03 * sigma) - most) < 0.0051 * 1.06 + 0.005 + 0.00015 * hot, how); }
});
test('the burn time in the results is no longer than the action time', () => {
  // the chamber of the stand empties a moment after that of the model. A round bore that burns out at once has no tail, so a burn time read off the stand came out as the longest of the three times
  const d = readDesign({ ...setPort(SANDBOX, 'circular'), caseOd: 303, caseMat: 'al2219', wall: 6.15, insulation: 7.3, endInsulation: 11.5, grainLength: 840, port: { kind: 'circular', d: 138 }, throatD: 44.8, exitD: 136.4, propellant: 'h', insert: 'fine' })!, { f, bb } = at(d), v = resultsOf({ d, f, bb, tempC: 20, dry: 20 }).find((r) => r.key === 'time')!.value, [burn, act, all] = v.match(/[\d.]+/g)!.map(Number); assert.ok(burn > 11 && burn <= act && act <= all, v);
});
test('a reader with a calculator gets the answer of a working from the numbers that it prints', () => {
  // with one decimal each, 32.8 kN × 1.5 s stood for 50.7 kN·s, and the long burn of the ready-made motors said 0.7 kN × 54.3 s ≈ 35.3 kN·s
  const RULES: [string, RegExp, (a: number, b: number) => number][] = [['impulse', /^Mean thrust ([\d.]+) kN × ([\d.]+) s ≈ ([\d.]+) kN·s/, (a, b) => a * b], ['isp', /^([\d.]+) kN·s ÷ \(([\d.]+) kg × 9\.81 m\/s²\) = (\d+) s\.$/, (a, b) => (a * 1000) / b / 9.81], ['flow', /^Check: ([\d.]+) kN ÷ \(([\d.]+) kg\/s × 9\.81 m\/s²\) = (\d+) s,/, (a, b) => (a * 1000) / b / 9.81]];
  for (const [name, d] of [['sandbox', SANDBOX], ['mission 1', MISSIONS[0].chief], ['long', buildTemplate(TEMPLATES.find((q) => q.key === 'long')!)], ['small', setField(SANDBOX, 'caseOd', 80, true, true)]] as const) {
    const { f, bb } = at(d), rows = resultsOf({ d, f, bb, tempC: 20, dry: 20 }); for (const [key, line, sum] of RULES) { const how = rows.find((r) => r.key === key)!.how.map((h) => line.exec(h)).find(Boolean); assert.ok(how, `${name} ${key}`); const [a, b, c] = how.slice(1).map(Number); near(sum(a, b), c, 0.01, `${name}: ${how[0]}`); }
  }
});
test('the lesson of the seam says what its drawing shows: with two inspections the flaw that is found comes below the one that bursts the case', () => {
  const l = LESSONS.find((q) => q.key === 'seam')!, look = (d: MotorDesign) => { const { f, bb } = at(d); return seen(d, f, bb).plan; }; assert.match(l.hint, /The first has to come below the second\. Two inspections do it\./);
  const two = look(setMake(l.start, { look: 'both' })), one = look(setMake(l.start, { look: 'ut' })); assert.ok(two.missed! < two.critical!, `${two.missed} ${two.critical}`); assert.ok(one.missed! > one.critical!); assert.ok(look(l.answer).missed! < look(l.answer).critical!);
});
test('the heat goals judge the case on the hottest day, against the limit of its own material', () => {
  const l = LESSONS.find((q) => q.key === 'insulation')!, goal = l.goals[0], look = (d: MotorDesign) => { const { f, bb } = at(d), s = seen(d, f, bb); return { now: goal.now(s), ok: goal.ok(s), peak: s.bond.peak }; };
  const steel = look(l.answer), wound = look(choose(l.answer, 'caseMat', 'carbon')); assert.match(steel.now, /^\d+ of 180 °C$/); assert.match(wound.now, /^\d+ of 120 °C$/); assert.ok(steel.ok && !wound.ok, JSON.stringify([steel, wound]));
  assert.ok(!goal.ok(seen(l.start, at(l.start).f, at(l.start).bb)));
  // the text of the lesson about wound cases gives a temperature
  const metal = LESSONS.find((q) => q.key === 'metal')!; near(look(metal.answer).peak, +metal.why.match(/about (\d+) °C after/)![1], 0.03);
  // a round bore meets the flame last, but its case does get warm, and the ends of the motor do not wait for the flame
  const w = LESSONS.find((q) => q.key === 'whole')!, s = seen(w.start, at(w.start).f, at(w.start).bb); assert.ok(s.bond.tube.peak > 75 && s.bond.ends.peak > 180 && s.bond.at === 'ends', JSON.stringify(s.bond)); assert.ok(!w.goals.find((g) => g.label.startsWith('Case within'))!.ok(s));
});
test('the numbers in the texts of the lessons are those of the model, and what a hint names meets the goal', () => {
  const of = (key: string) => LESSONS.find((q) => q.key === key)!, num = (s: string, r: RegExp) => { const m = s.match(r); assert.ok(m, `${r} in ${s}`); return +m[1]; }, met = (key: string, d: MotorDesign) => { const { f, bb } = at(d), s = seen(d, f, bb); return of(key).goals.map((g) => g.ok(s)); };
  // the throat: every throat that the hint names brings the peak into the band, and the power is 1 / (1 − n)
  const t = of('throat'), named = [...t.hint.matchAll(/(\d+(?:\.\d+)?) (?:to (\d+(?:\.\d+)?) )?mm/g)].flatMap((m) => m.slice(1).filter(Boolean).map(Number)); assert.ok(named.length); for (const mm of named) assert.deepEqual(met('throat', setField(t.start, 'throatD', mm, true)), [true], `${mm} mm`);
  assert.equal(num(t.why, /to the power (\d\.\d+)/), +(1 / (1 - propOf(t.start).n)).toFixed(2));
  // the port that is too tight: the pressure at the start, against the same charge without erosive burning
  const l = of('loading'), { f, bb } = at(l.start), a = startOf(l.start, f, bb); assert.equal(num(l.task, /starts (\d\.\d) times as high/), +(a.p / a.even).toFixed(1)); assert.ok(num(l.task, /down to (\d\.\d) times/) === 1.2 && met('loading', l.answer).every(Boolean));
  { const e = at(l.answer); near(e.bb.portArea0 / ((Math.PI * l.answer.throatD ** 2) / 4), num(l.hint, /about (\d\.\d) times the area/), 0.12); }
  // the cone: a wider exit alone does not do, and the smaller angle of the hint does. The impulse that the task asks for is the one of the goal, for every lesson
  const c = of('cone'), wider = setField(c.start, 'exitD', c.answer.exitD, true); assert.deepEqual(met('cone', wider), [true, false]); assert.deepEqual(met('cone', setField(wider, 'coneDeg', num(c.hint, /about (\d+)°/), true)), [true, true]); for (const [key, r] of [['cone', /total push to ([\d.]+) kN·s/], ['loading', /keep (\d+) kN·s/]] as [string, RegExp][]) assert.equal(num(of(key).task, r), num(of(key).goals.find((g) => /Total push/.test(g.label))!.label, /≥ ([\d.]+) kN·s/));
  // the gas in the tight port, the hot day, the exponents, and the batch of the seam
  const eta = f.frames[0].eta; assert.ok(eta > 1.9 && eta < 2.15, `twice as fast: ${eta}`); assert.match(of('exponent').why, new RegExp(`At n = 0\\.35 that is ${(1 / 0.65).toFixed(1)}, and at 0\\.6 it is ${(1 / 0.4).toFixed(1)}`)); assert.equal(num(of('exponent').task, /no more than (\d+)%/), 25);
  const seam = of('seam'), q = at(seam.start), lost = seen(seam.start, q.f, q.bb).plan.risk.lost; near(lost, 0.1, 0.15, 'one motor in ten'); assert.match(seam.task, /One motor in nine.*below 1 in 200.*£16,200 a motor in a batch of 12/); assert.deepEqual(met('seam', setMake(seam.start, { look: 'both' })).slice(0, 1), [true], 'two inspections do it');
  // the bands stand for the same time of burning, whatever it is, and the steel of the metal lesson is the low-alloy one
  assert.match(of('port').hint, /each one is the same time of burning/); assert.equal(of('metal').start.caseMat, 's4130'); assert.match(of('metal').task, /low-alloy steel/);
});
test('the lesson on the drawing board: its numbers are those of the board, its hint does it, and neither the star as it comes nor a bore that is only wide is enough', () => {
  const l = LESSONS.find((q) => q.key === 'draw')!, look = (d: MotorDesign) => { const { f, bb } = at(d), s = seen(d, f, bb); return l.goals.map((g) => g.ok(s)); }, R = grainOd(l.start) / 2, q = splitOf(handOf(l.start), R), at_ = (i: number) => q.round.at(i)! + q.side.at(i)!, [a, b] = [...l.task.matchAll(/(\d+) mm/g)].map((m) => +m[1]);
  near(at_(0), a, 0.004, 'the edge at the start'); near(q.around, b, 0.002, 'once round the case'); near(at_(q.y.findIndex((v) => v > q.web * 0.999)), b, 0.004, 'and there it ends');
  const star = startFrom(l.start, 'star'), left = seen(star, at(star).f, at(star).bb).bb.sliverFraction; assert.equal(Math.round(100 * left), +l.hint.match(/(\d+)% of it/)![1]); assert.deepEqual(look(star), [true, true, false, true]); const [from, to] = l.hint.match(/from (\d+) to (\d+) mm/)!.slice(1).map(Number); assert.equal(handOf(star).pts[0][1], from); assert.deepEqual(look(moveCorner(star, 0, 0, to).d), [true, true, true, true]); assert.deepEqual(look(setArms(star, 9)).slice(2, 3), [true], 'more arms leave less');
  assert.deepEqual(look(moveCorner(moveCorner(l.start, 0, 0, 86).d, 1, 1, 86).d), [true, true, true, false], 'hardly any web');
});
test('the lessons on the new choices: the numbers in their texts, and the easy way out does not meet the goals', () => {
  const of = (key: string) => LESSONS.find((q) => q.key === key)!, look = (d: MotorDesign) => { const { f, bb } = at(d); return seen(d, f, bb); }, met = (key: string, d: MotorDesign) => { const s = look(d); return of(key).goals.map((g) => g.ok(s)); }, set = (d: MotorDesign, key: string, v: string) => choiceOf(key).set(d, v);
  // two shapes: slots of the usual size are a start, and those of the hint do it
  const two = of('levels'), slots = set(two.start, 'rear', 'slots'); assert.equal(met('levels', slots)[0], false); const p = two.answer.rear!.port as { slots: number; slotD: number }; assert.match(two.hint, new RegExp(`${p.slots} slots out to ${p.slotD} mm, over ${100 * two.answer.rear!.share}% of the length`)); assert.deepEqual(met('levels', { ...slots, rear: { share: 0.3, port: { ...slots.rear!.port, slots: p.slots, slotD: p.slotD } as typeof slots.port } }), [true, true, true]); assert.equal(met('levels', { ...two.start, port: { kind: 'slots', slots: 10, coreD: 60, slotW: 12, slotD: 152 } } as MotorDesign)[2], false, 'slots all the way are not what it teaches');
  // the end burner: with the sizes that it comes with it is too hot. Its small throat is cool for so long that the particles stay on it, whatever it is made of. Until version 6 graphite wore away there, and the lesson asked for tungsten
  const end = of('endburner'), burns = look(end.start).f.action; assert.ok(burns > 6 && burns < 7.5); assert.deepEqual(met('endburner', set(end.start, 'port', 'end')), [true, true, false]); { const minute = look(set(end.start, 'port', 'end')).f; assert.ok(minute.action > 55 && minute.action < 70, String(minute.action)); const a = look(end.answer).f, F = a.frames; assert.ok(F.at(-1)!.throat < F[0].throat && a.peak > 1.1 * F[0].pHead && a.peak < 1.15 * F[0].pHead, 'narrower at the end, and the pressure climbs by an eighth: the frozen layer is at most 0.27 mm thick'); const clean = look(choose(choose(end.answer, 'insert', 'graphite'), 'propellant', 'k')).f.frames; assert.ok(clean.at(-1)!.throat > 1.02 * clean[0].throat, 'a clean and hotter gas opens it'); } assert.match(end.hint, new RegExp(`about ${end.answer.insulation} mm, and the charge ${end.answer.grainLength} mm`));
  // four nozzles: 120 mm too long before, and no steeper or contoured cone is short enough
  const four = of('cluster'), long = overall(four.start).length - 1130; assert.ok(long > 120 && long < 125, String(long)); for (const d of [setField(four.start, 'coneDeg', 24, true), setField(four.start, 'coneDeg', 30, true), set(four.start, 'contour', 'bell'), set(four.start, 'nozzles', '2')]) assert.equal(met('cluster', d)[0], false); const lost = 100 * (1 - look(four.answer).f.impulse / look(four.start).f.impulse); assert.ok(lost > 1.8 && lost < 2.3, String(lost)); assert.match(four.why, /about two parts in a hundred/);
  // two thicknesses: 2 mm without a look at the charge loses too many, and with X-ray it does not
  const zones = of('zones'), thin = { ...setField(zones.answer, 'insulation', 2, true), hotInsulation: 9 }; assert.deepEqual(met('zones', zones.start), [false, true, true, false]); assert.deepEqual(met('zones', thin), [true, true, false, true]); assert.deepEqual(met('zones', setMake(thin, { charge: 'xray' })), [true, true, true, true]); assert.ok(look(zones.answer).f.propMass > look(zones.start).f.propMass + 3);
});
test('the lessons on time, wear, checks, size, height and days: their numbers by hand from the formulas of the site, and the easy way out does not meet the goals', () => {
  const of = (key: string) => LESSONS.find((q) => q.key === key)!, look = (d: MotorDesign) => { const { f, bb } = at(d); return seen(d, f, bb); }, met = (key: string, d: MotorDesign) => { const s = look(d); return of(key).goals.map((g) => g.ok(s)); }, num = (s: string, r: RegExp) => { const m = s.match(r); assert.ok(m, `${r} in ${s}`); return +m[1].replace(',', ''); }, size = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d), kns = (d: MotorDesign, outside?: number) => fire(d, { tempC: 20, holds: true, outside }, burnBackOf(d)).impulse / 1e3;
  { // time: web ÷ rate, with the web of a star and of a stick by hand, and the rate a · pⁿ at the mean pressure
    const l = of('push'), a = look(l.start), b = look(l.answer), star = l.start.port as { tipD: number }, stick = l.answer.port as { stickD: number; stickBore: number; sticks: number }, web = (grainOd(l.start) - star.tipD) / 2, thin = (stick.stickD - stick.stickBore) / 4, P = propOf(l.answer), S = stick.sticks * Math.PI * (stick.stickD + stick.stickBore) * l.answer.grainLength;
    assert.equal(num(l.hint, /this star is (\d+) mm/), Math.round(web)); const first = setPort(l.start, 'sticks').port as typeof stick; assert.equal(num(l.hint, /only (\d+) mm to go/), Math.round((first.stickD - first.stickBore) / 4)); assert.equal(num(l.why, /web of (\d+) mm/), Math.round(thin)); assert.equal(num(l.hint, /bore of (\d+) mm/), stick.stickBore); assert.equal(num(l.hint, /throat of (\d+) mm/), l.answer.throatD); near(b.bb.web, thin, 1e-6); near(b.bb.steps[0].burnArea, S, 0.001, 'the surface of the sticks'); assert.ok(thin / (P.a * 8.5 ** P.n) > 0.9 && thin / (P.a * 8.5 ** P.n) < 1.3); assert.ok(b.f.action > 1 && b.f.action < 1.5);
    const mean = a.f.propMass / (P.rhoP * 1e-9) / web * (1 - a.bb.sliverFraction); assert.ok(S / mean > 3 && S / mean < 3.5, `more than three times the surface: ${S / mean}`); const throat = (l.answer.throatD / l.start.throatD) ** 2; assert.ok(throat > 3 && throat < 4); const less = 1 - b.f.propMass / a.f.propMass; assert.ok(less > 0.25 && less < 0.3, `${less}`); near(a.f.impulse / a.f.action / 1e3, num(l.task, /with (\d+) kN/), 0.05); assert.ok(Math.abs(a.f.action - 6.5) < 0.1);
    assert.deepEqual(met('push', setPort(l.start, 'sticks')), [true, true, true, false], 'with the throat of the shape the pressure is too high'); assert.deepEqual(met('push', sizeThroat(setPort(l.start, 'sticks'), a.f.peak)), [true, true, false, true], 'with that of the list, which keeps the peak, the port is too tight'); assert.equal(met('push', sizeThroat(choose(l.start, 'propellant', 'e'), 8))[0], false, 'a fast propellant alone');
  }
  { // wear: the pressure follows the area of the throat to the power −1 ÷ (1 − n), and the insert gives its wear
    const l = of('wear'), a = look(l.start), F = a.f.frames, open = (F[F.length - 1].throat / F[0].throat) ** 2, said = 1 + num(l.why, /grew by (\d+)%/) / 100, left = num(l.why, /leaves (\d+)% of the pressure/) / 100; near(open, said, 0.005); near(said ** (-1 / (1 - propOf(l.start).n)), left, 0.005); near(parseFloat(l.goals[1].now(a)), left, 0.015, 'the trace'); assert.match(l.why, /power −1\.54/); assert.ok(a.f.areaRatio < 1.01);
    near(100 * (kns(l.answer) / kns(l.start) - 1), num(l.why, /only (\d)% lower/), 0.12); const by = Object.fromEntries(choiceOf('insert').options.map((o) => [o.v, met('wear', choiceOf('insert').set(l.start, o.v))])); assert.deepEqual([by.graphite, by.fine].map((g) => g[1]), [false, false]); assert.deepEqual([by.cc, by.tungsten, by.pyro].map((g) => g[2]), [false, false, false], 'these are too dear'); assert.equal(by.cc[1], false); assert.ok(by.wcu.every(Boolean) && by.moly.every(Boolean));
  }
  { // checks: what is lost is the charge, the X-ray of the charge finds it, and the checks of the case do not
    const l = of('checks'), a = look(l.start).plan, b = look(l.answer).plan; near(shareLost(a), 1 / 30, 0.05); near(a.risk.by.charge, shareLost(a), 1e-9); near(a.risk.by.charge, num(l.why, /about (\d) of 100/) / 100, 0.12); assert.ok(b.risk.by.charge < a.risk.by.charge / 10 && b.missed! < b.critical!);
    assert.equal(met('checks', setMake(l.start, { charge: 'xray' }))[1], false, 'one more check is too dear'); assert.equal(met('checks', setMake(l.start, { charge: 'bore', look: 'ut', proof: 0 }))[0], false, 'a camera in the port does not see the bond'); near(look(l.start).f.action, 9, 0.06);
    const thick = setMake(setField(l.start, 'insulation', num(l.why, /([\d.]+) mm would last/), true), { look: 'ut', proof: 0 }), q = look(thick); assert.equal(q.plan.risk.by.charge, 0); near(look(l.start).f.propMass - q.f.propMass, 1.5, 0.08); assert.equal(met('checks', thick)[2], false);
  }
  { // size: mass with the cube, time with the size, thrust with the square; twice the rate, and then the throat and the port
    const l = of('size'), a = look(l.start), two = atSize(l.start, 400), b = look(two), c = look(l.answer); near(b.f.propMass / a.f.propMass, 8, 0.04); near(b.f.impulse / a.f.impulse, 8, 0.07); near(b.f.action / a.f.action, 2, 0.02); near(b.f.impulse / b.f.action / (a.f.impulse / a.f.action), 4, 0.06); near(num(l.task, /needs (\d+) kN/) / (a.f.impulse / 1e3), 8, 0.01);
    assert.deepEqual(met('size', two), [true, false, true, true]); near(propOf(l.answer).a / propOf(l.start).a, 2, 0.06); near((l.answer.throatD / l.start.throatD) ** 2, 8, 0.1); near(c.bb.portArea0 / a.bb.portArea0, 4, 0.001); assert.equal(met('size', setField(two, 'r7', 15, true))[3], false, 'the throat has to grow too'); for (const [r, key] of [[/case diameter to (\d+) mm/, 'caseOd'], [/Try (\d+) mm/, 'throatD'], [/exit of (\d+) mm/, 'exitD'], [/wall of ([\d.]+) mm/, 'wall']] as [RegExp, 'wall'][]) assert.equal(num(l.hint, r), l.answer[key]);
  }
  { // the wide cone: the share of the pressure that is left at the exit, from the area ratio and γ alone
    const l = of('thinair'), g = propOf(l.start).gamma, e = (g + 1) / (2 * (g - 1)), area = (M: number) => ((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)) ** e / M; let lo = 1, hi = 9; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (area(m) < 16) lo = m; else hi = m; } const share = (1 + ((g - 1) / 2) * lo * lo) ** (g / (g - 1)); near(share, num(l.why, /1\/(\d+) of the chamber/), 0.004); near(0.4 * 0.1013 * share, num(l.why, /takes (\d) MPa/), 0.01);
    const half = setField(l.answer, 'exitD', l.answer.exitD / Math.SQRT2, true); near(100 * (1 - kns(l.answer) / kns(half)), num(l.why, /gives (\d)% less/), 0.35); near(100 * (kns(l.answer, 0) / kns(half, 0) - 1), num(l.why, /no air outside (\d)% more/), 0.1);
    assert.deepEqual(met('thinair', setField(l.start, 'exitD', 171.6, true)), [true, false, true], 'the ratio of 16 without more pressure'); assert.deepEqual(met('thinair', size(l.start, { throatD: 40, exitD: 160 })), [true, true, false], 'and without more wall'); const s = look(l.start), jet = parseFloat(l.goals[1].now(s)), low = (jet * 0.1013 * 167.2); assert.ok(jet < (2 / 3) * (0.1013 / low) ** 0.2, 'off the wall by the rule of the page');
  }
  { // days: the longest chain adds up, and each change moves it
    const l = of('dates'), chain = (d: MotorDesign) => { const p = look(d).plan, c = p.slots.filter((s) => s.critical); near(c.reduce((a, s) => a + s.days, 0), p.days, 1e-6); return { days: p.days, keys: c.map((s) => s.key) }; }, a = chain(l.start), mid = chain(choiceOf('insert').set(l.start, 'wcu')), b = chain(l.answer); assert.equal(Math.round(a.days), num(l.task, /take (\d+) working days/)); assert.ok(a.keys.includes('throat') && !a.keys.includes('case')); assert.ok(mid.keys.includes('case') && mid.keys.includes('cast')); assert.ok(!b.keys.includes('case') && b.keys.includes('cast'));
    assert.equal(Math.round(a.days) - Math.round(mid.days), num(l.why, /Here (\d+) days/)); assert.equal(Math.round(mid.days) - Math.round(b.days), num(l.why, /and (\d+) from making/)); assert.equal(Math.round(kns(l.start) - kns(l.answer)), num(l.why, /take (\d) kN·s/)); assert.equal(num(l.hint, /wait (\d+) days/), look(l.start).plan.slots.find((s) => s.key === 'throat')!.days);
    assert.deepEqual(met('dates', choiceOf('mount').set(l.start, 'loose')), [false, true, true], 'the loose charge first saves nothing'); near(chain(choiceOf('mount').set(l.start, 'loose')).days, a.days, 1e-6); assert.deepEqual(met('dates', choiceOf('mount').set(choiceOf('insert').set(l.start, 'graphite'), 'loose')), [true, false, true], 'graphite is there soon, and wears');
  }
});
test('a goal that has the label of a row in the full results shows the same number', () => {
  const plain = new Map((Object.values(LINE_NAMES) as LineName[]).map((l) => [l.term, l.name])); // a goal has the plain name of a line, and the results have the engineer's
  const labels = new Set<string>(), cone = LESSONS.find((q) => q.key === 'cone')!, sizes = [112, 114, 120, 122].map((mm) => setField(cone.answer, 'exitD', mm, true)); for (const l of LESSONS) for (const d of [l.start, l.answer, ...(l === cone ? sizes : [])]) {
    const { f, bb } = at(d), s = seen(d, f, bb), rows = resultsOf({ d, f, bb, tempC: 20, dry: 18 }); for (const g of l.goals) { const r = rows.find((q) => g.label.startsWith(plain.get(q.label) ?? q.label)); if (!r) continue; labels.add(r.key); assert.equal(parseFloat(g.now(s)), parseFloat(r.value), `${l.key}, ${g.label}`); }
  } assert.deepEqual([...labels].sort(), ['burst', 'exit', 'impulse', 'levels', 'opens', 'port', 'wear-rate']);
});
test('a round bore can meet the nozzle line of the contract', () => { assert.ok(review(cut(3, 2)).checks.find((c) => c.key === 'nozzle')!.pass); });

test('the losses add up to the specific impulse of the firing', () => {
  for (const d of [SANDBOX, round, cut(3, 2), setField(SANDBOX, 'exitD', 90, true), choose(SANDBOX, 'propellant' as ChoiceKey, 'b')]) {
    const { f } = at(d), l = losses(d, f), isp = f.impulse / f.propMass / 9.80665; near(l.real, isp, 0.004); near(l.ideal - l.steps.reduce((a, s) => a + s.isp, 0), l.real, 1e-9); assert.ok(l.steps.every((s) => s.isp > -0.02), JSON.stringify(l.steps));
  }
  const wide = losses(setField(SANDBOX, 'coneDeg', 25, true), at(setField(SANDBOX, 'coneDeg', 25, true)).f), slim = losses(setField(SANDBOX, 'coneDeg', 10, true), at(setField(SANDBOX, 'coneDeg', 10, true)).f); const angle = (l: typeof wide) => l.steps.find((s) => s.label === 'Gas leaving at an angle')!.isp; assert.ok(angle(wide) > 3 * angle(slim));
});

test('the results are finite, linked and true for good and bad motors', () => {
  for (const d of [SANDBOX, cut(3, 2), choose(SANDBOX, 'caseMat', 'al2219'), setField(SANDBOX, 'throatD', 30, true)]) {
    const bb = burnBackOf(d), f = fire(d, { tempC: 20 }, bb), rows = resultsOf({ d, f, bb, tempC: 20, dry: 18 }); assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
    for (const r of rows) { assert.ok(page(r.page), r.page); if (!f.burst) assert.ok(!/NaN|undefined|–/.test(r.value + r.how.join()), `${r.key} ${r.value} ${r.how}`); assert.ok(!/NaN|undefined/.test(r.value + r.say + r.how.join()), `${r.key} ${r.value} ${r.how}`); }
  }
  const { f, bb } = at(SANDBOX); assert.equal(shapeOf(f, bb), 'progressive'); const b = at(cut(6, 2)); assert.equal(shapeOf(b.f, b.bb), 'regressive'); const a = action(f); assert.ok(a.time < f.burnTime && a.p < f.peak);
});

test('what if: the changes follow the simple laws', () => {
  const q = Object.fromEntries(whatIf(SANDBOX, true).map((c) => [c.key, c])); near(q.throatD.peak, 100 * (1.05 ** (-2 / 0.65) - 1), 0.06, 'throat'); near(q.wall.burst, 5, 0.05, 'wall'); assert.ok(Math.abs(q.wall.peak) < 0.5);
  // a warmer charge burns faster, and at its peak its throat has opened a little further: the simple law with the throats of the two peaks
  const bb = burnBackOf(SANDBOX), wide = (tempC: number) => fire(SANDBOX, { tempC }, bb).frames.reduce((a, b) => (b.pHead > a.pHead ? b : a)).throat, [a, b] = [wide(20), wide(40)]; assert.ok(b > a); near(q.temp.peak, 100 * (Math.exp(0.0013 * 20 / 0.65) * (a / b) ** (2 / 0.65) - 1), 0.02, 'temperature');
  assert.ok(!whatIf(SANDBOX, false).some((c) => c.key === 'r7'));
});

test('a name and a paint survive a link, and nothing else gets through', () => {
  const d = { ...SANDBOX, name: 'Test 7', paint: 'white' }; assert.deepEqual(readDesign(JSON.parse(JSON.stringify(d))), d); assert.deepEqual(toContract(d).design, d);
  const odd = readDesign({ ...SANDBOX, name: '<img src=x>"\u202e' + 'a'.repeat(99), paint: '__proto__', segments: 99, ends: 7 })!; assert.ok(!/[<>"\u202e]/.test(odd.name!) && odd.name!.length <= 18); assert.equal(odd.paint, undefined); assert.equal(odd.segments, 8); assert.equal(odd.ends, 2);
});

test('a lesson opened from a contract ends at the contract: the way back is the blue key, its recipe goes under the line, and it is not offered a second time', () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), panel = read('game/panel.ts'), TELLS = /\b(thicker|thinner|longer|shorter|wider|narrower|larger|smaller|more|less|increase|reduce|raise|lower|add)\b|\d/i;
  for (const l of LESSONS) { assert.ok(l.showed && /^[A-Z].{25,88}\.$/.test(l.showed) && !/\. /.test(l.showed), `${l.key}: one sentence that says what it showed`); assert.ok(!TELLS.test(l.showed!), `${l.key}: it stands under a missed line, so no direction and no amount: ${l.showed}`); assert.notEqual(l.showed, l.title); }
  assert.equal(new Set(LESSONS.map((l) => l.showed)).size, LESSONS.length); assert.equal(LESSONS.find((l) => l.key === 'levels')!.showed, 'Two shapes in one charge make two levels of thrust.');
  // the line that sent to the lesson says what the lesson showed, and “Is one change enough?” does not send there again
  for (const line of ['boost', 'sustain']) { assert.equal(taughtOf(line, []), null); assert.equal(lessonOfLine(line)?.key, 'levels'); assert.equal(taughtOf(line, ['levels'])?.key, 'levels'); assert.equal(lessonOfLine(line, ['levels']), null); } assert.equal(taughtOf('impulse', LESSONS.map((l) => l.key)), null, 'a line without a lesson');
  for (const line of ['area', 'burst', 'heat', 'skin', 'nozzle', 'port', 'length', 'burnMin']) { const l = lessonOfLine(line)!; assert.equal(taughtOf(line, [l.key]), l); }
  const row = read('game/taught.ts'); assert.match(row, /row\.querySelector\("\[data-k='said-lesson'\]"\)\?\.remove\(\)/); assert.match(read('game/advise.ts'), /said\('lesson', /, 'the sentence that is taken away is still called so'); assert.match(row, /'The lesson showed: '\), l\.showed!/); assert.match(panel, /row: \(\.\.\.a: Parameters<typeof adviser0\.row>\) => taught\(adviser0\.row\(\.\.\.a\), a\[0\]\.key/);
  // the key at the foot: the way back from the first moment, blue once the goals are met, and the next lesson a plain key
  assert.match(panel, /if \(home\.contract\) press\('Back to your contract', 'contracts', leave, all\); else press\(next \? nextName : 'Go to the contract'/); assert.match(panel, /home\.contract && toNext \? \[h\('div', \{ className: 'row', 'data-k': 'onward' \}, h\('button', \{ type: 'button', id: 'b-onward', textContent: nextName, onclick: toNext \}\)\)\]/); assert.ok(!/id: 'b-onward', className: 'main'/.test(panel));
  assert.match(panel, /Back at your contract\. The motor is as you left it\.\$\{taughtSays\(was, LESSONS\)\}/);
  const at = (o: Partial<Here>) => pathOf({ tab: 'design', bench: 'lesson', who: 'x', qty: 8, lines: 6, read: true, missed: null, stale: false, row: null, list: false, tries: 0, made: false, call: [], own: true, gone: 'no', batch: null, nth: 3, won: null, lost: null, bid: null, seen: [], draft: false, asked: false, touch: false, back: false, ...o });
  assert.equal(at({ goals: true, home: true }).say, 'Every goal is met. Back to your contract: the motor waits as you left it.'); assert.equal(at({ goals: true, home: true }).at[0], '#b-check'); assert.match(at({ home: true }).say, /Your contract waits as you left it\.$/); assert.match(at({ goals: true }).say, /next lesson/); assert.match(read('game/looktest.ts'), /home: panel\.home, who:/);
});

test('the two lessons on the wear: the numbers in their texts are those of the model', () => {
  const of = (key: string) => LESSONS.find((l) => l.key === key)!, look = (d: MotorDesign) => { const { f } = at(d), q = throatOf(d, f)!, w = linerOf(d, f)!, e = w.spots.map((s, i) => (s.zone === 'entrance' ? i : -1)).filter((i) => i >= 0).reduce((a, b) => (w.lost[b] > w.lost[a] ? b : a)); return { q, lost: w.lost[e], struck: w.struck[e] / w.lost[e], hot: (T: number) => q.log.t[q.log.T.findIndex((v) => v - 273.15 >= T)] }; };
  // carbon phenolic is hot at once. Fine graphite takes nearly two seconds to 1,800 °C, and the first hundredth of a millimetre is gone about then
  const w = of('waits'), a = look(w.start), b = look(w.answer); assert.ok(a.hot(1900) < 0.1 && a.q.starts < 0.1, String(a.hot(1900))); near(b.hot(1800), 1.75, 0.08); near(b.q.starts, b.hot(1800), 0.1); assert.match(w.why, /hot within hundredths of a second.*nearly two seconds to get to 1,800 °C/); const f = at(w.start).f; assert.ok(f.frames[f.frames.length - 1].throat > 1.03 * w.start.throatD);
  // the clean propellant: twice the rate at the throat and in the entrance, more than twice the oxidising gas, a tenth of the particles, and what they strike off is small
  const c = of('clean'), p = look(c.start), q = look(c.answer), P = propOf(c.start), Q = propOf(c.answer); near(p.q.rate / q.q.rate, 2, 0.12); near(p.lost / q.lost, 2, 0.12); assert.match(c.task, /twice as fast as it did before, and so does the wall in front of it/); assert.ok(P.ox > 2 * Q.ox && P.ash < 0.2 * Q.ash && p.struck < 0.1 && q.struck < 0.1);
});
