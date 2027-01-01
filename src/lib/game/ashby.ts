// The options of a list as a chart: two of their properties as axes, and a point with its name for each, as on the selection page of the site
// (selection.ts). Here are the numbers and the places of all that is drawn, without a page, so that a test can look for names that overlap.
// src/game/pickchart.ts draws it.
//
//   axesOf(choice)            the properties by which its options can be compared. None: no chart
//   chartOf(choice, x, y, …)  the points, the marks along the axes, a place for each name, and the options that have no place
//   nextOf(chart, from, key)  the option that an arrow key leads to
import type { Choice, Option } from './options.ts';
import { CASE, CHARGE, CLOSURE, HOT, INSUL } from './cost.ts';
import { gasIndex, wearIndex } from './erosion.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PROPELLANTS, SEALS, TOUGH, isGame, type HotStock, type Stock } from './stock.ts';

/** `of`: the number of an option, or undefined where it has none. `star`: is that number a game value? `even`: never on a logarithmic scale, because the nought of °C means nothing. */
export interface Axis { key: string; label: string; unit: string; of(o: Option): number | undefined; star?(o: Option): boolean; even?: boolean }
/** An axis from a list of stock.ts. `game`: the key by which that list marks this number as a game value. */
const from = <T extends Stock>(list: Record<string, T>, key: string, label: string, unit: string, get: (s: T, v: string) => number | undefined, game = '', even = false): Axis => ({ key, label, unit, even, of: (o) => (Object.hasOwn(list, o.v) ? get(list[o.v], o.v) : undefined), star: (o) => !!game && Object.hasOwn(list, o.v) && isGame(list[o.v], game) });
/** The wear comes out of the model of the nozzle's wall, in one reference firing (erosion.ts): so it is a game value for every one of them. */
const hot = (list: Record<string, HotStock>, cone = false) => [{ ...from(list, 'wear', cone ? 'Wear, carbon phenolic is 1' : 'Wear, graphite is 1', '', (s) => (cone ? wearIndex(s, true) / wearIndex(CONES.cphen, true) : wearIndex(s))), star: () => true }, from(list, 'density', 'Density', 'kg/m³', (s) => s.heat.rho), from(list, 'k', 'Conductivity', 'W/m·K', (s) => s.heat.k), from(list, 'price', 'Price', '£/kg', (_, v) => HOT[v][0])];
const law = (key: string, label: string, unit: string, get: (p: NonNullable<Option['made']>) => number): Axis => ({ key, label, unit, of: (o) => get(o.made ?? PROPELLANTS[o.v]) });
const AXES: Record<string, Axis[]> = {
  caseMat: [from(CASE_METALS, 'density', 'Density', 'kg/m³', (s) => s.rho), from(CASE_METALS, 'strength', 'Strength', 'MPa', (s) => s.uts), from(CASE_METALS, 'light', 'Strength per weight', 'kN·m/kg', (s) => (1000 * s.uts) / s.rho), from(CASE_METALS, 'tough', 'Fracture toughness', 'MPa√m', (_, v) => TOUGH[v]?.kic),
    from(CASE_METALS, 'hot', 'Highest temperature', '°C', (s) => s.maxT, 'maxT', true), from(CASE_METALS, 'k', 'Conductivity', 'W/m·K', (s) => s.heat.k, 'k'), from(CASE_METALS, 'price', 'Price', '£/kg', (_, v) => CASE[v][0])],
  insul: [from(INSULATION, 'wear', 'Wear', 'mm/s', (s) => s.erosion, 'erosion'), from(INSULATION, 'k', 'Conductivity', 'W/m·K', (s) => s.heat.k), from(INSULATION, 'density', 'Density', 'kg/m³', (s) => s.heat.rho), from(INSULATION, 'hot', 'Begins to char', '°C', (s) => s.char, 'char', true), from(INSULATION, 'price', 'Price', '£/kg', (_, v) => INSUL[v][0])],
  insert: hot(INSERTS), coneMat: hot(CONES, true),
  closureMat: [from(CLOSURES, 'density', 'Density', 'kg/m³', (s) => s.heat.rho), from(CLOSURES, 'strength', 'Strength', 'MPa', (s) => s.uts), from(CLOSURES, 'light', 'Strength per weight', 'kN·m/kg', (s) => (1000 * s.uts) / s.heat.rho), from(CLOSURES, 'k', 'Conductivity', 'W/m·K', (s) => s.heat.k, 'k'), from(CLOSURES, 'price', 'Price', '£/kg', (_, v) => CLOSURE[v][0])],
  sealMat: [from(SEALS, 'cold', 'Coldest', '°C', (s) => s.min, '', true), from(SEALS, 'hot', 'Hottest', '°C', (s) => s.max, '', true)],
  propellant: [law('flame', 'Flame temperature', 'K', (p) => p.tFlame), law('cstar', 'Characteristic velocity', 'm/s', (p) => p.cStar), law('density', 'Density', 'kg/m³', (p) => p.rhoP), law('rate', 'Burn rate at 7 MPa', 'mm/s', (p) => p.a * 7 ** p.n), law('n', 'Pressure exponent', '', (p) => p.n), law('sigma', 'Rate per kelvin', '%/K', (p) => 100 * p.sigmaP),
    law('ash', 'Particles in the exhaust', '%', (p) => 100 * p.ash), { ...law('attack', 'Wear of graphite, A is 1', '', gasIndex), star: () => true }, { key: 'price', label: 'Price', unit: '£/kg', of: (o) => CHARGE[o.base ?? o.v][0] }],
};
export const axesOf = (c: Choice): Axis[] => AXES[c.key] ?? [];
/** What a chart opens with. For a case it is strength against density, as in every book on the choice of a material. */
export const FIRST: Record<string, [x: string, y: string]> = { caseMat: ['density', 'strength'], insul: ['wear', 'k'], insert: ['price', 'wear'], coneMat: ['price', 'wear'], closureMat: ['price', 'light'], sealMat: ['cold', 'hot'], propellant: ['flame', 'cstar'] };
/** A number as it stands on an axis, and with its unit: £12/kg, not 12 £/kg. `star`: a game value. */
export const sayValue = (v: number) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-GB', { useGrouping: Math.abs(v) >= 9999.5 }) : String(+v.toPrecision(3))).replace('-', '−');
export const withUnit = (a: Axis, v: number, star = false) => { const s = `${sayValue(v)}${star ? '*' : ''}`; return a.unit.startsWith('£') ? `£${s}${a.unit.slice(1)}` : a.unit ? `${s} ${a.unit}` : s; };

