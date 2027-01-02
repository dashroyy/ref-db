// Every choice of the game in one table. The picker, the grid of sizes, the model tree, the words of Undo and Compare, the search and the tests
// all read it, so a new option is one entry here. How a design is read, held and sized is in contract.ts.
// Rules of the data: a choice of the first games is stored as it was. Each later one is an optional field: absent means the motor without it, and
// the option that means the same deletes the field. So every old design, link and order still reads, compares and fires the same.
import { CHOICES as STOCK, FIELDS, FRONTS_IN_ORDERS, LATER, choose, fieldsOf, getField, heldMount, idOf, isWide, randomDesign, rangeOf, rearPort, setField, setPort, tidy, type ChoiceKey, type Order } from './contract.ts';
import { isFree } from '../grain.ts';
import { movedWords, randomHand } from './handport.ts';
import { bentWords, drawnOn, randomWall } from './handnozzle.ts';
import { rodRoom } from './free.ts';
import { hasLid, lidOf, sideOf, sizedPort, type Front, type FrontKind } from './front.ts';
import { CHARGE_LOOKS, HIP, LOOKS, ROUTES, makeOf } from './make.ts';
import { caseRi, fire, metalOf, nozzlesOf, segmentsOf, type MotorDesign } from './motor.ts';
import { MOUNTS, scaledMount } from './mount.ts';
import { exitMax, throatMax, wideOf } from './nozzlepath.ts';
import { pinRoom } from './pins.ts';
import { DIAMETERS, gridOf, stepOf } from './span.ts';
import { CASE_METALS, familyOf, type Family, type Propellant } from './stock.ts';

export type Part = 'motor' | 'plug' | 'case' | 'insulation' | 'charge' | 'propellant' | 'closure' | 'bolts' | 'seal' | 'throat' | 'cone' | 'grid';
export const PART_NAMES: Record<Part, string> = { motor: 'Whole motor', plug: 'Front plug', case: 'Case', insulation: 'Insulation', charge: 'Charge', propellant: 'Propellant', closure: 'Aft closure', bolts: 'Closure bolts', seal: 'O-ring', throat: 'Nozzle throat', cone: 'Exit cone', grid: 'Support grid' };
export interface Option {
  v: string; name: string;
  short?: string; // for the tree. Empty: the tree says nothing, because this is the plain way
  why: string; // one line, 70 signs at most: when a designer takes it
  price: string; // what it costs, 60 signs at most
  sizes?: string[]; // the keys of the sizes that come with it (FIELDS and LATER of contract.ts)
  can?(d: MotorDesign): string | null; // null: it can be had. Else why not, and what would make room for it
  only?(d: MotorDesign, o?: Order): boolean; // absent: always in the list
  deep?: true; // Simple leaves it out of the list, unless the motor has it
  group?: string; // the heading that it stands under, in a long list
  made?: Propellant; base?: string; // the numbers of a propellant of the player's own, which is in no list of stock.ts, and the listed one that it was made from
}
export interface Choice {
  key: string; part: Part; label: string; ask: string; page: string;
  look: 'port' | 'nozzles' | 'contour' | 'stock'; // the kind of drawing (sketch.ts)
  fit?: 'pressure' | 'strength'; // what a fair swap keeps (swap.ts)
  options: Option[];
  now(d: MotorDesign): string; // the `v` of its option
  set(d: MotorDesign, v: string): MotorDesign; // the same object if nothing changes, or if there is no such option
  shown?(d: MotorDesign): boolean; // absent: always
}

const without = (d: MotorDesign, ...keys: (keyof MotorDesign)[]): MotorDesign => { const e = { ...d }; for (const k of keys) delete e[k]; return e; };
/** Puts sizes that were drawn for a 200 mm motor into the ranges and steps of this one. */
const held = (d: MotorDesign, ...keys: string[]) => keys.reduce((e, k) => setField(e, k, getField(e, k), true), tidy(d));
const sizesOfPort = (kind: string, pre = '') => [...FIELDS, ...LATER].filter((f) => f.port === kind).map((f) => pre + f.key), k200 = (d: MotorDesign) => d.caseOd / 200;

