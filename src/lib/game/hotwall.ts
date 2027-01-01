// What a hot case still holds. A metal gets weaker as it gets hot, so heat during the burn is judged against strength: at every moment the
// wall has to hold more, at its temperature of that moment, than the pressure on it. Heat after the burn is judged against a limit: what is left in
// the insulation soaks through for minutes, and the case gets much hotter, but nothing loads it then. So a case can end in two ways. It
// burns through, in the firing, or it does its work and passes its limit, nearly always after the burn.
// A wall that is too weak before it gets warm does not burn through. It is too thin: that is for the burst factor and for fire().
// The temperatures are those of heat.ts, and the strength is on the screening curves of the site (hotstrength.ts), the same as in the calculator of the allowables page.
// Left out: a jet of gas in a crack or a bad bond, which eats the insulation away. So a wall burns through later here than in a real
// motor, and less often. Units: mm, MPa, s, °C.

import { curveKey, curveOf, hotShare } from '../hotstrength.ts';
import { LATE, T_AIR, bareCase, bareWall, bondOf, gasIn, spreadMetal, throatMetal, type Spot, type ThroatMetal, type Trace } from './heat.ts';
import { T_REF, aheadOf, closureOf, endInsulOf, metalOf, wallStrengths, type Firing, type MotorDesign, type Weak } from './motor.ts';
import { nozzleStations } from './outline.ts';
import { ringOf } from './ringheat.ts';
import { isLoose } from './free.ts';
import { coolSay, coverSay } from './freewords.ts';
import { familyOf as family, metalWord } from './stock.ts';
import type { Row } from './results.ts';

/** GAME. The site's curves end where a metal still has some strength. From there it falls in a straight line, to nothing at these temperatures (°C). */
export const NOTHING_LEFT: Record<string, number> = { steel: 900, ss: 1000, ph: 1000, ti: 1000, al: 450, al6: 450, al2219: 450, mg: 450, ni: 1200, ni718: 1200 };
/** The curve of each case metal is that of its alloy in the site's table, or that of its family where the alloy has none: `ph` for 17-4PH, `al6` for 6061. That of magnesium has no source there, and the page says so. */
const keys = new Map<string, string>(), isWound = (d: MotorDesign) => metalOf(d).look === 'wound', keyOf = (d: MotorDesign): string => { const mat = d.caseMat ?? 'd6ac', had = keys.get(mat); if (had) return had; const f = family(mat), k = f === 'wound' ? 'steel' : curveKey(metalOf(d).lib ?? '', f); keys.set(mat, k); return k; };
/**
 * The share of its strength that the case keeps at a temperature. The site has no curve for a wound case: it counts as whole up to the fixed limit
 * of its resin, and as gone above it (GAME).
 */
export function strengthLeft(d: MotorDesign, T: number): number {
  if (isWound(d)) return T <= metalOf(d).maxT ? 1 : 0; const key = keyOf(d), [end, last] = curveOf(key).points.at(-1)!, none = NOTHING_LEFT[key]; return T <= end ? hotShare(key, T) : last * Math.max(0, (none - T) / (none - end));
}

export type Where = 'tube' | 'ends'; // behind the charge, or at the domes and the nozzle end
/** One moment of a place: s from ignition, °C of the case there, and the pressure on it. */
export interface Moment { t: number; temp: number; p: number }
/** What the heat alone does to a place, whatever its strength: see Hot. */
export interface Kept { left: number; most: number }
/**
 * A place of the case. `least`: the lowest strength ÷ pressure while the pressure is on, and `at`, when that was. `left`: what the heat alone does, for other motors
 * of the design: the share of its strength at the start that the wall keeps, or 1 if the burn does not warm it. A weak moment counts for less when the pressure is
 * lower by then. `most`: the hottest while the pressure is on, °C. `through`: the first moment at which the heat makes the wall give way. `over`: when it first passes the
 * limit, s.
 */