/** The names on a chart, as they are said in a shop. What is not here has its full name. */
const BRIEF: Record<string, Record<string, string>> = {
  caseMat: { d6ac: 'D6AC', maraging: 'Maraging 250', s300m: '300M', hp9430: 'HP 9-4-30', cdv: '15CDV6', s4130: '4130', ph174: '17-4PH', titanium: 'Ti 6Al-4V', tista: 'Ti, aged', aluminium: '7075', al7068: '7068', al2219: '2219', alli: '2195', al6061: '6061', mg: 'Magnesium', inconel: 'Inconel', carbon: 'Carbon/epoxy', t800: 'T800/epoxy', bmi: 'Carbon/BMI', aramid: 'Aramid', glass: 'S-2 glass' },
  insul: { epdm: 'EPDM', epdmc: 'EPDM, carbon', nbr: 'NBR', silicone: 'Silicone', cork: 'Cork', cotton: 'Cotton' },
  insert: { graphite: 'Graphite', fine: 'Fine graphite', cc: 'Carbon-carbon', pyro: 'Pyrolytic', tungsten: 'Tungsten', wcu: 'W-Cu', moly: 'Molybdenum', cphen: 'Carbon phenolic', moulded: 'Moulded silica' },
  coneMat: { cphen: 'Carbon phenolic', ldphen: 'Light carbon', sphen: 'Silica phenolic', gphen: 'Glass phenolic', cotton: 'Cotton phenolic', block: 'Graphite', cc: 'Carbon-carbon' },
  closureMat: { al: '7075', al7068: '7068', al6082: '6082', mg: 'Magnesium', ti: 'Titanium', steel: '4130', d6ac: 'D6AC' },
  sealMat: { fkm: 'FKM', epdm: 'EPDM', nbr: 'NBR', vmq: 'Silicone', hnbr: 'HNBR', fvmq: 'FVMQ', ffkm: 'FFKM' },
};
const cut = (s: string, most: number) => { const q = Array.from(s); return q.length > most ? `${q.slice(0, most - 1).join('').trimEnd()}…` : s; };
/** The name of an option on a chart. `most`: how many signs a name of the player's own may keep there. */
export const briefOf = (c: Choice, o: Option, most = 16) => BRIEF[c.key]?.[o.v] ?? cut(o.name.replace(/^Propellant (?=.$)/, ''), most);

