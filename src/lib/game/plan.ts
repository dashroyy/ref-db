// The plan of a batch, before anything is made: what it costs, when it is ready and what may be lost. And the batch as it is
// made, from a seed. The physics is in make.ts and the money in cost.ts.
//
//   plan(d, b, mass, qty)                what the player sees while choosing: cost, dates, risk, warnings. No seed
//   optionsOf(d, b, mass, qty, what)     every option of one choice with its plan, and the change against now
//   manufacture(d, b, mass, seed, qty)   the motors with what is hidden in them, what the shop reports, the real bill and dates
//
// Every number of days is a game value: the site has no lead times. DAYS_NOTE says so for the page.

import { frontHolds, hasLid } from './front.ts';
import { FRONT, HELD, JOINT, LINING, SHAPE, addedStock, billOf, barStock, coneDays, coreOf, sizeOf, stepsIn, type Bill, type Masses } from './cost.ts';
import { burnsOut } from './hotwall.ts';
import { ARC, CHARGE_LOOKS, HIP, LOOKS, PRINT, PROOF, PROOFS, REPAIR, ROUTES, UNSEEN, casePieces, countsFor, criticalFlaw, isAdded, isWound, jointEffOf, longShape, looksFor, makeOf, makeUnit, missedBy, lostIn, lostOver, noShop, proofLeaves, proofLimits, realShare, robustness, routesFor, setMake, thinnest, tooThin, type Basis, type ChargeLook, type Look, type Make, type Risk, type Shop, type Unit, lineOf, linesOf, perLine } from './make.ts';
import { massOf } from './mass.ts';
import { wallStrengths, type MotorDesign } from './motor.ts';
import { chargeReport, freeSteps, lookSay } from './freemake.ts';
import { isLoose } from './free.ts';
import { by, looking, seeing, type Floor } from './floor.ts';

export const DAYS_NOTE = 'Every number of days is a game value, to compare choices. Real lead times depend on the supplier and the year.';

/** Working days until the material of the case, the throat insert, the exit cone and the closure blanks arrive. GAME, balanced over many orders: see CASE in cost.ts. */
export const LEAD: { case: Record<string, number>; insert: Record<string, number>; cone: Record<string, number>; closure: Record<string, number> } = {
  case: { d6ac: 25, maraging: 35, s4130: 22, titanium: 28, aluminium: 20, al2219: 28, cdv: 25, tista: 28, al6061: 30, inconel: 35, carbon: 28, aramid: 30, glass: 20, s300m: 26, hp9430: 32, ph174: 22, al7068: 24, alli: 34, mg: 30, t800: 29, bmi: 34 },
  insert: { graphite: 15, fine: 18, cc: 110, tungsten: 50, cphen: 32, moulded: 10, wcu: 34, moly: 36, pyro: 80 }, cone: { cphen: 40, sphen: 35, gphen: 30, cc: 110, cotton: 34, block: 20, ldphen: 46 }, closure: { al: 15, ti: 40, steel: 10, al7068: 28, al6082: 8, mg: 25, d6ac: 25 },
};
/**
 * GAME, all of it: the days of a case that is printed or deposited. `stock`: until the powder or the wire is there, which lies ready where forged stock is ordered. `day`: the hours that the machine works in a day: both run day and night, and `lathe`: those of the lathe, as for a case from bar.
 * `heat`: stress relief and ageing in a furnace, for the batch; `hip`: what hot isostatic pressing at an outside house adds. `finish`: a printed case is cut from its plate and its ends are turned, for the set-up and
 * for each case of 200 mm. `papers`: what a young process adds to the papers. `girth`: the weld between two pieces of a case that is longer than the bed or the cell, for each case.
 */
