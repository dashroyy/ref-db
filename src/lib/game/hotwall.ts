// What a hot case still holds. A metal gets weaker as it gets hot, so heat during the burn is judged against strength: at every moment the
// wall has to hold more, at its temperature of that moment, than the pressure on it. Heat after the burn is judged against a limit: what is left in
// the insulation soaks through for minutes, and the case gets much hotter, but nothing loads it then. So a case can end in two ways. It
// burns through, in the firing, or it does its work and passes its limit, nearly always after the burn.
// The temperatures are those of heat.ts, and the strength is on the screening curves of the calculator of the allowables page.
// Left out: a jet of gas in a crack or a bad bond, which eats the insulation away. So a wall burns through later here than in a real
// motor, and less often. Units: mm, MPa, s, °C.

import { RETENTION, retention } from '../allowables.ts';
import { LATE, bareCase, bondOf, gasIn, throatMetal, type Spot, type ThroatMetal, type Trace } from './heat.ts';
import { closureOf, endInsulOf, metalOf, wallStrengths, type Firing, type MotorDesign, type Weak } from './motor.ts';
import { nozzleStations } from './outline.ts';
import type { Row } from './results.ts';

/** The curve of each case metal: its family in the site's material library (a test compares them). */
const FAMILY: Record<string, string> = { d6ac: 'steel', maraging: 'steel', s4130: 'steel', titanium: 'ti', aluminium: 'al', al2219: 'al', inconel: 'ni' };
/** GAME. The site's curves end where a metal still has some strength. From there it falls in a straight line, to nothing at these temperatures (°C). */
export const NOTHING_LEFT: Record<string, number> = { steel: 900, ti: 1000, al: 450, ni: 1200 };
const isWound = (d: MotorDesign) => metalOf(d).look === 'wound', familyOf = (d: MotorDesign) => FAMILY[d.caseMat ?? 'd6ac'] ?? 'steel';
/**
 * The share of its strength that the case keeps at a temperature. The site has no curve for a wound case: it counts as whole up to the fixed limit
 * of its resin, and as gone above it (GAME).
 */
export function strengthLeft(d: MotorDesign, T: number): number {
  if (isWound(d)) return T <= metalOf(d).maxT ? 1 : 0; const fam = familyOf(d), [end, last] = RETENTION[fam][RETENTION[fam].length - 1], none = NOTHING_LEFT[fam]; return T <= end ? retention(fam, T) : last * Math.max(0, (none - T) / (none - end));
}

export type Where = 'tube' | 'ends'; // behind the charge, or at the domes and the nozzle end
/** One moment of a place: s from ignition, °C of the case there, and the pressure on it. */
export interface Moment { t: number; temp: number; p: number }
/** A place of the case. `least`: the lowest strength ÷ pressure while the pressure is on, and `at`, when that was. `through`: the first moment at which the wall holds no more. `over`: when it first passes the limit, s. */
export interface Hot extends Spot { least: number; at: Moment; through: Moment | null; over: number | null }
/** How a motor is lost to heat. `through`: the hot wall gives way in the firing. `over`: it held, but passed its limit. `after`: s after the end of the burn, below 0 when it is still burning. */
export interface Lost extends Moment { how: 'through' | 'over'; where: Where; after: number }
export interface HotWall {
  tube: Hot; ends: Hot; burnEnd: number; limit: number;
  least: number; at: Moment; weak: Where; // the lower of the two places
  end: number; peak: number; when: number; hot: Where; // the hotter of the two at its hottest, and that place when the burn ends
  lost: Lost | null;
}
/** GAME. The pressure counts as long as it is above this share of its peak. In the thin tail after that even a glowing wall would hold it. */
export const LOADED = 0.1;
/** A firing in which a crack or a bad bond lets the flame in `depth` mm ahead of the burning surface. With the whole web the insulation is bare from ignition. */
const flawed = (f: Firing, depth: number): Firing => (depth > 0 ? { ...f, frames: f.frames.map((q) => ({ ...q, y: q.y + depth, yAft: q.yAft + depth })) } : f);