// ---- the scales ----
/** `at`: the px of a value. `back`: the value at a px. */
export interface Scale { axis: Axis; log: boolean; at(v: number): number; back(p: number): number; ticks: { at: number; v: number }[] }
/** Logarithmic where the numbers span more than a factor of four, as on the selection page. From `p0` to `p1` px, with `edge` px left free at the first end and `last` px at the other, and at least `room` px between two marks. */
function scaleOf(axis: Axis, all: number[], p0: number, p1: number, room: number, edge: number, last = edge): Scale {
  const lo = Math.min(...all), hi = Math.max(...all), log = !axis.even && lo > 0 && hi / lo > 4, f = (v: number) => (log ? Math.log10(v) : v), span = f(hi) - f(lo) || Math.abs(f(hi)) || 1, px = span / (Math.abs(p1 - p0) - edge - last), a = f(lo) - edge * px, b = f(hi) + last * px, at = (v: number) => p0 + ((f(v) - a) / (b - a)) * (p1 - p0), back = (p: number) => { const u = a + ((p - p0) / (p1 - p0)) * (b - a); return log ? 10 ** u : u; };
  const ticks: Scale['ticks'] = [], put = (v: number) => { if ((!log || v > 0) && f(v) >= a && f(v) <= b && ticks.every((t) => Math.abs(t.at - at(v)) >= room)) ticks.push({ at: at(v), v }); };
  if (log) for (const some of [[1], [3], [2, 5], [4, 7]]) for (let d = Math.floor(a); d <= b; d++) for (const m of some) put(+(m * 10 ** d).toPrecision(2)); // the round ones first, and more of them where there is room
  else { const least = ((b - a) * room) / Math.abs(p1 - p0), p = 10 ** Math.floor(Math.log10(least)), step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= least)!; for (let i = Math.ceil(a / step); i * step <= b; i++) put(+(i * step).toFixed(6)); }
  return { axis, log, at, back, ticks: ticks.sort((p, q) => p.v - q.v) };
}

// ---- the points and their names ----
type Box = [x0: number, y0: number, x1: number, y1: number];
type Line = [x0: number, y0: number, x1: number, y1: number];
/** The point stands at (`x`, `y`), and its name, `w` wide, has its middle at (`tx`, `ty`). `line`: from the point to a name that stands away from it. */
export interface Point { o: Option; name: string /* with a star if one of its two numbers is a game value */; x: number; y: number; vx: number; vy: number; tx: number; ty: number; w: number; line: Line | null }
export interface Chart { x: Scale; y: Scale; box: Box; points: Point[]; without: Option[]; guide: { line: [number, number][]; say: string } | null }
/** The radius of a point, the height of a name and the air beside it, px at the size 100%. */
export const DOT = 4, LINE = 14; const AIR = 4;

const meet = (a: Box, b: Box, air = 0) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > -air && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.01;
/** Does a line run through a box? */
const through = ([x0, y0, x1, y1]: Line, b: Box) => { let t0 = 0, t1 = 1; for (const [p, q] of [[x0 - x1, x0 - b[0]], [x1 - x0, b[2] - x0], [y0 - y1, y0 - b[1]], [y1 - y0, b[3] - y0]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); if (t0 > t1) return false; } return true; };
const crossed = (a: Line, b: Line) => { const side = (l: Line, x: number, y: number) => Math.sign((l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0])); return side(a, b[0], b[1]) * side(a, b[2], b[3]) < 0 && side(b, a[0], a[1]) * side(b, a[2], a[3]) < 0; };

