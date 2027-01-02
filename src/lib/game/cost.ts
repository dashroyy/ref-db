// A rough cost of the motors, for comparing designs in the game. The prices per kg are those of the site's material library (a
// test compares them). The £90 an hour and the learning curve are those of the cost page. The propellant prices, the kg bought
// per kg used, the tooling and the work are game values. Tooling is paid once and shared by the batch; work gets cheaper with
// every motor, and material does not. What comes out is doubled: see PRICE.
import { cumulativeCost, stockMass } from '../cost.ts';
import { ARC, CHARGE_LOOKS, LOOKS, PRINT, PROOF, REPAIR, ROUTES, casePieces, isAdded, makeOf, noShop, tooThin, type Shop, linesOf } from './make.ts';
import { farOf, isFree, nearOf, type Port } from '../grain.ts';
import { by, looking, seeing, type Floor } from './floor.ts';
import { closeFit } from './mount.ts';
import { frontOf, hasLid, lidOf } from './front.ts';
import { gridCost, piecesOf, toolsOf, workOf } from './freemake.ts';
import { insulationZones, nozzlesOf, pinsOf, type MotorDesign } from './motor.ts';
import { INSERTS, TOUGH, familyOf } from './stock.ts';

/** £ per kg bought, kg bought per kg used, and £ of work on the part for a motor of the sample size. */
type Rate = [price: number, buy: number, work: number];
/** £ per kg bought, and the work on the case ÷ that on a D6AC case by the same route. The work, and the days in plan.ts, are set so that no case is the best for most orders: a search over 120 orders checked it (tests/game-balance.test.ts). No price in reason makes three choices worth it: Inconel, because no order lets a case get hot enough for it; aged titanium, whose low toughness costs more inspection than its strength saves; and carbon–carbon, for a throat or a cone. They stay for whoever wants to try. The work on the metals and fibres that came later is set by a search over 60 orders: no new one is the best for most, and each wins somewhere or shows why it does not. */
export const CASE: Record<string, [price: number, work: number]> = { d6ac: [12, 1], maraging: [40, 1], s4130: [4, 0.95], titanium: [48, 1.15], aluminium: [9, 0.8], cdv: [14, 0.92], tista: [55, 1.1], al6061: [5, 1.15], al2219: [14, 1.1], inconel: [55, 1.6], carbon: [80, 1.45], aramid: [60, 1.55], glass: [25, 1.35],
  s300m: [15, 1.1], hp9430: [30, 1.05], ph174: [13, 1], al7068: [14, 0.85], alli: [38, 1.2], mg: [15, 0.9], t800: [120, 1.5], bmi: [160, 1.7] };