export interface Hot extends Spot, Kept { least: number; at: Moment; through: Moment | null; over: number | null }
/** How a motor is lost to heat. `through`: the hot wall gives way in the firing. `over`: it held, but passed its limit. `after`: s after the end of the burn, below 0 when it is still burning. The end is that of the thin tail too, so it is later than the end of the action time. */
export interface Lost extends Moment { how: 'through' | 'over'; where: Where; after: number }
export interface HotWall {
  tube: Hot; ends: Hot; start: number; burnEnd: number; limit: number; // start: °C of the motor before ignition
  least: number; at: Moment; weak: Where; // the lower of the two places
  end: number; peak: number; when: number; hot: Where; // the hotter of the two at its hottest, and that place when the burn ends
  lost: Lost | null;
}
/**
 * DECISION of the game, in this one place. A crack or a bad bond has laid the insulation bare, and the motor gives all of its impulse, but its case passes its limit after the
 * burn, when nothing loads it any more. true: such a motor counts as lost, with a name of its own (sayLost). false: only what happens while the pressure is on loses a motor.
 */
export const LOST_AFTER: boolean = true;
/** Does this end of a motor count as a loss? */
export const counts = (q: Lost | null, after = LOST_AFTER): boolean => !!q && (q.how === 'through' || q.p > 0 || after);
/** GAME. The pressure counts as long as it is above this share of its peak. In the thin tail after that even a glowing wall would hold it. */
export const LOADED = 0.1;
/** GAME. The burn has to warm the case by this much, °C, before a failure counts as one of heat. In most motors it does not: the heat comes through after the burn. */
const WARM = 10;
/** Does the heat get to the case at all before the burn ends? If not, no sound motor of the design burns through, and nobody has to work it out for each. */
export const getsWarm = (h: HotWall) => Math.max(h.tube.end, h.ends.end) > h.start + WARM;
/**
 * Does the heat make a wall give way? `margin`: its strength at 20 °C ÷ the peak pressure. `start`: the share of that strength at the temperature of the motor before
 * ignition. `left`: see Hot. fire() takes the strength at 20 °C for a hot motor as well, so it can let one through that is a few per cent too weak before the burn
 * warms it. Such a wall counts as just strong enough for its peak, and then only the heat of the firing can break it.
 */
export const givesWay = (margin: number, start: number, left: number) => Math.max(1, margin * start) * left < 1;
/**
 * The same question for a motor of this design as it was built, without its firing. `kept`: from a hotWall() of the design at this temperature, or between those of two others. `s`: what its
 * case and domes hold at 20 °C, and `p`: its peak, MPa. A wound case falls from its whole strength to nothing at one temperature, so there is nothing between the two, and the heat itself decides.
 */
export function burnsOut(d: MotorDesign, kept: Record<Where, Kept>, tempC: number, s: Record<'case' | 'dome', number>, p: number): boolean {
  const start = strengthLeft(d, tempC), wound = isWound(d), out = (q: Kept, cold: number) => (wound ? q.most > metalOf(d).maxT : givesWay(cold / p, start, q.left)); return out(kept.tube, s.case) || out(kept.ends, Math.min(s.case, s.dome));
}

/** Two places behind the charge as one: the hotter, with the least that either of them holds and the first moment at which either of them fails. */
function worse(a: Hot, b: Hot): Hot {
  const hot = b.peak > a.peak ? b : a, weak = b.least < a.least ? b : a, first = <V>(x: V | null, y: V | null, time: (v: V) => number) => (x === null ? y : y === null ? x : time(y) < time(x) ? y : x);
  return { ...hot, end: Math.max(a.end, b.end), least: weak.least, at: weak.at, left: Math.min(a.left, b.left), most: Math.max(a.most, b.most), through: first(a.through, b.through, (m) => m.t), over: first(a.over, b.over, (t) => t) };
}
/**
 * The case through the burn and the soak after it. `depth`: how far a crack runs ahead of the burning surface, mm: 0 in a sound motor, the whole web
 * where the insulation is bare from ignition. `limit`: that of the material, or a lower one of the customer. `holds`: what the cold case and its domes
 * hold at 20 °C, MPa: as drawn, or as this one was built. Its `peak` is the wallHeat() of make.ts. Behind the charge the tube carries the pressure; beyond the charge the weaker of the domes and the tube.
 * Where the flame comes early to some places the charge may lie on two thicknesses of insulation: `tube` is then the worse of the two.
 */
