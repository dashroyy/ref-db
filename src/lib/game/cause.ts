// Naming the cause of a lost motor before the report does. The evidence that a failure board would have on the table, what it says, and the tally. Pure.
//
//   evidenceOf(lot, shot)          the pressure beside its prediction, what broke and at what pressure, or how hot the case got and where, and the inspection record
//   readFrom(evidence)             the cause that this evidence shows, or null where it does not tell. It sees nothing that the player does not see
//   askable(lot, shot, story)      the evidence, if it shows the true cause. A motor whose evidence does not is not asked about
//   pointed, against               after the answer: what in the evidence pointed there, and what does not fit the other three
//   readTally, addTo               how many causes were named rightly, each motor of an order once
//
// Four causes, as in the plan of a batch: the case, the charge, the strength of the design, its insulation. A burst is told by two numbers: was the pressure above the prediction, and did the case break
// below what a sound one holds? A hot case is told by its place: one patch, or all round. The limits are three standard deviations of what scatters from motor to motor (contract.ts, make.ts, record.ts).
// How the pieces look is a drawing of the game. It follows from what broke in the model, and the page says so.
import { rss } from '../spread.ts';
import { SCATTER, degrees, type Lot, type Shot } from './contract.ts';
import { bondOf, type Trace } from './heat.ts';
import { lidBends } from './front.ts';
import { hotWall, type Where } from './hotwall.ts';
import { CHARGE_LOOKS, LOOKS, flawStress, hotterBy, isWound, kicAt, makeOf, realShare, wallSd, type Cause, type Story } from './make.ts';
import { aheadOf, caseRi, fire, frameAt, metalOf, propOf, strengths, wallStrengths, type Firing, type MotorDesign, type Weakest } from './motor.ts';
import { RIG } from './record.ts';

export type Blame = 'case' | 'charge' | 'strength' | 'insulation';
/** The four to choose from, always the same ones in the same order. */
export const BLAMES: { key: Blame; name: string; about: string }[] = [
  { key: 'case', name: 'A flaw in the case', about: 'This one case was weaker than its drawing.' },
  { key: 'charge', name: 'A fault in the charge', about: 'A crack or a bad bond: more surface burns than drawn, or the flame gets behind the charge.' },
  { key: 'strength', name: 'Too little strength in the design', about: 'Made as drawn, and the wall, a dome or the closure still gave way.' },
  { key: 'insulation', name: 'Too little insulation in the design', about: 'Made as drawn, and the heat still came through to the case.' },
];
const OF: Record<Exclude<Cause, 'none'>, Blame> = { flaw: 'case', damage: 'case', crack: 'charge', unbond: 'charge', thin: 'strength', dome: 'strength', closure: 'strength', front: 'strength', heat: 'insulation' };
export const blameOf = (c: Cause): Blame | null => (c === 'none' ? null : OF[c]);

/** The spot at which a tear began, mm. `open`: it reaches a surface. For a wound case the fibres that were broken before; `share` of the strength that they took. */
export interface Spot { deep: number; long: number; wall: number; open: boolean; share: number }
/** The place on a case that got hot by itself: of the length of the charge, of the turn round the case, and how many of them there are. */
export interface Patch { share: number; turn: number; count: number }
/** The numbers of a burst, MPa. `was`: the pressure at which it broke, and `plan` what was predicted for that moment. `went`: the part that gave way, and `holds` what a sound one of this drawing holds. `room`: three standard deviations of that, as a share. */
export interface Broke { t: number; was: number; plan: number; holds: number; room: number; went: Weakest; spot: Spot | null }
/** The numbers of a hot case, °C. `was`: the hottest place, `rest`: the case beside it, `other`: the other of the two places, `plan`: the same place in the prediction for this day. `through`: the hot wall gave way in the firing. `near`: how far the place may lie from its prediction by scatter. */
export interface Heated { where: Where; was: number; rest: number; other: number; plan: number; limit: number; through: boolean; patch: Patch | null; near: number }
/** `band`: how far a peak may lie from its prediction by scatter and the error of the gauge, as a share: three standard deviations. `planned`: the motor as drawn, on the same day. */
export interface Evidence { d: MotorDesign; tempC: number; firing: Firing; planned: Firing; band: number; broke: Broke | null; heated: Heated | null; record: [what: string, was: string][] }

/** How far a hot case may lie from its prediction, °C, with insulation as drawn. GAME: the tests find sound motors up to about half of it away. What three standard deviations of the insulation do comes on top (`near` of the evidence). */
export const NEAR = 12;
/** So much further than its limit a number has to be before the evidence counts as clear: 1% of the pressure or of the strength. */
const CLEAR = 0.01;