/** For stock: when to take it, and its price. An entry of stock.ts that is not here still works, without words; the tests ask for them (wordless). */
const WORDS: Record<ChoiceKey | 'caseMat', Record<string, [why: string, price: string]>> = {
  caseMat: { d6ac: ['The standard: strong and tough, and it can be welded.', 'Heavy, and a weld needs preheat.'], maraging: ['The strongest metal here that can be welded.', 'Dear stock and a long ageing.'], s300m: ['Stronger than maraging steel, for less than half its price.', 'No weld. Little toughness, and even less in the cold.'], hp9430: ['As strong as D6AC and twice as tough: it forgives a flaw.', 'Twice the price and more, and a long wait for it.'], ph174: ['Stainless, easy to weld, and quickly there.', 'Only a little stronger than 15CDV6, and only to 300 °C.'], s4130: ['Cheap, forgiving, and in every shop.', 'More than twice the wall of D6AC.'], cdv: ['Easy to weld, and half as strong again as 4130.', 'Half as much wall again as D6AC.'], titanium: ['Light and strong. No rust.', 'Dear, and slow to cut.'], tista: ['A fifth stronger than plain titanium, at the same weight.', 'Dear, slow to cut, and only to 350 °C.'], aluminium: ['Light, and made without a weld.', 'Soft above 120 °C.'], al7068: ['The strongest aluminium: a fifth more than 7075.', 'Half as dear again as 7075, and no weld either.'], al2219: ['Light, and it can be welded.', 'The weld is weak: 65%.'], alli: ['As strong as 7075, lighter, and good to 150 °C.', 'Dear and slow to come. A weld holds 65%.'], mg: ['The lightest metal here, and easy to cut.', 'No weld, a thick wall, and a small flaw breaks it.'], al6061: ['Cheap, light, and in every shop.', 'The weakest here, and its weld holds only 65% of that.'], inconel: ['Stays strong when it is hot: thin insulation.', 'Very dear and very slow to cut.'], carbon: ['As strong as D6AC steel, at a fifth of its weight.', 'Wound on a mandrel, a round former; an oven, only 120 °C.'], t800: ['A fifth stronger than plain carbon, at the same weight.', 'Half as dear again, to save little: the wall is thin.'], bmi: ['A wound case for 177 °C: thinner insulation, longer burns.', 'Twice the price of carbon/epoxy, and a quarter weaker.'], aramid: ['Light, and it takes knocks well.', 'It stretches more than carbon.'], glass: ['A light case for less money.', 'Heavier and softer than carbon.'] },
  insul: { epdm: ['The standard: light and slow to heat.', 'Wears faster in a fast flow.'], epdmc: ['Lasts longest in fast gas.', 'It lets more heat through.'], nbr: ['Cheap by the kilogram, and easy to lay up.', 'Heavier, and it wears a little faster.'], silicone: ['Chars latest, and stays soft in the cold.', 'The heaviest rubber, and it wears fastest of them.'], cork: ['Keeps the heat out best, at less than half the weight.', 'Dear, and made for the outside: gas soon wears it away.'], cotton: ['A stiff tube that is only pushed in: the quickest to fit.', 'It lets more heat through than rubber, and wears fast.'] },
  insert: { graphite: ['Cheap and quick to turn. Good for a short burn.', 'Denser graphite and metals wear less. A wide one may crack.'], pyro: ['Stacked washers: they wear slowly and weigh little.', 'Some forty times the price of graphite, and weeks to make.'], wcu: ['Hardly wears, stands the shock of the heat, and is easy to cut.', 'Nearly as dear as tungsten, and nearly as heavy.'], moly: ['Slow wear at half the weight of tungsten.', 'Wears a little more than tungsten. Very hot flames melt it.'], moulded: ['Pressed to shape in one go: the cheapest throat there is.', 'It opens some ten times as fast as graphite.'], fine: ['Wears about half as fast as bulk graphite.', 'A dearer block, and a little heavier.'], cc: ['Strong: it hardly cracks, in any size.', 'Wears a little more than graphite. Dear, and weeks to make.'], tungsten: ['Hardly wears: the pressure stays level.', 'Heavy and dear.'], cphen: ['Keeps the heat away from the closure.', 'It opens fast: pressure and thrust fall.'] },
  coneMat: { cphen: ['The standard. Wears slowly.', 'Dearer than glass.'], ldphen: ['A carbon cone a sixth lighter than the standard.', 'Dearer, later here, and it wears half as fast again.'], sphen: ['Keeps the heat in better.', 'Heavier, and it wears faster.'], gphen: ['Cheap, and soon here.', 'It wears the fastest, and it is the heaviest.'], cotton: ['Lighter than the standard, and cheap by the kilogram.', 'It wears fast, and most of the block becomes chips.'], block: ['Hardly wears, and it is in every shop.', 'It lets the heat through to the closure behind it.'], cc: ['It hardly wears.', 'By far the dearest, and weeks to make.'] },
  closureMat: { al: ['Light and quick to cut.', 'Soft when it gets hot.'], ti: ['Stays strong when it is hot.', 'Dear, and slow to cut.'], steel: ['Cheap: forged close to its shape, and soon here.', 'The heaviest.'], al7068: ['A stronger aluminium: a thinner plate and stronger threads.', 'Half as dear again as 7075.'], al6082: ['The cheapest aluminium, and here soonest.', 'It needs a thicker plate, and its threads hold less.'], mg: ['The lightest: in a plate thickness counts more than strength.', 'Weak threads, and slow to come.'], d6ac: ['The thinnest plate, and the strongest threads.', 'Still far heavier than aluminium.'] },
  sealMat: { fkm: ['The standard. Stands heat well.', 'Goes stiff below −20 °C.'], epdm: ['Soft in the cold: the rubber is rated to −50 °C. Test the seal itself.', 'Swells in oil and grease.'], nbr: ['Cheap. The rubber is rated to −34 °C.', 'Only 100 °C.'], vmq: ['The widest range of the cheap ones: rubber rated from −54 to 204 °C.', 'Tears easily.'], hnbr: ['Nitrile that stands 150 °C, and ozone.', 'Dearer than nitrile, and no better in the cold.'], fvmq: ['Stays soft down to −60 °C, and stands oil.', 'Tears easily, and dear.'], ffkm: ['Stands the most heat: 275 °C.', 'A small fortune, and stiff below −15 °C.'] },
  propellant: { a: ['Balanced: the one to learn with.', 'Not the best at anything.'], b: ['The most energy.', 'Hot, very smoky, hard on the nozzle.'], c: ['Hardly any smoke.', 'Less energy, and more sensitive to pressure.'], d: ['Slow and steady: for a long burn.', 'Needs more burning area.'], e: ['Fast: for a short, hard push.', 'The pressure reacts strongly to every change.'], f: ['The coolest gas: easy on nozzle and insulation.', 'The least energy, and it is light.'],
    g: ['The most push from a short case: dense, and full of energy.', 'The hottest and smokiest, and hard on the throat.'], h: ['No trail of smoke to see, for less money than C.', 'Weak, and its pressure reacts strongly to every change.'], i: ['Slow and cool: a long burn behind thin insulation.', 'Weak, and it needs a lot of burning area.'], j: ['Nearly the same pressure on a cold and on a hot day.', 'Dear, and a little less energy than A.'], k: ['More impulse per kilogram than A, and hardly any smoke.', 'The dearest, hardest on the throat, and it reacts strongly.'], l: ['By far the cheapest.', 'Less energy than A, and it reacts more to every change.'] },
};
const fromStock = (key: ChoiceKey | 'caseMat', list: Record<string, { name: string }>): Option[] => Object.entries(list).map(([v, s]) => { const [why, price] = WORDS[key][v] ?? ['', '']; return { v, name: (s.name ?? v).replace('Training propellant', 'Propellant').replace(/, no weld| \(T700\)/g, ''), why, price }; });
const stock = (key: ChoiceKey, part: Part, label: string, ask: string, page: string, fit?: Choice['fit']): Choice => ({ key, part, label, ask, page, look: 'stock', fit, now: (d) => d[key] ?? Object.keys(STOCK[key])[0], set: (d, v) => choose(d, key, v), options: fromStock(key, STOCK[key]) });

