import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curveKey, curveOf, hotShare } from '../src/lib/hotstrength.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { pLame } from '../src/lib/pv.ts';
import { CONTRACT, SANDBOX, burnBackOf, caseLimit, choose, randomDesign, setField } from '../src/lib/game/contract.ts';
import { RUBBER, STEEL, bondOf, metalFrom, spreadMetal, wall } from '../src/lib/game/heat.ts';
import { LOADED, NOTHING_LEFT, behindThroat, burnsOut, getsWarm, givesWay, heatRows, hotWall, oneWallOff, sayLost, strengthLeft } from '../src/lib/game/hotwall.ts';
import { wallHeat } from '../src/lib/game/make.ts';
import { fire, metalOf, wallStrengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { linesFor } from '../src/lib/game/files.ts';
import type { Row } from '../src/lib/game/results.ts';
import { CASE_METALS } from '../src/lib/game/stock.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), off = (a: number, b: number, by: number, m = '') => assert.ok(Math.abs(a - b) <= by, `${m} ${a} vs ${b}`);
const of = (mat: string, wallT: number, insulation = 4.8) => ({ ...setField(choose(SANDBOX, 'caseMat', mat), 'wall', wallT, true), insulation }), steel = (t: number) => ({ ...SANDBOX, insulation: t });
const hot = (d: MotorDesign, tempC = 60) => { const bb = burnBackOf(d); return { d, bb, f: fire(d, { tempC, holds: true }, bb) }; }, bare = (d: MotorDesign) => { const { bb, f } = hot(d); return hotWall(d, f, bb.web); };

test('the strength that is left follows the curve of the family of the material library, and then falls to nothing', () => {
  for (const [k, m] of Object.entries(CASE_METALS)) {
    const d = choose(SANDBOX, 'caseMat', k); if (!m.lib) { assert.equal(strengthLeft(d, m.maxT), 1); assert.equal(strengthLeft(d, m.maxT + 0.1), 0); continue; } // wound: whole up to the fixed limit
    if (m.look === 'wound') { assert.equal(strengthLeft(d, m.maxT), 1); assert.equal(strengthLeft(d, m.maxT + 0.1), 0); continue; } // a tape has no curve either
    const own = MATERIALS.find((q) => q.name === m.lib)!.family, fam = curveKey(m.lib, own), [end, last] = curveOf(fam).points.at(-1)!, none = NOTHING_LEFT[fam]; for (const T of [-40, 20, 60, 130, end]) assert.equal(strengthLeft(d, T), hotShare(fam, T), `${k} ${T}`);
    assert.ok(Number.isNaN(hotShare(fam, end + 1))); near(strengthLeft(d, end + 1e-6), last, 1e-6); near(strengthLeft(d, (end + none) / 2), last / 2, 1e-9); assert.equal(strengthLeft(d, none), 0); assert.equal(strengthLeft(d, 3000), 0); assert.ok(none > end);
  }
});

test('bare from ignition on the hottest day: cold when the burn ends, hot in the soak, and only very thin insulation burns through', () => {
  // °C when the burn ends, at the hottest and when (s), and the least strength ÷ pressure. Two other solvers gave the same temperatures. Since a small chamber delivers less c*, the pressure is 1.5% lower: the strength ÷ pressure went up by that much, and the temperatures moved by 3 °C at the most. Since version 7 the throat waits before it wears, so the hot peak is 3.9% higher: the strength ÷ pressure went down by that much, and the temperatures stayed within 3 °C. The glow of the gas counts since then too: at the pressure of the hottest day the sample motor gets 3% more heat, and a case under 1.5 mm or less 5 to 9 °C more. Since the heat capacity of steel and titanium goes with the temperature, a hot case is 5 to 95 °C cooler; the test of that march in game-heat has another solver beside it. Since the outside sends out what its own surface does, 0.08 to 0.21 of a black body for bare metal and not 0.85, the soak gets 5 to 17 °C hotter and comes later: the values are those of soak() in second.ts
  const rows: [string, MotorDesign, number, number, number, number][] = [['steel 4.8', steel(4.8), 59.5, 259.4, 126, 1.72], ['steel 2.5', steel(2.5), 113.2, 387.6, 48, 1.673], ['steel 1.5', steel(1.5), 327.6, 488.1, 22, 1.6], ['steel 1.0', steel(1), 528.8, 575, 13, 1.495], ['2219', of('al2219', 4, 2.5), 87.2, 290.8, 63, 1.291], ['7075', of('aluminium', 3.5), 59.7, 219.6, 154, 2.073], ['carbon', of('carbon', 1.2), 59.2, 285.5, 86, 2.008], ['titanium', of('titanium', 2), 59.6, 257.2, 129, 1.757]];
  for (const [n, d, end, peak, when, least] of rows) { const h = bare(d); off(h.tube.end, end, 2, n); off(h.tube.peak, peak, 2, n); near(h.tube.when, when, 0.03, n); near(h.least, least, 0.01, n); assert.equal(h.tube.through, null, n); assert.equal(h.lost?.how ?? null, h.peak > metalOf(d).maxT ? 'over' : null, n); }
  const h = bare(steel(0.6)); assert.equal(h.lost!.how, 'through'); assert.equal(h.lost!.where, 'tube'); near(h.lost!.t, 4.34, 0.01); off(h.end, 699, 3); off(h.lost!.temp, 512, 5); assert.ok(h.lost!.after < -4 && h.tube.over! < h.lost!.t);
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
  const thin = hot(steel(0.8)), g = hotWall(thin.d, thin.f, thin.bb.web); assert.ok(g.at.p > LOADED * thin.f.peak); assert.ok(g.end > 600 && !g.tube.through);
  for (const e of [steel(0.6), steel(1)]) { const q = hot(e), a = hotWall(e, q.f, q.bb.web), b = hotWall(e, q.f, q.bb.web, undefined, undefined, 4); near(a.least, b.least, 0.01); assert.equal(a.lost!.how, b.lost!.how); off(a.lost!.t, b.lost!.t, 0.05); } // finer steps and cells change little
});

test('which of the two ends it was, when and where', () => {
  const said = (h: ReturnType<typeof bare>) => { const q = sayLost(h)!; return `${q.title}. ${q.say}`; };
  assert.equal(sayLost(bare(SANDBOX)), null); assert.match(said(bare(steel(0.6))), /^Burned through\. At 4\.3 s the case behind the charge was at 5\d\d °C.* MPa inside it\. The last of the thrust was still 4\.\d s away\.$/);
  const al = bare(of('aluminium', 3.5)); assert.ok(al.lost!.after > 20 && al.lost!.p === 0); assert.match(said(al), /^It worked, but the case got too hot afterwards\. It gave its impulse, but the case behind the charge passed its limit of 120 °C \d+ s after the burn\. It got to 2[12]\d °C at 15\d s.*Nothing loaded the case then, but a case past its limit counts as lost\.$/);
  const st = bare(steel(0.9)); assert.ok(st.lost!.how === 'over' && st.lost!.after < 0 && st.lost!.p > 2); assert.match(said(st), /^It held, but the case got too hot\. At 5\.\d s, with the pressure still on it.*always held at least 1\.4[34] times the pressure on it\.$/);
  // a lower limit of the customer is passed as well, and sooner; a wall under thin insulation at the ends says so
  const { d, bb, f } = hot(SANDBOX); assert.equal(hotWall(d, f, bb.web, 400).lost, null); const low = hotWall(d, f, bb.web, 120).lost!; assert.ok(low.how === 'over' && low.temp === 120); assert.ok(hotWall(d, f, bb.web, 100).lost!.t < low.t); const e = { ...SANDBOX, insulation: 6, endInsulation: 1.5 }, q = hot(e); assert.equal(hotWall(e, q.f).lost!.where, 'ends');
});

test('a wall that is too weak before it gets warm does not burn through', () => {
  const thin = setField(SANDBOX, 'wall', 0.6, true), big = setField(SANDBOX, 'caseOd', 400, true); for (const d of [thin, big]) { const { bb, f } = hot(d); assert.ok(fire(d, { tempC: 60 }, bb).burst); for (const depth of [0, bb.web]) { const h = hotWall(d, f, depth); assert.ok(h.least < 0.9 && h.at.temp < 61 && h.end < 61); assert.equal(h.tube.through, null); assert.equal(h.ends.through, null); assert.equal(sayLost(h), null); } }
  // fire() takes the strength at 20 °C for a hot motor as well. A case that holds 1% more than the peak there is 1% too weak at +60 °C, and still it is not the heat of the firing. With less insulation it is
  const at = (insulation: number, margin: number) => { const d = steel(insulation), { bb, f } = hot(d), S = wallStrengths(d), k = (margin * f.peak) / S.case; return hotWall(d, f, bb.web, 400, { case: k * S.case, dome: k * S.dome }); }, start = strengthLeft(SANDBOX, 60); near(start, 0.98, 1e-9);
  const cool = at(4.8, 1.01); assert.ok(cool.least < 1 && !cool.tube.through && !cool.lost); assert.equal(cool.tube.left, 1); assert.ok(!getsWarm(cool)); const warm = at(1.5, 1.01); assert.equal(warm.lost!.how, 'through'); assert.ok(warm.lost!.temp > 120 && getsWarm(warm)); assert.equal(at(4.8, 1.03).lost, null); assert.equal(at(1.5, 1.5).lost!.how, 'over');
  // a stronger case never burns through where a weaker one does not
  for (const insulation of [0.6, 1, 1.5, 2.5]) { const gone = [1.001, 1.01, 1.0205, 1.03, 1.06, 1.1, 1.3, 1.6, 2, 3].map((m) => at(insulation, m).lost?.how === 'through'); assert.deepEqual(gone, [...gone].sort((a, b) => +b - +a), `${insulation} ${gone}`); }
  assert.ok(!givesWay(1.01, 0.98, 1) && givesWay(1.01, 0.98, 0.99) && !givesWay(1.03, 0.98, 1) && givesWay(1.03, 0.98, 0.98) && !givesWay(1.5, 0.98, 0.7) && givesWay(1.5, 0.98, 0.6));
});

test('a burn-through in the last moment of the burn: the words never count below zero', () => {
  // what is left is counted to the end of the total time, not of the action time that the page quotes beside it
  { const f = fire(SANDBOX, { tempC: 20 }), q = hotWall(setField(SANDBOX, 'endInsulation', 0.6, true), f, 0).lost!; assert.equal(q.how, 'through'); assert.ok(Math.abs(q.t - q.after - f.burnTime) < 1e-9 && f.burnTime > f.action + 1); }
  const h = bare(steel(0.6)), say = (after: number) => sayLost({ ...h, lost: { ...h.lost!, after } })!.say; assert.match(say(-0.06), /still 0\.1 s away\.$/); for (const after of [-0.049, -0.001, 0, 0.0085, 0.049]) assert.match(say(after), /It was the last moment of the burn\.$/); assert.match(say(0.2), /The burn was over, and the chamber was still emptying\.$/);
  // a wound case, which gives way at a fixed temperature, with insulation that lets it get there just as the burn ends, or while the chamber empties. In a round bore the pressure stays up to the end
  const wound = (t: number) => bare({ ...of('carbon', 1.2), port: { kind: 'circular', d: 100 }, insulation: t }), last: number[] = []; let lo = 1, hi = 3; for (let i = 0; i < 25; i++) { const m = (lo + hi) / 2; if (wound(m).lost!.how === 'through') lo = m; else hi = m; } for (let i = 0; i < 12; i++) { const q = wound(lo - 0.004 * i); assert.equal(q.lost!.how, 'through'); last.push(q.lost!.after); assert.doesNotMatch(sayLost(q)!.say, /-\d|for 0\.0 s/); } assert.ok(last[0] > 0 && last[11] < -0.05 && last.some((v) => Math.abs(v) < 0.05), String(last));
  const over = { ...h, lost: { ...h.lost!, how: 'over' as const, p: 0, after: 0.3 } }; assert.match(sayLost(over)!.say, /^It gave its impulse, but the case .* passed its limit of \d+ °C just after the burn\./); assert.doesNotMatch(sayLost({ ...over, lost: { ...over.lost, p: 3 }, least: 0.99 })!.say, /always held/);
});

test('a wound case has no curve: its fixed limit counts in the burn as well', () => {
  const d = { ...of('carbon', 1.2), insulation: 1.2 }, h = bare(d); assert.equal(h.lost!.how, 'through'); near(h.lost!.temp, 120, 1e-3); off(h.tube.over!, h.lost!.t, 0.01); assert.equal(h.least, 0);
});

test('random designs with thin insulation: always one clear answer, and no number is missing', () => {
  let seed = 7, weak = 0; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, seen = new Set<string>();
  for (let i = 0; i < 60; i++) { const e = randomDesign(r), d = { ...e, insulation: Math.max(0.3, e.insulation * (0.15 + 0.85 * r())), endInsulation: undefined }, { bb, f } = hot(d, i % 2 ? 60 : -40);
    for (const depth of [0, bb.web]) { const h = hotWall(d, f, depth); seen.add(h.lost?.how ?? 'held'); for (const v of [h.least, h.end, h.peak, h.when, h.at.t, h.at.temp, h.at.p]) assert.ok(Number.isFinite(v)); assert.ok(h.when >= 0 && h.end <= h.peak + 1e-9 && h.least >= 0);
      const S = wallStrengths(d), start = strengthLeft(d, f.tempC), holds = Math.min(S.case, S.dome) * start >= f.peak; if (!holds) weak++; else assert.equal(h.lost?.how === 'through', h.least < 1); // a wall that holds the pressure while it is cold can only fail by the heat
      for (const at of ['tube', 'ends'] as const) { const q = h[at], cold = at === 'tube' ? S.case : Math.min(S.case, S.dome); if (q.at.temp > f.tempC + 11) near(q.least, (cold / f.peak) * start * q.left, 1e-9); else assert.ok(q.left <= 1 && q.least <= (cold / f.peak) * 1.001); if (cold > f.peak) assert.equal(!!q.through, givesWay(cold / f.peak, start, q.left)); if (q.through) assert.ok(strengthLeft(d, q.through.temp) < start && q.through.p <= cold); }
      if (S.case > f.peak && S.dome > f.peak) assert.equal(h.lost?.how === 'through', burnsOut(d, h, f.tempC, S, f.peak)); if (!getsWarm(h)) assert.ok(h.lost?.how !== 'through');
      if (h.least >= 1) assert.equal(!!h.lost, h.peak > h.limit); if (h.lost) { near(h.lost.after, h.lost.t - h.burnEnd, 1e-9); assert.ok(sayLost(h)!.say.length > 60); } } }
  assert.ok(weak > 0 && weak < 20, String(weak)); assert.deepEqual([...seen].sort(), ['held', 'over', 'through']);
  const boom = fire({ ...SANDBOX, uts: 300 }, { tempC: 20 }); assert.ok(boom.burst); const h = hotWall(SANDBOX, boom, 40); assert.ok(Number.isFinite(h.least) && Number.isFinite(h.peak)); // a motor that burst at once
});

test('the rows of the results: both moments side by side, the least margin of the hot case, and the metal behind the throat for information', () => {
  const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  const rowsOf = (d: MotorDesign, tempC = 20) => { const bb = burnBackOf(d), at = (T: number) => fire(d, { tempC: T, holds: true }, bb); return heatRows({ d, f: at(tempC), hot: at(60), web: bb.web, limit: caseLimit(d), ringTo: 250, tHot: '+60 °C' }, row); };
  const rows = rowsOf(SANDBOX), by = Object.fromEntries(rows.map((q) => [q.key, q])), b = bondOf(SANDBOX, hot(SANDBOX, 20).f), worst = hotWall(SANDBOX, hot(SANDBOX).f, 0, caseLimit(SANDBOX)); assert.deepEqual(rows.map((q) => q.key), ['bond', 'ends', 'ring', 'hotwall', 'throatmetal']); assert.ok(rows.every((q) => q.group === 'Heat'));
  assert.equal(by.bond.value, `${b.tube.end.toFixed(0)} °C, then ${b.tube.peak.toFixed(0)} °C`); assert.equal(by.ends.value, `${b.ends.end.toFixed(0)} °C, then ${b.ends.peak.toFixed(0)} °C`); assert.match(by.bond.how[0], /\+60 °C: 59 °C when the burn ends, and 149 °C at 12\d s\. Limit used here: \d+ °C/); assert.match(by.ring.value, /^\d+ °C, then \d+ °C$/); assert.match(by.ring.how[0], /on the hottest day, starting at \+60 °C.*Limit used here: 250 °C\./i); assert.equal(by.hotwall.value, worst.least.toFixed(2)); assert.match(by.hotwall.how[1], /0\.80 at 400 °C, 0\.62 at 500 °C, 0\.38 at 600 °C.*900 °C \(a game value\)/); assert.match(by.hotwall.how[2], /no jet of gas/);
  const throat = behindThroat(SANDBOX, hot(SANDBOX, 20).f); assert.equal(by.throatmetal.value, `${throat.peak.toFixed(0)} °C in one dimension`); assert.match(by.throatmetal.say, /mostly too high: often by about 100 °C/); assert.equal(by.throatmetal.mark, undefined); assert.match(by.throatmetal.say, /one-dimensional; nothing loads the metal then/); assert.match(by.throatmetal.how[1], /there are 36 mm³ of insert\. A flat plate as thick would have 23\./);
  assert.equal(by.bond.mark, 'ok'); assert.equal(Object.fromEntries(rowsOf(steel(0.6)).map((q) => [q.key, q])).bond.mark, 'bad'); assert.match(rowsOf(of('carbon', 1.2))[3].how[1], /no curve/); assert.match(rowsOf({ ...SANDBOX, insulation: 16 }, 60)[1].say, /before the firing/); assert.match(rowsOf(steel(0.6))[3].how[2], /burns through there at \d/); assert.match(by.hotwall.say, /a tenth of its peak \(a game value\).*Below 1 the case, as it is drawn, burns through/); assert.match(by.hotwall.how[0], /with the joint efficiency of 0\.90/);
  for (const d of [SANDBOX, steel(0.6), of('carbon', 1.2), of('inconel', 1.2), CONTRACT.rival.design]) for (const T of [-40, 60]) for (const q of rowsOf(d, T)) assert.doesNotMatch(`${q.value} ${q.say} ${q.how.join(' ')}`, /NaN|Infinity|undefined|null|-\d/, q.key);
});

test('the metal behind the throat: one wall says how far it is off, and where the stress was worked out the row has the heat that spreads', () => {
  const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  assert.equal(oneWallOff(SANDBOX).way, 'reads high'); for (const more of [{ coneMat: 'block' }, { coneMat: 'cc' }, { closureMat: 'ti' }]) assert.equal(oneWallOff({ ...SANDBOX, ...more } as MotorDesign).way, 'reads low'); assert.equal(oneWallOff({ ...SANDBOX, closureMat: 'steel' }).way, 'rough');
  const bb = burnBackOf(SANDBOX), at = (T: number) => fire(SANDBOX, { tempC: T, holds: true }, bb), f = at(20), one = behindThroat(SANDBOX, f), of = () => heatRows({ d: SANDBOX, f, hot: at(60), web: bb.web, limit: caseLimit(SANDBOX), tHot: '+60 °C' }, row).find((q) => q.key === 'throatmetal')!; assert.match(of().value, /in one dimension$/);
  spreadMetal.set(f, metalFrom({ t: [0, 9, 100, 300, 600], T: [20, 20, 120, 161, 150] }, f.burnTime)); const q = of(); assert.equal(q.value, '161 °C'); assert.match(q.say, /The heat spreads in the closure here/); assert.ok(q.how[2].includes(`it would be ${one.peak.toFixed(0)} °C`)); assert.equal(q.mark, undefined); assert.equal(linesFor(q, '').length, 1);
  const line = linesFor({ ...q, value: '260 °C in one dimension' }, '')[0]; assert.deepEqual([line[2], line[3]], ['260', '°C']);
});

test('after a cold firing the case mostly just warms up to the air: then the rows give no hottest moment', () => {
  const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  const rowsOf = (d: MotorDesign, tempC: number) => { const bb = burnBackOf(d), at = (T: number) => fire(d, { tempC: T, holds: true }, bb), f = at(tempC); return { b: bondOf(d, f, metalOf(d).heat), throat: behindThroat(d, f), by: Object.fromEntries(heatRows({ d, f, hot: at(60), web: bb.web, limit: caseLimit(d), ringTo: 250, tHot: '+60 °C' }, row).map((q) => [q.key, q])) }; };
  const size = (od: number) => setField(SANDBOX, 'caseOd', od, true), thick = { ...size(400), insulation: 1.4 * size(400).insulation }, big = rowsOf(thick, -40); assert.ok(big.b.ends.rising && big.b.ends.peak < 20); for (const k of ['bond', 'ends']) { assert.equal(big.by[k].value, '−39 °C'); assert.match(big.by[k].say, /when the burn ends\. After that it only goes slowly to the temperature of the air outside, 20 °C\./); assert.doesNotMatch(big.by[k].say, /minutes|soak|hottest/); }
  const mid = rowsOf(size(300), -40); assert.ok(mid.b.tube.rising && mid.b.tube.peak > 30); assert.equal(mid.by.bond.value, '−39 °C, then 45 °C'); assert.match(mid.by.bond.say, /at its hottest, more than 5 minutes after the burn/); assert.ok(!mid.b.ends.rising); assert.match(mid.by.ends.say, /at its hottest, 15 minutes after the burn/); // the heat of the burn gets it above the air
  const cold = rowsOf(SANDBOX, -40); assert.ok(!cold.b.tube.rising && cold.b.tube.peak > 70); assert.match(cold.by.bond.say, /at its hottest, 2\.\d minutes after the burn/); assert.doesNotMatch(JSON.stringify(cold.by), /more than|slowly/);
  // the metal behind the throat of a random design that hardly warms up, and the row of a wall that is too thin
  let seed = 4321, slow = 0; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const q = rowsOf(randomDesign(r), -40); if (q.throat.peak < 20) { slow++; assert.ok(q.throat.rising); assert.match(q.by.throatmetal.value, /^−\d+ °C$/); assert.match(q.by.throatmetal.say, /slowly to the temperature of the air/); } for (const v of Object.values(q.by)) assert.doesNotMatch(`${v.value} ${v.say} ${v.how.join(' ')}`, /NaN|Infinity|undefined|null|-\d/); } assert.ok(slow > 2, String(slow));
  const weak = rowsOf(setField(SANDBOX, 'wall', 0.6, true), 20).by.hotwall; assert.equal(weak.value, '0.85'); assert.equal(weak.mark, 'bad'); assert.match(weak.say, /that is not the heat: the wall is too weak even before the burn warms it\. See “Burst ÷ maximum expected”/); assert.doesNotMatch(`${weak.say} ${weak.how.join(' ')}`, /burns through[,:]|burns through at|burns through there/); assert.match(weak.how[2], /too weak even before it gets warm/);
  assert.match(readFileSync(new URL('../src/lib/game/results.ts', import.meta.url), 'utf8'), /'Burst ÷ maximum expected'/); // the row it points to
});

