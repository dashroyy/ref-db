// The data sheet of a motor as plain data: every number and sentence of its two printed pages. src/game/datasheet.ts puts them on paper. No DOM.
// The values are those of the Results page and of the lines of an order, which come from the model itself. A test stand reads them with its own small differences, and the test report says why.
// A contract keeps two secrets, and its sheet keeps them too: the margins until the design has been checked, and the firings at the two ends of the temperature range until
// the design has been checked and the first firing has locked the call of the player. The sheet then says what is missing, and why.
import type { BurnBack } from '../grain.ts';
import { reqIdOf } from './contractwords.ts';
import { degrees, linesOf, maxExpected, type Line, type Order, type Review, type Shot } from './contract.ts';
import { lotReport, type Fit } from './lot.ts';
import { CHARGE_LOOKS, HIP, LOOKS, ROUTES, makeOf } from './make.ts';
import { massOf, type Mass } from './mass.ts';
import { frontOf, holeOf, sizedPort } from './front.ts';
import { T_REF, closureOf, coneOf, domeWallOf, endInsulOf, fire, insertOf, insulOf, metalOf, nozzlesOf, pinsOf, portToThroat, propOf, sealOf, type Firing, type MotorDesign } from './motor.ts';
import { mountName, mountShort, mountStuff } from './mountwords.ts';
import { oringOf, overall, type PartKey } from './outline.ts';
import { ITEMS } from './drawing.ts';
import { isLoose } from './free.ts';
import { RIG, mainWeb, onTheStand } from './record.ts';
import { G0, action } from './results.ts';
import { sizeOf } from './size.ts';
import { amount } from './span.ts';

/** One value of a table. `v` is the text of the number, and `unit` stands in a column of its own. */
export interface Fact { label: string; v: string; unit: string }
/** One firing for the sheet. `act`: means over the action time. `burn`: up to the knee of the trace on the stand, s, or NaN. `vac`: the specific impulse with no air outside, s. */
export interface Run { tempC: number; f: Firing; act: ReturnType<typeof action>; burn: number; isp: number; vac: number }
export interface Item { key: PartKey; no: number; name: string; stuff: string; how: string; kg: number; share: number }
/** A line of the order. `pass`: null as long as nobody has checked it. */
export interface Tested extends Pick<Line, 'key' | 'label' | 'limit' | 'when'> { /** The number of its requirement in the contract. */ id?: string; value: string; pass: boolean | null }
export interface Batch { said: string; shown: string; from: number; to: number; at: number; rows: { label: string; unit: string; at: string; perK: string; scatter: string }[] }
export interface Sheet {
  about: string; sizes: Fact[]; mass: Mass; runs: Run[]; table: { label: string; unit: string; v: string[] }[]; items: Item[]; /** The shape of the burn and the propellant. */ charge: Fact[]; made: Fact[];
  lines: Tested[]; status: string; strength: Fact[]; batch: Batch | null; /** What has to be said beside the firings, and beside the lines of the order. */ said: string[]; notes: string[]; left: string[];
}
/** What the sheet is made from. `review`: the lines of the order with their values, or null if the design has not been checked. `called`: has the first firing locked the call, so that the coldest and the hottest firing may be shown once the design is checked? `shots`: the batch, if this design was fired as one. */
export interface Asked { d: MotorDesign; bb: BurnBack; order: Order; sandbox: boolean; review: Review | null; called: boolean; shots?: Shot[] | null }

const fix = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k).replace(/^-/, '−') : '–'), mm = (v: number) => String(+v.toFixed(1)), some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, low = (s: string) => (/^[A-Z][a-z]/.test(s) ? `${s[0].toLowerCase()}${s.slice(1)}` : s), COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