/**
 * A line along which the options are worth the same, through the one that the motor has: the two indices of the selection page that count for a case.
 * Strength ÷ density is the weight that a strength takes; toughness ÷ strength, squared, goes with the length of the crack that a case can stand.
 */
const GUIDES: { low: string; up: string; say(name: string): string }[] = [
  { low: 'density', up: 'strength', say: (n) => `Dashed: as much strength per weight as ${n}. Above it, the same strength weighs less.` },
  { low: 'strength', up: 'tough', say: (n) => `Dashed: a crack as long as with ${n} breaks the case. Above it, the case stands a longer one.` },
];
/**
 * The chart on a sheet of `W` × `H` px. `k`: the size of the writing, 1 for 12 px. `wide`: the width of a text. The numbers of the axes stand to the left of the box and under it, the unit of the upright one over it.
 * `now`: the option that the motor has. Its name takes the word "now" along. Null: fewer than two options have both numbers.
 */
export function chartOf(c: Choice, ax: Axis, ay: Axis, { W, H, k = 1 }: { W: number; H: number; k?: number }, wide: (text: string) => number, now = ''): Chart | null {
  const all = c.options.map((o) => ({ o, vx: ax.of(o), vy: ay.of(o) })), has = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v), have = all.filter((q): q is { o: Option; vx: number; vy: number } => has(q.vx) && has(q.vy)), without = all.filter((q) => !has(q.vx) || !has(q.vy)).map((q) => q.o); if (have.length < 2) return null;
  const box: Box = [8 * k + Math.max(14, ...have.map((q) => wide(`${sayValue(q.vy)}${ay.star?.(q.o) ? '*' : ''}`))), 17 * k, W - 6 * k, H - 19 * k], own = have.find((q) => q.o.v === now), long = box[2] - box[0], says = (q: { o: Option }, most: number) => `${briefOf(c, q.o, most)}${ax.star?.(q.o) || ay.star?.(q.o) ? '*' : ''}`, broad = (q: { o: Option }, s: string) => wide(s) + (q === own ? wide(' now') + 2 * k : 0);
  // where points crowd at the end of the lower axis, as the steels do on the density, there is room for their names to the right of them
  const across = (last?: number) => scaleOf(ax, have.map((q) => q.vx), box[0], box[2], 40 * k, 0.09 * long, last), even = have.map((q) => ({ px: across().at(q.vx), w: broad(q, says(q, 16)) })), end = Math.max(...even.map((q) => q.px)), crowd = even.filter((q) => q.px > end - 0.2 * long);
  const x = across(crowd.length > 2 ? Math.max(0.09 * long, Math.min(0.3 * long, 9 * k + Math.max(...crowd.map((q) => q.w - (end - q.px))))) : undefined), y = scaleOf(ay, have.map((q) => q.vy), box[3], box[1], Math.max(26 * k, (box[3] - box[1]) / 10), 0.07 * (box[3] - box[1]));
  const name = GUIDES.find((g) => g.low === ax.key && g.up === ay.key), line: [number, number][] = [];
  if (name && own) for (let i = 0; i <= 200; i++) { const px = box[0] + ((box[2] - box[0]) * i) / 200, py = y.at((own.vy / own.vx) * x.back(px)); if (Number.isFinite(py) && py >= box[1] && py <= box[3]) line.push([px, py]); }
  let points: Point[] = []; for (const most of [16, 12, 9]) { // if the names do not find room beside each other: another try, with more places, and with shorter names for those of the player's own
    points = have.map((q): Point => { const s = says(q, most); return { ...q, name: s, x: x.at(q.vx), y: y.at(q.vy), tx: 0, ty: 0, w: broad(q, s), line: null }; });
    apart(points, 2.3 * DOT * k); if (place(points, box, k, most, most === 16 ? 16 : 32, now)) break;
  }
  return { x, y, box, points, without, guide: line.length > 1 ? { line, say: name!.say(briefOf(c, own!.o)) } : null };
}
/** Points that lie on each other are pushed apart by a few px, until each can be seen. */
function apart(points: Point[], gap: number) {
  for (let turn = 0, moved = true; moved && turn < 60; turn++) { moved = false; points.forEach((p, i) => { for (const q of points.slice(i + 1)) { const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy), s = (gap - d) / 2; if (s < 0.005) continue; const a = d > 0.01 ? Math.atan2(dy, dx) : 0.7 * i; p.x -= s * Math.cos(a); p.y -= s * Math.sin(a); q.x += s * Math.cos(a); q.y += s * Math.sin(a); moved = true; } }); }
}
interface Spot { tx: number; ty: number; b: Box; line: Line | null; cost: number; bad: boolean } // bad: on a point that is not its own
/**
 * A place for each name. It stands beside its point where there is room. Where points crowd it moves away, with a line to its point. One name after the
 * other takes the place that disturbs the least, again and again until none wants to move. That depends on who goes first, so a few orders are tried. Then a name that
 * still disturbs chooses again together with those round it, which none of them can do alone. The best plan is kept: always the same one, by the `seed`, so that a chart looks the same each time. `round`: how many places there are round a point, at each distance. True: no name lies on another, or on a point that is not its own.
 */
