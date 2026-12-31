// The workshop of the player's company: the machines that it can buy with what its contracts have earned, what each one changes, and the money. Pure: no page and no
// store. The page keeps the text under WORKSHOP_KEY and gives it back to readWorkshop, which takes anything and never throws.
//
//   Machines  MACHINES, HALLS; floorOf(owned): what they change together, for the terms of a plan (floor.ts). No machine is undefined: the standard shop
//             effectsOf(machine): its factors in words; idleFor(machine, design): why it does nothing for this motor, or ''
//   Money     cashOf(result, workshop): what is left of the books; refuse(...): why it cannot be bought or sold now, or ''; buy(...), sell(...)
//   Compare   effectOn(plan, owned, key): the plan of a motor without this machine and with it
//             withMachines(lot, owned): what a batch that was made in the standard shop would have cost on the player's floor, and COUNTS: where the machines work and where they do not, in one line
//
// A machine makes nothing possible that was not possible before: every motor may be built from the first day. It makes the same motor cheaper, sooner or surer.
// Every price and every factor here is a game value, tried on 60 orders: with all of them the same bid gains 10 to 15 points (tests/game-workshop.test.ts).
// The cheap end was set anew in January 2027 (w77, on 180 delivered motors of levels 1 to 3): the jigs are the cheapest and work on every motor (1.6 points and £8,500 a batch in the middle, where they gave 0.5
// and £2,500, so they pay for themselves in three batches), the second insulating bay follows (0.8 points and £3,600, from 0.3 and £950), and the rig and the tank, which only work for a plan with a proof test
// or an ultrasonic look, save more where they work. What they gain is in pounds: their days are as they were, or all machines together would be a gift. The dear machines are as they were.

import { MONEY, TENFOLD } from './company.ts';
import { billOf, type Bill } from './cost.ts';
import { by, type Floor, type Lever } from './floor.ts';
import { makeOf, type RouteKey, type Shop } from './make.ts';
import { massOf } from './mass.ts';
import type { MotorDesign } from './motor.ts';
import type { Plan } from './plan.ts';

export const WORKSHOP_KEY = 'refdb-motor-workshop', WORKSHOP_NOTE = 'Prices of machines, and what they save, are game values.';

// ---- the machines ----

export type HallKey = 'first' | 'cases' | 'casting' | 'works';
/** The halls of the floor plan. `size`: the size of the company (SIZES of company.ts) with which a hall comes; before that it is put up with its first machine. */
export const HALLS: { key: HallKey; name: string; size: number }[] = [{ key: 'first', name: 'First hall', size: 0 }, { key: 'cases', name: 'Case shop', size: 1 }, { key: 'casting', name: 'Casting house', size: 2 }, { key: 'works', name: 'Works hall', size: 3 }];