/** The shape of the charge in a few words: "Star, 6 points". `long`: with what changes along the way. */
export function chargeWords(d: MotorDesign, long = true): string {
  if (d.port.kind === 'rod') return 'Rod in a tube'; if (d.port.kind === 'sticks') return some(d.port.sticks, 'tubular stick');
  const of = (p: MotorDesign['port']) => (p.kind === 'star' ? `Star, ${p.points} ${p.open ? 'wide ' : ''}points` : p.kind === 'slots' ? `${p.slots} slots` : p.kind === 'drawn' ? `Drawn port, ${p.arms} arms` : p.kind === 'end' ? 'End burner' : 'Round bore'), n = d.segments ?? 1;
  return [of(d.port), ...(long && d.rear ? [`${d.rear.port.kind === 'circular' ? 'wide bore' : low(of(d.rear.port))} at the nozzle end`] : []), ...(long && d.grooves?.n ? [some(d.grooves.n, 'groove')] : []), ...(n > 1 ? [`${n} segments`] : []), ...(long && d.mount ? [mountShort(d)] : [])].join(', ');
}
/** The whole motor in one sentence. */
export function aboutOf(d: MotorDesign): string {
  const m = metalOf(d), p = d.port, n = nozzlesOf(d), charge = p.kind === 'star' ? `${p.points}-point star charge` : p.kind === 'slots' ? `charge with ${p.slots} slots` : p.kind === 'drawn' ? `charge with a drawn port of ${p.arms} arms` : p.kind === 'end' ? 'charge that burns from its end' : p.kind === 'rod' ? 'rod-and-tube charge' : p.kind === 'sticks' ? `charge of ${some(p.sticks, 'tubular stick')}` : 'charge with a round bore', make = ROUTES[makeOf(d).route].name.toLowerCase(), name = m.name.replace(/, no weld| \(T700\)/g, '');
  const more = [...(d.rear ? [`${d.rear.port.kind === 'circular' ? 'wide bore' : low(chargeWords({ ...d, port: d.rear.port, segments: 1 }, false))} at the nozzle end`] : []), ...(d.grooves?.n ? [some(d.grooves.n, 'groove')] : []), ...((d.segments ?? 1) > 1 ? [`${d.segments} segments`] : []), ...(d.mount ? [mountShort(d)] : [])];
  const shape = d.profile ? 'drawn nozzle' : d.contour ? 'contoured nozzle' : 'nozzle', where = d.submerged ? ' that reaches into the case' : d.tubeL ? ' behind a blast tube' : '';
  return `Solid rocket motor of ${mm(d.caseOd)} mm. A${/^(8|11)-/.test(charge) ? 'n' : ''} ${charge}${more.length ? ` (${more.join(', ')})` : ''} in a ${m.look === 'wound' ? `case of ${low(name)}` : makeOf(d).route === 'bar' ? `case of ${low(name).replace(/^inconel/, 'Inconel')}, machined from bar` : `${make} case of ${low(name).replace(/^inconel/, 'Inconel')}`}, with a ${d.joint === 'thread' ? 'threaded' : d.joint === 'pins' ? 'pinned' : 'bolted'} closure and ${n > 1 ? `${COUNT[n] ?? n} ${shape}s` : `one ${shape}`}${where}.`;
}

/** The main sizes, masses and shares. */
function sizesOf(d: MotorDesign, m: Mass): Fact[] {
  const all = overall(d), n = nozzlesOf(d), q = 1 / Math.sqrt(n), each = n > 1 ? ', each' : '', f = (label: string, v: string, unit = 'mm'): Fact => ({ label, v, unit });
  return [f('Case diameter, outside', mm(d.caseOd)), ...(all.dia > d.caseOd + 0.8 ? [f('Largest diameter', mm(all.dia))] : []), f('Overall length', fix(all.length, 0)), f('Charge length', mm(d.grainLength)), f('Wall of the case', String(+d.wall.toFixed(2))), ...(n > 1 ? [f('Nozzles', String(n), '')] : []), f(`Throat diameter${each}`, mm(d.throatD * q)), f(`Exit diameter${each}`, mm(d.exitD * q)), f('Exit area ÷ throat area', fix((d.exitD / d.throatD) ** 2), ''),
    f('Mass, loaded', kg(m.total), 'kg'), f('Mass of propellant', kg(m.parts.charge), 'kg'), f('Mass without propellant', kg(m.dry), 'kg'), f('Propellant ÷ loaded mass', fix(100 * m.parts.charge / m.total), '%')];
}
export const kg = (v: number) => (v > 0 && v < 0.0005 ? '< 0.001' : v >= 999.95 ? amount(v) : fix(v, v < 1 ? 3 : v < 100 ? 2 : 1));