export function evidenceOf(lot: Lot, s: Shot): Evidence | null {
  const r = s.result, { design: d, basis: b } = lot; if (!r?.lost) return null; const f = r.firing, m = makeOf(d), u = s.unit, c = r.conditions, planned = fire(d, { tempC: s.tempC, holds: true }, b.bb), band = 3 * rss(rss(SCATTER.rate, SCATTER.area, SCATTER.throat) / (1 - propOf(d).n), RIG.uP);
  const drawn = { wall: 1, strength: realShare(d.caseMat ?? 'd6ac', m.route) / d.jointEff }, t = d.wall * u.truth.wall, kic = kicAt(d, m, s.tempC);
  const worst = [...u.truth.flaws].sort((x, y) => flawStress(x.a, x.ac, t, caseRi(d), d.uts, kic) - flawStress(y.a, y.ac, t, caseRi(d), d.uts, kic))[0], weak = f.weakest === 'case' && !!c.weldFlaw, joint = f.weakest === 'closure' || f.weakest === 'front' /* the model gives neither of them any scatter */, knock = !joint && u.truth.loss > 0;
  const spot: Spot | null = weak && worst ? { deep: worst.a, long: (2 * worst.a) / worst.ac, wall: t, open: worst.open, share: 0 } : knock ? { deep: 0, long: 0, wall: t, open: false, share: u.truth.loss } : null;
  const broke: Broke | null = f.burst && { t: f.burst.t, was: f.burst.p, plan: frameAt(planned, f.burst.t).pHead, holds: strengths(d, drawn)[f.weakest]!, room: joint ? CLEAR : 3 * Math.hypot(wallSd(d, m.route), isWound(d) ? 0.03 : SCATTER.strength), went: f.weakest, spot };
  let heated: Heated | null = null; if (!f.burst && r.heat?.lost) {
    const own = r.heat.wall, where = own.lost!.where, bare = !!c.cracks && c.cracks.depth >= 0.999 * b.bb.web && where === 'tube', sound = hotWall(d, planned, 0, b.limit, wallStrengths(d, drawn)), rest = bare ? hotWall(d, f, 0, b.limit, wallStrengths(d, c.built, c.weldFlaw ?? 0))[where].peak : own[where].peak, k = u.crack;
    heated = { where, was: own[where].peak, rest, other: own[where === 'tube' ? 'ends' : 'tube'].peak, plan: sound[where].peak, limit: b.limit, through: own.lost!.how === 'through', patch: bare && k ? { share: k.share, turn: k.kind === 'unbond' ? k.arc / 360 : 0, count: k.count } : null, near: NEAR + hotterBy(b)(1 - 3 * SCATTER.insul) };
  }
  if (!broke && !heated) return null; const on = u.notes.filter((n) => /charge/i.test(n)), of = u.notes.filter((n) => !on.includes(n)), test = m.proof * b.hotPeak;
  const record: Evidence['record'] = [['Check of the case', m.look === 'none' ? 'none was made' : `${LOOKS[m.look].name}: ${of.some((n) => !/proof/.test(n)) ? 'see the notes' : 'nothing found'}`], ['Proof test', m.proof ? `held ${test.toFixed(1)} MPa at 20 °C` : 'none was made'], ['Check of the charge', m.charge === 'none' ? 'none was made' : `${CHARGE_LOOKS[m.charge].name}: ${on.length ? 'see the notes' : 'nothing found'}`], ...[...of, ...on].map((n): [string, string] => ['Note of the shop', n])];
  return { d, tempC: s.tempC, firing: f, planned, band, broke, heated, record };
}
/** How far the pressure was from its prediction when the case broke, as a share. */
export const overOf = (b: Broke) => b.was / b.plan - 1;
/** What the evidence shows, by its numbers alone. Null: it does not tell, or it tells two things at once. */
export function readFrom({ broke: b, heated: h, band }: Evidence): Blame | null {
  if (b) { const over = overOf(b), low = 1 - b.was / b.holds, high = over > band + CLEAR, level = over <= band /* or below it: a weak case breaks on the way up */, weak = low > b.room + CLEAR, sound = Math.abs(low) <= b.room; return high && sound ? 'charge' : level && weak ? 'case' : level && sound ? 'strength' : null; }
  if (h) return h.patch ? (h.was > h.rest + NEAR && h.rest <= h.limit ? 'charge' : null) : !h.patch && Math.abs(h.was - h.plan) <= h.near ? 'insulation' : null; return null;
}
/** The evidence on a motor if the player can find its true cause there: the numbers say it, and the picture says the same. */
export function askable(lot: Lot, s: Shot, story: Story): Evidence | null {
  const is = blameOf(story.cause); if (!is || !story.lost) return null; const e = evidenceOf(lot, s); return e && readFrom(e) === is && (e.broke ? !!e.broke.spot === (is === 'case') : !(e.heated!.through && s.unit.truth.flaws.length)) ? e : null;
}
/** The temperature of the case at its hottest place, as it was and as predicted, °C over s from ignition. About 30 ms. */
export function heatLines(e: Evidence): { was: Trace; plan: Trace } {
  const h = e.heated!, run = (f: Firing) => { const keep = { tube: {} as Trace, early: {} as Trace, ends: {} as Trace }, b = bondOf(e.d, f, metalOf(e.d).heat, 1, keep); return h.where === 'ends' ? keep.ends : b.early && b.early.peak > b.tube.peak ? keep.early : keep.tube; };
  return { was: run(h.patch ? aheadOf(e.firing, e.firing.bb.web) : e.firing), plan: run(e.planned) };
}