/** `about`: what it is. `until`: how the work is done without it. `needs`: the machine that has to be there first. `route`: it works on these cases alone. */
export interface Machine { key: string; name: string; hall: HallKey; price: number; about: string; until: string; needs?: string; route?: RouteKey; by: Partial<Record<Lever, number>> }
export const MACHINES: Machine[] = [
  { key: 'rig', name: 'Proof test rig', hall: 'first', price: 300000, about: 'A pit with a pump and its fittings. A rig is no longer built for each contract.', until: 'A rig is built for each contract that asks for one.', by: { '£rig': 0.1, '£proof': 0.3, 'd.proof': 0.5 } },
  { key: 'jigs', name: 'Assembly jigs', hall: 'first', price: 220000, about: 'Cradles and frames that hold a motor while it is put together.', until: 'Every motor is lined up by hand.', by: { '£assembly': 0.8, 'd.fit': 0.95 } },
  { key: 'tank', name: 'Ultrasonic tank', hall: 'first', price: 340000, about: 'The case turns under water, and the probe reads all of the wall. It finds smaller flaws than a probe held by hand.', until: 'The probe is held by hand.', by: { '£look.ut': 0.3, 'd.look.ut': 0.7, 'sees.ut': 0.94 } },
  { key: 'bench', name: 'Second welding bench', hall: 'first', price: 580000, route: 'weld', about: 'With a head that follows the seam by itself. Two cases are welded side by side, and fewer seams have a flaw.', until: 'One bench, and a torch in the hand.', by: { '£work.weld': 0.93, 'd.case.weld': 0.94, 'flaws.weld': 0.92, '£repair': 0.7, 'd.repair': 0.8 } },
  { key: 'lathe', name: 'Large lathe', hall: 'cases', price: 650000, about: 'It takes a whole case, and holds it at both ends. It turns the closures too.', until: 'The work waits for a lathe that others use as well.', by: { '£work.bar': 0.9, 'd.case.bar': 0.9, 'scatter.bar': 0.7, '£closures': 0.88 } },
  { key: 'tools', name: 'Tool room', hall: 'cases', price: 950000, about: 'The tools of a batch, for its cases and for its ports, are made in the house.', until: 'Tools are ordered from outside.', by: { '£tools': 0.85, 'd.tools': 0.93, 'd.core': 0.9 } },
  { key: 'wind', name: 'Winding machine', hall: 'cases', price: 2600000, route: 'wound', about: 'A machine of your own, with a stand on which the cases cure and wait without a knock.', until: 'Cases are wound on a hired machine.', by: { '£tool.wound': 0.75, 'd.tool.wound': 0.9, '£work.wound': 0.92, 'd.case.wound': 0.92, 'flaws.wound': 0.9 } },
  { key: 'flow', name: 'Flow-forming machine', hall: 'cases', price: 3400000, route: 'flow', about: 'Three rollers on a bed of your own. The mandrels, the round formers that a tube is rolled out on, stay from one contract to the next.', until: 'Cases are formed on a hired machine.', by: { '£tool.flow': 0.75, 'd.tool.flow': 0.92, '£work.flow': 0.92, 'd.case.flow': 0.92, 'flaws.flow': 0.9 } },
  { key: 'liner', name: 'Second insulating bay', hall: 'casting', price: 400000, about: 'Two cases are insulated at the same time.', until: 'One case after the other.', by: { '£lining': 0.7, 'd.line': 0.92 } },
  { key: 'xray', name: 'X-ray bay', hall: 'casting', price: 900000, about: 'A room with thick walls and a source of your own, for cases and for charges.', until: 'Cases and charges are sent away to be X-rayed.', by: { '£look.rt': 0.7, 'd.look.rt': 0.75 } },
  { key: 'plate', name: 'Digital detector', hall: 'casting', price: 1400000, needs: 'xray', about: 'In the place of film in the X-ray bay. It shows a smaller difference in thickness, so it finds shallower flaws in a case.', until: 'The bay works with film.', by: { '£look.rt': 0.9, 'sees.rt': 0.95 } },
  { key: 'house', name: 'Second casting house', hall: 'casting', price: 4200000, about: 'More of a batch is under way at the same time.', until: 'One house for all charges.', by: { 'd.cast': 0.94 } },
  { key: 'line', name: 'Assembly line', hall: 'works', price: 1800000, needs: 'jigs', about: 'The jigs stand in a row, and each motor moves from one to the next.', until: 'Each motor stays in one place until it is finished.', by: { '£assembly': 0.94, 'd.fit': 0.95 } },
  { key: 'store', name: 'Store for raw stock', hall: 'works', price: 2300000, about: 'Sheet, tube, bar and fibre in the usual sizes lie ready, and blanks for the closures too.', until: 'Material is ordered for each contract.', by: { 'd.stock': 0.92, 'd.blank': 0.85 } },
];
export const machineOf = (key: string) => MACHINES.find((m) => m.key === key);
/** The machines out of these that can work: one that needs another stands idle without it. In the order of the list. */
export const working = (owned: readonly string[]): Machine[] => MACHINES.filter((m) => owned.includes(m.key) && (!m.needs || owned.includes(m.needs)));
/** What these machines change together. Undefined if there is none that works: then the shop is the standard one. */
export function floorOf(owned: readonly string[]): Floor | undefined {
  const all = working(owned); if (!all.length) return undefined;
  const sum: Partial<Record<Lever, number>> = {}; for (const m of all) for (const [k, v] of Object.entries(m.by) as [Lever, number][]) sum[k] = (sum[k] ?? 1) * v; return { key: all.map((m) => m.key).join(), by: sum };
}

// ---- in words ----