// Why a choice cannot be had. Each line says what would make room for it
const onePiece = (d: MotorDesign) => (segmentsOf(d).n > 1 ? `It needs a charge in one piece. This one has ${segmentsOf(d).n} segments.` : null), noPort = (d: MotorDesign) => (d.port.kind === 'end' ? 'An end burner has no port.' : isFree(d.port) ? `It needs a port in one charge. This is ${d.port.kind === 'rod' ? 'a rod in a tube' : 'a bundle of sticks'}.` : null), oneShape = (d: MotorDesign) => (d.rear || d.grooves ? 'It needs one shape all the way. Take the second port or the grooves out first.' : onePiece(d)), tooWide = (d: MotorDesign) => (wideOf(d) > 0 ? `Only one plain or contoured nozzle can have a throat of more than ${+(throatMax({ ...d, nozzles: 2 })).toFixed(1)} mm.` : null), oneNozzle = (d: MotorDesign) => (nozzlesOf(d) > 1 ? 'It needs one nozzle. This motor has more.' : tooWide(d));
const putIn = (d: MotorDesign) => (d.hotInsulation ? 'It needs a smooth bore. This insulation has two thicknesses.' : null);
const secondPort = (kind: 'star' | 'slots' | 'circular', is: string) => (d: MotorDesign) => noPort(d) ?? (kind !== 'circular' && d.port.kind === kind ? `The whole charge ${is} already.` : onePiece(d));
const ringRoom = (n: number) => (d: MotorDesign) => { const wide = tooWide(d); if (wide) return wide; const most = exitMax({ ...d, nozzles: n }); return most < d.throatD + 18.4 * k200(d) ? `${n} throats of this size leave no room for their cones. Make the throat smaller.` : null; };
const nozzles = (n: number, why: string, price: string): Option => ({ v: String(n), name: n === 1 ? 'One nozzle' : `${['', '', 'Two', 'Three', 'Four', '', 'Six'][n]} nozzles`, short: n === 1 ? '' : `${n} nozzles`, why, price, ...(n > 1 ? { can: ringRoom(n) } : {}) });