/**
 * The case through the burn and the soak after it. `depth`: how far a crack runs ahead of the burning surface, mm: 0 in a sound motor, the whole web
 * where the insulation is bare from ignition. `limit`: that of the material, or a lower one of the customer. `holds`: what the cold case and its domes
 * hold, MPa: as drawn, or as this one was built. Its `peak` is the wallHeat() of make.ts. Behind the charge the tube carries the pressure; beyond the charge the weaker of the domes and the tube.
 */
export function hotWall(d: MotorDesign, f: Firing, depth = 0, limit = metalOf(d).maxT, holds: Record<Exclude<Weak, 'closure'>, number> = wallStrengths(d), fine = 1): HotWall {
  const keep = { tube: {} as Trace, ends: {} as Trace }, g = flawed(f, depth), bond = bondOf(d, g, metalOf(d).heat, fine, keep), gas = gasIn(d, f), most = LOADED * f.peak;
  const load = [...f.frames.map((q) => [q.t, q.pHead]), ...Array.from({ length: 20 }, (_, i) => gas.end + ((gas.off - gas.end) * (i + 1)) / 20).map((t) => [t, gas.p(t)])].filter(([, p]) => p > most); // the frames of the burn, and the moment in which the chamber empties
  const judge = (where: Where): Hot => {
    const { t, T } = keep[where], cold = where === 'tube' ? holds.case : Math.min(holds.case, holds.dome); let j = 0, least = Infinity, at: Moment = { t: 0, temp: f.tempC, p: 0 }, through: Moment | null = null, was: Moment | null = null; const share = (q: Moment) => (cold * strengthLeft(d, q.temp)) / q.p;
    for (const [s, p] of load) {
      while (j < t.length - 2 && t[j + 1] <= s) j++; const now: Moment = { t: s, temp: T[j] + Math.min(1, (s - t[j]) / (t[j + 1] - t[j])) * (T[j + 1] - T[j]), p }, x = share(now); if (x < least) { least = x; at = now; }
      if (x < 1 && !through) { let a = was ?? now, b = now; for (let i = 0; i < 20; i++) { const m = { t: (a.t + b.t) / 2, temp: (a.temp + b.temp) / 2, p: (a.p + b.p) / 2 }; if (share(m) < 1) b = m; else a = m; } through = b; } was = now;
    }
    const i = T.findIndex((v) => v > limit); return { ...bond[where], least, at, through, over: i < 0 ? null : i ? t[i - 1] + ((limit - T[i - 1]) / (T[i] - T[i - 1])) * (t[i] - t[i - 1]) : 0 };
  };
  const tube = judge('tube'), ends = judge('ends'), of = { tube, ends }, weak: Where = ends.least < tube.least ? 'ends' : 'tube', hot = bond.at, first = (time: (h: Hot) => number | null | undefined) => (['tube', 'ends'] as const).filter((w) => time(of[w]) != null).sort((a, b) => time(of[a])! - time(of[b])!)[0];
  const gone = first((h) => h.through?.t), past = first((h) => h.over), lost: Lost | null = gone ? { how: 'through', where: gone, after: of[gone].through!.t - gas.end, ...of[gone].through! } : past ? { how: 'over', where: past, t: of[past].over!, after: of[past].over! - gas.end, temp: limit, p: gas.p(of[past].over!) } : null;
  return { tube, ends, burnEnd: gas.end, limit, least: of[weak].least, at: of[weak].at, weak, end: of[hot].end, peak: of[hot].peak, when: of[hot].when, hot, lost };
}
/** The metal behind the throat of a design in a firing, without the rest of the heat model. */
export const behindThroat = (d: MotorDesign, f: Firing): ThroatMetal => throatMetal(d, f, nozzleStations(d))!;