export function hotWall(d: MotorDesign, f: Firing, depth = 0, limit = metalOf(d).maxT, holds: Record<Exclude<Weak, 'closure'>, number> = wallStrengths(d), fine = 1, ends: { spot?: Spot; trace: Trace } = { trace: {} as Trace }): HotWall {
  const keep = { tube: {} as Trace, early: {} as Trace, ends: ends.trace }, g = aheadOf(f, depth), bond = bondOf(d, g, metalOf(d).heat, fine, keep, ends.spot), gas = gasIn(d, f), most = LOADED * f.peak;
  const load = [...f.frames.map((q) => [q.t, q.pHead]), ...Array.from({ length: 20 }, (_, i) => gas.end + ((gas.off - gas.end) * (i + 1)) / 20).map((t) => [t, gas.p(t)])].filter(([, p]) => p > most), top = load.reduce((m, [, p]) => Math.max(m, p), 0), start = strengthLeft(d, f.tempC); // the frames of the burn, and the moment in which the chamber empties
  const judge = (where: Where | 'early'): Hot => {
    const { t, T } = keep[where], cold = where !== 'ends' ? holds.case : Math.min(holds.case, holds.dome); let j = 0, least = Infinity, left = 1, most = f.tempC, at: Moment = { t: 0, temp: f.tempC, p: 0 }, through: Moment | null = null, was: Moment | null = null, burst = false; const share = (q: Moment) => (cold * strengthLeft(d, q.temp)) / q.p, enough = Math.min(1, (cold * start) / top), gives = (q: Moment) => q.temp > f.tempC + WARM && share(q) < enough; // the rule of givesWay(), moment by moment
    for (const [s, p] of load) {
      while (j < t.length - 2 && t[j + 1] <= s) j++; const now: Moment = { t: s, temp: T[j] + Math.min(1, (s - t[j]) / (t[j + 1] - t[j])) * (T[j + 1] - T[j]), p }, x = share(now); if (x < least) { least = x; at = now; } most = Math.max(most, now.temp); if (now.temp > f.tempC + WARM) left = Math.min(left, (strengthLeft(d, now.temp) / start) * (top / p));
      if (p > cold) burst = true; // too much for the cold wall: this motor is gone before any heat can count
      if (!through && !burst && gives(now)) { let a = was ?? now, b = now; for (let i = 0; i < 20; i++) { const m = { t: (a.t + b.t) / 2, temp: (a.temp + b.temp) / 2, p: (a.p + b.p) / 2 }; if (gives(m)) b = m; else a = m; } through = b; } was = now;
    }
    const i = T.findIndex((v) => v > limit); return { ...bond[where]!, least, at, left, most, through, over: i < 0 ? null : i ? t[i - 1] + ((limit - T[i - 1]) / (T[i] - T[i - 1])) * (t[i] - t[i - 1]) : 0 };
  };
  ends.spot = bond.ends; const tube = bond.early ? worse(judge('tube'), judge('early')) : judge('tube'), tip = judge('ends'), of = { tube, ends: tip }, weak: Where = tip.least < tube.least ? 'ends' : 'tube', hot = bond.at, first = (time: (h: Hot) => number | null | undefined) => (['tube', 'ends'] as const).filter((w) => time(of[w]) != null).sort((a, b) => time(of[a])! - time(of[b])!)[0];
  const gone = first((h) => h.through?.t), past = first((h) => h.over), lost: Lost | null = gone ? { how: 'through', where: gone, after: of[gone].through!.t - gas.end, ...of[gone].through! } : past ? { how: 'over', where: past, t: of[past].over!, after: of[past].over! - gas.end, temp: limit, p: gas.p(of[past].over!) } : null;
  return { tube, ends: tip, start: f.tempC, burnEnd: gas.end, limit, least: of[weak].least, at: of[weak].at, weak, end: of[hot].end, peak: of[hot].peak, when: of[hot].when, hot, lost };
}
/** The case of a sound motor and of one whose insulation is bare from ignition, `web` mm deep: the ends of the motor are the same in both, so they are solved once. */
export function bothWalls(d: MotorDesign, f: Firing, web: number, limit = metalOf(d).maxT): { sound: HotWall; bare: HotWall } { const ends = { trace: {} as Trace }, sound = hotWall(d, f, 0, limit, undefined, 1, ends); return { sound, bare: hotWall(d, f, web, limit, undefined, 1, ends) }; }
/** The metal behind the throat of a design in a firing, without the rest of the heat model. */
export const behindThroat = (d: MotorDesign, f: Firing): ThroatMetal => throatMetal(d, f, nozzleStations(d))!;
/**
 * How far that number of one wall lies from the one of the solid model, where the heat spreads in the closure (plastic.ts): `way` in two words, `short` for the end of a sentence, and `say` in full. From 13 ready-made and 40 random motors of 40 to 315 mm, the highest of one wall less that of the solid model: aluminium behind phenolic −15 to +248 °C, about 100 in the
 * middle of the ready-made ones; steel −26 to +40, and −90 to +50 in a second solver; titanium −194 to −23; and behind a bare cone −320 to −125.
 */