/** `lining`: the days to insulate a batch, for the set-up and for each case. Carbon-filled EPDM and silicone have to be thicker than the other two for the same case temperature, so what they save is work and days: a game value, set so that they win a few orders and not most. */
export const INSUL: Record<string, Rate> = { epdm: [25, 1.3, 500], epdmc: [30, 1.3, 250], nbr: [20, 1.3, 480], silicone: [40, 1.3, 200], cork: [400, 1.2, 650], cotton: [40, 1.5, 280] };
export const LINING: Record<string, [number, number]> = { epdm: [3, 0.4], epdmc: [2, 0.25], nbr: [3, 0.4], silicone: [2, 0.15], cork: [3, 0.6], cotton: [2, 0.12] };
/** £ for the O-rings of a motor of 200 mm, against those of FKM, which are in the work of the assembly. GAME. A rubber with a wider range of temperature costs more, but only a little: no check looks at that range yet, so the choice should not decide an order. */
export const SEAL: Record<string, number> = { fkm: 0, epdm: -4, nbr: -6, vmq: 12, hnbr: 3, fvmq: 18, ffkm: 240 };
/** For the throat, the cone and the closures: GAME values for the work. A steel closure is forged close to its shape, so there is less to cut. The work on a cone of glass phenolic is that on one of silica: with less, so cheap a material would be the best for most orders. */
export const HOT: Record<string, Rate> = { graphite: [40, 2.5, 220], fine: [90, 2.5, 220], cc: [500, 1.6, 900], tungsten: [300, 2, 900], cphen: [120, 1.5, 420], sphen: [60, 1.5, 380], gphen: [30, 1.5, 380], moulded: [60, 1.1, 130], wcu: [270, 1.6, 420], moly: [180, 1.6, 480], pyro: [1500, 1.4, 500], cotton: [40, 3, 480], block: [40, 5, 620], ldphen: [150, 1.5, 460] };
export const CLOSURE: Record<string, Rate> = { al: [9, 2.8, 320], ti: [48, 2.8, 760], steel: [4, 2.4, 210], al7068: [14, 2.8, 330], al6082: [4.5, 2.8, 290], mg: [15, 2.8, 460], d6ac: [12, 2.4, 420] };
export const CHARGE: Record<string, Rate> = { a: [24, 1.06, 900], b: [30, 1.06, 950], c: [38, 1.06, 1000], d: [22, 1.06, 900], e: [40, 1.06, 1050], f: [27, 1.06, 900], g: [36, 1.06, 1000], h: [23, 1.06, 950], i: [21, 1.06, 900], j: [34, 1.06, 950], k: [48, 1.06, 1100], l: [12, 1.06, 800] };
const ASSEMBLY = 2350, CORE = { round: 1500, shaped: 3600 }; // the first motor of a batch, put together and checked; the core that forms the port, once
/** GAME. What a shop asks ÷ what the metal, the hours and the tools come to: its rent, its paperwork and its profit. Everyone pays it, the rival too, so it makes motors dear and no order harder. */
export const PRICE = 2;
export const HOUR = 90; // £, the example of the cost page
/** GAME: £ for a thread, `k` = diameter ÷ 200 mm. Above 400 mm the work grows with the surface that is cut, and no longer with the cube; and the gauge and the set-up cost something on the smallest case too. No contract is so wide or so narrow. */
export const threadCost = (k: number) => (k <= 2 ? Math.max(80, JOINT.thread * k ** 3) : 2 * JOINT.thread * k * k);
/** The joint at the aft closure. GAME: £ for each bolt with its two holes; £ for a thread cut in the case and on the closure, and gauged, which goes with the cube of the diameter up to 400 mm (threadCost); and the days that the thread takes, for the set-up and for each case (plan.ts). */
export const JOINT = { bolt: 14, thread: 500, days: [1, 0.1] as [number, number], pins: 240, pin: 42 }; // pins: £ for the ring and the skirt, bored together, with the square of the diameter, and £ for each pin with its hole. With £30 a pin and fewer days nearly every order would want pins
/** What the other shapes of the aft end and of the charge cost, £ for a motor of 200 mm, and the working days that they take. GAME, all of it. `once`: tooling. The days of a contour are those of the plies laid along the curve, once. */
/**
 * The front end that is no dome. GAME, £ before PRICE, for a motor of 200 mm, and the days. `lid`: to turn one, `dished`: more for a dish; `ring`: the spring ring and its groove, by the diameter and a part that every one costs, and above `wide` mm with the cube of the
 * diameter, because no such ring is in stock; `flange`: the face for the bolts; `plate`: a flat end, by the diameter and by its surface, and so many times the price of its metal on top of what the case pays; `sides`: an end ring that stands inside, or on both sides;
 * `dome`: what a case costs less whose dome is not made, never more than `part` of the work on it, and the share of its tool. An open front lets the lining in from both ends, and a front core out: `lining` and `cores` are the shares of that work that are left. `days`: for the first lid.
 */