// ---- in words ----

const deg = (T: number) => `${T.toFixed(0)} °C`.replace('-', '−'), secs = (t: number) => `${t.toFixed(t < 20 ? 1 : 0)} s`, later = (t: number) => (t < 90 ? `${Math.round(t)} s` : `${+(t / 60).toFixed(t < 570 ? 1 : 0)} minutes`), place: Record<Where, string> = { tube: 'behind the charge', ends: 'at the ends' };
export const NO_JET = 'The model has no jet of gas in the flaw, which would eat the insulation away. So a case burns through later here than in a real motor, and less often.';
/** Which of the two ends it was, when and where: a title and two sentences for a card. Null if the case held and stayed below its limit. */
export function sayLost(h: HotWall): { title: string; say: string } | null {
  const q = h.lost; if (!q) return null; const spot = h[q.where], hottest = `It got to ${deg(spot.peak)} at ${secs(spot.when)}`;
  if (q.how === 'through') return { title: 'Burned through', say: `At ${secs(q.t)} the case ${place[q.where]} was at ${deg(q.temp)}, and so weak that it could no longer hold the ${q.p.toFixed(1)} MPa inside it. The burn would have gone on for ${secs(-q.after)}.` };
  return q.p === 0 ? { title: 'It worked, but the case got too hot afterwards', say: `${later(q.after)[0].toUpperCase()}${later(q.after).slice(1)} after the burn the case ${place[q.where]} passed its limit of ${deg(h.limit)}. ${hottest}, while the heat in the insulation soaked through. Nothing loaded the case then.` }
    : { title: 'It held, but the case got too hot', say: `At ${secs(q.t)}, with the pressure still on it, the case ${place[q.where]} passed its limit of ${deg(h.limit)}. ${hottest}. It always held at least ${h.least.toFixed(2)} times the pressure on it.` };
}

type AddRow = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin?: boolean) => Row;
/**
 * The group "Heat" of the results window: the case at its two places, each when the burn ends and at its hottest, the least that the hot case holds,
 * and the metal behind the throat. `f`: the firing to read, and `hot`: the hottest of the order, both in a case that holds. `web`: mm. `tHot`: the temperature of `hot`, in words.
 */
