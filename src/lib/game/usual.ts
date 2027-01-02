// A motor without an order: is it sound, and is it any good? The first is a check against the limits that the demonstration order and the results
// use for every motor. Nothing is worked out here that review() or the results do not work out already. The second sets four figures beside what
// is usual for a motor of this diameter and burn time. It is never a score.
import { CONTRACT, RING, burnBackOf, caseLimit, degrees, maxExpected, review, type Order, type Check, type Review } from './contract.ts';
import type { BurnBack } from '../grain.ts';
import { hotWall } from './hotwall.ts';
import { termOf } from './linenames.ts';
import { massOf } from './mass.ts';
import type { Place } from './places.ts';
import { orderOf, type Ask } from './helper.ts';
import { frontWarns } from './front.ts';
import { endInsulOf, T_REF, fire, insertOf, liningOd, nozzlesOf, propOf, sealOf, strengths, type MotorDesign } from './motor.ts';
import { action, puffing, rangeNote } from './results.ts';
import { BANDS, SPANS } from './usualbands.ts';
import { unanswered } from './handnozzle.ts';

/** How the joint at the back is called. */
const JOINT: Record<string, string> = { flange: 'Closure bolts', thread: 'Closure thread', pins: 'Closure pins' };
export interface Usual { checks: Check[]; pass: boolean; review: Review; figures: Figure[]; notes: Note[]; /** The question to the design helper whose limits were used, or null for the usual ones. */ asked: Ask | null; at: { od: number; time: number; known: boolean } }
/** One of the figures: this motor, and from where to where most of its kind lie. `is`, `lo` and `hi` in the unit that is shown. */
export interface Figure { key: keyof typeof SPANS; label: string; is: number; lo: number; hi: number; unit: string; places: number; state: 'below' | 'usual' | 'above'; better: 'more' | 'less' | null }
/** Where a figure lies, in a word that agrees with the numbers beside it as they are shown. A little outside is no reason for a sentence, but it is not inside. */
export const whereOf = (f: Figure): string => { const v = (x: number) => +x.toFixed(f.places), out = v(f.is) < v(f.lo) ? 'below' : v(f.is) > v(f.hi) ? 'above' : ''; return f.state !== 'usual' ? f.state : out ? `just ${out}` : 'usual'; };
/** A sentence on why the motor is as good as it is. `word`: the words in it that lead to a choice or a size, `to`. */
export interface Note { text: string; word?: string; to?: Place }