const GROUPS: Record<Family, string> = { steel: 'Steels', ss: 'Steels', ti: 'Titanium', al: 'Aluminium and magnesium', mg: 'Aluminium and magnesium', ni: 'Nickel', wound: 'Wound fibre' };
/** Another front on the motor. The sizes go, because they belong to the kind; the shape of a lid and the side of its ring stay where the new kind has them. */
const fronted = (d: MotorDesign, kind: FrontKind): MotorDesign => tidy({ ...d, front: { kind, ...(d.front?.lid ? { lid: d.front.lid } : {}), ...(d.front?.ring ? { ring: d.front.ring } : {}) } }), onFront = (d: MotorDesign, key: 'lid' | 'ring', v: string | undefined): MotorDesign => { if (!d.front) return d; const { [key]: _, ...f } = d.front; return tidy({ ...d, front: { ...f, ...(v ? { [key]: v } : {}) } as Front }); };
const TABLE: Choice[] = [
  {
    key: 'front', part: 'plug', label: 'Front end', ask: 'What closes the front of the case?', page: 'motor/closures', look: 'contour', fit: 'strength', now: (d) => d.front?.kind ?? 'dome', set: (d, v) => (v === 'dome' ? tidy(without(d, 'front')) : fronted(d, v as FrontKind)),
    options: [{ v: 'dome', name: 'Closed dome', short: '', why: 'No joint, so nothing to come loose. The lightest at every size.', price: 'Shut for good: everything goes in at the back. Long.' },
      { v: 'flat', name: 'Flat end', short: 'flat end', why: 'One piece and the shortest. The cheapest front of a small motor.', price: 'A flat plate bends, so it is thick and heavy.', sizes: ['front.t', 'front.corner'], can: (d) => (metalOf(d).look === 'wound' ? 'Fibres cannot be wound into a flat end. Take a lid.' : null) },
      { v: 'ring', name: 'Lid with a spring ring', short: 'spring ring', why: 'Opens in a minute. A light lid, and the cheapest at 200 to 300 mm.', price: 'A groove in the case. Dear above 250 mm.', sizes: ['front.t', 'front.h', 'front.g'] },
      { v: 'bolts', name: 'Bolted lid', short: 'bolted lid', why: 'The cheapest lid of a wide motor, and its seal opens little.', price: 'A wide, heavy flange and many bolts.', sizes: ['front.t', 'front.size', 'front.n'] },
      { v: 'thread', name: 'Screwed lid', short: 'screwed lid', why: 'One part, turned home. The cheapest lid up to about 100 mm.', price: 'A wide thread is dear to cut, and can seize half-way in.', sizes: ['front.t', 'front.le'], deep: true },
      { v: 'pins', name: 'Pinned lid', short: 'pinned lid', why: 'The slimmest lid, and easy to check, at any size.', price: 'Every hole is bored through both parts together.', sizes: ['front.t', 'front.size', 'front.n'], deep: true }],
  },
  {
    key: 'lid', part: 'plug', label: 'Shape of the lid', ask: 'A flat lid, or a dished one?', page: 'motor/closures', look: 'contour', shown: hasLid, now: lidOf, set: (d, v) => onFront(d, 'lid', v),
    options: [{ v: 'flat', name: 'Flat lid', short: '', why: 'Short, and easy to turn.', price: 'It bends under the gas, so it has to be thick.' }, { v: 'dished', name: 'Dished lid', short: 'dished', why: 'Carries the gas by pull alone, so it is thin and light.', price: 'Longer, and more work.' }],
  },
  {
    key: 'endring', part: 'plug', label: 'End ring of the case', ask: 'Where does the extra wall at the lid stand?', page: 'motor/closures', look: 'contour', shown: (d) => hasLid(d) && d.front!.kind !== 'bolts' && metalOf(d).look !== 'wound', now: sideOf, set: (d, v) => onFront(d, 'ring', v === 'inside' ? 'in' : v === 'both' ? 'both' : undefined),
    options: [{ v: 'outside', name: 'Outside', short: '', why: 'The bore stays open, and the pull runs straight.', price: 'The motor is wider at its front.', sizes: ['front.rise', 'front.run'] },
      { v: 'inside', name: 'Inside', short: 'ring inside', why: 'Smooth outside, and a little less push on the lid.', price: 'A narrower bore, and a longer run-out: the pull is bent.', sizes: ['front.rise', 'front.run'] },
      { v: 'both', name: 'Both sides', short: 'ring on both sides', why: 'Half the step on each face: the calmest wall.', price: 'Two faces to turn, and a little of the bore is lost.', sizes: ['front.rise', 'front.run'] }],
  },
  {
    key: 'plug', part: 'plug', label: 'Igniter port', ask: 'How is the hole for the igniter made?', page: 'motor/closures', look: 'contour', shown: (d) => !d.front, now: (d) => (sizedPort(d) ? 'sized' : 'heavy'), set: (d, v) => (v === 'sized' ? tidy({ ...d, plug: {} }) : without(d, 'plug')),
    options: [{ v: 'heavy', name: 'One size for all', short: '', why: 'The port of the first motors here: one boss for every pressure.', price: 'Most of the weight of the front, and of no use there.' },
      { v: 'sized', name: 'Sized for the pressure', short: 'light igniter port', why: 'Only as thick as the pressure asks, with a seal of its own.', price: 'Nothing, where you may have it.', sizes: ['plug.hole'] }],
  },
  { key: 'caseMat', part: 'case', label: 'Material', ask: 'Which material for the case?', page: 'motor/case-sizing', look: 'stock', fit: 'strength', now: (d) => (d.caseMat && Object.hasOwn(CASE_METALS, d.caseMat) ? d.caseMat : 'd6ac'), set: (d, v) => choose(d, 'caseMat', v), options: fromStock('caseMat', CASE_METALS).map((o) => ({ ...o, group: GROUPS[familyOf(o.v)] })) },
  stock('insul', 'insulation', 'Material', 'Which material for the insulation?', 'motor/insulation'),
  {
    key: 'zones', part: 'insulation', label: 'One thickness or two', ask: 'The same thickness everywhere?', page: 'motor/insulation', look: 'stock', shown: (d) => d.port.kind !== 'end', now: (d) => (d.hotInsulation ? 'two' : 'one'), set: (d, v) => (v === 'two' ? held({ ...d, hotInsulation: 2 * d.insulation }, 'hotInsulation') : without(d, 'hotInsulation')),
    options: [{ v: 'one', name: 'One thickness', short: '', why: 'The same all along: quick to lay up.', price: 'The place that is bare first sets it everywhere.' },
      { v: 'two', name: 'Two thicknesses', short: 'two thicknesses', why: 'Thick only where the flame comes early: more propellant.', price: 'More work. Behind a bad bond, the thin part burns through.', sizes: ['hotInsulation'], can: (d) => noPort(d) ?? (d.mount ? 'A charge that is put in whole needs one thickness all the way.' : segmentsOf(d).n > 1 || segmentsOf(d).ends > 0 || d.rear || d.grooves ? null : 'No place is bare early in this charge. Segments, a second port or grooves make one.') }],
  },
  {
    key: 'port', part: 'charge', label: 'Port shape', ask: 'What shape is the hole in the charge?', page: 'motor/propellant-grain', look: 'port', fit: 'pressure', now: (d) => d.port.kind, set: (d, v) => setPort(d, v as MotorDesign['port']['kind']),
    options: [{ v: 'circular', name: 'Round bore', why: 'The plainest core. The thrust climbs through the burn.', price: 'It starts weak, and the web is thick.', sizes: sizesOfPort('circular') },
      { v: 'star', name: 'Star', why: 'A level push with a thick web. The usual first choice.', price: 'Slivers at the end, with a long tail of thrust.', sizes: sizesOfPort('star') },
      { v: 'slots', name: 'Slotted', why: 'More area at the start, for a hard kick that fades.', price: 'The case behind the slots is bare early.', sizes: sizesOfPort('slots') },
      { v: 'end', name: 'End burner', why: 'No port at all: a full case that burns for a very long time.', price: 'Low thrust. The bare wall needs thick insulation.', can: (d) => onePiece(d) },
      { v: 'rod', name: 'Rod in a tube', why: 'A level push from two plain shapes: one grows, the other shrinks.', price: 'A grid has to hold the rod, and it weighs something.', sizes: sizesOfPort('rod'), can: oneShape },
      { v: 'sticks', name: 'Bundle of sticks', why: 'Two or three times the surface: a very hard, very short push.', price: 'Less propellant, and all of the wall is in the hot gas.', sizes: sizesOfPort('sticks'), can: oneShape },
      { v: 'drawn', name: 'Drawn by hand', why: 'Opens a drawing board, and starts from the port you have now.', price: 'A core of its own is dearer, and takes longer to make.', sizes: sizesOfPort('drawn') }],
  },
  {
    key: 'tips', part: 'charge', label: 'Points of the star', ask: 'Sharp points, or wide ones?', page: 'motor/propellant-grain', look: 'port', fit: 'pressure', shown: (d) => d.port.kind === 'star' || d.rear?.port.kind === 'star', now: (d) => (isWide(d.port) || isWide(d.rear?.port) ? 'wide' : 'sharp'),
    set: (d, v) => { const of = (p: MotorDesign['port']): MotorDesign['port'] => { if (p.kind !== 'star') return p; const { open: _o, fillet: _f, ...q } = p; return v === 'wide' ? { ...q, open: 0.4, fillet: +(4 * k200(d)).toFixed(1) } : q; }; return tidy({ ...d, port: of(d.port), ...(d.rear ? { rear: { ...d.rear, port: of(d.rear.port) } } : {}) }); },
    options: [{ v: 'sharp', name: 'Sharp points', short: '', why: 'The most propellant round a star.', price: 'The gas has less room beside it.' }, { v: 'wide', name: 'Wide, round points', short: 'wide points', why: 'A far more level push, through a wide port with calm gas.', price: 'Less propellant in the same case.', sizes: ['open', 'fillet', 'rear.open', 'rear.fillet'] }],
  },
  {
    key: 'rear', part: 'charge', label: 'Port at the nozzle end', ask: 'Another shape near the nozzle?', page: 'motor/propellant-grain', look: 'port', fit: 'pressure', shown: (d) => d.port.kind !== 'end', now: (d) => d.rear?.port.kind ?? 'same',
    set: (d, v) => (v === 'same' ? tidy(without(d, 'rear')) : tidy({ ...without(d, 'grooves', 'segments'), rear: { share: d.rear?.share ?? 0.25, port: rearPort(d, v as 'star' | 'slots' | 'circular') } })),
    options: [{ v: 'same', name: 'The same all the way', short: '', why: 'One core, one shape, one price.', price: 'One shape has to do for the whole burn.' },
      { v: 'slots', name: 'Slots at the nozzle end', short: 'slots at the nozzle end', why: 'Boost, then sustain: a kick, and a longer steady push.', price: 'A second core. The case behind the slots is bare early.', sizes: ['rear.share', ...sizesOfPort('slots', 'rear.')], can: secondPort('slots', 'is slotted') },
      { v: 'star', name: 'Star at the nozzle end', short: 'star at the nozzle end', why: 'Lifts the weak start of a round bore: a more level push.', price: 'A second core. The case behind the points is bare early.', sizes: ['rear.share', ...sizesOfPort('star', 'rear.')], can: secondPort('star', 'is a star') },
      { v: 'circular', name: 'Wide bore at the nozzle end', short: 'wide bore at the nozzle end', why: 'Room for the gas where the most of it comes together.', price: 'Less propellant, and that end burns out first.', sizes: ['rear.share', ...sizesOfPort('circular', 'rear.')], can: secondPort('circular', '') }],
  },
  {
    key: 'grooves', part: 'charge', label: 'Grooves', ask: 'Grooves round the bore?', page: 'motor/propellant-grain', look: 'port', fit: 'pressure', shown: (d) => d.port.kind === 'circular', now: (d) => (d.grooves ? 'cut' : 'none'), set: (d, v) => (v === 'cut' ? held({ ...without(d, 'segments'), grooves: { n: 2, width: 10 * k200(d), d: 150 * k200(d) } }, 'grooves.width', 'grooves.d') : tidy(without(d, 'grooves'))),
    options: [{ v: 'none', name: 'No grooves', short: '', why: 'A plain bore.', price: 'The thrust starts low and climbs.' }, { v: 'cut', name: 'Grooves', short: 'grooves', why: 'Lifts the start of a round bore, with one plain core.', price: 'More work on each charge. The case is bare there early.', sizes: ['grooves.n', 'grooves.width', 'grooves.d'], can: (d) => (d.port.kind !== 'circular' ? 'Grooves go into a round bore. This port has another shape.' : d.rear ? 'The nozzle end has a port of its own already.' : onePiece(d)) }],
  },
  {
    key: 'draft', part: 'charge', label: 'Core', ask: 'A straight core, or a tapered one?', page: 'motor/propellant-grain', look: 'port', fit: 'pressure', shown: (d) => d.port.kind !== 'end', now: (d) => (d.draft ? 'taper' : 'straight'), set: (d, v) => (v === 'taper' ? held({ ...d, draft: 2 * k200(d) }, 'draft') : without(d, 'draft')),
    options: [{ v: 'straight', name: 'Straight core', short: '', why: 'The most propellant.', price: 'It holds on hard when it is pulled out.' }, { v: 'taper', name: 'Core with draught', short: 'draught', why: 'Comes out easily, and gives the gas room at the nozzle.', price: 'A longer tail: the thin end burns out first.', sizes: ['draft'], can: (d) => noPort(d) ?? (segmentsOf(d).n > 1 ? 'The short cores of segments come out without it.' : null) }],
  },
  {
    key: 'mount', part: 'charge', label: 'How it is held', ask: 'How is the charge held in the case?', page: 'motor/charge-design', look: 'port', shown: (d) => !isFree(d.port), now: (d) => d.mount?.kind ?? 'bonded', set: (d, v) => tidy(v === 'bonded' ? without(d, 'mount') : { ...d, mount: heldMount(d, scaledMount(MOUNTS[v as keyof typeof MOUNTS], k200(d))) }),
    options: [{ v: 'bonded', name: 'Cast in the case', short: '', why: 'Cast straight in, and bonded to the wall. The most propellant.', price: 'The charge has to wait until the case is ready for it.' },
      { v: 'loose', name: 'Loose cartridge', short: 'loose cartridge', why: 'Made beside the case, seen from all sides, then slid in.', price: 'A sleeve and a gap take room. Warm gas stands in the gap.', sizes: ['mount.sleeve', 'mount.gap'], can: putIn },
      { v: 'potted', name: 'Potted', short: 'potted', why: 'Made beside the case. A soft filler then closes the ring round it.', price: 'The filler takes room, and days to set.', sizes: ['mount.fill'], can: putIn }],
  },
  stock('propellant', 'propellant', 'Propellant', 'Which propellant?', 'motor/propellant-grain', 'pressure'),
  {
    key: 'joint', part: 'closure', label: 'Joint', ask: 'How is the aft closure held?', page: 'motor/closures', look: 'stock', now: (d) => d.joint ?? 'flange', set: (d, v) => choose(d, 'joint', v),
    options: [{ v: 'flange', name: 'Bolted flange', why: 'Strong, and easy to open again.', price: 'A wide, heavy ring outside the case.' }, { v: 'thread', name: 'Threaded ring', why: 'Slim and light: no flange, no bolts.', price: 'Best for small motors: a large thread is dear.' },
      { v: 'pins', name: 'Row of pins', short: 'pins', why: 'Slim, and no thread to cut: pins through a ring on the case.', price: 'A hole for each pin, to fit in both parts.', sizes: ['pins.n', 'pins.size'], can: (d) => (pinRoom(caseRi(d), 5) < 8 ? 'Eight pins do not fit round this case.' : null) }],
  },
  {
    key: 'nozzles', part: 'closure', label: 'Number of nozzles', ask: 'How many nozzles?', page: 'motor/nozzle', look: 'nozzles', now: (d) => String(nozzlesOf(d)), set: (d, v) => tidy(v === '1' ? without(d, 'nozzles') : { ...without(d, 'submerged', 'tubeL', 'tubeA'), nozzles: Number(v) }),
    options: [nozzles(1, 'The least wall, the least wear, the least to make.', 'The longest exit cone.'), nozzles(2, 'Shorter cones, side by side.', 'Two throats that wear.'), nozzles(3, 'Short cones in a triangle.', 'Three throats that wear.'), nozzles(4, 'Half the length of one cone, and even all round.', 'More wall and more wear: a little less impulse.'), nozzles(6, 'The shortest tail there is.', 'Small throats open quickly.')],
  },
  {
    key: 'seat', part: 'closure', label: 'Place of the nozzle', ask: 'Where does the nozzle sit?', page: 'motor/nozzle', look: 'contour', now: (d) => (d.submerged ? 'inside' : d.tubeL ? 'tube' : 'behind'), set: (d, v) => { const e = without(d, 'submerged', 'tubeL', 'tubeA'); return v === 'inside' ? tidy({ ...e, submerged: 0.2 }) : v === 'tube' ? tidy({ ...e, tubeL: 1, tubeA: 3 }) : e; },
    options: [{ v: 'behind', name: 'Behind the case', short: '', why: 'The plain way, and easy to reach.', price: 'The whole nozzle adds to the length.' },
      { v: 'inside', name: 'Partly inside the case', short: 'inside the case', why: 'A shorter motor of the same impulse.', price: 'A little less thrust, and hot gas on both sides of it.', sizes: ['submerged'], can: oneNozzle },
      { v: 'tube', name: 'Behind a blast tube', short: 'blast tube', why: 'Leaves room round the tail for what has to go there.', price: 'Longer and heavier, and its wall gets very hot.', sizes: ['tubeL', 'tubeA'], can: oneNozzle, only: (d, o) => !!d.tubeL || !!o?.extra.some((e) => e.key === 'tail') }],
  },
  stock('closureMat', 'closure', 'Material', 'Which metal for the closure?', 'motor/closures'),
  stock('sealMat', 'seal', 'Material', 'Which rubber for the O-ring?', 'seals/o-ring-design'),
  stock('insert', 'throat', 'Insert', 'What is the throat made of?', 'motor/nozzle'),
  {
    key: 'contour', part: 'cone', label: 'Shape', ask: 'A straight cone, a contoured one, or one that you draw?', page: 'motor/nozzle', look: 'contour', now: (d) => (d.profile ? 'drawn' : d.contour ? 'bell' : 'cone'), set: (d, v) => (v === 'bell' ? tidy({ ...without(d, 'profile'), contour: 0.8 }) : v === 'drawn' ? drawnOn(d) : without(d, 'contour', 'profile')),
    options: [{ v: 'cone', name: 'Straight cone', short: '', why: 'Quick to turn and easy to check.', price: 'Long, or it wastes push at the sides.' }, { v: 'bell', name: 'Contoured cone', short: 'contoured', why: 'The same push from a cone that is a fifth shorter.', price: 'Costlier to cut, and it wears a little more.', sizes: ['contour'] },
      { v: 'drawn', name: 'Drawn by hand', short: 'drawn', why: 'Opens a drawing board, and starts from the nozzle you have now.', price: 'Dearer to turn and to check, and it takes longer.', sizes: ['profile.len', 'profile.out', 'profile.in', 'profile.deg'] }],
  },
  stock('coneMat', 'cone', 'Material', 'What is the cone made of?', 'motor/nozzle'),
];
// A rod or loose sticks have no port along a charge that a second one, a tapered core or a second thickness could belong to, so nobody is asked for them
for (const c of TABLE) if (['zones', 'rear', 'draft'].includes(c.key)) { const was = c.shown!; c.shown = (d) => !isFree(d.port) && was(d); }
/** The table. The option that a motor has already changes nothing, down to its sizes. */
export const CHOICES: Choice[] = TABLE.map((c) => ({ ...c, set: (d, v) => (c.options.some((o) => o.v === v) && c.now(d) !== v ? c.set(d, v) : d) }));