/** The parts with their numbers on the drawing. */
function itemsOf(d: MotorDesign, m: Mass): Item[] {
  const k = sizeOf(d), n = nozzlesOf(d), clean = (s: string) => s.replace(/, no weld| \(T700\)/g, '').replace('Training propellant', 'Propellant'), dome = domeWallOf(d) * d.wall, cone = coneOf(d), pins = d.joint === 'pins' ? pinsOf(d) : null, front = frontOf(d), share = (part: PartKey) => (m.parts[part] ?? 0) / m.total;
  const item = (key: PartKey, name: string, stuff: string, how: string): Item => ({ key, no: ITEMS[key], name, stuff, how, kg: m.parts[key] ?? 0, share: share(key) });
  return [
    item('case', 'Case', clean(metalOf(d).name), `${ROUTES[makeOf(d).route].name}, wall ${+d.wall.toFixed(2)} mm${!d.front && dome > d.wall + 0.005 ? `, dome ${+dome.toFixed(2)} mm` : ''}`),
    item('insulation', 'Insulation', insulOf(d).name, `${mm(d.insulation)} mm${d.hotInsulation && d.port.kind !== 'end' ? `, ${mm(d.hotInsulation)} mm where the flame is early` : ''}, ${mm(endInsulOf(d))} mm at the ${d.aftInsulation === undefined ? 'ends' : `front end, ${mm(d.aftInsulation)} mm at the nozzle end`}`),
    item('charge', 'Charge', clean(propOf(d).name), chargeWords(d)),
    ...(d.mount ? [item('grid', mountName(d), mountStuff(d), d.mount.kind === 'loose' ? `Sleeve of ${mm(d.mount.sleeve)} mm, with a gap of ${mm(d.mount.gap)} mm round it` : `${mm(d.mount.fill)} mm between the charge and the insulation`)] : []),
    ...(isLoose(d) ? [item('grid', 'Support grid', 'Steel', 'Behind the charge, with a ring in front of it')] : []),
    item('plug', 'Front plug', clean(closureOf(d).name), sizedPort(d) ? `Screwed in, for a hole of ${mm(holeOf(d))} mm, with its O-ring` : 'With 8 bolts'),
    ...(front && front.kind !== 'flat' ? [item('lid', 'Front lid', clean(closureOf(d).name), `${front.flat ? 'Flat' : 'Dished'}, ${mm(front.t)} mm thick${front.kind === 'thread' ? `, with a thread of ${mm(front.le)} mm` : ''}`), ...(front.kind === 'thread' ? [] : [item('lock', { ring: 'Spring ring', bolts: 'Bolts of the lid', pins: 'Pins of the lid' }[front.kind], 'Steel', front.kind === 'ring' ? `${mm(front.h)} mm high, ${mm(front.g)} mm deep in its groove` : front.kind === 'pins' ? `${front.n} pins of ${mm(front.size)} mm` : `${front.n} × M${front.size}, class 10.9`)])] : []),
    item('closure', 'Aft closure', clean(closureOf(d).name), d.joint === 'thread' ? 'Threaded ring' : d.joint === 'pins' ? 'Held by a row of pins' : 'Bolted flange'),
    item('throat', n > 1 ? 'Throat inserts' : 'Throat insert', clean(insertOf(d).name), `${d.insert === 'tungsten' ? 'Sleeve in graphite, seated' : 'Seated'} in ${cone.name.toLowerCase()}`),
    item('cone', n > 1 ? 'Exit cones' : 'Exit cone', cone.name, d.profile ? `Drawn, ${d.profile.pts.length} points and the lip, ${fix(100 * d.profile.len, 0)}% of a 15° cone` : d.contour ? `Contoured, ${fix(100 * d.contour, 0)}% of a 15° cone` : `Straight, half-angle ${mm(d.coneDeg)}°`),
    item('seal', 'O-ring', sealOf(d).name, `Section ${mm(2 * oringOf(d).section * k)} mm`),
    ...(pins ? [item('bolts', 'Closure pins', 'Steel', `${pins.n} pins of ${mm(pins.size)} mm`)] : d.joint === 'thread' ? [] : [item('bolts', 'Closure bolts', `Steel, class ${d.bolts?.cls ?? '10.9'}`, `${d.bolts?.n ?? 24} × M${d.bolts?.size ?? 8}`)]),
  ];
}
/** The burn and the propellant. Two of them are lines of an order, so in a contract they wait for the check (`open`). */
function burnOf(d: MotorDesign, bb: BurnBack, f: Firing, open: boolean): Fact[] {
  const p = propOf(d), J = portToThroat(d, bb), row = (label: string, v: string, unit = ''): Fact => ({ label, v, unit });
  return [row('Web', fix(mainWeb(bb)), 'mm'), ...(open ? [row('Burning area, max ÷ min', fix(f.areaRatio, 2)), row('Port ÷ throat area', J === Infinity ? 'no port' : fix(J, 2))] : []), row('Density of the propellant', fix(p.rhoP, 0), 'kg/m³'), row('Burn rate at 7 MPa and +20 °C', fix(p.a * 7 ** p.n), 'mm/s'), row('Pressure exponent', fix(p.n, 2)), row('Burn rate, change for each K', `+${fix(100 * p.sigmaP, 2)}`, '%'), row('Characteristic velocity c*', fix(p.cStar, 0), 'm/s'), row('Flame temperature', fix(p.tFlame, 0), 'K')];
}
/** How the case is made and what is looked at. The prices and the flaw rates behind it are not for a data sheet. */
function madeOf(d: MotorDesign): Fact[] {
  const m = makeOf(d); return [{ label: 'Case made by', v: ROUTES[m.route].name, unit: '' }, ...(m.route === 'lpbf' ? [{ label: 'After printing', v: m.hip ? HIP.name : HIP.short, unit: '' }] : []), { label: 'Case inspected by', v: m.look === 'none' ? 'Not inspected' : LOOKS[m.look].name, unit: '' }, { label: 'Proof test of each case', v: m.proof ? `${m.proof.toFixed(2)} × the hottest peak` : 'None', unit: '' }, { label: 'Charge inspected by', v: m.charge === 'none' ? 'Not inspected' : CHARGE_LOOKS[m.charge].name, unit: '' }];
}