export function oneWallOff(d: MotorDesign): { way: string; short: string; say: string } {
  const metal = metalWord(closureOf(d)); if (bareWall(nozzleStations(d))) return { way: 'reads low', short: 'too low by 100 to 300 °C', say: `One wall leaves out the heat that gets into the ${metal} closure beside the insert, through a cone that insulates nothing. So the number is too low, by 100 to 300 °C.` };
  if (metal === 'titanium') return { way: 'reads low', short: 'mostly too low, by 50 to 100 °C', say: 'One wall leaves out what goes on beside it. In a titanium closure the number is mostly too low, by 50 to 100 °C.' }; if (metal === 'steel') return { way: 'rough', short: 'up to 90 °C too low or 50 °C too high', say: 'One wall leaves out what goes on beside it. In a steel closure the number can be up to 90 °C too low or 50 °C too high.' };
  return { way: 'reads high', short: 'mostly too high, often by about 100 °C', say: `In a real closure the heat runs on into the rest of the metal. So the number is mostly too high: often by about 100 °C, and by up to 250 °C.` };
}

// ---- in words ----

const deg = (T: number) => `${T.toFixed(0)} °C`.replace('-', '−'), secs = (t: number) => `${t.toFixed(t < 20 ? 1 : 0)} s`, later = (t: number) => (t < 90 ? `${Math.round(t)} s` : `${+(t / 60).toFixed(t < 570 ? 1 : 0)} minutes`), place: Record<Where, string> = { tube: 'behind the charge', ends: 'at the ends' };
export const NO_JET = 'The model has no jet of gas in the flaw, which would eat the insulation away. So a case burns through later here than in a real motor, and less often.';
/** Which of the two ends it was, when and where: a title and two sentences for a card. Null if the case held and stayed below its limit. */
export function sayLost(h: HotWall): { title: string; say: string } | null {
  const q = h.lost; if (!q) return null; const spot = h[q.where], hottest = `It got to ${deg(spot.peak)} at ${secs(spot.when)}`;
  if (q.how === 'through') return { title: 'Burned through', say: `At ${secs(q.t)} the case ${place[q.where]} was at ${deg(q.temp)}, and so weak that it could no longer hold the ${q.p.toFixed(1)} MPa inside it. ${q.after < -0.05 ? `The last of the thrust was still ${secs(-q.after)} away.` : q.after < 0.05 ? 'It was the last moment of the burn.' : 'The burn was over, and the chamber was still emptying.'}` };
  return q.p === 0 ? { title: 'It worked, but the case got too hot afterwards', say: `It gave its impulse, but the case ${place[q.where]} passed its limit of ${deg(h.limit)} ${q.after < 1 ? 'just' : later(q.after)} after the burn. ${hottest}, while the heat in the insulation soaked through. Nothing loaded the case then${LOST_AFTER ? ', but a case past its limit counts as lost' : ''}.` }
    : { title: 'It held, but the case got too hot', say: `At ${secs(q.t)}, with the pressure still on it, the case ${place[q.where]} passed its limit of ${deg(h.limit)}. ${hottest}.${h.least >= 1 ? ` It always held at least ${h.least.toFixed(2)} times the pressure on it.` : ''}` };
}

type AddRow = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin?: boolean) => Row;
/**
 * The group "Heat" of the results window: the case at its two places, each when the burn ends and at its hottest, the least that the hot case holds,
 * and the metal behind the throat. `f`: the firing to read, and `hot`: the hottest of the order, both in a case that holds. `web`: mm. `tHot`: the temperature of `hot`, in words.
 */