export const choiceOf = (key: string) => CHOICES.find((c) => c.key === key)!;
/** The option that a motor has now. */
export const optionOf = (c: Choice, d: MotorDesign) => c.options.find((o) => o.v === c.now(d)) ?? c.options[0];
/** What a motor has, in words: the name of its option, or the player's own name for a propellant with other numbers. */
export const nameOf = (c: Choice, d: MotorDesign) => { const o = optionOf(c, d).name; return c.key !== 'propellant' || !(d.burn || d.mix) ? o : (d.mixName ?? `${o}, changed`); };
/** The choices of a part of this motor. */
export const choicesOf = (part: Part, d: MotorDesign) => CHOICES.filter((c) => c.part === part && (!c.shown || c.shown(d)));
/** The choice whose list opens for a key. Some choices belong to certain ports: a bundle of sticks is never cast in, loose or potted. For another port the list of the ports opens in their place, because that is what has to change first. */
export const listOf = (key: string, d: MotorDesign): Choice => { const c = choiceOf(key); return c.shown && !c.shown(d) ? choiceOf('port') : c; };
/** The options to show for a choice, each with the reason if it cannot be had now. `o`: the order that the motor is for; the sandbox has none. */
export const offered = (c: Choice, d: MotorDesign, o?: Order): { option: Option; no: string | null }[] => c.options.filter((q) => !q.only || q.only(d, o)).map((option) => ({ option, no: c.now(d) === option.v ? null : o && !inContracts(c.key) ? 'Contracts take it from their next version, for you and your rival alike.' : (option.can?.(d) ?? null) }));
/** Can this be chosen in a contract? The fronts and the lighter port cannot yet: see FRONTS_IN_ORDERS. */
export const inContracts = (key: string) => FRONTS_IN_ORDERS || !['front', 'lid', 'endring', 'plug'].includes(key);
/** Options without words, as 'choice.option'. */
export const wordless = () => CHOICES.flatMap((c) => c.options.filter((o) => !o.why || !o.price).map((o) => `${c.key}.${o.v}`));

