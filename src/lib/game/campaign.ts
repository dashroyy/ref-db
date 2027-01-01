// The campaign around its nine orders (missions.ts): how far the player is, and what the report of a batch says about the decision on which its order turned. The words come out of the design and its
// firings, never out of a fixed text, so a player who solved an order in another way reads about that way. Pure: no page and no store.
//
//   stagesOf(career)                each mission with its result, and which one comes next. Nothing is locked
//   sideOf(design, order)           a design with its review, its bid and its plan: what the debrief reads. chiefOf(mission): that of the chief engineer, worked out once
//   debriefOf(mission, side, shots) what decided it, the numbers that show it, how a chief engineer would have done it, and the pages
//   debriefOfSpecial(special, side) the same in short for a special contract: what it shows, and the numbers
//   soundOf                         one test for each phase: does this design answer it?
//   campaignOf, withCampaign        the second copy of the results, for the time when a page from before the campaign still writes the career

import { LINE_NAMES, sayLimit } from './linenames.ts';
import { apart, tenths } from './shown.ts';
import { record, type Career, type Done } from './career.ts';
import { bidOf, burnBackOf, maxExpected, review, type Bid, type Order, type Review, type Shot } from './contract.ts';
import { billOf } from './cost.ts';
import { fitLine } from './lot.ts';
import { a90, explain, isAdded, isWound, CHARGE_LOOKS, LOOKS, ROUTES, type Basis, type Cause } from './make.ts';
import { oneIn, percent, pounds } from './making.ts';
import { massOf } from './mass.ts';
import { MISSIONS, bound, missionOf, type Mission, type Page, type Special } from './missions.ts';
import { caseRi, closureStrength, endInsulOf, metalOf, propOf, type MotorDesign } from './motor.ts';
import type { Plan, Slot } from './plan.ts';
import { CALL_SHARE, accepted, compare, weighed } from './score.ts';
import { CASE_METALS } from './stock.ts';

// ---- how far the player is ----

/** `back`: the last batch was sent back, and none has been taken yet. `next`: the first one that no customer has taken. */
export interface Stage { m: Mission; done: Done | null; back: boolean; next: boolean }
export function stagesOf(c: Career): Stage[] {
  const all = MISSIONS.map((m) => { const done = c.done.find((r) => r.code === m.code) ?? null; return { m, done, back: !done && !!c.back?.some((r) => r.code === m.code), next: false }; }), next = all.find((s) => !s.done); if (next) next.next = true; return all;
}
/** The results of the campaign alone. A page from before it leaves out the codes that it does not know when it writes the career, so they have a second copy under a key of their own (board.ts). */
export const CAMPAIGN_KEY = 'refdb-motor-campaign';
export const campaignOf = (c: Career): Career => ({ done: c.done.filter((r) => missionOf(r.code)), streak: { n: 0, best: 0, last: '' }, back: (c.back ?? []).filter((r) => missionOf(r.code)) });
/** The career with what the second copy still has. The same result twice changes nothing. */
export const withCampaign = (c: Career, copy: Career): Career => { const q = campaignOf(copy); return [...q.done, ...q.back!].reduce(record, c); };

// ---- a design as the debrief reads it ----

export interface Side extends Omit<Bid, 'design'> { d: MotorDesign; r: Review; plan: Plan; basis: Basis }
export function sideOf(d: MotorDesign, o: Order): Side { const bb = burnBackOf(d), { mass, cost, days, lost, plan, basis } = bidOf(d, o, bb); return { d, r: review(d, bb, o), mass, cost, days, lost, plan, basis }; }
const chiefs = new Map<string, Side>(), drafts = new Map<string, Side>(), once = (all: Map<string, Side>, m: Pick<Mission, 'code' | 'order'>, d: MotorDesign) => { let s = all.get(m.code); if (!s) all.set(m.code, (s = sideOf(d, m.order))); return s; };
export const chiefOf = (m: Pick<Mission, 'code' | 'order' | 'chief'>) => once(chiefs, m, m.chief), draftOf = (m: Mission) => once(drafts, m, m.draft);
/** Points for a bid before the call and without a lost motor. */
export const pointsFor = (o: Order, b: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>) => Math.round((1 - CALL_SHARE) * weighed(compare(o, b)));

// ---- numbers out of a design ----