export function heatRows({ d, f, hot, web, limit, ringTo, tHot }: { d: MotorDesign; f: Firing; hot: Firing; web: number; limit: number; /** The limit of the ring at the nozzle end, °C, or Infinity. */ ringTo: number; tHot: string }, row: AddRow): Row[] {
  const now = bondOf(d, f, metalOf(d).heat), tube = now.early && now.early.peak > now.tube.peak ? now.early : now.tube, { sound: worst, bare } = bothWalls(d, hot, web, limit), end = gasIn(d, f).end, wound = isWound(d), one = behindThroat(d, f), spread = spreadMetal.get(f), throat = spread ?? one, warm = behindThroat(d, hot), off = oneWallOff(d), m = wallStrengths(d), cold = worst.weak === 'tube' ? m.case : Math.min(m.case, m.dome), fix = (v: number, k = 1) => v.toFixed(k), thin = worst.least < 1 && worst.lost?.how !== 'through';
  const aftOf = (f: Firing, line: Spot) => ({ ...line, ...ringOf(d, f, line), rising: false }), aft = aftOf(f, now.ends), aftHot = aftOf(hot, worst.ends);
  const air = (s: { peak: number; when: number }, from: number) => s.when > from + 0.5 && s.peak < T_AIR + 3, passed = (s: { when: number; rising: boolean }, from: number) => `${s.rising ? 'more than ' : ''}${later(Math.max(0, s.when - from))} after the burn`, drifts = `After that it only goes slowly to the temperature of the air outside, ${T_AIR} °C`; // a cold motor warms up in the end, burn or no burn
  const two = (s: Spot, from: number) => (air(s, from) ? deg(s.end) : s.when > from + 0.5 ? `${deg(s.end)}, then ${deg(s.peak)}` : deg(s.peak)), when = (s: Spot, from: number) => (air(s, from) ? `when the burn ends. ${drifts}` : s.when > from + 0.5 ? `when the burn ends, and at its hottest, ${passed(s, from)}, while the heat that is left in the insulation soaks through. Nothing loads it by then` : s.when > 0 ? 'at its hottest, which here is in the burn itself' : 'at its hottest, which here is before the firing');
  const day = (w: Where) => `On the hottest day, starting at ${tHot}: ${deg(worst[w].end)} when the burn ends, and ${worst[w].when > 0 ? `${deg(worst[w].peak)} at ${secs(worst[w].when)}${worst[w].rising ? ' or later' : ''}` : 'never hotter than at the start'}. Limit used here: ${deg(limit)}.`, key = keyOf(d), { points, sourced } = curveOf(key), curve = points.slice(-3), ring = nozzleStations(d).find((q) => q.throat)!, r = ring.r!, metal = metalWord(closureOf(d)), insert = ring.layers.slice(0, -2).reduce((s, l) => s + l.t, 0); // the insert, its sleeve, and the metal
  return [
    row('Heat', 'bond', 'Case behind the charge', two(tube, end), 'motor/insulation', `The ${wound ? 'wound case' : 'metal'} behind the charge ${when(tube, end)}.`, [day('tube'), ...(now.early ? [`There are two thicknesses. Under the ${fix(d.hotInsulation!)} mm where the flame comes early the case gets to ${deg(now.early.peak)}, and under the ${fix(d.insulation)} mm of the rest to ${deg(now.tube.peak)}. The hotter one counts.`] : []), ...(isLoose(d) ? [...coverSay(d), ...(d.port.kind === 'sticks' ? [`The gas wears ${fix(tube.worn)} mm of the ${fix(d.insulation)} mm away there, with the heat that is in it, and the char goes ${fix(tube.char)} mm deep. The rates of wear are illustrative.`] : []), coolSay(d)] : [d.port.kind === 'end' ? 'The burning face stands free, so the insulation at the nozzle end is bare from the start and has to last for the whole burn. The face lays the rest of it bare on its way to the front.' : bareCase(d) ? 'The gaps and the burning ends leave some insulation bare from the start, so it has to last for the whole burn.' : `The charge covers the insulation until the flame gets there, and that saves a lot of thickness. No charge burns quite evenly, so the flame is taken to be there in the last ${100 * LATE}% of the burn at the latest (a game value).`])], worst.tube.peak <= limit ? 'ok' : 'bad', true),
    row('Heat', 'ends', 'Case at the ends', two(now.ends, end), 'motor/insulation', `The case at the front dome and at the nozzle end, beyond the charge, ${when(now.ends, end)}. No propellant covers the insulation there, so it is bare from ignition.`, [day('ends'), `The gas wears ${fix(now.ends.worn)} mm of the ${fix(endInsulOf(d))} mm away, with the heat that is in it, and the char goes ${fix(now.ends.char)} mm deep. The rates of wear are illustrative.`, `The heat that the nozzle and the end closure store comes out after the burn in the ring at the nozzle end: see “Ring at the nozzle end”.`], worst.ends.peak <= limit ? 'ok' : 'bad', true),
    row('Heat', 'ring', 'Ring at the nozzle end', two(aft, end), 'motor/transient-thermal', `The metal ring at the nozzle end of the case ${when(aft, end).replace('the heat that is left in the insulation soaks through', 'the heat of the nozzle and the end closure comes out')}.`, [`On the hottest day, starting at ${tHot}: ${deg(aftHot.end)} when the burn ends, and ${deg(aftHot.peak)} at ${secs(aftHot.when)}. ${Number.isFinite(ringTo) ? `Limit used here: ${deg(ringTo)}.` : 'This contract sets no limit there.'}`, 'The end closure and the thick end of the case are taken as one piece that the walls of the nozzle heat. Its two factors are fitted to an independent model in two dimensions.'], aftHot.peak <= ringTo ? 'ok' : 'bad', true),
    row('Heat', 'hotwall', 'Hot case: strength ÷ pressure', fix(worst.least, 2), 'motor/insulation', `What the case holds at its temperature of the moment, divided by the pressure on it: the lowest value of the hottest firing, as long as the pressure is above a tenth of its peak (a game value). It comes at ${secs(worst.at.t)}, ${place[worst.weak]}. ${thin ? `Below 1, and here that is not the heat: the wall is too weak even before the burn warms it. See “Burst ÷ maximum expected”, which takes the strength at ${T_REF} °C.` : 'Below 1 the case, as it is drawn, burns through: it gives way while the pressure is on.'}`, [
      `The case is at ${deg(worst.at.temp)} then and keeps ${fix(100 * strengthLeft(d, worst.at.temp), 0)}% of its strength: ${fix(cold, 2)} MPa × ${fix(strengthLeft(d, worst.at.temp), 3)} ÷ ${fix(worst.at.p, 2)} MPa = ${fix(worst.least, 2)}.${d.jointEff < 1 ? ` The ${fix(cold, 2)} MPa hold with the joint efficiency of ${fix(d.jointEff, 2)}, as in the burst factor.` : ''}`,
      wound ? `The site has no curve of strength against temperature for a wound case. It counts as whole up to ${metalOf(d).maxT} °C, and as gone above that (a game value).` : `${sourced ? 'The curve is that of the allowables calculator' : 'The curve is that of the site, which has no source for this metal: it is only good for a first look'}: ${curve.map(([T, k]) => `${fix(k, 2)} at ${T} °C`).join(', ')}. Above that the strength falls in a straight line to nothing at ${NOTHING_LEFT[key]} °C (a game value).`,
      ...(d.port.kind === 'sticks' ? [] : [`Where a crack or a bad bond leaves the insulation bare from ignition: ${deg(bare.tube.end)} when the burn ends, ${deg(bare.tube.peak)} at the most, and ${bare.tube.through ? `the case burns through there at ${secs(bare.tube.through.t)}` : bare.tube.least < 1 ? 'the wall is too weak even before it gets warm' : `at least ${fix(bare.tube.least, 2)} times the pressure`}. ${NO_JET}`])], worst.least >= 1 ? 'ok' : 'bad', true),
    row('Heat', 'throatmetal', 'Metal behind the throat', `${deg(air(throat, end) ? throat.end : throat.peak)}${spread || air(throat, end) ? '' : ' in one dimension'}`, 'motor/transient-thermal', `${air(throat, end) ? `The ${metal} closure behind the throat insert and its sleeve, when the burn ends. ${drifts}` : `The hottest that the ${metal} closure gets behind the throat insert and its sleeve, ${passed(throat, end)}`}. ${spread ? 'The heat spreads in the closure here, as in the stress of this firing;' : 'The model is one-dimensional;'} nothing loads the metal then. So the game judges nothing by it.${spread || air(throat, end) ? '' : ` ${off.say}`}`, [
      `When the burn ends it is at ${deg(throat.end)}. On the hottest day${spread ? ', in one dimension' : ''}: ${deg(warm.end)}, then ${deg(warm.peak)} at ${secs(warm.when)}${warm.rising ? ' or later' : ''}.`,
      `The wall round the throat is a ring, so the heat spreads as it goes outwards. Behind each mm² of throat wall there are ${fix((insert * (2 * r + insert)) / (2 * r), 0)} mm³ of insert. A flat plate as thick would have ${fix(insert, 0)}.`, spread ? `In one dimension, as the page has it where the stress was not worked out, it would be ${deg(one.peak)}. ${off.say}` : 'Heat that runs along the insert and into the rest of the closure is left out. To have it in, fire the motor with Show set to Stress (FEA).']),
  ];
}