export interface SizeRow { key: string; label: string; unit: string; min: number; max: number; step: number; grid?: number; rare: boolean; shut?: string } // grid: a typed number is kept to this, where the slider goes in larger steps. rare: folded away at first. shut: why it cannot be changed here
const RARE = ['dome', 'domeWall', 'endInsulation', 'aftInsulation', 'segments', 'ends', 'rhoP', 'cStar', 'tFlame', 'gamma', 'fillet', 'rear.fillet', 'tubeA', 'insertT', 'front.corner', 'front.rise', 'front.run'], AFTER: Record<string, string> = { open: 'valleyD', fillet: 'open' };
/** The sizes of a part, in the order of the grid. Read one with readSize, and set it with writeSize. */
export function sizesOf(part: Part, d: MotorDesign, sandbox: boolean): SizeRow[] {
  const all = fieldsOf(d, true).filter((f) => f.part === part); for (const [key, after] of Object.entries(AFTER)) { const i = all.findIndex((f) => f.key === key); if (i < 0) continue; const [f] = all.splice(i, 1); all.splice(all.findIndex((q) => q.key === after) + 1, 0, f); }
  return all.map((f) => { const [min, max] = rangeOf(f, d); return { key: f.key, label: f.label, unit: f.unit, min, max, step: stepOf(f, d), grid: gridOf(f, d), rare: RARE.includes(f.key), ...(f.sandbox && !sandbox ? { shut: f.key === 'caseOd' ? 'The customer fixed it' : 'Stock values in a contract' } : {}) }; });
}
export { getField as readSize, idOf };
/** Sets a size, held to its range and step. A new diameter or length takes the nozzle with it. */
export const writeSize = (d: MotorDesign, key: string, v: number, sandbox = true) => setField(d, key, v, sandbox, true);