const n = (v: number, k = 1) => v.toFixed(k).replace(/^-/, '−'), kg = (v: number) => `${n(v)} kg`, mm = (v: number, k = 2) => `${n(v, k)} mm`, kN = (v: number) => `${Math.round(v).toLocaleString('en-GB')} kN`, deg = (t: number) => `${t > 0 ? '+' : ''}${n(t, 0)} °C`, days = (v: number) => `${Math.round(v)} days`, some = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'], word = (k: number) => COUNT[k] ?? String(k), cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), low = (s: string) => (/^X-/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
const list = (v: string[]) => (v.length < 2 ? (v[0] ?? '') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`), check = (s: Side, key: string) => s.r.checks.find((c) => c.key === key)!, parts = (s: Side) => massOf(s.d, s.basis.charge).parts;
/** Strength of the wall ÷ its density, kN·m/kg: how much a case can hold for its mass. */
export const lightness = (d: MotorDesign) => (1e3 * d.uts * d.jointEff) / d.caseRho;
/** The push on the aft closure at the burst factor of the order, kN, and what its joint holds: the pressure on the whole bore of the case. */
export const pushOn = (s: Side, o: Order) => (maxExpected(s.d, s.r.hot).p * o.burstFactor * Math.PI * caseRi(s.d) ** 2) / 1e3, holdsOf = (d: MotorDesign) => (closureStrength(d) * Math.PI * caseRi(d) ** 2) / 1e3;
const NONE = { case: 0, insulation: 0, throat: 0, cone: 0, closure: 0, plug: 0 };
/** What the joint alone costs for each motor, £: the closures with it, less the same without a bolt. */
export const jointPrice = (d: MotorDesign) => { const at = (e: MotorDesign) => billOf(e, NONE, 0, 1).rows.find((r) => r.key === 'closures')!.each; return at(d) - at({ ...d, joint: 'flange', bolts: { n: 0, size: 8, cls: '8.8' } }); };
/** The steps that nobody can hurry: somebody else delivers them, or they are tools for this motor alone. */
const WAITS = ['tool', 'stock', 'rubber', 'core', 'throat', 'cone', 'blank'];
/** The longest of them on the path that sets the date. */
export const longest = (p: Plan): Slot => p.slots.filter((s) => s.critical && WAITS.includes(s.key)).reduce((a, s) => (s.days > a.days ? s : a));
/** What all the checks and the proof test cost for each motor, £. */
export const checksCost = (p: Plan) => p.bill.rows.filter((r) => ['look', 'proof', 'chargeLook'].includes(r.key)).reduce((a, r) => a + r.each + r.once / p.qty, 0);
/** Room above the impulse of the order in the worse of the coldest and the hottest firing, as a share of it. */
export const roomOf = (s: Side) => check(s, 'impulse').is / check(s, 'impulse').need - 1;
/** How a case is kept from bursting at a flaw of the usual shape: a wound one has no cracks; none inside the wall bursts it; the proof test would have; the inspection finds what would; or nothing does. Longer flaws are rare, and burst it sooner: only the plan counts them. */
export function guardOf({ d, plan: p }: Side): 'wound' | 'any' | 'proof' | 'found' | '' {
  if (isWound(d) || p.critical === null || p.missed === null) return 'wound'; return p.critical >= d.wall ? 'any' : p.leaves !== null && p.leaves <= p.critical ? 'proof' : p.make.look !== 'none' && p.missed <= p.critical ? 'found' : '';
}

/** FEW: a plan that loses no more than this to one cause has answered it. SCATTERED: the same for motors that fall short or get too hot without a fault. Game values. */
export const FEW = 0.005, SCATTERED = 0.01;
const flawless = (s: Side) => s.plan.risk.by.flaw <= FEW;
/** Does a design answer the question of a phase? `o`: its order, `c`: the chief engineer's motor for it. Boost and sustain, and both ends of the temperature, are lines of the order, so a motor that was delivered has met them. */
export const soundOf: Record<string, (s: Side, o: Order, c: Side) => boolean> = {
  select: (s, o) => (o.burstFactor > 2 ? isWound(s.d) : s.mass <= o.rival.mass), motor: () => true, size: flawless, feature: (s, o, c) => jointPrice(s.d) <= 1.25 * jointPrice(c.d), verify: () => true,
  detail: ({ plan: p }) => p.risk.short + p.risk.by.heat <= SCATTERED, make: (s, o, c) => Math.round(s.days) <= Math.max(o.rival.days, 1.05 * c.days), spec: (s) => s.plan.risk.by.charge <= FEW && flawless(s),
};
export const answered = (m: Mission, s: Side) => (m.phase ? soundOf[m.phase](s, m.order, chiefOf(m)) : Object.values(soundOf).every((f) => f(s, m.order, chiefOf(m))));

// ---- the debrief ----

/** A row of numbers: the player's, the chief engineer's, and what was asked. `key`: the number that decided it. In the last mission a row is a decision: `about` says which numbers these are, and `ok` if it stands. */
export interface Fact { name: string; about?: string; yours: string; chief: string; need: string; key?: boolean; ok?: boolean }
export interface Debrief { what: string; answered: boolean; said: string[]; facts: Fact[]; chief: string[]; pages: Page[] }
interface Told { what: string; said: string[]; facts: Fact[]; chief: string[] }
interface Known { m: Mission; o: Order; you: Side; chief: Side; draft: Side; shots: Shot[] }

/** The material of the case, as it is written in the middle of a sentence. */
const named = (d: MotorDesign) => metalOf(d).name.replace(/^Wound (.+?)\/epoxy.*$/, 'wound $1 fibre').replace(/^Wound (.+?)\/(.+)$/, 'wound $1 fibre in $2').replace(/, no weld$/, '').replace(/^(Aluminium|Magnesium|Maraging|Titanium)/, low), portName = (p: MotorDesign['port']) => (p.kind === 'circular' ? 'round bore' : p.kind === 'star' ? `${p.points}-point star` : p.kind === 'slots' ? `${word(p.slots)} slots` : p.kind === 'rod' ? 'rod in a tube' : p.kind === 'sticks' ? (p.sticks > 1 ? `${word(p.sticks)} loose sticks` : 'loose stick') : p.kind === 'drawn' ? `port of ${word(p.arms)} arms` : 'solid charge'), aPort = (p: MotorDesign['port']) => (p.kind === 'slots' || (p.kind === 'sticks' && p.sticks > 1) ? '' : p.kind === 'star' && [8, 11].includes(p.points) ? 'an ' : 'a ') + portName(p);
const charge = (d: MotorDesign) => (d.rear ? `${portName(d.port)}, ${portName(d.rear.port)} in the last ${Math.round(100 * d.rear.share)}%` : `${portName(d.port)}${d.grooves?.n ? `, ${some(d.grooves.n, 'groove')}` : ''}${(d.port.kind === 'star' && d.port.open) || d.draft ? ', wider at the nozzle' : ''}${(d.segments ?? 1) > 1 ? `, ${d.segments} segments` : ''}`);
const rubber = (d: MotorDesign) => (d.hotInsulation ? `${mm(d.insulation, 1)}, and ${mm(d.hotInsulation, 1)} where the flame comes early` : mm(d.insulation, 1)), joint = (d: MotorDesign) => (d.joint === 'thread' ? 'thread' : d.joint === 'pins' ? `${d.pins!.n} pins, ${d.pins!.size} mm` : `flange, ${d.bolts!.n} bolts M${d.bolts!.size}`), jointOf = (d: MotorDesign) => (d.joint === 'thread' ? 'a thread' : d.joint === 'pins' ? `${word(d.pins!.n)} pins of ${d.pins!.size} mm` : `a flange with ${d.bolts!.n} bolts M${d.bolts!.size}`);
const caseLook = (p: Plan) => (p.make.look === 'none' ? 'none' : LOOKS[p.make.look].name) + (p.make.proof ? `, proof ${n(p.make.proof, 2)}` : ''), chargeLook = (p: Plan) => CHARGE_LOOKS[p.make.charge].name, lost = (v: number) => oneIn(v).replace('fewer than ', '< '), flawAt = (p: Plan, wall: number) => (p.critical === null ? '–' : p.critical >= wall ? (p.long! < wall ? 'only a long one' : 'none') : mm(p.critical)), found = (p: Plan) => (p.missed === null ? '–' : p.make.look === 'none' ? 'not inspected' : mm(p.missed));
/** What the inspection of a case finds 9 times out of 10, for a cell. Penetrant sees nothing inside the metal, and a wall can be thinner than the depth that ultrasonic finds so often. */
const blind = ({ d, plan: p }: Side) => p.make.look !== 'none' && p.missed !== null && p.missed >= d.wall, foundIn = (s: Side) => (!blind(s) ? found(s.plan) : s.plan.make.look === 'pt' ? 'at the surface only' : 'none reliably');
/** The same as the end of a sentence. `only`: of one that speaks of what goes through. */
const finds = (s: Side, only = false) => { const { look } = s.plan.make, name = low(LOOKS[look].name); return !blind(s) ? `${name} ${look === 'both' ? 'find' : 'finds'} ${only ? 'only those' : 'a flaw'} of ${mm(s.plan.missed!)} nine times out of ten${only ? '. The ones between go through' : ''}` : look === 'pt' ? `${name} shows only ${only ? 'those that reach a surface. The ones inside the metal go through' : 'a flaw that reaches a surface'}` : `in a wall this thin ${name} can miss ${only ? 'one' : 'a flaw'} of any depth`; };
/** The wall, mm, from which ultrasonic finds a smaller flaw than X-ray: one finds a share of the wall and the other a depth. */
export const EVEN_WALL = a90('ut', 1) / a90('rt', 1);
/** Which check sees a flaw in the seam. That hangs on the wall, so the walls of the first draft and of the chief engineer are named. `both`: what the two together find. */
const seamSay = (was: number, wall: number, both: number) => `A flaw in the seam: X-ray or ultrasonic, and the wall says which. X-ray finds a share of the wall, 70% of it nine times out of ten, and ultrasonic ${mm(a90('ut', was))} in any wall. So in the ${mm(was)} of the first draft X-ray is the better of the two, with ${mm(a90('rt', was))}, and from about ${mm(EVEN_WALL, 1)} on it is ultrasonic. This wall of ${mm(wall)} lies between, where both together find ${mm(both)}.`;
/** How many motors of the batch were lost to these causes. */
const lostTo = (k: Known, ...why: Cause[]) => { const all = k.shots.filter((s) => s.end === 'burst' || s.end === 'burned'), seen = all.filter((s) => s.result), n = seen.filter((s) => why.includes(explain(k.you.d, s.unit, s.result!, k.you.basis).cause)).length; return seen.length ? Math.round((n * all.length) / seen.length) : 0; }, /* the share of those that were examined (gauged of contract.ts), for all that were lost */ FLAW: Cause[] = ['flaw', 'damage'], CRACK: Cause[] = ['crack', 'unbond'];
const rows = (k: Known) => ({ row: (name: string, f: (s: Side) => string, need = '', key = false): Fact => ({ name, yours: f(k.you), chief: f(k.chief), need, ...(key ? { key } : {}) }), line: (key: string, name: string, bold = false): Fact => ({ name, yours: check(k.you, key).value, chief: check(k.chief, key).value, need: sayLimit(check(k.you, key).limit), ...(bold ? { key: true } : {}) }), rival: (key: 'mass' | 'cost' | 'days') => `rival ${key === 'mass' ? kg(k.o.rival.mass) : key === 'cost' ? pounds(k.o.rival.cost) : days(k.o.rival.days)}` });

const TELL: Record<string, (k: Known) => Told> = {
  select(k) {
    const { o, you, chief, draft } = k, { row, line, rival } = rows(k), times = (d: MotorDesign) => n(lightness(d) / lightness(draft.d)), name = named(you.d), wound = isWound(you.d), same = you.d.caseMat === draft.d.caseMat, mine = parts(you).case, heat = check(you, 'heat');
    return { what: 'the material of the case',
      said: [`The motor has to hold ${o.burstFactor} times its highest pressure. That makes a heavy wall, and weight counts ${o.weights.mass}% here. So the material of the case decided this contract.`,
        `${wound ? `You took ${name}. For its weight it holds ${times(you.d)} times as much as the ${named(draft.d)} of the first draft` : same ? `You kept the ${name} of the first draft. For its weight, ${named(chief.d)} holds ${times(chief.d)} times as much` : `You took ${name}. For its weight it holds ${times(you.d)} times as much as the ${named(draft.d)} of the first draft, and ${named(chief.d)} ${times(chief.d)} times as much`}. Your case weighs ${kg(mine)}, ${percent(mine / you.mass)} of the motor${same ? '' : `, and that of the first draft ${kg(parts(draft).case)}`}.`,
        ...(wound && heat.need < o.tCase ? [`Its weak side is heat: the resin takes ${heat.need.toFixed(0)} °C and no more, and your case reaches ${heat.value}.`] : [])],
      facts: [row('Case', (s) => named(s.d)), row('Strength ÷ density', (s) => `${n(lightness(s.d), 0)} kN·m/kg`, '', true), row('Mass of the case', (s) => `${kg(parts(s).case)}, ${percent(parts(s).case / s.mass)}`), { ...line('heat', 'Hottest case'), need: '', yours: `${heat.value} of ${heat.need}`, chief: `${check(chief, 'heat').value} of ${check(chief, 'heat').need}` }, row('Loaded motor', (s) => kg(s.mass), rival('mass'))],
      chief: [`Start with the wall, before the shape of the charge. Divide strength by density, and the wound cases come out far ahead of every metal: ${named(chief.d)} holds ${times(chief.d)} times as much for its mass as the steel.`, `Then look after the weak side. Carbon fibre in epoxy is stronger still, but its resin takes only ${CASE_METALS.carbon.maxT} °C, and the one with aramid ${check(chief, 'heat').need.toFixed(0)} °C. A good motor can be made with either. This one has ${mm(chief.d.insulation, 1)} of insulation behind the charge and ${mm(endInsulOf(chief.d), 1)} at the ends, and is ${kg(apart(draft.mass, chief.mass, tenths))} lighter than the first draft.`] };
  },
  motor(k) {
    const { o, you, chief } = k, { row, line } = rows(k), d = you.d, limit = (key: string) => o.extra.find((e) => e.key === key)!.limit, rear = chief.d.rear!, ins = parts(you).insulation, theirs = parts(chief).insulation;
    return { what: 'the shape of the charge',
      said: [`The contract asks for a strong start, with ${limit('boost')} times the push that follows, and then for a steady push. The push follows the burning surface, so the shape of the charge decided it.`,
        d.rear ? `Your charge has two shapes: ${aPort(d.port)} in front, and ${aPort(d.rear.port)} in the last ${Math.round(100 * d.rear.share)}%. Both burn at the start. Then the one with the thinner web is gone, and the other makes the second level.` : `Your charge makes both levels in one piece: ${charge(d)}. A part of it burns out early, and the rest makes the second level.`,
        `The place where the flame comes early needs thick insulation. ${d.hotInsulation ? `You have ${mm(d.hotInsulation, 1)} there and ${mm(d.insulation, 1)} everywhere else, ${kg(ins)} in all.` : `You have ${mm(d.insulation, 1)} from end to end, because the hottest place sets it: ${kg(ins)}${ins > 1.15 * theirs ? `, where two thicknesses make do with ${kg(theirs)}` : ''}.`}`],
      facts: [row('Charge', (s) => charge(s.d)), line('boost', LINE_NAMES.boost.name, true), line('sustain', LINE_NAMES.sustain.name), row('Insulation', (s) => kg(parts(s).insulation)), line('length', 'Length')],
      chief: [`Read the curve first, and then choose the shape. One shape burns as one shape, so two levels take two: ${aPort(chief.d.port)}, which climbs slowly, and ${aPort(rear.port)} in the last ${Math.round(100 * rear.share)}%, which are gone after the boost.`, `Behind the slots the case is bare early, so the insulation is ${mm(chief.d.hotInsulation!, 1)} thick there and ${mm(chief.d.insulation, 1)} everywhere else.`] };
  },
  size(k) {
    const { o, you, chief, draft } = k, { row, line } = rows(k), p = you.plan, c = chief.plan, how = guardOf(you), burst = lostTo(k, ...FLAW), wall = mm(you.d.wall), look = p.make.look === 'none' ? '' : LOOKS[p.make.look].name, find = p.make.look === 'both' ? 'find' : 'finds', long = how === 'any' && p.long! < you.d.wall;
    const tail = burst ? `In this batch ${burst} of ${o.qty.toLocaleString('en-GB')} motors burst from one.` : `In this batch none burst from one, and in a large one ${oneIn(p.risk.by.flaw, p.risk.n)} would.`;
    return { what: 'the flaw that nobody saw',
      said: ['The strength against bursting is worked out for a sound wall. A flaw in the metal is not in it, and on a cold day a small one is enough. That decided this contract.',
        how === 'wound' ? `You took ${named(you.d)}, which has no seam and no cracks that grow. What can hide in it is damage from a knock: it costs your plan ${oneIn(p.risk.by.flaw, p.risk.n)} motors.`
        : how === 'any' ? (long ? `Inside your wall of ${wall} only a long flaw bursts it. ${tail}` : `No flaw that stays inside your wall of ${wall} bursts it, cold or hot.`)
        : how === 'proof' ? `A flaw of ${mm(p.critical!)} bursts your case in its worst firing. But the proof test breaks every case with one of more than ${mm(p.leaves!)}, so such a case never leaves the shop.`
        : how === 'found' ? `Your wall of ${wall} bursts only from a flaw of ${mm(p.critical!)}, and ${low(look)} ${find} those of ${mm(p.missed!)} nine times out of ten. So what could burst it is nearly always found.`
        : `A flaw of ${mm(p.critical!)} bursts your wall of ${wall}, and ${look ? finds(you, true) : 'nobody looked for one'}. ${tail}`, ...(how && how !== 'wound' && burst && !long ? [tail] : [])],
      facts: [row('Wall', (s) => mm(s.d.wall)), row('Flaw that bursts it', (s) => flawAt(s.plan, s.d.wall), '', true), row('Flaw found 9 times in 10', foundIn), ...(p.leaves !== null ? [row('Largest after the proof test', (s) => (s.plan.leaves === null ? '–' : mm(s.plan.leaves)))] : []), line('burst', LINE_NAMES.burst.name), row('Lost to flaws, in the plan', (s) => lost(s.plan.risk.by.flaw))],
      chief: [`Size the wall for the motor that the inspection lets through, and not for the one on the drawing. Two numbers belong side by side: the flaw that the check can miss, and the flaw that the wall can carry.`, `${LOOKS[c.make.look].name} finds ${mm(c.missed!)} here, and ${mm(chief.d.wall)} of ${named(chief.d)} carry anything below ${mm(c.critical!)}. ${((v) => (v > 0 ? `That adds ${kg(v)} to the first draft` : v < 0 ? `That motor is ${kg(-v)} lighter than the first draft` : 'That motor weighs as much as the first draft'))(apart(chief.mass, draft.mass, tenths))} and brings the loss to flaws from ${oneIn(draft.plan.risk.by.flaw, draft.plan.risk.n)} to ${oneIn(c.risk.by.flaw, c.risk.n)}.`] };
  },
  feature(k) {
    const { o, you, chief } = k, { row, rival } = rows(k), d = you.d, push = pushOn(you, o), holds = holdsOf(d), price = jointPrice(d), thread = jointPrice({ ...d, joint: 'thread' }), small = jointPrice({ ...d, caseOd: d.caseOd / 2, joint: 'thread' });
    return { what: 'the joint of the closure',
      said: [`From ${o.od / 2} to ${o.od} mm the push on the closure grows four times, because it goes with the area. So the joint decided this contract: what it holds, and what it costs. The cost counts ${o.weights.cost}% here.`,
        `You took ${jointOf(d)}. It has to hold ${o.burstFactor} times the highest pressure. At that the gas pushes with ${kN(push)}, and the joint holds ${kN(holds)}. ${d.joint === 'thread' ? `But the cost of a thread goes with the cube of the diameter: ${pounds(price)} for each motor, where ${o.od / 2} mm take ${pounds(small)}.` : `It costs ${pounds(price)} for each motor, where a thread of this size would cost ${pounds(thread)}.${d.joint === 'pins' ? '' : ` But the ring of a flange makes the motor ${kg(you.mass - massOf({ ...d, joint: 'thread' }, you.basis.charge).total)} heavier than a thread would.`}`}`,
        `One motor costs you ${pounds(you.cost)}, and the rival ${pounds(o.rival.cost)}.`],
      facts: [row('Joint', (s) => joint(s.d)), row('Push that it must hold', (s) => kN(pushOn(s, o))), row('The joint holds', (s) => kN(holdsOf(s.d)), 'at least the push', true), row('Cost of the joint', (s) => pounds(jointPrice(s.d))), row('Case with its ring', (s) => kg(parts(s).case)), row('Cost of a motor', (s) => pounds(s.cost), rival('cost'))],
      chief: [`Do not draw the old motor larger. Work out the push again: pressure times area, here ${kN(pushOn(chief, o))} at ${o.burstFactor} times the highest pressure. ${cap(jointOf(chief.d))} hold ${kN(holdsOf(chief.d))} for ${pounds(jointPrice(chief.d))}, and a thread would cost ${pounds(jointPrice({ ...chief.d, joint: 'thread' }))}.`, `The rest stays simple, because the cost counts most: ${aPort(chief.d.port)} in ${word(chief.d.segments ?? 1)} segments, and a check only where it finds something. That is the seam of the case. Nobody looks at the charge, because ${mm(chief.d.insulation, 1)} of insulation hold behind a crack: ${oneIn(chief.plan.risk.by.charge, chief.plan.risk.n)} is lost to one.`] };
  },
  verify(k) {
    const { o, you, chief, draft } = k, { row, line } = rows(k), missed = draft.r.checks.filter((c) => !c.pass).length, rise = (s: Side) => s.r.hot.peak / s.r.cold.peak - 1, pi = (d: MotorDesign) => (100 * propOf(d).sigmaP) / (1 - propOf(d).n), prop = (d: MotorDesign) => propOf(d).name.replace('Training p', 'p'), top = (f: Side['r']['hot']) => Math.max(...f.frames.map((q) => q.F)) / 1e3, same = prop(you.d) === prop(draft.d);
    return { what: 'the coldest and the hottest day',
      said: [`At +20 °C the first draft does all that the contract asks. At the ends of the range it misses ${word(missed)} lines: a cold charge burns slowly and gives less, and a warm one burns fast, with more pressure and more thrust. That decided this contract.`,
        `Your motor gives ${n(you.r.cold.impulse / 1e3)} kN·s at ${deg(o.tCold)}, and pushes with ${check(you, 'thrust').value} at ${deg(o.tHot)}. Between the two its peak pressure rises from ${n(you.r.cold.peak)} to ${n(you.r.hot.peak)} MPa, by ${percent(rise(you))}.`,
        `${same ? `You kept ${prop(you.d)}` : `You changed to ${prop(you.d)}`}: its pressure rises by ${n(pi(you.d), 2)}% for each °C${same ? '' : `, and that of ${prop(draft.d)} in the first draft by ${n(pi(draft.d), 2)}%`}.`],
      facts: [row(`Total push at ${deg(20)}`, (s) => `${n(s.r.nominal.impulse / 1e3)} kN·s`), { ...line('impulse', `Total push at ${deg(o.tCold)}`), yours: `${n(you.r.cold.impulse / 1e3)} kN·s`, chief: `${n(chief.r.cold.impulse / 1e3)} kN·s` }, row(`Strongest push at ${deg(20)}`, (s) => `${n(top(s.r.nominal))} kN`), line('thrust', `Strongest push at ${deg(o.tHot)}`, true), line('burst', `Strength against bursting at ${deg(o.tHot)}`), line('heat', `Hottest case at ${deg(o.tHot)}`)],
      chief: [`Check a design three times: on the coldest day for the total push and the jet, on the hottest for the pressure, the strongest push and the heat, and at +20 °C only for the shape of the curve.`, `So the charge of ${mm(chief.d.grainLength, 0)} is as long as the cold day asks, and the throat, the wall of ${mm(chief.d.wall)} and the insulation come from the hot one. ${cap(prop(chief.d))} brings the two closer together: it changes by ${n(pi(chief.d), 2)}% for each °C.`] };
  },
  detail(k) {
    const { o, you, chief } = k, { row, rival } = rows(k), room = roomOf(you), fired = k.shots.filter((s) => s.result && (s.end === 'good' || s.end === 'short')), fit = fitLine(fired.map((s) => s.tempC), fired.map((s) => s.result!.firing.impulse)).scatter, short = k.shots.filter((s) => s.end === 'short').length, d = you.d, ins = parts(you).insulation, theirs = parts(chief).insulation, share = (v: number) => `${n(100 * v, v < 0.001 ? 2 : 1)}%`;
    return { what: 'the scatter from motor to motor',
      said: ['No two motors are the same: burn rate, charge and throat all scatter a little. The room that you leave for it, and what that room weighs, decided this contract.',
        `On paper your motor gives ${share(room)} more than the contract asks${Number.isFinite(fit) && fit > 0 ? `. The motors of this batch scatter by ${share(fit)} (one standard deviation), so the room is ${n(room / fit)} standard deviations` : ''}. ${short ? `${cap(word(short))} of ${o.qty.toLocaleString('en-GB')} fell short.` : 'None fell short.'}`,
        d.hotInsulation ? `Your insulation is ${rubber(d)}. It weighs ${kg(ins)}.` : `Your insulation is ${mm(d.insulation, 1)} from end to end and weighs ${kg(ins)}. ${ins > 1.15 * theirs && ((d.segments ?? 1) > 1 || d.ends) ? `${(d.segments ?? 1) > 1 ? 'The gaps between the segments are' : 'The burning ends are'} bare from the start, and one thickness has to serve them too. With two it is ${kg(theirs)}, and the charge gets the room.` : ''}`.trim()],
      facts: [row('Total push on the worse day', (s) => `${n(check(s, 'impulse').is, 2)} kN·s`, `min ${n(o.impulse / 1e3, 0)} kN·s`), row('Room above the contract', (s) => share(roomOf(s)), '', true), row('Too little push, in the plan', (s) => lost(s.plan.risk.short)), row('Insulation of the tube', (s) => rubber(s.d)), row('Mass of the insulation', (s) => kg(parts(s).insulation)), row('Loaded motor', (s) => kg(s.mass), rival('mass'))],
      chief: [`Ask for the scatter first, and leave room for it: ${share(roomOf(chief))} above the contract here. ${cap(oneIn(chief.plan.risk.short, chief.plan.risk.n))} falls short in the plan.`, `Then take the mass out where nothing needs it. The insulation is ${mm(chief.d.hotInsulation!, 1)} thick only beside the gaps, where the flame is from the start, and ${mm(chief.d.insulation, 1)} everywhere else: ${kg(theirs)}. Behind a crack so thin a layer is no help, so every charge is checked.`] };
  },
  make(k) {
    const { o, you, chief, draft } = k, { row, rival } = rows(k), p = you.plan, wait = longest(p), c = chief.plan, w = longest(c), step = (s: Slot) => s.name[0].toLowerCase() + s.name.slice(1);
    return { what: 'what is made only once',
      said: [`${cap(word(o.qty))} motors share all that is paid and waited for once. The delivery counts ${o.weights.days}% here and the cost ${o.weights.cost}%, so the way of making them decided this contract.`,
        `Your case is ${low(ROUTES[p.make.route].name)}. The longest wait on the path that sets your date is for the ${step(wait)}: ${days(wait.days)} of ${Math.round(p.days)}.`,
        `Tools, cores and rigs cost you ${pounds(p.bill.once)} once. That is ${pounds(p.bill.once / o.qty)} for each of the ${word(o.qty)} motors, out of ${pounds(you.cost)}.`],
      facts: [row('Case', (s) => ROUTES[s.plan.make.route].name), row('Longest wait', (s) => `${step(longest(s.plan))}, ${days(longest(s.plan).days)}`, '', true), row('Paid once, for each motor', (s) => pounds(s.plan.bill.once / o.qty)), row('Working days', (s) => days(s.days), rival('days')), row('Cost of a motor', (s) => pounds(s.cost), rival('cost')), row('Loaded motor', (s) => kg(s.mass))],
      chief: [`Draw the plan before the motor. With ${word(o.qty)} motors there is nobody to share a tool with, so take what needs none: a case of ${named(chief.d)}, ${low(ROUTES[c.make.route].name)}, and ${aPort(chief.d.port)}, whose core is here in ${days(c.slots.find((s) => s.key === 'core')!.days)}. Then the longest wait is the ${step(w)}, ${days(w.days)}.`, `The wall is ${mm(chief.d.wall)}, thick enough to go ${c.make.look === 'none' ? 'without an inspection of the case' : `with ${low(LOOKS[c.make.look].name)}`}. That motor weighs ${kg(apart(chief.mass, draft.mass, tenths))} more than the first draft, and here weight counts ${o.weights.mass}%.`] };
  },
  spec(k) {
    const { o, you, chief, draft } = k, { row } = rows(k), p = you.plan, c = chief.plan, { flaw, charge: crack } = p.risk.by, inCase = lostTo(k, ...FLAW), inCharge = lostTo(k, ...CRACK), seen = p.make.charge === 'xray' || p.make.charge === 'both', guard = guardOf(you);
    return { what: 'the checks before delivery',
      said: [`A fault that leaves the shop inside a motor can cost it on its day, and here the failures count ${o.weights.reliability}%. Each fault needs the check that can see it. That decided this contract.`,
        `${p.make.charge === 'none' ? 'Nobody looked into your charges' : seen ? `Your charges were ${p.make.charge === 'both' ? 'X-rayed and checked by borescope' : 'X-rayed'}` : 'A borescope looked at your charges, and it does not show the bond to the case'}: the plan loses ${oneIn(crack, p.risk.n)} to cracks and bad bonds.`,
        isWound(you.d) ? `The case loses ${oneIn(flaw, p.risk.n)} to damage.` : `${p.make.look === 'none' ? 'Nobody looked for a flaw in your cases' : `Your cases were checked: ${finds(you)}`}${p.make.proof ? `, and the proof test breaks those with one of more than ${mm(p.leaves!)}` : ''}. ${guard === 'any' ? (p.long! < you.d.wall ? 'Only a long one bursts the wall' : 'No flaw inside the wall bursts it') : `One of ${mm(p.critical!)} bursts the wall`}, and the plan loses ${oneIn(flaw, p.risk.n)} that way.`,
        inCase + inCharge ? `In this batch ${[inCharge ? `${word(inCharge)} went at a fault in the charge` : '', inCase ? `${word(inCase)} ${inCharge ? '' : 'went '}at a flaw in the case` : ''].filter(Boolean).join(' and ')}.` : 'In this batch no motor was lost to a hidden fault.'],
      facts: [row('Check of the case', (s) => caseLook(s.plan)), row('Check of the charge', (s) => chargeLook(s.plan)), row('Lost to the charge, in the plan', (s) => lost(s.plan.risk.by.charge), '', crack >= flaw), row('Lost to the case, in the plan', (s) => lost(s.plan.risk.by.flaw), '', crack < flaw), row('Flaw found 9 times in 10', foundIn), row('Flaw that bursts it', (s) => flawAt(s.plan, s.d.wall)), row('All checks, for each motor', (s) => pounds(checksCost(s.plan)))],
      chief: [`List the faults first, and then ask of each what would find it. ${seamSay(draft.d.wall, chief.d.wall, c.missed!)} A crack or a bad bond in the charge: an X-ray of the charge, because no check of the case sees it.`, `All checks come to ${pounds(checksCost(c))} for each motor, ${pounds(checksCost(c) - checksCost(draft.plan))} more than in the first draft. The wall of ${mm(chief.d.wall)} carries a flaw of up to ${mm(c.critical!)}, and the checks find one of ${mm(c.missed!)} nine times out of ten, so ${oneIn(c.risk.by.flaw, c.risk.n)} is still lost to one.`] };
  },
  ''(k) {
    const { o, you, chief } = k, c = chief.d, ok = (phase: string) => soundOf[phase](you, o, chief), row = (phase: string, about: string, f: (s: Side) => string): Fact => ({ name: MISSIONS.find((q) => q.phase === phase)!.name, about, yours: f(you), chief: f(chief), need: '', ok: ok(phase) });
    const open = MISSIONS.filter((q) => q.phase && !ok(q.phase)), sound = MISSIONS.filter((q) => q.phase && ok(q.phase));
    return { what: 'all eight decisions',
      said: ['Nothing decided this contract alone. The board gave every line the same weight, so all eight decisions counted.',
        open.length ? `${cap(word(sound.length))} of your eight answers stand: ${list(sound.map((q) => q.name))}. ${list(open.map((q) => q.name))} ${open.length === 1 ? 'does' : 'do'} not yet. ${open.length === 1 ? `Contract ${open[0].n} of the campaign is about it.` : `Contracts ${list(open.map((q) => String(q.n)))} of the campaign are about them.`}` : 'All eight of your answers stand. That is the whole programme.'],
      facts: [row('select', `the case, and the mass of the motor; the rival ${kg(o.rival.mass)}`, (s) => `${named(s.d)}, ${kg(s.mass)}`), row('motor', `strong start ${sayLimit(check(you, 'boost').limit)}, steady push after it ${sayLimit(check(you, 'sustain').limit)}`, (s) => `${check(s, 'boost').value}, ${check(s, 'sustain').value}`), row('size', 'the flaw that bursts the wall, and the one that is found', (s) => `${flawAt(s.plan, s.d.wall)}, ${foundIn(s)}`), row('feature', 'the closure, and what its joint costs', (s) => `${joint(s.d)}, ${pounds(jointPrice(s.d))}`),
        row('verify', `total push at ${deg(o.tCold)} ${sayLimit(check(you, 'impulse').limit)}, strength at ${deg(o.tHot)} ${sayLimit(check(you, 'burst').limit)}`, (s) => `${n(s.r.cold.impulse / 1e3)} kN·s, ${check(s, 'burst').value}`), row('detail', 'room above the contract, and the mass of the insulation', (s) => `${n(100 * roomOf(s))}%, ${kg(parts(s).insulation)}`), row('make', `working days; the rival ${Math.round(o.rival.days)}`, (s) => days(s.days)), row('spec', `motors lost, in the plan; the rival ${oneIn(o.rival.lost)}`, (s) => lost(s.lost))],
      chief: [`One decision after the other, in the order of the site, and back again when a later one moves an earlier one. ${cap(named(c))}: a stronger one, such as maraging, takes a little mass out, but it costs more and takes longer, and here each of these has one vote. ${cap(aPort(c.port))} with ${aPort(c.rear!.port)} behind it, for the two levels. A wall of ${mm(c.wall)}, for the flaw that the checks can miss. ${cap(jointOf(c))} at the closure.`, `Then the ends of the range, ${deg(o.tCold)} and ${deg(o.tHot)}; ${mm(c.hotInsulation!, 1)} of insulation where the flame comes early and ${mm(c.insulation, 1)} elsewhere; the ${low(longest(chief.plan).name)} ordered first, because the date waits for it; and a check for each fault that can hide.`] };
  },
};

/** The debrief of a batch. `you`: the design that was made, `shots`: all of its motors, as they were fired. */
export function debriefOf(m: Mission, you: Side, shots: Shot[]): Debrief {
  const chief = chiefOf(m), t = TELL[m.phase]({ m, o: m.order, you, chief, draft: draftOf(m), shots });
  const ok = answered(m, you), gone = shots.filter((s) => !s.ok).length; if (ok && m.phase && !accepted(m.order, gone)) t.said.push('You answered that question. The batch came back for another reason: the motors that were lost tell it.');
  const all = [...t.chief, `That motor is an offer of ${kg(chief.mass)}, ${pounds(chief.cost)}, ${days(chief.days)} and ${oneIn(chief.lost)} lost: ${pointsFor(m.order, chief)} points before the call. It is a sound answer, and not the best there is.`], cell = (v: string) => bound(cap(v));
  return { what: t.what, answered: ok, said: t.said.map(bound), facts: t.facts.map((f) => ({ ...f, ...(f.about ? { about: bound(f.about) } : {}), yours: cell(f.yours), chief: cell(f.chief), need: bound(f.need) })), chief: all.map(bound), pages: m.after };
}

/** The debrief of a special contract (SPECIALS in missions.ts): what it shows, why, and the numbers that show it. It is answered by a case that is made in the way that this contract is about: added, or, where that does not pay, one of the usual ways. */
export function debriefOfSpecial(s: Special, you: Side): Debrief {
  const chief = chiefOf(s), o = s.order, ready = (p: Plan) => Math.round(Math.max(...p.slots.filter((q) => ['case', 'heat', 'finish', 'look', 'proof'].includes(q.key)).map((q) => q.end))), row = (name: string, of: (q: Side) => string, key = false): Fact => ({ name, yours: bound(of(you)), chief: bound(of(chief)), need: '', ...(key ? { key } : {}) }), many = o.qty > 1;
  return { what: s.learnt, answered: isAdded(you.plan.make.route) === isAdded(chief.plan.make.route), said: [s.why], pages: s.read,
    facts: [row('The case', (q) => `${cap(named(q.d))}, ${low(ROUTES[q.plan.make.route].name)}`), row(many ? 'All cases ready' : 'Case ready', (q) => `day ${ready(q.plan)}`, true), row(many ? 'All motors ready' : 'Motor ready', (q) => `day ${Math.round(q.days)}`), row(many ? 'Cost of one motor' : 'Cost of the motor', (q) => pounds(q.cost)), row('Lost, in the plan', (q) => lost(q.lost))],
    chief: [s.how, `That motor is an offer of ${kg(chief.mass)}, ${pounds(chief.cost)}, ${days(chief.days)} and ${oneIn(chief.lost)} lost: ${pointsFor(o, chief)} points before the call. It is a sound answer, and not the best there is.`].map(bound) };
}