test('the insulation page: its retention curves are those of the site, and its worked example is this heat model', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/insulation.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), line = (fam: string) => [100, 200, 300, 400, 500, 600].map((T) => { const k = hotShare(fam, T); return Number.isNaN(k) ? '–' : k.toFixed(2); }).join(' | ');
  for (const [n, fam] of [['Steels', 'steel'], ['Titanium alloys', 'ti'], ['Stainless steels, hardened (17-4PH)', 'ph'], ['Aluminium 7075-T6', 'al'], ['Aluminium 6061-T6', 'al6'], ['Aluminium 2219', 'al2219']]) assert.ok(page.includes(`| ${n} | ${line(fam)} |`), `${n} | ${line(fam)}`);
  const cold = pLame(1520 * 0.9, 98.8, 100), te = 8, p = 9; near(cold, 16.5, 0.002); const some = (a: number, b: number, n: number, k: number) => Array.from({ length: n }, (_, i) => a + (b - a) * ((i + 1) / n) ** k);
  const run = (t: number, from: number) => { const times = [0, ...(from ? some(0, from, 10, 1) : []), ...some(from, te, 400, 1.5), ...some(te, 600, 400, 2.2)], T = wall([{ m: RUBBER, t, n: 120 }, { m: STEEL, t: 1.2, n: 8 }], times, (x) => (x >= from && x < te ? 1000 : 0), 60, 120, 0.85, 2800, () => 0.025).map((r) => r[120]), end = times.findIndex((x) => x >= te - 1e-9), top = T.reduce((a, v, i) => (v > T[a] ? i : a), 0), holds = T.slice(0, end + 1).map((v) => (cold * strengthLeft(SANDBOX, v)) / p), gone = holds.findIndex((v) => v < 1); return { end: T[end], peak: T[top], when: times[top], least: Math.min(...holds), gone: times[gone], at: T[gone] }; };
  for (const [t, from, name] of [[4.8, 7.5, '4.8 mm, covered'], [4.8, 0, '4.8 mm, bare'], [2.5, 0, '2.5 mm, bare'], [1.5, 0, '1.5 mm, bare']] as const) { const q = run(t, from), m = page.match(new RegExp(`\\| ${name.replace('.', '\\.')} \\| (\\d+) °C \\| (\\d+) °C, after (\\d+) s \\| ([\\d.]+) \\|`))!; assert.ok(m, name); [q.end, q.peak, q.when, q.least].forEach((v, i) => off(+m[i + 1], v, i === 3 ? 0.006 : 1, name)); }
  const q = run(1, 0), m = page.match(/\| 1\.0 mm, bare \| burns through after ([\d.]+) s, at (\d+) °C \|/)!; off(+m[1], q.gone, 0.06); off(+m[2], q.at, 2); near(strengthLeft(SANDBOX, +m[2]), 0.54, 0.01); assert.ok(page.includes('it keeps 54% of its strength'));
});