/** What a box says when it did not keep the number that was typed, or null when it did. `grid`: the steps in which the size is kept. */
export function typedWords(typed: number, got: number, grid: number, unit: string): string | null {
  const u = unit && ` ${unit}`, is = `${got}`.replace('-', '−'), by = Math.abs(got - typed); if (by < 1e-6) return null;
  return by <= 0.51 * grid ? `Rounded to ${is}${u}: this size goes in steps of ${grid}${u}` : `${got < typed ? 'Not more' : 'Not less'} than ${is}${u} for this motor`;
}
/** What a size is in mm where the pane has it as a ratio: '169 mm'. Null for a size that is in mm already, or that is no length. */
export function lengthOf(d: MotorDesign, key: string): string | null {
  const v = getField(d, key), of = ({ tubeL: d.caseOd, submerged: d.caseOd, 'rear.share': d.grainLength, dome: d.caseOd / 2 } as Record<string, number>)[key]; return of && Number.isFinite(v) ? `${+(v * of).toFixed(v * of < 20 ? 1 : 0)} mm` : null;
}
const said = (v: number, unit: string) => `${String(v).replace('-', '−')}${unit && unit !== '°' ? ` ${unit}` : unit}`;
/** What differs between two motors, in words: for Undo, for Compare, and for a shared link. */
export const wordsOf = (a: MotorDesign, b: MotorDesign): string[] => changesOf(a, b).map((q) => (q.to ? `${q.what}: ${q.bare ?? q.from} to ${q.to}` : q.what));
/** The same as rows. `from` and `to` are empty for a point of a drawn port, whose move is told in `what`. `bare`: `from` without its unit, for a sentence. `size`: a number that was set, and no choice. */
export interface Change { what: string; from: string; to: string; bare?: string; size?: true }
export function changesOf(a: MotorDesign, b: MotorDesign): Change[] {
  const out: Change[] = [], put = (what: string, from: string, to: string) => out.push({ what, from, to }); for (const c of CHOICES) { const own = c.key === 'propellant' && a.mixName !== b.mixName, p = own ? nameOf(c, a) : optionOf(c, a).name, q = own ? nameOf(c, b) : optionOf(c, b).name; if (p !== q) put(c.look === 'stock' && c.label === 'Material' ? `${PART_NAMES[c.part]}, material` : c.label, p, q); }
  const fresh = a.propellant !== b.propellant; for (const part of Object.keys(PART_NAMES) as Part[]) { if (part === 'propellant' && fresh) continue; const mine = new Set(sizesOf(part, a, true).map((r) => r.key)); for (const r of sizesOf(part, b, true)) { if (!mine.has(r.key) || (r.key === 'aftInsulation' && a.aftInsulation === undefined && b.aftInsulation === undefined) /* it goes with the ends */) continue; const x = getField(a, r.key), y = getField(b, r.key); if (x !== y) out.push({ what: part === 'insulation' ? `Insulation, ${r.label[0].toLowerCase()}${r.label.slice(1)}` : r.label, from: said(x, r.unit), to: said(y, r.unit), bare: said(x, ''), size: true }); } }
  if (a.port.kind === 'drawn' && b.port.kind === 'drawn') out.push(...movedWords(a.port, b.port).map((what): Change => ({ what, from: '', to: '', size: true }))); if (a.profile && b.profile) out.push(...bentWords(a, b).map((what): Change => ({ what, from: '', to: '', size: true })));
  const p = a.bolts, q = b.bolts, m = makeOf(a), n = makeOf(b); if (p && q && (b.joint ?? 'flange') === 'flange' && (p.n !== q.n || p.size !== q.size || p.cls !== q.cls)) out.push({ what: 'Bolts', from: `${p.n} × M${p.size}, ${p.cls}`, to: `${q.n} × M${q.size}, ${q.cls}`, size: true });
  const tried = (k: number) => (k ? `${k.toFixed(2)} ×` : 'none'); if (m.route !== n.route) put('Route of the case', ROUTES[m.route].name, ROUTES[n.route].name); if (m.look !== n.look) put('Inspection of the case', LOOKS[m.look].name, LOOKS[n.look].name); if (m.hip !== n.hip) put('Treatment of the printed case', ...([m, n].map((k) => (k.hip ? HIP.name : k.route === 'lpbf' ? HIP.short : 'none')) as [string, string])); if (m.proof !== n.proof) put('Proof test', tried(m.proof), tried(n.proof)); if (m.charge !== n.charge) put('Inspection of the charge', CHARGE_LOOKS[m.charge].name, CHARGE_LOOKS[n.charge].name);
  return out;
}