const CASES: Record<RouteKey, string> = { weld: 'welded cases', flow: 'flow-formed cases', bar: 'cases from bar', wound: 'wound cases', lpbf: 'printed cases', waam: 'deposited cases' }, EYE = { pt: 'penetrant', rt: 'X-ray', ut: 'ultrasonic', bore: 'borescope' } as const;
const PLAIN: Partial<Record<Lever, string>> = { '£tools': 'Tools for cases and ports', '£repair': 'Repair of a flaw in a seam', '£rig': 'Rig for a proof test', '£proof': 'Proof test of a case', '£lining': 'Work on the insulation', '£closures': 'Work on the closures', '£assembly': 'Assembly', 'd.tools': 'Days for the tools of the case', 'd.core': 'Days for the tools of the port', 'd.stock': 'Days until the case material is there', 'd.blank': 'Days until the closure material is there', 'd.line': 'Days to insulate the cases', 'd.cast': 'Days to cast the charges', 'd.fit': 'Days to assemble', 'd.proof': 'Days for the proof tests', 'd.repair': 'Days to repair a seam' };
const nameOf = (k: Lever): string => { const [what, ...of] = k.split('.'), last = of[of.length - 1] as RouteKey; return PLAIN[k] ?? (what === '£tool' ? `Tools for ${CASES[last]}` : what === '£work' ? `Work on ${CASES[last]}` : what === 'flaws' ? (last === 'wound' ? 'Wound cases that take a knock' : `Flaws in ${CASES[last]}`) : what === 'scatter' ? `Scatter of the wall of ${CASES[last]}` : of[0] === 'tool' ? `Days for the tools of ${CASES[last]}` : of[0] === 'case' ? `Days to make ${CASES[last]}` : `${what === 'd' ? 'Days for' : 'Cost of'} ${EYE[last as unknown as keyof typeof EYE]}`); };
/** What a machine changes, a line for each number: its name and by how much. */
export const effectsOf = (m: Machine): [name: string, change: string][] => (Object.entries(m.by) as [Lever, number][]).map(([k, v]) => (k === 'sees.ut' ? ['Depth that ultrasonic finds 9 times out of 10', `0.76 → ${(0.76 * v).toFixed(2)} mm`] : k === 'sees.rt' ? ['Depth that X-ray finds 9 times out of 10', `0.70 → ${(0.7 * v).toFixed(2)} of the wall`] : [nameOf(k), `−${Math.round(100 * (1 - v))}%`]));
/** What an inspection finds in this workshop, for the line below its name. '' if that is as in the standard shop. */
export const sharper = (look: string, floor?: Floor): string => { const u = by(floor, 'sees.ut'), x = by(floor, 'sees.rt'); return look === 'ut' && u < 1 ? `In your tank ${(0.76 * u).toFixed(2)} mm.` : look === 'rt' && x < 1 ? `With your detector ${(0.7 * x).toFixed(2)} of the wall.` : look === 'both' && (u < 1 || x < 1) ? 'Your workshop finds smaller ones.' : ''; };
/** Why a machine can do nothing for the way in which this motor is made. '' if it has something to do. */
export function idleFor(m: Machine, d: MotorDesign): string {
  const k = makeOf(d), rays = k.look === 'rt' || k.look === 'both'; switch (m.key) {
    case 'rig': return k.proof ? '' : 'This motor has no proof test.';
    case 'tank': return k.look === 'ut' || k.look === 'both' ? '' : 'The cases of this motor are not checked by ultrasonic.';
    case 'xray': return rays || k.charge === 'xray' || k.charge === 'both' ? '' : 'Nothing of this motor is X-rayed.';
    case 'plate': return rays || k.charge === 'xray' || k.charge === 'both' ? '' : 'Nothing of this motor is X-rayed.';
    default: return m.route && m.route !== k.route ? `It works on ${CASES[m.route]}. Those of this motor are ${{ weld: 'welded', flow: 'flow formed', bar: 'machined from bar', wound: 'wound', lpbf: 'printed', waam: 'deposited' }[k.route]}.` : '';
  }
}

// ---- what is bought and sold ----