const ROWS: [label: string, unit: string, of: (q: Run) => number, k: number][] = [['Peak pressure', 'MPa', (q) => q.f.peak, 2], ['Mean pressure', 'MPa', (q) => q.act.p, 2], ['Peak thrust', 'kN', (q) => Math.max(...q.f.frames.map((g) => g.F)) / 1e3, 2], ['Mean thrust', 'kN', (q) => q.act.F / 1e3, 2], ['Action time', 's', (q) => q.act.time, 2], ['Burn time', 's', (q) => q.burn, 2], ['Total impulse', 'kN·s', (q) => q.f.impulse / 1e3, 1], ['Specific impulse', 's', (q) => q.isp, 1], ['Specific impulse in a vacuum', 's', (q) => q.vac, 1]];
/** After a burst there is a peak and an impulse up to that moment, and no mean and no time. */
const WHOLE = new Set(['Mean pressure', 'Mean thrust', 'Action time', 'Burn time', 'Specific impulse', 'Specific impulse in a vacuum']);
/** 20,000 readings are enough for a knee: at the full rate of the stand a burn of five minutes would hold the page up for two seconds, and the burn time would be the same to 1 in 5,000. */
function runOf(d: MotorDesign, tempC: number, f: Firing, bb: BurnBack): Run { const { report } = onTheStand(d, f, bb, { rig: { ...RIG, hz: Math.min(RIG.hz, Math.ceil(20_000 / Math.max(1, f.burnTime))) } }), act = action(f), isp = f.impulse / f.propMass / G0; return { tempC, f, act, burn: Math.min(report.burn.v, act.time), isp, vac: (isp * report.ispVac.v) / report.isp.v }; }
/** The digits after the point for a row: three figures or more for a small motor, and no idle ones for a large one. */
const digits = (v: number[], k: number) => { const top = Math.max(...v.filter(Number.isFinite), 0); return top < 1 ? 3 : top < 10 ? Math.max(2, k) : top < 100 ? k : top < 1000 ? 1 : 0; };