/** The same motor with another case, as long for its diameter as it was. Heat goes into a wall with the square root of the time, and the time goes with the diameter: so a small motor needs more insulation for its size, and a large one less. */
export function atSize(d: MotorDesign, D: number): MotorDesign {
  const k = D / d.caseOd, e = writeSize(writeSize(d, 'caseOd', D), 'grainLength', d.grainLength * k), t = k ** -0.4; return (['insulation', 'endInsulation', 'aftInsulation', 'hotInsulation'] as const).reduce((q, key) => (d[key] === undefined ? q : setField(q, key, d[key]! * k * t, true)), e);
}
/** A random motor for the sandbox, with any of the choices and of any diameter that it takes: as many between 40 and 80 mm as between 400 and 800. For the tests, and for a page that asks for more than randomDesign gives. */
export function randomMotor(r: () => number): MotorDesign {
  let d = randomDesign(r, true); for (const key of ['port', 'rear', 'grooves', 'draft', 'tips', 'zones', 'joint', 'nozzles', 'seat', 'contour', 'mount']) { const c = choiceOf(key); if ((c.shown && !c.shown(d)) || r() < 0.55) continue; const some = c.options.filter((o) => !o.can?.(d) && !(key === 'contour' && o.v === 'drawn')), o = some[Math.floor(r() * some.length)]; if (o) d = c.set(d, o.v); }
  d = atSize(d, Math.round(DIAMETERS[0] * (DIAMETERS[1] / DIAMETERS[0]) ** r()));
  for (const f of LATER) if (f.has!(d) && f.port !== 'drawn' && f.key !== 'insertT' && f.key !== 'aftInsulation') { const [lo, hi] = rangeOf(f, d); d = setField(d, f.key, lo + (hi - lo) * r(), true); }
  d = d.port.kind === 'drawn' ? randomHand(d, r) : d.port.kind === 'rod' && d.port.rodD > rodRoom(d) ? setField(d, 'rodD', rodRoom(d), true) : d; // the gas has to get past the rod
  // a nozzle drawn by hand comes last, for one motor in four, with numbers made from the motor itself: so all the rest of the motor, and the next one, are those that `r` gave before there was a drawing board
  let s = 1; for (const c of idOf(d)) s = (s * 31 + c.charCodeAt(0)) % 2147483647; const own = () => (s = (s * 16807) % 2147483647) / 2147483647; own(); return own() < 0.25 ? randomWall(d, own) : d;
}
/** For the button in the sandbox: a random motor that can be fired. One in nine of the others bursts at once at 20 °C, and a few make a pressure at which the burn law is a guess. It takes the first good one of ten. */
export function goodMotor(r: () => number): MotorDesign {
  let d = randomMotor(r); for (let i = 1; i < 10; i++) { const f = fire(d, { tempC: 20 }); if (!f.burst && f.peak <= HIGHEST) break; d = randomMotor(r); } return d;
}
const HIGHEST = 15; // MPa, as the note at the pressure chart