export const BACK = 0.6; // GAME: what a used machine still brings, as a share of what was paid for it
/** A line of the accounts. `sum`: £, what was paid or what came back. `when`: ISO time in UTC. */
export interface Deal { key: string; what: 'buy' | 'sell'; sum: number; when: string }
/** `trial`: in the sandbox, too, motors are made in the workshop. `things`: what was bought to be looked at (THINGS); absent in a workshop that was saved before January 2027, which is none. */
export interface Workshop { deals: Deal[]; trial: boolean; things?: Bought[]; /** The scale of its sums (MONEY of company.ts). A workshop from before version 8 has none: what was paid then is read tenfold, as the prices are now. */ v?: number }
/** A thing that shows and changes no number. `where`: the place it stands. `price`: £. */
export interface Thing { key: string; name: string; price: number; where: 'range' | 'hall'; say: string }
export interface Bought { key: string; sum: number; when: string }
/** GAME: things to save for. They cost about what one to three good contracts leave, they are kept for good, and no motor is lighter, cheaper or sooner for them. */
export const THINGS: Thing[] = [
  { key: 'plant', name: 'A plant for the hall', price: 150000, where: 'hall', say: 'A rubber plant in a tub by the door of the hall, where everybody passes it.' },
  { key: 'flag', name: 'A company flag', price: 300000, where: 'range', say: 'Your colours and your logo on a mast of their own by the gate of the range.' },
  { key: 'lights', name: 'Warm floodlights', price: 600000, where: 'range', say: 'The three floodlights of the range in a warm white. They show at night and at dusk.' },
  { key: 'van', name: 'A van in your colours', price: 900000, where: 'range', say: 'The grey van at the range gives way to one in your first colour, with a band in the second.' },
];
export const thingOf = (key: string) => THINGS.find((t) => t.key === key);
/** The keys of the things that are there. */
export const thingsOf = (w: Workshop): string[] => (w.things ?? []).map((t) => t.key);
/** What they cost together, £. */
export const spentOnThings = (w: Workshop) => (w.things ?? []).reduce((s, t) => s + t.sum, 0);
export const newWorkshop = (): Workshop => ({ deals: [], trial: false, v: MONEY });
/** The machines that stand there now, by their keys. A key that this page does not know stays: a newer page may have bought it. */
export const ownedOf = (w: Workshop): string[] => { const at = new Set<string>(); for (const d of w.deals) if (d.what === 'buy') at.add(d.key); else at.delete(d.key); return [...at]; };
/** What was paid for a machine that stands there. */
const paidFor = (w: Workshop, key: string) => [...w.deals].reverse().find((d) => d.key === key && d.what === 'buy')?.sum ?? 0;
export const bringsNow = (w: Workshop, key: string) => Math.round(BACK * paidFor(w, key));
export const spentOn = (w: Workshop) => w.deals.reduce((s, d) => s + (d.what === 'buy' ? d.sum : 0), 0), soldFor = (w: Workshop) => w.deals.reduce((s, d) => s + (d.what === 'sell' ? d.sum : 0), 0);
/** The money in hand, £: the result of all contracts, less what the machines cost, and with what they brought when they were sold. */
export const cashOf = (result: number, w: Workshop) => result - spentOn(w) + soldFor(w) - spentOnThings(w);
const pounds = (v: number) => `£${Math.round(v).toLocaleString('en-GB')}`;
/** Why a machine cannot be bought or sold now, in a sentence. '' if it can. Nobody buys on credit. */
export function refuse(w: Workshop, key: string, what: Deal['what'], result: number): string {
  const m = machineOf(key), at = ownedOf(w); if (!m) return 'There is no such machine.';
  if (what === 'sell') { const on = MACHINES.find((q) => q.needs === key && at.includes(q.key)); return !at.includes(key) ? 'It is not yours.' : on ? `The ${on.name.toLowerCase()} works with it. Sell that first.` : ''; }
  if (at.includes(key)) return 'It stands in your workshop already.'; const need = m.needs && !at.includes(m.needs) ? machineOf(m.needs)! : null, cash = cashOf(result, w);
  return need ? `It works with the ${need.name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}. Buy that first.` : cash < m.price ? `${pounds(m.price - cash)} more is needed${cash < 0 ? `: ${pounds(m.price)} for the machine, and ${pounds(-cash)} to get the company out of the red` : ''}.` : '';
}
/** The workshop after a purchase or a sale, or the same one if that cannot be done. */
export function deal(w: Workshop, key: string, what: Deal['what'], result: number, when: Date | number = Date.now()): Workshop {
  return refuse(w, key, what, result) ? w : { ...w, deals: [...w.deals, { key, what, sum: what === 'buy' ? machineOf(key)!.price : bringsNow(w, key), when: new Date(when).toISOString() }] };
}
/** Why a thing cannot be bought now, in a sentence. '' if it can. */
export function refuseThing(w: Workshop, key: string, result: number): string { const t = thingOf(key), cash = cashOf(result, w); return !t ? 'There is no such thing.' : thingsOf(w).includes(key) ? 'It is yours already.' : cash < t.price ? `${pounds(t.price - cash)} more is needed.` : ''; }
/** The workshop after a thing was bought, or the same one if that cannot be done. A thing is kept: it is not sold again. */
export function buyThing(w: Workshop, key: string, result: number, when: Date | number = Date.now()): Workshop { return refuseThing(w, key, result) ? w : { ...w, things: [...(w.things ?? []), { key, sum: thingOf(key)!.price, when: new Date(when).toISOString() }] }; }
/** The workshop out of what was stored. A line that is no purchase and no sale is left out, and so is one that cannot be: a machine that was there already, or that was not there to be sold. */
export function readWorkshop(text: string | null | undefined): Workshop {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return newWorkshop(); } if (!v || typeof v !== 'object') return newWorkshop(); const o = v as Record<string, unknown>, deals: Deal[] = [], at = new Set<string>(), ten = o.v === MONEY ? 1 : TENFOLD;
  for (const q of Array.isArray(o.deals) ? (o.deals as unknown[]).slice(0, 2000) : []) {
    const r = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, when = typeof r.when === 'string' ? Date.parse(r.when.slice(0, 40)) : NaN, buys = r.what === 'buy';
    if (typeof r.key !== 'string' || !/^[a-z]{2,12}$/.test(r.key) || (!buys && r.what !== 'sell') || typeof r.sum !== 'number' || !(r.sum >= 0 && r.sum <= 1e7) || !(when >= 0 && when < 2.5e14) || at.has(r.key) === buys) continue;
    if (buys) at.add(r.key); else at.delete(r.key); deals.push({ key: r.key, what: buys ? 'buy' : 'sell', sum: ten * Math.round(r.sum), when: new Date(when).toISOString() });
  }
  const things: Bought[] = []; for (const q of Array.isArray(o.things) ? (o.things as unknown[]).slice(0, 100) : []) { const r = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, when = typeof r.when === 'string' ? Date.parse(r.when.slice(0, 40)) : NaN; if (typeof r.key === 'string' && /^[a-z]{2,12}$/.test(r.key) && typeof r.sum === 'number' && r.sum >= 0 && r.sum <= 1e7 && when >= 0 && when < 2.5e14 && !things.some((t) => t.key === r.key)) things.push({ key: r.key, sum: ten * Math.round(r.sum), when: new Date(when).toISOString() }); }
  return things.length ? { deals, trial: o.trial === true, things, v: MONEY } : { deals, trial: o.trial === true, v: MONEY }; // a thing that this page does not know stays: a newer page may have bought it
}