function place(points: Point[], box: Box, k: number, seed: number, round: number, now: string): boolean {
  const h = LINE * k, r = DOT * k, dots = points.map((p): Box => [p.x - r - k, p.y - r - k, p.x + r + k, p.y + r + k]), off = (b: Box, p: Point) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[2]), Math.max(b[1] - p.y, 0, p.y - b[3]));
  const spots = points.map((p, me): Spot[] => {
    const out: Spot[] = [], add = (tx: number, ty: number, base: number) => {
      const b: Box = [tx - p.w / 2, ty - h / 2, tx + p.w / 2, ty + h / 2]; if (b[0] < box[0] + 1 || b[2] > box[2] || b[1] < box[1] || b[3] > box[3] - 1) return;
      const nx = Math.max(b[0], Math.min(b[2], p.x)), ny = Math.max(b[1], Math.min(b[3], p.y)), gap = off(b, p), ux = (nx - p.x) / (gap || 1), uy = (ny - p.y) / (gap || 1), line: Line | null = gap <= 9 * k ? null : [p.x + (r + 1.5 * k) * ux, p.y + (r + 1.5 * k) * uy, nx - 1.5 * k * ux, ny - 1.5 * k * uy];
      let cost = base, bad = false; points.forEach((q, j) => { if (j === me) return; if (meet(b, dots[j])) { bad = true; cost += 3000; } else if (off(b, q) < Math.min(gap + 2 * k, 14 * k)) cost += 45; if (line && through(line, dots[j])) cost += 120; }); out.push({ tx, ty, b, line, cost, bad }); // a name that stands nearer to another point would be read as the name of that one
    };
    [6.5, 11, 17, 25, 35, 47, 61, 77, 95].forEach((d, far) => { for (let i = 0; i < round; i++) { // right of the point is best, then left of it, then over and under it. The one that the motor has is the last to move away
      const cx = Math.cos((2 * i * Math.PI) / round), cy = Math.sin((2 * i * Math.PI) / round), side = Math.abs(cx) > 0.3; add(p.x + d * k * cx + (side ? (Math.sign(cx) * p.w) / 2 : 0), p.y + d * k * cy + (Math.abs(cy) > 0.3 ? Math.sign(cy) * (side ? 0.3 : 0.5) * h : 0), (far * far * 1.6 + far * 3) * (p.o.v === now ? 4 : 1) + (i === 0 ? 0 : 2 * i === round ? 0.6 : cy > 0 ? 1.2 : 1));
    } });
    for (const to of [1, -1]) for (const dy of [-5, -2.5, 2.5, 5]) add(p.x + to * (6.5 * k + p.w / 2), p.y + dy * k, to > 0 ? 0.3 : 0.8); return out; // beside the point, a little higher or lower: so the names of points that stand close over each other find room
  });
  const at = points.map(() => -1), price = (i: number, q: Spot) => { let sum = q.cost; for (let j = 0; j < at.length; j++) { if (j === i || at[j] < 0) continue; const o = spots[j][at[j]]; if (meet(q.b, o.b, AIR * k)) sum += 3000; if (q.line && through(q.line, o.b)) sum += 160; if (o.line && through(o.line, q.b)) sum += 160; if (q.line && o.line && crossed(q.line, o.line)) sum += 90; } return sum; };
  const best = (i: number) => { let b = -1, least = Infinity; spots[i].forEach((q, s) => { if (q.cost < least) { const v = price(i, q); if (v < least) { least = v; b = s; } } }); return b; };
  const first = points.map((p, i) => ({ i, near: points.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 60 * k).length })).sort((a, b) => b.near - a.near || a.i - b.i).map((q) => q.i); // the crowded ones choose first
  const next = () => (seed = (seed * 16807) % 2147483647), mixed = (all: number[]) => all.map((i) => ({ i, r: next() })).sort((a, b) => a.r - b.r).map((q) => q.i), cost = (i: number) => (at[i] < 0 ? 1e5 : price(i, spots[i][at[i]]));
  let least = Infinity, keep = at.slice(), clear = false; const quiet = () => clear && least < 5 * points.length;
  const settle = (order: number[]) => {
    for (let turn = 0, moved = true; moved && turn < 12; turn++) { moved = false; for (const i of order) { const b = best(i); if (b >= 0 && b !== at[i] && (at[i] < 0 || price(i, spots[i][b]) < cost(i) - 1e-6)) { at[i] = b; moved = true; } } }
    const sum = points.reduce((v, _, i) => v + cost(i), 0); if (sum < least - 1e-6) { least = sum; keep = at.slice(); clear = at.every((v, i) => v >= 0 && !spots[i][v].bad && at.every((t, j) => j === i || (t >= 0 && !meet(spots[i][v].b, spots[j][t].b)))); }
  };
  for (let go = 0; go < 6 && !quiet(); go++) { const order = go ? mixed(first) : first; at.fill(-1); for (const i of order) at[i] = best(i); settle(order); }
  for (let go = 0; go < 40 && !quiet(); go++) {
    keep.forEach((v, i) => { at[i] = v; }); const loud = first.map((i) => ({ i, c: cost(i) })).sort((p, q) => q.c - p.c), one = loud[next() % Math.min(6, loud.length)].i, a = spots[one][at[one]], far = (i: number) => { const b = spots[i][at[i]]; return Math.min(Math.hypot(points[i].x - points[one].x, points[i].y - points[one].y), a && b ? Math.hypot(b.tx - a.tx, b.ty - a.ty) : Infinity); };
    const some = mixed([one, ...first.filter((i) => i !== one).sort((p, q) => far(p) - far(q)).slice(0, 4 + (go % 3))]); for (const i of some) at[i] = -1; for (const i of some) at[i] = best(i); settle(mixed(first));
  }
  points.forEach((p, i) => { const s = spots[i][keep[i]]; if (s) Object.assign(p, { tx: s.tx, ty: s.ty, line: s.line }); else { p.tx = Math.max(box[0] + p.w / 2, Math.min(box[2] - p.w / 2, p.x)); p.ty = p.y; } });
  return clear;
}
/** Left and right lead to the next option along the lower axis, up and down along the upright one, so that the keys reach every point. Home and End: the first and the last along the lower axis. */
export function nextOf(chart: Chart, from: string, key: string): string | null {
  const up = key === 'ArrowUp' || key === 'ArrowDown', order = chart.points.map((p, i) => ({ v: p.o.v, at: up ? -p.y : p.x, i })).sort((p, q) => p.at - q.at || p.i - q.i), i = order.findIndex((p) => p.v === from), last = order.length - 1, to = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i < 0 ? last : i - 1, ArrowDown: i < 0 ? last : i - 1, Home: 0, End: last }[key];
  return to === undefined ? null : order[Math.max(0, Math.min(last, to))].v;
}