/** Is a firing at this temperature outside the usual range of the O-ring? The firing does not depend on it, and no line of an order asks for it. */
export const sealOutside = (d: MotorDesign, tempC: number) => { const s = sealOf(d); return tempC < s.min || tempC > s.max; };
/** The same said at the check, for the days that the motor has to work on, so that it does not come as news after the firing. Null if the ring covers them. */
export function sealNote(d: MotorDesign, o: { tCold: number; tHot: number }): Note | null {
  if (!sealOutside(d, o.tCold) && !sealOutside(d, o.tHot)) return null; const s = sealOf(d), t = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`;
  return { word: 'O-ring', to: { part: 'seal', choice: 'sealMat' }, text: `This check is for ${t(o.tCold)} to ${t(o.tHot)} °C. The usual range of the ${s.name.split(' ')[0]} O-ring is ${t(s.min)} to ${t(s.max)} °C. A leak is not simulated and no line asks for it, but a real one could leak in the ${sealOutside(d, o.tCold) ? 'cold' : 'heat'}.` };
}
/** From this flame temperature on, K, pure tungsten is beyond where it has been used: "up to approximately 5,000 °F", 3,030 K (NASA SP-8115, p. 94), with 100 K for the "approximately". */
export const TUNGSTEN = 3130;
/** What the wear of the throat says nothing about: where a real insert of this material may crack, come apart or be more than has been made. None of it is simulated, and no line asks for it. Null inside the limits. NASA SP-8115, pp. 41 to 48, 93 and 94. */
export function insertNote(d: MotorDesign): Note | null {
  const key = d.insert ?? 'graphite', m = insertOf(d), D = d.throatD / Math.sqrt(nozzlesOf(d)), most = m.loss.most, mm = (v: number) => `${v.toFixed(0)} mm`, wide = !!most && D > most, name = m.name.toLowerCase(), all = 'That is not simulated and no line asks for it, but a real one could fail.', to: Place = { part: 'throat', choice: 'insert' }, say = (text: string): Note => ({ word: 'insert', to, text: `${text} ${all}` });
  if (key === 'tungsten' && propOf(d).tFlame >= TUNGSTEN) return say(`This insert is pure tungsten, which has been used behind flames of up to about 3,030 K. This propellant burns at ${propOf(d).tFlame.toLocaleString('en-GB')} K, where it softens and can crack from the shock of the heat. Tungsten-copper is made for that.`);
  if (!wide) return null;
  if (key === 'graphite' || key === 'fine') return say(`This insert is a ring of ${name} round a throat of ${mm(D)}. For flight such rings have been kept under ${mm(most!)}: the surface is hot while the back is still cool, and the larger the ring the sooner it cracks. Carbon-carbon hardly cracks, in any size.`);
  if (key === 'pyro') return say(`This insert is a stack of graphite washers round a throat of ${mm(D)}. They have been tried out up to ${mm(most!)}, and what goes wrong most often is that the washers split into layers. Carbon-carbon does not, in any size.`);
  return say(`This insert is ${name} round a throat of ${mm(D)}. Above ${mm(most!)} nobody has made one that is more than an experiment. Carbon-carbon comes in any size.`);
}
/** Is the case hottest at the ends, and not behind the charge? Read from the working of a line on the heat of the case or of its outside. */
export const hotAtEnds = (c?: Check) => /counts.*at the ends\./.test(c?.working[0] ?? '');
/** The lines that both checks have, each at its place below. */
const SAME = new Set(['burst', 'heat', 'port', 'nozzle']);
/** Four lines of review() ask nothing of a customer: burst, heat, port and nozzle. The impulse and the evenness of the push are wishes, so they are no limits here. The rest are lines of the results with a limit. */
/** `asked`: a draft of the design helper is held to what it was asked for, days, factor and all, and not to the usual limits. */
export function usualCheck(d: MotorDesign, bb: BurnBack = burnBackOf(d), asked: Ask | null = null): Usual {
  const o: Order = asked ? orderOf(asked) : { ...CONTRACT, tRing: RING }, r = review(d, bb, o), n = (v: number, k = 1) => v.toFixed(k).replace('-', '−'), held = r.hot.burst ? fire(d, { tempC: o.tHot, holds: true }, bb) : r.hot, still = r.nominal.burst ? fire(d, { tempC: T_REF, holds: true }, bb) : r.nominal;
  const most = maxExpected(d, held), S = strengths(d), wall = hotWall(d, held, 0, caseLimit(d, o)), [lo, hi] = propOf(d).range, puff = puffing(d, still), of = (key: string) => r.checks.find((c) => c.key === key)!;
  const line = (key: string, label: string, is: number, need: number, better: Check['better'], value: string, limit: string, when: string, page: string, say: string, working: string[], pass = better === 'more' ? is >= need : is <= need): Check => ({ key, label, term: termOf(label), is, need, better, value, limit, when, page, say, working, pass });
  const closure = S.closure / most.p, checks: Check[] = [...(asked ? r.checks.filter((c) => !SAME.has(c.key)) : []), of('burst'),
    ...(S.front !== undefined ? [line('front', 'Strength of the front end', S.front / most.p, o.burstFactor, 'more', n(S.front / most.p, 2), `≥ ${o.burstFactor.toFixed(2)}`, `× the highest pressure, fired at ${degrees(o.tHot)}`, 'motor/closures', 'How much more pressure the front end holds than the highest to expect. It is a part of the line above, which takes the weakest place of the motor.', [`The front holds ${n(S.front)} MPa, by hand formulas, and the maximum expected pressure is ${n(most.p)} MPa.`, ...frontWarns(d)])] : []),
    ...(Number.isFinite(S.closure) ? [line('closure', `Strength of the ${(JOINT[d.joint ?? 'flange'] ?? 'Closure').toLowerCase()}`, closure, o.burstFactor, 'more', n(closure, 2), `≥ ${o.burstFactor.toFixed(2)}`, `× the highest pressure, fired at ${degrees(o.tHot)}`, 'motor/closures', 'How much more pressure the joint at the back holds than the highest to expect. It is a part of the line above, which takes the weakest place of the motor.', [`The joint holds ${n(S.closure)} MPa, and the maximum expected pressure is ${n(most.p)} MPa.`])] : []),
    { ...of('heat'), say: `The hottest that the case gets under its insulation, behind the charge or at the ends, in the burn or after it. The limit is that of ${asked?.rest ? `contract ${asked.rest.code}` : 'the first contract'}, or that of the case material if it is lower.` }, ...(asked ? [] : r.checks.filter((c) => c.key === 'ring')), line('hotwall', 'Hot case: strength ÷ pressure', wall.least, 1, 'more', n(wall.least, 2), '≥ 1.00', `its lowest, fired at ${degrees(o.tHot)}`, 'motor/insulation', 'What the case holds at its temperature of the moment, against the pressure on it. Below 1 it gives way while the pressure is on.', [`The lowest value comes ${n(wall.at.t)} s after ignition, with the case at ${n(wall.at.temp, 0)} °C.`]),
    of('port'), of('nozzle'),
    line('range', 'Peak pressure', still.peak, hi, 'less', `${n(still.peak)} MPa`, `${lo} to ${hi}`, 'fired at +20 °C', 'motor/propellant', 'The burn law of a propellant holds only in the range in which it was measured. Outside it every number of this motor is a guess.', [rangeNote(d, still.peak) ?? 'It is inside the range of this propellant (a game value).'], still.peak >= lo && still.peak <= hi),
    ...(puff ? [line('steady', 'Margin against puffing', puff.margin, 1, 'more', n(puff.margin, 1), '≥ 1.0', 'at its lowest in the burn', 'motor/combustion-instability', 'In a small chamber at a low pressure the burning and the outflow can swing against each other. The motor then burns in puffs, or goes out.', [`At the worst moment L* is ${n(puff.lStar)} m, and ${n(puff.lStarNeeded)} m would be enough.`])] : [])];
  // ---- the figures ----
  const act = action(still), mass = massOf(d, still.propMass).total, time = act.time, at = { od: d.caseOd, time, known: false }, values: Record<Figure['key'], number> = { share: (100 * still.propMass) / mass, isp: still.impulse / still.propMass / 9.80665, load: (100 * bb.propVolume) / ((Math.PI / 4) * liningOd(d) ** 2 * d.grainLength), level: still.peak / act.p }, band = bandFor(d.caseOd, time); at.known = !!band;
  const figures = band ? (Object.keys(SPANS) as Figure['key'][]).map((key): Figure => { const s = SPANS[key], [a, b] = band[key], is = values[key], state = is < 0.97 * a ? 'below' : is > 1.03 * b ? 'above' : 'usual'; return { key, label: s.label, unit: s.unit, places: s.places, better: s.better, is, lo: a, hi: b, state }; }) : [];
  // ---- why: what is far from its limit costs mass or room, and that is what the figures show ----
  const notes: Note[] = [], factor = of('burst').is, limit = caseLimit(d, o), cool = (['tube', 'ends'] as const).filter((k) => wall[k].peak < limit - 50 && (k === 'ends' ? endInsulOf(d) : d.insulation) > 1.5);
  if (factor >= 1.4 * o.burstFactor) notes.push({ word: 'thinner wall', to: { part: 'case', size: 'wall' }, text: `The case holds ${n(factor)} times the highest pressure to expect, and ${o.burstFactor} is enough. A thinner wall would make the motor lighter.` });
  const hot = of('heat'), spot = hotAtEnds(hot), other = spot ? wall.tube.peak : wall.ends.peak;
  // while a line on the heat is missed, no word on insulation that could be thinner somewhere else: only where it is too hot, and how the other place does
  if (!hot.pass) notes.push({ word: spot ? 'insulation at the ends' : 'insulation behind the charge', to: { part: 'insulation', size: spot ? (d.aftInsulation !== undefined && wall.ends.aft ? 'aftInsulation' : 'endInsulation') : d.hotInsulation ? 'hotInsulation' : 'insulation' }, text: spot ? `The case is hottest at the ends, where the gas reaches it from ignition: ${n(hot.is, 0)} °C, and ${n(hot.need, 0)} °C is allowed. Thicker insulation at the ends would cool it there. Behind the charge it gets to ${n(other, 0)} °C.` : `The case is hottest behind the charge: ${n(hot.is, 0)} °C, and ${n(hot.need, 0)} °C is allowed. Thicker insulation behind the charge would cool it there. At the ends it gets to ${n(other, 0)} °C.` });
  const ring = checks.find((c) => c.key === 'ring'); if (ring && !ring.pass) notes.push({ word: 'material of the cone', to: { part: 'cone', choice: 'coneMat' }, text: `The ring at the nozzle end gets to ${n(ring.is, 0)} °C after the burn, and ${n(ring.need, 0)} °C is allowed. The heat comes from the nozzle. A cone of glass phenolic leads less of it there, and a thinner throat insert stores less.` });
  if (cool.length && hot.pass && checks.every((c) => c.key !== 'hotwall' || c.pass)) notes.push({ word: 'Thinner insulation', to: { part: 'insulation', size: cool.length === 1 && cool[0] === 'ends' ? 'endInsulation' : 'insulation' }, text: `The case gets only to ${n(Math.max(...cool.map((k) => wall[k].peak)), 0)} °C ${cool.length > 1 ? '' : cool[0] === 'ends' ? 'at the ends ' : 'behind the charge '}on the hottest day, and ${limit} °C is allowed. Thinner insulation ${cool.length === 1 && cool[0] === 'ends' ? 'there would make it lighter' : 'would leave more room for propellant'}.` });
  for (const f of figures) if (f.state !== 'usual' && !(f.key === 'isp' && f.state === 'below' && unanswered(d))) { /* its reason stands above it */ const t = SPANS[f.key][f.state]; if (t) notes.push({ text: t, ...(f.key === 'share' ? {} : f.key === 'isp' ? { word: 'exit cone', to: { part: 'cone', size: 'exitD' } } : { word: 'port shape', to: { part: 'charge', choice: 'port' } }) }); }
  const beyond = insertNote(d); if (beyond) notes.push(beyond);
  return { checks, pass: checks.every((c) => c.pass), review: r, figures, notes, at, asked };
}

/** How far beyond the last point of the table it still counts: 0.35 of the logarithm is a factor of 1.4. */
const REACH = 0.35;
/** The two points of a row between which a value lies, by logarithm, and how far along. Null outside the row. */
const between = (all: number[], v: number): [number, number, number] | null => { const l = all.map(Math.log), x = Math.log(v), n = l.length; if (!n || x < l[0] - REACH || x > l[n - 1] + REACH) return null; if (n === 1) return [0, 0, 0]; let i = 0; while (i < n - 2 && l[i + 1] < x) i++; return [i, i + 1, Math.max(0, Math.min(1, (x - l[i]) / (l[i + 1] - l[i])))]; };
type Spans = Record<Figure['key'], [number, number]>;
/** From where to where the figures lie for a diameter and a burn time, between the points of the table. Null outside it: then nothing is known to be usual. */
export function bandFor(od: number, time: number): Spans | null {
  const keys = Object.keys(SPANS) as Figure['key'][], ods = [...new Set(BANDS.map((b) => b.od))], mix = (a: Spans, b: Spans, k: number) => Object.fromEntries(keys.map((q) => [q, [0, 1].map((i) => a[q][i] * (1 - k) + b[q][i] * k)])) as Spans, a = between(ods, od); if (!a) return null;
  const row = (o: number): Spans | null => { const all = BANDS.filter((b) => b.od === o), q = between(all.map((b) => b.step), (time * 200) / od); return q && mix(all[q[0]], all[q[1]], q[2]); }, lo = row(ods[a[0]]), hi = row(ods[a[1]]); return lo && hi ? mix(lo, hi, a[2]) : null;
}