const WEAK: Record<string, string> = { case: 'Tube of the case', dome: 'Dome', closure: 'Closure joint', front: 'Front end' };
/** For the sandbox, which has no order: how strong the motor is, and how hot it gets, in the hottest firing. */
function strengthOf(d: MotorDesign, r: Review): Fact[] {
  const of = (key: string) => r.checks.find((c) => c.key === key)!, bare = (s: string) => s.replace(/ (MPa|°C|kN·s)$/, ''), most = maxExpected(d, r.hot.burst ? fire(d, { tempC: r.hot.tempC, holds: true }, r.hot.bb) : r.hot);
  return [{ label: 'Part that would burst first', v: WEAK[r.hot.weakest], unit: '' }, { label: 'It bursts at', v: fix(r.hot.burstPressure), unit: 'MPa' }, { label: 'Maximum expected pressure', v: fix(most.p), unit: 'MPa' }, { label: 'Burst ÷ maximum expected', v: bare(of('burst').value), unit: '' }, { label: 'Case behind insulation, hottest', v: bare(of('heat').value), unit: '°C' }, { label: 'Exit ÷ outside pressure, lowest', v: of('nozzle').value, unit: '' }];
}

/** What a fired batch came to, and how the motor follows its temperature. */
function batchOf(shots: Shot[], order: Order): Batch {
  const r = lotReport(shots, order), T = shots.filter((s) => s.result).map((s) => s.tempC), good = r.fired - r.lost, why = [r.by.burst && some(r.by.burst, 'burst', 'burst'), r.by.burned && some(r.by.burned, 'lost to heat', 'lost to heat'), r.by.short && some(r.by.short, 'short of impulse', 'short of impulse')].filter(Boolean).join(', ');
  const row = (label: string, unit: string, f: Fit | null, k: number) => (f ? [{ label, unit, at: fix(f.at(r.at), k), perK: `${f.perK > 0 ? '+' : ''}${fix(100 * f.perK, 2)}`, scatter: fix(100 * f.scatter, 1) }] : []);
  return { from: Math.min(...T), to: Math.max(...T), at: r.at, said: `${some(shots.length, 'motor')} made, ${r.undelivered ? `${r.undelivered} scrapped in the shop, ` : ''}${r.fired} fired once each, from ${degrees(Math.min(...T))} to ${degrees(Math.max(...T))}. ${r.lost ? `${good} good, ${why}.` : 'All of those that were fired are good.'}`,
    shown: `With 90% confidence these firings alone show a reliability of at least ${Math.floor(100 * r.shown + 0.02)}%.`, rows: [...row('Peak pressure', 'MPa', r.peak, 2), ...row('Action time', 's', r.time, 2), ...row('Total impulse', 'kN·s', r.impulse, 1)] };
}