export const ADDED_DAYS = { lathe: 8, lpbf: { stock: 6, day: 20, heat: 4, hip: 8, finish: [1, 0.2] as [number, number], papers: 3, girth: 0.5 }, waam: { stock: 6, day: 20, heat: 4, hip: 0, finish: [0, 0] as [number, number], papers: 2, girth: 0.5 } };
export interface Step { key: string; name: string; days: number; after: string[] }
export interface Slot extends Step { start: number; end: number; slack: number; critical: boolean }
/** The longest path: forward for the dates, then backward for the slack. Every step has to stand after the steps that it needs. */
export function schedule(steps: Step[]): { slots: Slot[]; days: number } {
  const end = new Map<string, number>(), slots: Slot[] = steps.map((s) => { const start = Math.max(0, ...s.after.map((k) => end.get(k) ?? 0)); end.set(s.key, start + s.days); return { ...s, start, end: start + s.days, slack: 0, critical: false }; }), days = Math.max(0, ...slots.map((s) => s.end)), late = new Map(slots.map((s) => [s.key, days]));
  for (const s of [...slots].reverse()) { const e = late.get(s.key)!; s.slack = Math.max(0, e - s.end); s.critical = s.slack < 1e-6; for (const k of s.after) late.set(k, Math.min(late.get(k) ?? days, e - s.days)); } return { slots, days };
}
/** The steps of a batch. `shop` is what had to be done again, and may be an expected (broken) number. `floor`: the machines that make it, or none for the standard shop. */
export function stepsOf(d: MotorDesign, qty: number, shop: Shop = noShop(), floor?: Floor): Step[] {
  // the ten lines of the works run side by side (LINES of make.ts): the batch is ready when one line is, with its share of the motors and of what is done again
  const L = linesOf(qty), per = perLine(qty), mine = times(shop, 1 / L), steps = isLoose(d) ? freeSteps(d, per * sizeOf(d), inOnePiece(d, per, mine, floor)) : inOnePiece(d, per, mine, floor); if (!floor) return steps;
  const m = makeOf(d), load = per * sizeOf(d), took = (q: { days: [number, number] }) => q.days[0] + q.days[1] * load, factor = (s: Step): number => { switch (s.key) {
    case 'tool': return by(floor, 'd.tools') * by(floor, `d.tool.${m.route}`); case 'case': return by(floor, `d.case.${m.route}`); case 'stock': case 'blank': case 'core': case 'line': case 'cast': case 'fit': case 'proof': return by(floor, `d.${s.key}`);
    case 'look': return looking(floor, 'd.look', m.look, 1, (l) => took(LOOKS[l])); case 'chargeLook': return seeing(floor, 'd.look', m.charge, 1, (l) => took(CHARGE_LOOKS[l])); default: return 1; } };
  return steps.map((s) => ({ ...s, days: s.days * factor(s) }));
}
function inOnePiece(d: MotorDesign, qty: number, shop: Shop, floor?: Floor): Step[] { // qty: the motors of one line
  const m = makeOf(d), q = ROUTES[m.route], n = Math.max(1, qty), size = sizeOf(d), run = ([a, b]: [number, number]) => a + b * n * size, lead = (t: Record<string, number>, key: string | undefined, first: string) => t[key ?? first] ?? t[first];
  const am = isAdded(m.route) ? { ...ADDED_DAYS[m.route], ...addedStock(d, massOf(d, 0).parts.case), last: m.route === 'lpbf' ? 'finish' : 'heat' } : null; // the hours of the machine set the days, and the furnace and the lathe follow
  // the machine is on one case while the lathe is on the one before it: so the slower of the two sets the pace, and the other works once more at the end. The pieces of a long case are made side by side
  const cell = am ? (am.hours * am.share) / am.day + (am.pieces - 1) * am.girth : 0, turned = am ? am.lathe / ADDED_DAYS.lathe : 0, pace = am ? Math.max(cell, turned) : m.route === 'bar' ? q.days[2] * size + barStock(d).hours / 8 : q.days[2] * size * tooThin(d, m.route), rest = am ? Math.min(cell, turned) : 0, each = pace + rest, again = shop.repairs * REPAIR.days * by(floor, 'd.repair') + shop.scrapped * (each + 1) + (shop.burst + shop.stretched) * (each + 3), made = m.proof ? 'proof' : m.look !== 'none' ? 'look' : am ? am.last : 'case', bored = (kind?: string) => (kind === 'thread' || kind === 'pins' ? JOINT.days[0] + JOINT.days[1] * n * (d.caseOd / 200) ** 2 : 0), cut = bored(d.joint) + bored(d.front?.kind), open = hasLid(d), core = coreOf(d), steps = stepsIn(d), held = d.mount && HELD[d.mount.kind], lining = LINING[d.insul ?? 'epdm'] ?? LINING.epdm; // after a burst on the rig someone has to find out why; `cut`: the thread in the case, or the holes for the pins
  return [
    { key: 'draw', name: 'Drawings and orders', days: 5, after: [] }, { key: 'stock', name: am ? (m.route === 'lpbf' ? 'Powder for the cases' : 'Wire for the cases') : 'Case material', days: am ? am.stock : lead(LEAD.case, d.caseMat, 'd6ac'), after: ['draw'] }, { key: 'tool', name: am ? (m.route === 'lpbf' ? 'Build file and a trial build' : 'Program and fixture') : 'Case tooling', days: q.days[0], after: ['draw'] },
    { key: 'case', name: `Cases: ${q.name.toLowerCase()}`, days: q.days[1] + pace * n ** (1 + Math.log2(q.lr)) + rest + again + cut, after: ['stock', 'tool'] },
    ...(am ? [{ key: 'heat', name: m.hip ? 'Heat treatment and HIP' : 'Heat treatment', days: am.heat + (m.hip ? am.hip : 0), after: ['case'] }, ...(m.route === 'lpbf' ? [{ key: 'finish', name: 'Cut from the plate, turn the ends', days: run(am.finish), after: ['heat'] }] : [])] : []),
    ...(m.look === 'none' ? [] : [{ key: 'look', name: 'Inspection of the cases', days: run(LOOKS[m.look].days), after: [am ? am.last : 'case'] }]), ...(m.proof ? [{ key: 'proof', name: 'Proof tests', days: run(PROOF.days), after: [m.look === 'none' ? (am ? am.last : 'case') : 'look'] }] : []),
    { key: 'rubber', name: 'Insulation material', days: 12, after: ['draw'] }, ...(core.days ? [{ key: 'core', name: d.rear ? (core.apart && !open ? 'Cores, the front one in pieces' : 'Cores for the ports') : 'Core for the port', days: core.days, after: ['draw'] }] : []), { key: 'line', name: 'Insulate the cases', days: (lining[0] + lining[1] * n * size) * (open ? FRONT.lining : 1) + SHAPE.stepDays * steps, after: [made, 'rubber'] },
    ...(held?.lead ? [{ key: 'sleeve', name: 'Sleeves for the charges', days: held.lead, after: ['draw'] }] : []), { key: 'cast', name: 'Cast the charges', days: 12 + (0.5 + (d.grooves?.n ? SHAPE.grooveDays : 0) - ((d.draft ?? 0) >= SHAPE.draftFrom ? SHAPE.draftDays : 0)) * n * size * Math.sqrt(d.segments ?? 1) + 10 * Math.min(1, shop.recast) + 0.5 * shop.recast, after: held ? ['draw', 'core', 'sleeve'] : ['line', 'core'] }, ...(m.charge === 'none' ? [] : [{ key: 'chargeLook', name: 'Inspection of the charges', days: run(CHARGE_LOOKS[m.charge].days), after: ['cast'] }]), ...(held ? [{ key: 'load', name: d.mount!.kind === 'loose' ? 'Load the charges' : 'Pot the charges', days: run(held.days), after: ['line', m.charge === 'none' ? 'cast' : 'chargeLook'] }] : []),
    { key: 'throat', name: 'Throat insert', days: lead(LEAD.insert, d.insert, 'graphite'), after: ['draw'] }, { key: 'cone', name: 'Exit cone', days: lead(LEAD.cone, d.coneMat, 'cphen') + coneDays(d), after: ['draw'] }, { key: 'nozzle', name: 'Nozzles', days: 4 + 0.4 * n * size * Math.sqrt(d.nozzles ?? 1), after: ['throat', 'cone'] },
    { key: 'blank', name: 'Closure material', days: lead(LEAD.closure, d.closureMat, 'al'), after: ['draw'] }, { key: 'closure', name: open ? 'Closures and lids' : 'Closures', days: 3 + 0.3 * n * size + (open ? FRONT.days : 0), after: ['blank'] }, { key: 'fit', name: 'Assemble', days: 2 + 0.5 * n * size, after: [held ? 'load' : m.charge === 'none' ? 'cast' : 'chargeLook', 'nozzle', 'closure'] }, { key: 'papers', name: 'Papers and delivery', days: am ? 4 + am.papers : 4, after: ['fit'] },
  ];
}

