// What a check can find, and when it pays: the borescope, and X-ray against ultrasonic. The words of the page are held against the plans of the game's own model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adds, oddsOf, sayBore, savedBy, WORTH } from '../src/lib/game/borescope.ts';
import { EVEN_WALL, chiefOf, debriefOf, draftOf } from '../src/lib/game/campaign.ts';
import { bidOf, burnBackOf, caseLimit } from '../src/lib/game/contract.ts';
import { LOOKS, SAMPLE, basisOf, makeUnit, opens, sampleTemp, setMake, type ChargeLook } from '../src/lib/game/make.ts';
import { knownSound, planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { swap } from '../src/lib/game/swap.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const release = MISSIONS[7], LOOKS_: ChargeLook[] = ['none', 'bore', 'xray', 'both'], plansOf = (d: MotorDesign, o = release.order) => { const t = termsOf(null, o), bb = burnBackOf(d); return { t, p: LOOKS_.map((charge) => planOf(setMake(d, { charge }), bb, t)) }; };

test('the odds of a charge are those of the batch that is made', () => {
  for (const mat of ['d6ac', 'glass']) { const d = swap(release.draft, choiceOf('caseMat'), mat).design, o = release.order, b = basisOf(d, burnBackOf(d), o.tCold, o.tHot, caseLimit(d, o)), q = oddsOf(d, b)!, n = 6000, bare = setMake(d, { charge: 'none' }); let cracks = 0, run = 0, bonds = 0;
    for (let i = 0; i < n; i++) { const c = makeUnit(bare, b, SAMPLE, i).crack, T = sampleTemp(b, i); if (c?.kind === 'crack') { cracks++; if (opens(d, b, c, T)) run++; } else if (c) bonds++; }
    for (const [is, was, name] of [[q.cracks, cracks, 'cracks'], [q.run, run, 'cracks that run'], [q.bonds, bonds, 'bad bonds']] as const) assert.ok(Math.abs(is - was / n) < 3.2 * Math.sqrt((is + 1 / n) / n), `${mat}, ${name}: ${(1000 * is).toFixed(1)} on paper, ${((1000 * was) / n).toFixed(1)} of 1,000 made`); }
});
test('in a steel motor of the campaign a borescope saves nothing, and the page says why', () => {
  const { t, p } = plansOf(release.draft); assert.ok(p[1].cost > p[0].cost + 200 && p[1].days > p[0].days + 10, 'it costs money and days'); const s = savedBy(release.draft, t)!; assert.ok(s.alone < 1 && s.beside < 1, JSON.stringify(s));
  const say = sayBore(release.draft, t); assert.match(say, /hardly any is so deep/); assert.match(say, /never a bad bond/); assert.match(say, /saves none of 1,000 motors alone/); assert.match(say, /does not pay here/); assert.match(say, /wound cases/); assert.ok(!/NaN|undefined|Infinity/.test(say)); assert.ok(!adds(setMake(release.draft, { charge: 'xray' }), knownSound(release.draft, t)!.b), 'and the report does not send there');
});
test('in a wound case of glass fine cracks run, and there it pays', () => {
  const d = swap(release.draft, choiceOf('caseMat'), 'glass').design, { t } = plansOf(d), s = savedBy(d, t)!; assert.ok(s.alone >= WORTH && s.beside >= WORTH, JSON.stringify(s)); assert.match(sayBore(d, t), /It pays here: a wound case gives more than metal/); assert.ok(adds(setMake(d, { charge: 'xray' }), knownSound(d, t)!.b));
});
test('nothing is said before it is worked out, and a charge that cannot be stretched has its own words', () => {
  const o = release.order, fresh = { ...release.draft, wall: 0.93 }; assert.equal(sayBore(fresh, termsOf(null, o)), ''); const loose: MotorDesign = { ...release.draft, mount: { kind: 'loose', sleeve: 2, gap: 1 } }, { t } = plansOf(loose); assert.match(sayBore(loose, t), /nothing stretches a crack open/);
});

test('X-ray or ultrasonic: the wall decides, and the words name it', () => {
  const o = release.order, lost = (wall: number, look: 'rt' | 'ut') => { const d = setMake({ ...release.draft, wall }, { look }); return bidOf(d, o, burnBackOf(d)).plan.risk.by.flaw; };
  assert.ok(lost(release.draft.wall, 'rt') < 0.7 * lost(release.draft.wall, 'ut'), 'in 0.85 mm X-ray loses fewer'); for (const wall of [1.25, 1.5]) assert.ok(lost(wall, 'ut') < 0.7 * lost(wall, 'rt'), `in ${wall} mm ultrasonic loses fewer`); assert.ok(EVEN_WALL > 1 && EVEN_WALL < 1.2, String(EVEN_WALL));
  const says = debriefOf(release, draftOf(release), []).chief.join(' ').replace(/\u00a0/g, ' '); assert.match(says, /in the 0\.85 mm of the first draft X-ray is the better/); assert.match(says, /from about 1\.1 mm on it is ultrasonic/); assert.match(says, /This wall of 1\.00 mm lies between/); const w = chiefOf(release).d.wall; assert.ok(w > release.draft.wall && w < EVEN_WALL); for (const k of ['rt', 'ut'] as const) assert.match(LOOKS[k].about, /1\.1 mm/);
});