// ---- what a machine does for a motor ----

/** The plan of a motor without this machine and with it, beside all the others that are there. `saves`: £ on the whole batch. `none`: it changes nothing that the page would show. */
export interface Effect { without: Plan; with: Plan; saves: number; none: boolean }
/** `plan`: works out the plan of the motor for a floor. */
export function effectOn(plan: (floor?: Floor) => Plan, owned: readonly string[], key: string): Effect {
  const rest = owned.filter((k) => k !== key), a = plan(floorOf(rest)), b = plan(floorOf([...rest, key])), all = (p: Plan) => p.risk.lost + p.risk.short + p.risk.undelivered;
  return { without: a, with: b, saves: (a.cost - b.cost) * a.qty, none: Math.abs(a.cost - b.cost) < 5 && Math.abs(a.days - b.days) < 0.5 && all(a) === all(b) };
}

// ---- where the machines count ----
/** The rule in one plain line, for the top of the workshop. The campaign, the rival, the weekly table and the lessons are made in the standard shop, so that a medal means the same for every company. */
export const COUNTS = 'Your machines work in the contract of the day, in offers up to level 3 and in the sandbox. The campaign, level 4, the lessons and the weekly table are made in the standard shop, like the rival’s motor, so medals stay comparable.';
/** Is an order made in the standard shop whatever the player owns, by its code? Level 4, which is for experts: equal equipment there, as in the campaign (which the page knows by its missions). */
export const sameShop = (code: string) => /^4-/.test(code);
/** A batch of the campaign or of level 4 (`where` names it), made in the standard shop: what the very same batch would have cost with the machines that the player owns. The same motors and the same work done again, at the prices of that floor; `lost` motors are
 * made again at what one costs there. Whole £10, as the report says its money. Null without a machine that works. */