export const FRONT = { lid: 180, dished: 70, ring: [150, 60], wide: 250, flange: 60, plate: [60, 60], stock: 0.8, sides: { outside: 0, inside: 25, both: 40 }, dome: 130, part: 0.2, tool: 0.2, lining: 0.8, cores: 0.5, days: 2 };
/** £ for the front end of a motor without a dome, with what holds it and without the plug of its port. `m`: the lid, kg. */
export function frontCost(d: MotorDesign, m: number): number {
  const s = frontOf(d); if (!s) return 0; const k = d.caseOd / 200, [price, more, work] = own(CLOSURE, d.closureMat, 'al'), hole = s.kind === 'pins' ? JOINT.pins * k * k + JOINT.pin * s.n : s.kind === 'bolts' ? JOINT.bolt * s.n + FRONT.flange * k : s.kind === 'thread' ? threadCost(k) : s.kind === 'ring' ? (FRONT.ring[0] * k + FRONT.ring[1]) * Math.max(1, (d.caseOd / FRONT.wide) ** 3) : 0;
  if (s.kind === 'flat') return FRONT.stock * own(CASE, d.caseMat, 'd6ac')[0] * Math.PI * (d.caseOd / 2 + s.out) ** 2 * s.t * 1e-9 * d.caseRho + FRONT.plate[0] * k + FRONT.plate[1] * k * k;
  return m * price * more + (FRONT.lid * k * work) / CLOSURE.al[2] + (lidOf(d) === 'dished' ? FRONT.dished * k : 0) + hole + FRONT.sides[s.side] * k;
}
export const NOZZLE = { contour: 1.8, contourDays: 5, submerged: 1.2, hole: 35, tube: 150, tubeEach: 200 };
/** The cone that a player has drawn. GAME: its work against that of a straight cone, a part for each point on its wall, and more for a smooth line, which is turned along a curve and not in straight cuts; `check`: the gauge it is checked with, £ once for a motor of 200 mm; and the working days, once. */
export const DRAWN_CONE = { work: 1.6, point: 0.1, smooth: 0.4, check: 450, days: 6, pointDays: 0.5, smoothDays: 1 };
const coneWork = (d: MotorDesign) => (d.profile ? DRAWN_CONE.work + DRAWN_CONE.point * d.profile.pts.length + (d.profile.curve ? DRAWN_CONE.smooth : 0) : d.contour ? NOZZLE.contour : 1);
/** The days that the shape of the cone adds to those of its material. */
export const coneDays = (d: MotorDesign) => (d.profile ? DRAWN_CONE.days + DRAWN_CONE.pointDays * d.profile.pts.length + (d.profile.curve ? DRAWN_CONE.smoothDays : 0) : d.contour ? NOZZLE.contourDays : 0);
export const SHAPE = { wide: 1.15, two: 900, twoDays: 6, apart: 3, ring: 700, groove: 60, grooveDays: 0.4, draft: 400, draftDays: 0.05, draftFrom: 2, hot: 250, step: 45, stepDays: 0.5 };
/** GAME. A charge that is put in whole (mount.ts): £ once for its jig, and for each motor of 200 mm for the sleeve and rings or the filler; the days until the sleeves are there; and the days to put a batch in, for the set-up and for each motor. */
export const HELD = { loose: { once: 300, each: 240, lead: 12, days: [1, 0.1] as [number, number] }, potted: { once: 250, each: 220, lead: 0, days: [5, 0.3] as [number, number] } };
/** Room inside a port for the core of another one, and what the core of a port takes: diameters, mm. */
const inner = (p: Port) => (p.kind === 'circular' ? p.d : p.kind === 'star' ? p.valleyD : p.kind === 'slots' ? p.coreD : p.kind === 'drawn' ? 2 * nearOf(p) : 0), outer = (p: Port) => (p.kind === 'circular' ? p.d : p.kind === 'star' ? Math.max(p.tipD, p.valleyD) : p.kind === 'slots' ? Math.hypot(p.slotD, p.slotW) : p.kind === 'drawn' ? 2 * farOf(p) : 0);
/** Can the core of `a` be drawn out through `b`? Yes if it fits in the round part of b, or if both have the same points or slots and those of a are the smaller ones. */
const passes = (a: Port, b: Port) => outer(a) <= inner(b) || (a.kind === 'star' && b.kind === 'star' && a.points === b.points && a.tipD <= b.tipD && a.valleyD <= b.valleyD && (a.open ?? 0) <= (b.open ?? 0)) || (a.kind === 'slots' && b.kind === 'slots' && a.slots === b.slots && a.slotD <= b.slotD && a.slotW <= b.slotW && a.coreD <= b.coreD);
/** The core for a port drawn by hand. GAME: £ for a motor of 200 mm, and working days: for the first cut, for each arm, and for each corner round the core. Corners sharper than `round` mm need a small cutter: `fine` of the price more, and `fineDays`. A smooth line has none. */
export const HAND = { base: 4200, arm: 100, corner: 30, round: 3, fine: 0.2, days: 38, armDays: 0.5, cornerDays: 0.05, fineDays: 4 };
const handCore = (p: Extract<Port, { kind: 'drawn' }>, k: number): [number, number] => { const corners = 2 * p.arms * (p.pts.length - 1), fine = p.curve ? 0 : Math.max(0, 1 - (p.round ?? 0) / (HAND.round * k)); return [(HAND.base + HAND.arm * p.arms + HAND.corner * corners) * (1 + HAND.fine * fine), Math.round(HAND.days + HAND.armDays * p.arms + HAND.cornerDays * corners + HAND.fineDays * fine)]; };
/** The tooling for the port: £ for a motor of 200 mm, the days until it is there, and if the front core does not fit through the rear port. Then it is made in pieces that come out one after the other, because the hole in a dome is too small for it; through a lid it comes out whole. A charge that burns from one end has none. */
export function coreOf(d: MotorDesign): { cost: number; days: number; apart: boolean } {
  if (isFree(d.port)) return toolsOf(d);
  const one = (p: Port): [number, number] => (p.kind === 'end' ? [0, 0] : p.kind === 'circular' ? [CORE.round, 15] : [CORE.shaped * (p.kind === 'star' && (p.open || p.fillet) ? SHAPE.wide : 1), 35]), a = one(d.port), r = d.port.kind !== 'end' && d.rear?.port, b = r ? one(r) : null, apart = !!r && !passes(d.port, r) && !passes(r, d.port), open = apart && hasLid(d); // through an open front a front core comes out whole: with a dome it is made in pieces, and that is in the price
  if (d.port.kind === 'drawn') [a[0], a[1]] = handCore(d.port, d.caseOd / 200);
  return { cost: a[0] + (b ? b[0] + SHAPE.two * (open ? FRONT.cores : 1) : 0) + (d.grooves?.n ?? 0) * SHAPE.ring + (d.draft ? SHAPE.draft : 0), days: Math.max(a[1], b?.[1] ?? 0) + (b ? SHAPE.twoDays : 0) + (apart && !open ? SHAPE.apart : 0), apart };
}
/** How often the insulation changes its thickness along the tube. */
export const stepsIn = (d: MotorDesign) => (d.hotInsulation ? insulationZones(d).length - 1 : 0);
/** cm³ of metal cut away in a minute, by how easy the library says that it is to cut (1 to 5). Game values. */
const CUT = [0, 12, 30, 60, 110, 300];