export function heatRows({ d, f, hot, web, limit, tHot }: { d: MotorDesign; f: Firing; hot: Firing; web: number; limit: number; tHot: string }, row: AddRow): Row[] {
  const now = bondOf(d, f, metalOf(d).heat), worst = hotWall(d, hot, 0, limit), bare = hotWall(d, hot, web, limit), end = gasIn(d, f).end, wound = isWound(d), throat = behindThroat(d, f), warm = behindThroat(d, hot), m = wallStrengths(d), cold = worst.weak === 'tube' ? m.case : Math.min(m.case, m.dome), fix = (v: number, k = 1) => v.toFixed(k);
  const two = (s: Spot, from: number) => (s.when > from + 0.5 ? `${deg(s.end)}, then ${deg(s.peak)}` : deg(s.peak)), when = (s: Spot, from: number) => (s.when > from + 0.5 ? `at its hottest, ${later(s.when - from)} after the burn, while the heat that is left in the insulation soaks through. Nothing loads it by then` : s.when > 0 ? 'at its hottest, which here is in the burn itself' : 'at its hottest, which here is before the firing');
  const day = (w: Where) => `On the hottest day, starting at ${tHot}: ${deg(worst[w].end)} when the burn ends, and ${worst[w].when > 0 ? `${deg(worst[w].peak)} at ${secs(worst[w].when)}` : 'never hotter than at the start'}. Limit used here: ${deg(limit)}.`, fam = familyOf(d), curve = RETENTION[fam].slice(-3), ring = nozzleStations(d).find((q) => q.throat)!, r = ring.r!, insert = ring.layers.slice(0, -2).reduce((s, l) => s + l.t, 0); // the insert, its sleeve, and the metal
  return [
    row('Heat', 'bond', 'Case behind the charge', two(now.tube, end), 'motor/insulation', `The ${wound ? 'wound case' : 'metal'} behind the charge when the burn ends, and ${when(now.tube, end)}.`, [day('tube'), bareCase(d) ? 'The gaps and the burning ends leave some insulation bare from the start, so it has to last for the whole burn.' : `The charge covers the insulation until the flame gets there, and that saves a lot of thickness. No charge burns quite evenly, so the flame is taken to be there in the last ${100 * LATE}% of the burn at the latest (a game value).`], worst.tube.peak <= limit ? 'ok' : 'bad', true),
    row('Heat', 'ends', 'Case at the ends', two(now.ends, end), 'motor/insulation', `The case at the front dome and at the nozzle end, beyond the charge, when the burn ends, and ${when(now.ends, end)}. No propellant covers the insulation there, so it is bare from ignition.`, [day('ends'), `The gas wears ${fix(now.ends.worn)} mm of the ${fix(endInsulOf(d))} mm away, with the heat that is in it, and the char goes ${fix(now.ends.char)} mm deep. The rates of wear are illustrative.`], worst.ends.peak <= limit ? 'ok' : 'bad', true),
    row('Heat', 'hotwall', 'Hot case: strength ÷ pressure', fix(worst.least, 2), 'motor/insulation', `What the case holds at its temperature of the moment, divided by the pressure on it: the lowest value of the hottest firing, as long as the pressure is above a tenth of its peak. It comes at ${secs(worst.at.t)}, ${place[worst.weak]}. Below 1 the case burns through: it gives way while the pressure is on.`, [
      `The case is at ${deg(worst.at.temp)} then and keeps ${fix(100 * strengthLeft(d, worst.at.temp), 0)}% of its strength: ${fix(cold, 2)} MPa × ${fix(strengthLeft(d, worst.at.temp), 3)} ÷ ${fix(worst.at.p, 2)} MPa = ${fix(worst.least, 2)}.`,
      wound ? `The site has no curve of strength against temperature for a wound case. It counts as whole up to ${metalOf(d).maxT} °C, and as gone above that (a game value).` : `The curve is that of the allowables calculator: ${curve.map(([T, k]) => `${fix(k, 2)} at ${T} °C`).join(', ')}. Above that the strength falls in a straight line to nothing at ${NOTHING_LEFT[fam]} °C (a game value).`,
      `Where a crack or a bad bond leaves the insulation bare from ignition: ${deg(bare.tube.end)} when the burn ends, ${deg(bare.tube.peak)} at the most, and ${bare.lost?.how === 'through' ? `the case burns through at ${secs(bare.lost.t)}` : `at least ${fix(bare.least, 2)} times the pressure`}. ${NO_JET}`], worst.least >= 1 ? 'ok' : 'bad', true),
    row('Heat', 'throatmetal', 'Metal behind the throat', deg(throat.peak), 'motor/transient-thermal', `The hottest that the ${closureOf(d).name.split(' ')[0].toLowerCase()} closure gets behind the throat insert and its sleeve, ${later(Math.max(0, throat.when - end))} after the burn. The model is one-dimensional; nothing loads the metal then. So the game judges nothing by it.`, [
      `When the burn ends it is at ${deg(throat.end)}. On the hottest day: ${deg(warm.end)}, then ${deg(warm.peak)} at ${secs(warm.when)}.`,
      `The wall round the throat is a ring, so the heat spreads as it goes outwards. Behind each mm² of throat wall there are ${fix((insert * (2 * r + insert)) / (2 * r), 0)} mm³ of insert. A flat plate as thick would have ${fix(insert, 0)}.`, 'Heat that runs along the insert and into the rest of the closure is left out, so a real closure stays cooler.']),
  ];
}