/**
 * `cost`: £ for each motor with all that is expected to be done again. `lost`: motors of the batch that are expected to be lost, and `any`: the chance of at least one. Both count that a batch comes from one lot of propellant and that its first motor is fired in the cold or the hot third of the range (Lots).
 * `missed`: the depth of flaw that the inspection finds 9 times out of 10, mm; `critical`: of the smallest that bursts the case; `leaves`: of the largest that passes the proof test.
 * `long`: as `critical`, for the longest flaw that the route leaves and not for one of the usual shape. All of them are the whole wall if there is none inside it.
 */
export interface Plan { make: Make; qty: number; cost: number; bill: Bill; days: number; slots: Slot[]; risk: Risk; lost: number; any: number; missed: number | null; critical: number | null; long: number | null; leaves: number | null; warnings: string[] }
/** `n`: motors on paper, for a quick estimate: then nothing is worked out by lots. */
export interface PlanOptions { n?: number; impulse?: number }
const times = (s: Shop, k: number): Shop => ({ repairs: s.repairs * k, scrapped: s.scrapped * k, burst: s.burst * k, stretched: s.stretched * k, recast: s.recast * k });
export function plan(d: MotorDesign, b: Basis, mass: Masses, qty: number, o: PlanOptions = {}): Plan {
  const make = makeOf(d), risk = robustness(d, b, { ...o, lots: o.n === undefined }), shop = times(risk.shop, qty), bill = billOf(d, mass, b.charge, qty, shop, b.floor), { slots, days } = schedule(stepsOf(d, qty, shop, b.floor)), all = risk.lost + risk.short + risk.undelivered, lot = Math.max(1, Math.round(perLine(qty))), batch = risk.lots ? { lost: lostIn(risk.lots.all, qty), any: lostOver(risk.lots.all, lot, 0, 1) } : { lost: all * qty, any: 1 - (1 - Math.min(1, all)) ** lot }; // any: the chance to lose a motor in one lot, the motors of one line. For the whole batch of version 8 that chance is near 1 for every design, and says nothing // a quick estimate with fewer motors takes every motor for itself
  return { make, qty, cost: bill.one, bill, days, slots, risk, ...batch, missed: missedBy(d, undefined, b.floor), critical: criticalFlaw(d, b), long: criticalFlaw(d, b, longShape(make)), leaves: proofLeaves(d, b), warnings: warningsOf(d, b) };
}
/** What an engineer would say about this choice, in plain words. Nothing here depends on luck. */
export function warningsOf(d: MotorDesign, b: Basis): string[] {
  const m = makeOf(d), out: string[] = [], lim = proofLimits(d, b), thin = thinnest(d, m.route), miss = missedBy(d, undefined, b.floor), crit = criticalFlaw(d, b), f2 = (v: number) => v.toFixed(2);
  const shape = crit !== null && crit >= d.wall ? longShape(m) : undefined, bad = shape ? criticalFlaw(d, b, shape) : crit, one = shape ? 'A long one,' : 'One of', deep = `${bad === null ? '' : f2(bad)} mm${shape ? ' deep,' : ''} would burst the case.`; // where no flaw of the usual shape bursts the wall, a long one still can
  if (m.proof && lim.bursts <= m.proof) out.push(`The proof test at ${f2(m.proof)} would burst a sound case: it holds ${f2(lim.bursts)} × the hottest peak.`);
  else if (m.proof && lim.yields <= m.proof) out.push(`The proof test at ${f2(m.proof)} would stretch every case for good: this one yields at ${f2(lim.yields)} × the hottest peak.`);
  else if (m.proof && lim.yields <= m.proof * 1.08) out.push(`The proof test at ${f2(m.proof)} is close to the yield of the case, at ${f2(lim.yields)}. Some cases will stretch and be scrapped.`);
  if (d.front && m.proof && frontHolds(d) <= m.proof * b.hotPeak) out.push(`The proof test at ${f2(m.proof)} would blow the front end off: it holds ${f2(frontHolds(d) / b.hotPeak)} × the hottest peak.`);
  if (d.wall < thin) out.push(`A wall of ${f2(d.wall)} mm is thin for this route: below ${f2(thin)} mm it scatters more and takes ${tooThin(d, m.route).toFixed(1)} times the ${m.route === 'waam' ? 'turning' : 'work'}.`);
  if (m.route === 'weld' && jointEffOf(d.caseMat ?? 'd6ac', { ...m, look: 'rt' }) > d.jointEff) out.push(`Without X-ray or ultrasonic a seam counts for ${f2(d.jointEff)} of the metal instead of ${f2(jointEffOf(d.caseMat ?? 'd6ac', { ...m, look: 'rt' }))}, so the burst factor on paper is lower.`);
  if (m.route === 'wound' && m.look === 'none') out.push(`Nobody looks inside this wound case. A knock may hide in it, so its strength counts for ${f2(UNSEEN)} (game value), and the burst factor on paper is lower.`);
  if (m.route === 'waam' && jointEffOf(d.caseMat ?? 'd6ac', { ...m, look: 'rt' }) > d.jointEff) out.push(`A deposited wall is weld metal all through. Without X-ray or ultrasonic it counts for ${f2(d.jointEff)} of the metal instead of ${f2(jointEffOf(d.caseMat ?? 'd6ac', { ...m, look: 'rt' }))} (game values), so the burst factor on paper is lower.`);
  if (m.route === 'lpbf' && countsFor(m) < PRINT.counts.both) out.push(`A printed wall counts for ${f2(countsFor(m))} of the metal ${m.look === 'none' && !m.hip ? 'while nothing more is done to it' : m.hip ? 'while nobody scans it' : 'without hot isostatic pressing'}. With a CT scan and the pressing it counts for ${f2(PRINT.counts.both)} (game values).`);
  if (m.route === 'lpbf' && d.grainLength > PRINT.tall) out.push(`This case is longer than the powder bed takes in one piece, ${PRINT.tall} mm. It is printed in ${casePieces(d, m.route)} pieces, with a weld round the case between them (game value).`);
  if (m.route === 'waam' && d.grainLength > ARC.tall) out.push(`One robot builds up to ${ARC.tall / 1000} m of a case. This one is longer, so ${casePieces(d, m.route)} pieces are built side by side and then welded together (game value).`);
  if (crit !== null && crit < 0.05) out.push('This case is too weak for its hottest peak even without a flaw. The wall has to come first.');
  else if (bad !== null && bad < d.wall && miss !== null && miss >= bad && (proofLeaves(d, b, shape) ?? Infinity) > bad) out.push(m.look === 'none' ? `Nobody looks for flaws. ${one} ${deep}` : m.look === 'pt' ? `Penetrant shows only what reaches a surface. ${shape ? 'A long hidden flaw,' : 'A hidden flaw of'} ${deep}`
    : `${miss >= d.wall ? 'In a wall this thin the inspection can miss a flaw of any depth.' : `This inspection finds 9 in 10 flaws of ${f2(miss)} mm, and fewer of the smaller ones.`} ${one} ${deep}`);
  const last = b.walls.length - 1, hot = b.walls[last].sound; if (burnsOut(d, hot, b.hot, wallStrengths(d, { wall: 1, strength: realShare(d.caseMat ?? 'd6ac', m.route) / d.jointEff }), b.peak[last])) out.push('Even a sound motor burns through on the hottest day: the insulation is too thin.');
  const hottest = Math.max(...b.bare), limit = b.limit; if (hottest > limit && m.charge !== 'both' && d.port.kind !== 'sticks') out.push(`Behind a crack through the charge or a bad bond the case would reach ${hottest.toFixed(0)} °C. Its limit is ${limit} °C. ${m.charge === 'none' ? 'The charge itself is not inspected.' : m.charge === 'bore' ? 'A borescope does not show the bonds.' : 'X-ray misses fine cracks.'}`);
  return out;
}