export interface Cost { total: number; parts: { case: number; insulation: number; charge: number; nozzle: number; closures: number; assembly: number } }
export type Masses = Record<'case' | 'insulation' | 'throat' | 'cone' | 'closure' | 'plug', number> & { grid?: number; lid?: number; lock?: number };
export interface Row { key: string; name: string; once: number; each: number }
/** `each`: £ for a motor, on average, without what is paid `once`. `one`: all of it ÷ the number of motors. `newCase` and `newCharge`: another one, for a case or charge that is scrapped. */
export interface Bill { rows: Row[]; once: number; each: number; rework: number; total: number; one: number; newCase: number; newCharge: number }

const own = <T,>(t: Record<string, T>, key: string | undefined, first: string) => (Object.hasOwn(t, key ?? first) ? t[key ?? first] : t[first]);
/** The size of a motor against the sample, for the work on it. */
export const sizeOf = (d: MotorDesign) => (d.caseOd / 200) * (0.5 + d.grainLength / 1720);
/** Solid bar for the tube, 6 mm over the diameter and 80 mm over the length (scaled with the motor): its mass, and the hours to cut it down. Game values. */
export function barStock(d: MotorDesign) {
  const k = d.caseOd / 200, kg = stockMass({ shape: 'bar', d: d.caseOd + 6 * k, l: d.grainLength + 80 * k }, d.caseRho), tube = Math.PI * (d.caseOd - d.wall) * d.wall * d.grainLength * 1e-9 * d.caseRho; return { kg, tube, hours: ((((kg - tube) / d.caseRho) * 1e6) / CUT[own(TOUGH, d.caseMat, 'd6ac').cut] / 60) * tooThin(d, 'bar') };
}