// ---- in words ----
const mpa = (v: number) => `${v.toFixed(1)} MPa`, deg = (v: number) => `${Math.round(v)} °C`.replace('-', '−'), pc = (v: number) => `${(100 * Math.abs(v)).toFixed(0)}%`, PART: Record<Weakest, string> = { case: 'tube', dome: 'dome', closure: 'closure', front: 'front' }, place: Record<Where, string> = { tube: 'behind the charge', ends: 'at the ends' };
/** What the pieces on the floor look like, or the case under the infrared camera. It describes, and draws no conclusion. */
export function looksLike({ d, broke: b, heated: h }: Evidence): string {
  const wound = isWound(d);
  if (b) {
    if (b.went === 'front') return `${lidBends(d) ? 'The lid is bent outwards like a bowl. It let go all the way round, and flew off the front' : { flat: 'The flat end bent outwards and tore off along its corner', ring: 'The lid flew off the front. The groove of its spring ring is sheared open', bolts: 'The lid flew off the front. Its bolts are pulled apart, all of them alike', thread: 'The lid flew off the front. Its thread is sheared off all the way round', pins: 'The lid flew off the front. What the pins held is torn all the way round' }[d.front!.kind]}. The motor was pushed back into its cradle, and the tube is whole.`;
    if (b.went === 'closure') return `The closure at the nozzle end came off in one piece. ${d.joint === 'thread' ? 'Its thread is sheared off all the way round' : d.joint === 'pins' ? 'What the pins held is torn all the way round' : 'Its bolts are pulled apart, all of them alike'}. The tube and the ${d.front ? 'front' : 'dome'} are whole.`;
    if (b.spot?.share) return `The ${PART[b.went]} burst at one place. There the fibres were broken before, under layers that look whole from outside.`;
    if (b.went === 'dome') return `The front dome tore open from its crown. ${wound ? 'The fibres broke all over it' : 'The edge of the tear is slanted, and the wall is drawn thin all along it'}. No spot stands out, and the tube is whole.`;
    if (b.spot) return `The tube tore open along its length. The tear starts at one spot, flat and dull, ${b.spot.deep.toFixed(2)} mm deep and ${b.spot.long.toFixed(0)} mm long in a wall of ${b.spot.wall.toFixed(2)} mm${b.spot.open ? '' : ', with metal on both sides of it'}. From there it ran both ways.`;
    return wound ? 'The tube burst over a long stretch at once. The fibres broke all along it, and no spot stands out.' : 'The tube tore open along its length. The edge of the tear is slanted, and the wall is drawn thin all along it. No spot stands out.';
  }
  const p = h!.patch; return p ? `The case is in one piece. ${p.count > 1 && !p.turn ? `${p.count} stripes along the tube` : p.turn ? 'One patch on the tube' : 'One stripe along the tube'} got to ${deg(h!.was)}, and the rest of the tube to ${deg(h!.rest)}.` : `The case is in one piece${h!.through ? ', with a hole where the wall gave way' : ''}. It got to ${deg(h!.was)} ${place[h!.where]}, all the way round.`;
}
/** Did it break while the chamber was still filling? The model knows no time for that. */
export const rising = (b: Broke) => b.t < 0.005;
/** The numbers of the evidence, for a table: what it is, its value, and what is beside it. */
export function numbersOf(e: Evidence): [name: string, value: string, note: string][] {
  const { broke: b, heated: h } = e;
  if (b) return [['Pressure when it broke', mpa(b.was), rising(b) ? 'at ignition, while the chamber filled' : `${b.t.toFixed(2)} s after ignition`], [rising(b) ? 'Predicted for a full chamber' : 'Predicted for that moment', mpa(b.plan), `scatter and gauge explain ±${pc(e.band)}`], [`A sound ${PART[b.went]} holds`, mpa(b.holds), b.went === 'closure' || b.went === 'front' ? 'as it was drawn' : `±${pc(b.room)}, as such parts scatter`]];
  return [['Case at its hottest', deg(h!.was), h!.patch ? 'at one place' : `all round, ${place[h!.where]}`], ['Predicted there', deg(h!.plan), `for a motor at ${degrees(e.tempC)}; scatter explains ± ${Math.round(h!.near)} °C`], ['Limit of the case', deg(h!.limit), '']];
}
const sideOf = (b: Broke) => { const v = overOf(b); return rising(b) && v < 0 ? `still on its way up to the ${mpa(b.plan)} of the prediction` : Math.abs(v) < 0.005 ? 'just as predicted' : `${pc(v)} ${v < 0 ? 'below' : 'above'} the prediction`; };
/** After the answer: what in the evidence pointed to the true cause. One or two sentences. */
export function pointed(e: Evidence): string {
  const { broke: b, heated: h } = e, is = readFrom(e);
  if (b) return is === 'case' ? `The case broke at ${mpa(b.was)}, where a sound one holds ${mpa(b.holds)}, and the pressure was ${sideOf(b)}. So the pressure was right, and this case was weak.`
    : is === 'charge' ? `The case broke at ${mpa(b.was)}, about what a sound one holds. The pressure had no business there: it was ${sideOf(b)}, and scatter explains no more than ${pc(e.band)}. So more surface was burning than drawn.`
      : `The pressure was ${sideOf(b)}, and the ${PART[b.went]} gave way at ${mpa(b.was)}, about what a sound one holds. Nothing was wrong with this motor: its drawing leaves too little room.`;
  return is === 'charge' ? `One place got to ${deg(h!.was)} while the rest of the tube stayed at ${deg(h!.rest)}. Thin insulation would be hot all round. So the flame was behind the charge there long before its time.` : `The case got to ${deg(h!.was)} all round, and the prediction for that day says ${deg(h!.plan)}. ${h!.plan <= h!.limit ? 'No two motors hold the heat back equally well, and the drawing leaves too little room for that.' : 'This motor did what was drawn, and the drawing lets too much heat through.'}`;
}
/** What in the evidence does not fit an answer that was wrong. One sentence or two. */
export function against(e: Evidence, said: Blame): string {
  const { broke: b, heated: h } = e, is = readFrom(e);
  if (said === 'insulation') return b ? 'Thin insulation ends with a hot case. This one broke under its pressure.' : `Thin insulation lets the heat through all round. Here only one place got hot.`;
  if (said === 'charge') return b ? `A crack or a bad bond makes more gas, and the pressure goes up. Here it was ${sideOf(b)}.` : 'A crack or a bad bond lets the flame through at one place. Here the case was hot all round.';
  if (h) return said === 'case' ? 'A flaw makes a case weak, not hot.' : 'The case did not give way to the pressure. It was the heat.';
  return said === 'case' ? `A flaw would have opened the case below the ${mpa(b!.holds)} that a sound one holds. It got there${is === 'strength' ? ', and the tear has no single start' : ''}.` : is === 'case' ? `The design is good for ${mpa(b!.holds)}. This one case did not get near it.` : `The design holds the pressure that was predicted. This motor made ${pc(overOf(b!))} more.`;
}
/** A last word from the board of inquiry. `n` picks one. */
export const REMARKS: Record<'right' | 'wrong', string[]> = { right: ['The board of inquiry can go home early.', 'Signed off, and before the coffee was cold.', 'Somebody should frame that report.'], wrong: ['Boards of inquiry have been wrong for longer.', 'The motor is past caring. The next one is not.', 'The first theory rarely survives the second look.'] };