export type Choice = keyof Make; type Value = Make[Choice];
export interface Option { value: Value; name: string; about: string; page: string; chosen: boolean; design: MotorDesign; plan: Plan; cost: number; days: number; lost: number } // the last three: the change against the present choice
/** Every option of one choice, with its plan. The wall stays as it is. */
export function optionsOf(d: MotorDesign, b: Basis, mass: Masses, qty: number, what: Choice, o: PlanOptions = {}): Option[] {
  const now = makeOf(d), base = plan(d, b, mass, qty, o), words = (v: Value): { name: string; about: string; page: string } => (what === 'route' ? ROUTES[v as Make['route']] : what === 'look' ? LOOKS[v as Look] : what === 'hip' ? { name: v ? HIP.name : 'None', about: v ? HIP.about : HIP.none, page: HIP.page } : what === 'charge' ? { ...CHARGE_LOOKS[v as ChargeLook], about: lookSay(d, v as ChargeLook) ?? CHARGE_LOOKS[v as ChargeLook].about } : PROOFS.find((p) => p.factor === v) ?? { name: `${(v as number).toFixed(2)} × the hottest peak`, about: PROOFS[1].about, page: PROOFS[1].page });
  const all: Value[] = what === 'route' ? routesFor(d.caseMat ?? 'd6ac') : what === 'look' ? looksFor(now.route) : what === 'hip' ? [undefined, true] : what === 'charge' ? (Object.keys(CHARGE_LOOKS) as ChargeLook[]) : [...new Set([...PROOFS.map((p) => p.factor), now.proof])].sort((x, y) => x - y);
  return all.map((value) => { const chosen = value === now[what], design = chosen ? d : setMake(d, { [what]: value }), p = chosen ? base : plan(design, b, mass, qty, o), { name, about, page } = words(value); return { value, name, about, page, chosen, design, plan: p, cost: p.cost - base.cost, days: p.days - base.days, lost: p.lost - base.lost }; });
}