export function withMachines(lot: { design: MotorDesign; basis: { charge: number }; made: { bill: Bill; shop: Shop } }, qty: number, lost: number, owned: readonly string[], where = 'The campaign'): { n: number; was: number; is: number; saves: number; says: string } | null {
  const floor = floorOf(owned), n = working(owned).length; if (!floor || !n) return null; const tens = (v: number) => Math.round(v / 10) * 10, sum = (b: Bill) => tens(b.rows.reduce((s, r) => s + Math.round(r.once + r.each * qty), 0) + Math.round(b.rework)) + tens(lost * b.each);
  const own = billOf(lot.design, massOf(lot.design, lot.basis.charge).parts, lot.basis.charge, qty, lot.made.shop, floor), was = sum(lot.made.bill), is = sum(own), saves = was - is, mine = n === 1 ? 'your machine' : `your ${n} machines`, pounds = (v: number) => `£${v.toLocaleString('en-GB')}`;
  return { n, was, is, saves, says: saves >= 10 ? `With ${mine} the same batch would have cost ${pounds(is)} instead of ${pounds(was)}: ${pounds(saves)} less. ${where} is made in the standard shop; in the other contracts ${n === 1 ? 'it counts' : 'they count'}.` : `With ${mine} this batch would have cost the same: ${n === 1 ? 'it does not work' : 'none of them works'} on a motor like this one. ${where} is made in the standard shop; in the other contracts ${n === 1 ? 'it counts' : 'they count'}.` };
}

// ---- what the machines saved, and which one to buy next ----

/** A batch that the player's own machines made (an offer, the contract of the day): what the very same motors and the same work would have cost in the standard shop, and so what the machines saved. The report says it once for each batch.
 * Whole £10. Null without a machine that works. */
export function savedBy(lot: { design: MotorDesign; basis: { charge: number }; made: { bill: Bill; shop: Shop } }, qty: number, lost: number, owned: readonly string[]): { n: number; std: number; own: number; saves: number; says: string } | null {
  const n = working(owned).length; if (!floorOf(owned) || !n) return null; const tens = (v: number) => Math.round(v / 10) * 10, sum = (b: Bill) => tens(b.rows.reduce((s, r) => s + Math.round(r.once + r.each * qty), 0) + Math.round(b.rework)) + tens(lost * b.each);
  const plain = billOf(lot.design, massOf(lot.design, lot.basis.charge).parts, lot.basis.charge, qty, lot.made.shop), std = sum(plain), own = sum(lot.made.bill), saves = std - own, mine = n === 1 ? 'Your machine' : `Your ${n} machines`, pounds = (v: number) => `£${v.toLocaleString('en-GB')}`;
  return { n, std, own, saves, says: saves >= 10 ? `${mine} saved ${pounds(saves)} on this batch: in the standard shop it would have cost ${pounds(std)}, and it cost ${pounds(own)}.` : `${mine} saved nothing on this batch: ${n === 1 ? 'it does not work' : 'none of them works'} on a motor like this one.` };
}
/** How many of the motors that were delivered last the advice looks at, and the least that a machine has to have saved on them to be named, £. */
export const LAST = 5, WORTH_NAMING = 10000;
export interface Buy { key: string; saves: number; of: number; says: string }
/**
 * The machine to buy next, for this player: of those that can be bought (not owned, and the one that it needs is there), the one that would have saved the most for its price on the motors that were delivered last.
 * So a player who never proof tests is not sent to the rig, and one who welds is shown the bench. `costOf`: £ for one motor of such a batch on paper, with these machines. Null with no delivered motor, or where no machine would have saved £1,000 on them.
 */
export function bestBuy(owned: readonly string[], past: readonly { d: MotorDesign; qty: number }[], costOf: (d: MotorDesign, qty: number, owned: readonly string[]) => number): Buy | null {
  const last = past.slice(-LAST), have = owned.filter((k) => machineOf(k)); if (!last.length) return null; let best: Buy | null = null, rate = 0; const was = last.map((q) => costOf(q.d, q.qty, have));
  for (const m of MACHINES) {
    if (have.includes(m.key) || (m.needs && !have.includes(m.needs))) continue; const saves = Math.round(last.reduce((s, q, i) => s + (was[i] - costOf(q.d, q.qty, [...have, m.key])) * q.qty, 0) / 100) * 100;
    if (saves >= WORTH_NAMING && saves / m.price > rate) { rate = saves / m.price; best = { key: m.key, saves, of: last.length, says: `Best buy for you: on your last ${last.length === 1 ? 'contract' : `${last.length} contracts`} it would have saved £${saves.toLocaleString('en-GB')}.` }; }
  }
  return best;
}