/** What the model leaves out, for the foot of the sheet. Each of these stands in the code that leaves it out. */
export const LEFT = [
  'Every value is worked out by the model of a game, for the motor as it is drawn. Nothing on this sheet was measured on a real motor, and nothing on it is a design to build from.',
  'The model follows the burning charge, the gas in the chamber and along the port, the wear of the throat, and the heat in the walls. It leaves out the igniter, heat that flows along the case, and the heat that charring takes up. How much the gas glows is an estimate.',
  'The traces start at full pressure. A test stand also sees the chamber fill, so it reads a lower peak where the peak comes first. The burn time is the one that it would read.',
  'The masses are those of the parts as drawn. The igniter, wires, paint, washers and adhesive are not in them.',
  'The propellant is invented, and stands for no real one. Its smoke, wear and cost are game values, like the prices, days and flaw rates of the shop.',
];

/** The same for a charge that stands free in the gas. */
const GRID_LEFT = 'The support grid is drawn, weighed and priced, and its sizes are game values. How strong it is and how hot it gets is not calculated.';

/** All of the sheet. It fires the motor at +20 °C and, if it may, at both ends of the range: about 60 ms. */
export function sheetOf(a: Asked): Sheet {
  const { d, bb, order: o, sandbox, review: r } = a, temps = sandbox || (a.called && r) ? [...new Set([o.tCold, T_REF, o.tHot])].sort((p, q) => p - q) : [T_REF];
  const runs = temps.map((tempC) => runOf(d, tempC, (r && (tempC === T_REF ? r.nominal : tempC === o.tHot ? r.hot : r.cold)) || fire(d, { tempC }, bb), bb)), at20 = runs.find((q) => q.tempC === T_REF)!, mass = massOf(d, at20.f.propMass), lost = runs.filter((q) => q.f.burst);
  const table = ROWS.map(([label, unit, of, k]) => { const n = digits(runs.map(of), k); return { label, unit, v: runs.map((q) => (q.f.burst && WHOLE.has(label) ? 'burst' : n ? fix(of(q), n) : amount(of(q)))) }; }), ids = sandbox ? new Map<string, string>() : reqIdOf(o), checks = sandbox ? [] : linesOf(o, d).map((l): Tested => { const c = r?.checks.find((q) => q.key === l.key); return { key: l.key, id: ids.get(l.key), label: l.label, limit: l.limit, when: l.when, value: c?.value ?? '–', pass: c ? c.pass : null }; }), miss = checks.filter((c) => c.pass === false).length;
  return {
    about: aboutOf(d), sizes: sizesOf(d, mass), mass, runs, table, items: itemsOf(d, mass), charge: burnOf(d, bb, at20.f, sandbox || !!r), made: madeOf(d), lines: checks, strength: sandbox && r ? strengthOf(d, r) : [], batch: a.shots?.some((s) => s.result) ? batchOf(a.shots, o) : null,
    left: isLoose(d) ? [...LEFT, GRID_LEFT] : LEFT,
    status: sandbox ? 'Sandbox design' : !r ? 'Not checked' : miss ? `${miss} of ${checks.length} lines not met` : 'Meets every line',
    said: [
      ...(temps.length > 1 ? [] : [`The firings at ${degrees(o.tCold)} and ${degrees(o.tHot)} are held back ${a.called ? 'until the design has been checked: they show how near to its limits it is.' : 'until the first motor of this contract has been fired. Until then they would answer your call.'}`]),
      ...(lost.length ? [`The motor bursts ${lost.map((q) => `at ${degrees(q.tempC)} (after ${fix(q.f.burst!.t, 2)} s, at ${fix(q.f.burst!.p, 1)} MPa)`).join(', ').replace(/, (?=at [^,]*, [^,]*$)/, ' and ')}. Its values there are those up to the burst, and not those of a whole firing.`] : []),
    ],
    notes: !sandbox && !r ? ['The design has not been checked against the contract, so its values against the limits are left open. Check the design, and open the sheet again.'] : [],
  };
}