// ---- the tally ----
export const CAUSES_KEY = 'refdb-motor-causes';
/** `right` of `named` causes. `seen`: the motors that were counted, as order code and number, the last ones only. */
export interface Tally { named: number; right: number; seen: string[] }
const MOST_SEEN = 500, SEEN = /^[0-9a-z]-[0-9a-z]{1,5} \d{1,4}$/;
/** The tally out of what was stored. It takes anything and never throws. */
export function readTally(text: string | null | undefined): Tally {
  let v: Partial<Record<keyof Tally, unknown>> | null = null; try { v = JSON.parse(text ?? ''); } catch { /* none yet */ } const whole = (q: unknown) => (typeof q === 'number' && q > 0 && q < 1e6 ? Math.floor(q) : 0), named = whole(v?.named);
  return { named, right: Math.min(named, whole(v?.right)), seen: (Array.isArray(v?.seen) ? v.seen : []).filter((q): q is string => typeof q === 'string' && SEEN.test(q)).slice(-MOST_SEEN) };
}
/** One more answer. The same motor of the same order counts once, however often its batch is fired. */
export const addTo = (t: Tally, code: string, motor: number, right: boolean): Tally => { const id = `${code} ${motor}`; return t.seen.includes(id) ? t : { named: t.named + 1, right: t.right + (right ? 1 : 0), seen: [...t.seen, id].slice(-MOST_SEEN) }; };
export const sayTally = (t: Pick<Tally, 'named' | 'right'>) => `${t.right} of ${t.named} ${t.named === 1 ? 'cause' : 'causes'} named`;