/** `reports`: what the shop says about the batch. It holds nothing that nobody looked for. `extra`: £ and days on top of a batch in which nothing was done again. */
export interface Batch { units: Unit[]; delivered: number; shop: Shop; bill: Bill; slots: Slot[]; days: number; extra: { cost: number; days: number }; reports: string[] }
export function manufacture(d: MotorDesign, b: Basis, mass: Masses, seed: number, qty: number): Batch {
  const units = Array.from({ length: qty }, (_, i) => makeUnit(d, b, seed, i, undefined, lineOf(i, qty))), shop = noShop(); /* each line casts from a lot of its own */ for (const u of units) for (const k of Object.keys(shop) as (keyof Shop)[]) shop[k] += u.shop[k];
  const bill = billOf(d, mass, b.charge, qty, shop, b.floor), { slots, days } = schedule(stepsOf(d, qty, shop, b.floor)); return { units, delivered: units.filter((u) => u.delivered).length, shop, bill, slots, days, extra: { cost: bill.rework, days: days - schedule(stepsOf(d, qty, undefined, b.floor)).days }, reports: reportsOf(d, b, units, shop) };
}
function reportsOf(d: MotorDesign, b: Basis, units: Unit[], shop: Shop): string[] {
  const m = makeOf(d), n = units.length, s = (k: number, one: string, more = `${one}s`) => `${k} ${k === 1 ? one : more}`, seam = m.route === 'weld' ? 'seam' : 'case', out: string[] = [], how: Record<Look, string> = { none: '', pt: 'checked with penetrant', rt: 'X-rayed', ut: 'checked by ultrasonic', both: 'X-rayed and checked by ultrasonic', ct: 'CT scanned' };
  const mended = units.filter((u) => u.shop.repairs).length, checked = n + shop.scrapped + shop.burst + shop.stretched;
  out.push(m.look === 'none' ? `The ${seam}s were not inspected.` : `${s(checked, seam)} ${how[m.look]}: ${shop.repairs ? `${s(shop.repairs, 'flaw')} found and repaired, in ${s(mended, 'motor')}` : shop.scrapped ? `${s(shop.scrapped, 'case')} with ${isWound(d) ? 'damage' : 'flaws'} scrapped and made again` : 'nothing found'}.`);
  if (m.proof) out.push(`Proof test at ${(m.proof * b.hotPeak).toFixed(1)} MPa: ${shop.burst || shop.stretched ? [shop.burst ? `${s(shop.burst, 'case')} burst` : '', shop.stretched ? `${s(shop.stretched, 'case')} stretched for good` : ''].filter(Boolean).join(' and ') + '. New ones were made and tested' : 'all cases held'}.`); else out.push('No proof test. The first full pressure is the firing.');
  if (isLoose(d) && m.charge !== 'none') out.push(chargeReport(d, n, shop.recast, m.charge === 'bore' ? 'checked by borescope' : m.charge === 'xray' ? 'X-rayed' : 'checked by borescope and X-rayed')); else
  out.push(m.charge === 'none' ? 'The charges were not inspected.' : `${s(n + shop.recast, 'charge')} ${m.charge === 'bore' ? 'checked by borescope' : m.charge === 'xray' ? 'X-rayed' : 'checked by borescope and X-rayed'}: ${shop.recast ? `${s(shop.recast, 'charge')} rejected and cast again` : 'nothing found'}.`);
  const missing = units.filter((u) => !u.delivered).length; if (missing) out.push(`${s(missing, 'motor')} could not be delivered: none of the cases made for ${missing === 1 ? 'it' : 'them'} passed.`); return out;
}