/** GAME: an insert for a throat that is wider than such inserts have been made for is a piece of its own: larger stock, more of them cracked in the making, and every one looked at twice. */
const widerThanUsual = (d: MotorDesign) => { const most = own(INSERTS, d.insert, 'graphite').loss.most ?? Infinity; return Math.max(1, d.throatD / Math.sqrt(nozzlesOf(d)) / most) ** 2; };
/**
 * GAME, all of it: what a case costs that is printed or deposited. No public price exists, so only the shapes are from what is published: the hours of the machine set the price, and a furnace is paid by the load.
 * Printed: `rate` cm³ of metal an hour with one laser, and `supports` times that for what holds the part; `hour` £ for the machine; `powder`: its price ÷ that of the library (`buy` of ROUTES is the kg bought ÷ kg
 * used: unused powder is sieved and used again); `furnace`: £ for a load of stress relief and ageing, and `hip` for one of hot isostatic pressing, each of up to `load` cases of 200 mm; `girth`: £ for the weld
 * between two pieces of a case that is longer than the bed or the cell. `side`: so many machines work on the pieces of one case at once, each with the file of its own piece; the hours stay the same.
 * Deposited: `rate` kg an hour, day and night, in a ring of 200 mm with a wall of 6 mm. Most of that time the arc waits for the ring to cool, and a ring gives off heat by its length and by the root of its wall, as a
 * fin does: so a wide case with a thick bead is laid down faster (laidRate), up to `most`. Published rates of the arc are 1 to 10 kg/h, and 0.94 kg/h for a thin aluminium wire. `hour` £ for the cell, with the hours that it waits; `wire`: its price ÷ that of the library. `work` of ROUTES is the rest: cutting a printed case from
 * its plate and turning its ends, or setting up a ring.
 */
export const ADDED = { side: 4, lpbf: { rate: 17, supports: 1.15, hour: 60, powder: 4, furnace: 900, hip: 1200, load: 6, girth: 250 }, waam: { rate: { ti: 0.4, al: 0.4, other: 0.8 } as Record<string, number>, most: 10, hour: 18, wire: 1.8, furnace: 600, load: 6 } };
/** A case that is printed or deposited, by its finished mass, kg: the powder or wire that is bought, kg; the hours of the machine; those of the lathe after it; the pieces that it is made in; and `share`: of the hours, how much passes on the calendar. The pieces are as tall as the machine takes, and one short one: they are built side by side, so the tallest sets the time. */
/** kg of wire an hour in a ring of this diameter and laid wall, mm. */
export const laidRate = (mat: string | undefined, od: number, wall: number) => Math.min(ADDED.waam.most, (ADDED.waam.rate[familyOf(mat ?? 'd6ac')] ?? ADDED.waam.rate.other) * (od / 200) * Math.sqrt(wall / ARC.least));
export function addedStock(d: MotorDesign, kg: number): { kg: number; hours: number; lathe: number; pieces: number; share: number } {
  const printed = makeOf(d).route === 'lpbf', tall = printed ? PRINT.tall : ARC.tall, pieces = casePieces(d, makeOf(d).route), share = Math.min(1, Math.max(tall / d.grainLength, 1 / ADDED.side));
  if (printed) return { kg: kg * ROUTES.lpbf.buy, hours: ((((kg / d.caseRho) * 1e6 * ADDED.lpbf.supports) / ADDED.lpbf.rate) * tooThin(d, 'lpbf')), lathe: 0, pieces, share };
  const wall = Math.max(ARC.least, d.wall + ARC.skim), laid = kg * (wall / d.wall); // the bead is wide, so a thin wall is laid down thick and turned
  return { kg: laid, hours: laid / laidRate(d.caseMat, d.caseOd, wall), lathe: ((((laid - kg) / d.caseRho) * 1e6) / CUT[own(TOUGH, d.caseMat, 'd6ac').cut] / 60) * tooThin(d, 'waam'), pieces, share };
}
/** The loads of a furnace that a batch of printed or deposited cases fills. */
export const loadsOf = (d: MotorDesign, n: number) => { const m = makeOf(d); return isAdded(m.route) ? Math.max(1, Math.ceil((n * sizeOf(d)) / ADDED[m.route].load)) : 0; };

/** What a batch costs, £. `shop` is what had to be done again; without it nothing had. `floor`: the machines that make it, or none for the standard shop. */
export function billOf(d: MotorDesign, mass: Masses, charge: number, qty: number, shop: Shop = noShop(), floor?: Floor): Bill {
  const m = makeOf(d), q = ROUTES[m.route], n = Math.max(1, Math.round(qty)), L = linesOf(n), inLine = Math.max(1, Math.round(n / L)), k = d.caseOd / 200, size = sizeOf(d), avg = (first: number, lr: number) => cumulativeCost(first, inLine, lr) / inLine, /* each of the ten lines learns for itself (LINES of make.ts) */ buy = ([price, more, work]: Rate, kg: number, s = size) => kg * price * more + work * s;
  const [price, hard] = own(CASE, d.caseMat, 'd6ac'), bar = m.route === 'bar' ? barStock(d) : null, rest = bar ? Math.max(0, mass.case - bar.tube) : 0; // the domes of a turned case are forgings
  const am = isAdded(m.route) ? addedStock(d, mass.case) : null, A = ADDED.lpbf, W = ADDED.waam, heat = !am ? 0 : (L * loadsOf(d, n / L) * (m.route === 'lpbf' ? A.furnace + (m.hip ? A.hip : 0) : W.furnace)) / n; // a furnace is paid by the load, whatever is in it
  const metal = am ? am.kg * price * (m.route === 'lpbf' ? A.powder : W.wire) : bar ? bar.kg * price + rest * 2.2 * price : mass.case * q.buy * price, work0 = avg(am ? am.hours * (m.route === 'lpbf' ? A.hour : W.hour) + am.lathe * HOUR + q.work * size + (am.pieces - 1) * A.girth * k : bar ? (q.work * size + bar.hours * HOUR) : q.work * hard * size * tooThin(d, m.route), q.lr) * by(floor, `£work.${m.route}`), less = d.front ? Math.min(FRONT.dome * k, FRONT.part * work0) : 0, work = work0 - less, newCase = am ? metal + work + heat : metal + work, look = { cost: looking(floor, '£look', m.look, LOOKS[m.look].cost, (l) => LOOKS[l].cost) }, seen = { cost: seeing(floor, '£look', m.charge, CHARGE_LOOKS[m.charge].cost, (l) => CHARGE_LOOKS[l].cost) };
  const testing = PROOF.cost * by(floor, '£proof'), tools = by(floor, '£tools'); // the machines of a workshop work on the hours and the tools, and never on the price of what is bought
  const [per, more, cast] = own(CHARGE, d.propellant, 'a'), round = [d.port, ...(d.rear ? [d.rear.port] : [])].every((p) => p.kind === 'circular' || p.kind === 'end'), newCharge = charge * per * more + avg(cast * size * (isFree(d.port) ? workOf(d) : round ? 0.8 : 1) * (1 + 0.15 * ((d.segments ?? 1) - 1)), 0.95) + (d.grooves?.n ? SHAPE.groove * k : 0) + (d.mount?.kind === 'loose' ? HELD.loose.each * size * closeFit(d) : 0), held = d.mount ? HELD[d.mount.kind] : null, shut = own(CLOSURE, d.closureMat, 'al'), joint = d.joint === 'thread' ? threadCost(k) : d.joint === 'pins' ? JOINT.pins * k ** 2 + JOINT.pin * pinsOf(d).n : JOINT.bolt * (d.bolts?.n ?? 24);
  const steps = stepsIn(d), N = nozzlesOf(d), wn = k * Math.sqrt(N); // √N: several small nozzles are less work than as many large ones, and more than one
  const rows: Row[] = ([
    { key: 'case', name: 'Case', once: q.tool * k * (0.5 + 0.5 * hard) * tools * by(floor, `£tool.${m.route}`) * (d.front ? 1 - FRONT.tool : 1), each: am ? metal + work : newCase }, ...(am ? [{ key: 'heat', name: m.hip ? 'Heat treatment and HIP' : 'Heat treatment', once: 0, each: heat }] : []), { key: 'look', name: 'Inspection of the case', once: 0, each: look.cost * size }, { key: 'proof', name: 'Proof test', once: m.proof ? PROOF.rig * k * by(floor, '£rig') : 0, each: m.proof ? testing * size : 0 },
    { key: 'insulation', name: 'Insulation', once: steps ? SHAPE.hot * k : 0, each: buy(own(INSUL, d.insul, 'epdm'), mass.insulation, size * by(floor, '£lining') * (hasLid(d) ? FRONT.lining : 1)) + SHAPE.step * k * steps }, { key: 'charge', name: 'Charge', once: coreOf(d).cost * k * tools + (held?.once ?? 0) * k, each: newCharge + (d.mount?.kind === 'potted' ? HELD.potted.each * size : 0) }, { key: 'chargeLook', name: 'Inspection of the charge', once: 0, each: seen.cost * size },
    { key: 'nozzle', name: 'Nozzle', once: d.profile ? DRAWN_CONE.check * k : 0, each: widerThanUsual(d) * buy(own(HOT, d.insert, 'graphite'), mass.throat, wn * (d.submerged ? NOZZLE.submerged : 1)) + buy(own(HOT, d.coneMat, 'cphen'), mass.cone, wn * coneWork(d)) + (d.tubeL ? (NOZZLE.tube + NOZZLE.tubeEach * d.tubeL) * k : 0) }, { key: 'closures', name: 'Closures', once: 0, each: buy(shut, mass.closure + mass.plug, k * by(floor, '£closures')) + joint + (N > 1 ? NOZZLE.hole * N : 0) + own(SEAL, d.sealMat, 'fkm') * k }, ...(d.front ? [{ key: 'front', name: 'Front end', once: 0, each: frontCost(d, mass.lid ?? 0) * by(floor, '£closures') }] : []), { key: 'assembly', name: 'Assembly', once: 0, each: avg(ASSEMBLY * size, 0.85) * by(floor, '£assembly') },
  ] as Row[]).map((r) => ({ ...r, once: PRICE * L * r.once, each: PRICE * r.each })); // what is paid once is paid for every line: its tools, its rig, its cores
  if (isFree(d.port)) rows.splice(rows.findIndex((r) => r.key === 'nozzle'), 0, { key: 'grid', name: 'Support grid', once: 0, each: PRICE * gridCost(mass.grid ?? 0, k) });
  const once = rows.reduce((s, r) => s + r.once, 0), each = rows.reduce((s, r) => s + r.each, 0), rework = PRICE * (shop.repairs * REPAIR.cost * by(floor, '£repair') * k + shop.scrapped * (newCase + look.cost * size) + (shop.burst + shop.stretched) * (newCase + (look.cost + testing) * size) + shop.recast * (newCharge / piecesOf(d) + seen.cost * size)), total = once + each * n + rework;
  return { rows, once, each, rework, total, one: total / n, newCase: PRICE * newCase, newCharge: (PRICE * newCharge) / piecesOf(d) };
}
/** The cost of one motor, £, in a batch, from the mass of its parts and its charge, kg: tooling shared, nothing done again. */
export function costOf(d: MotorDesign, mass: Masses, charge: number, qty = 120): Cost {
  const b = billOf(d, mass, charge, qty), of = (...keys: string[]) => b.rows.filter((r) => keys.includes(r.key)).reduce((s, r) => s + r.each + r.once / Math.max(1, Math.round(qty)), 0);
  const parts = { case: of('case', 'heat', 'look', 'proof'), insulation: of('insulation'), charge: of('charge', 'chargeLook', 'grid'), nozzle: of('nozzle'), closures: of('closures', 'front'), assembly: of('assembly') }; return { total: Object.values(parts).reduce((a, v) => a + v, 0), parts };
}
/** Two figures, for a number that is worth no more. */
export const roughly = (v: number) => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, v))) - 1); return Math.round(v / k) * k; };
