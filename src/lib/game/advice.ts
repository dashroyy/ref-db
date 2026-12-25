// "How can I meet it?" For a line of the order that a design misses: up to three single changes that meet it. None is a guess. Each size goes step by
// step until the line is met, each choice of the stock is put in and fired, and review(), the judge of the check, has the last word. A change that costs
// another line says which one. It is help to pass, not to win: the least change comes first, and what it costs in the bid stands beside it.
//
//   adviceSteps(d, o, key)  the search in small jobs, for a worker or for the page between two pictures. Each step gives what is known by then
//   adviceFor(d, o, key)    all of it at once
//   measure(d, o, key)      the number of one line without the rest of the review, because the search asks for it some hundred times
import type { BurnBack } from '../grain.ts';
import { bidOf, boltRoom, boltSizes, burnBackOf, caseLimit, fieldsOf, getField, maxExpected, rangeOf, review, setBolts, setField, twoLevels, weakJet, type Bid, type Check, type Order, type Review } from './contract.ts';
import { costOf } from './cost.ts';
import { hotWall } from './hotwall.ts';
import { looksFor, makeOf, routesFor, setMake } from './make.ts';
import { more, oneIn, pounds } from './making.ts';
import { T_REF, fire, portToThroat, propOf, type MotorDesign } from './motor.ts';
import { choiceOf, offered, wordsOf } from './options.ts';
import { overall } from './outline.ts';
import { amount, stepOf } from './span.ts';
import { swap } from './swap.ts';

/** Another line of the order, with what it would read after the change. */
export interface Lost { key: string; label: string; value: string; limit: string }
/** One change. `kind`: what was moved. `value`: the line with it, as the card writes it. `breaks`: lines that were met and would not be. `worse`: lines that were missed and would be further off. `meets`: lines that were missed and would be met too. The rest is the difference in the bid: kg and £ for each motor, days for the batch, and the share of motors lost, before and after. */
export interface Advice { d: MotorDesign; kind: string; words: string; value: string; breaks: Lost[]; worse: Lost[]; meets: string[]; mass: number; cost: number; days: number; lost: [number, number] }
/** The change that comes nearest, if no single one meets the line. `stop`: the line that one step more would lose; null: the size ends there, or there is no step more. */
export interface Near extends Advice { stop: Lost | null }
/** `burst`: the motor bursts in one of the firings, and that alone cuts this line short. So the line of the burst comes first. */
export interface Found { key: string; list: Advice[]; near: Near | null; burst: boolean; done: boolean }
export const MOST_ADVICE = 3;

/** The number of a line, as in review(). A test holds the two together. */
export function measure(d: MotorDesign, o: Order, key: string, bb?: BurnBack): number {
  if (key === 'length') return overall(d).length; if (key === 'tail') return d.tubeL ? d.tubeL * d.caseOd : 0; if (key === 'ash') return 100 * propOf(d).ash;
  const b = bb ?? burnBackOf(d), at = (tempC: number) => fire(d, { tempC }, b), held = (tempC: number) => { const f = at(tempC); return f.burst ? fire(d, { tempC, holds: true }, b) : f; };
  if (key === 'port') return portToThroat(d, b); if (key === 'nozzle') return weakJet(d, at(o.tCold), b).ratio; if (key === 'area') return at(T_REF).areaRatio;
  if (key === 'impulse') return Math.min(at(o.tHot).impulse, at(o.tCold).impulse) / 1e3; if (key === 'burst') { const f = held(o.tHot); return f.burstPressure / maxExpected(d, f).p; }
  if (key === 'thrust') return Math.max(...held(o.tHot).frames.map((q) => q.F)) / 1e3; if (key === 'heat' || key === 'skin') { const w = hotWall(d, held(o.tHot), 0, caseLimit(d, o)); return key === 'heat' ? w.peak : Math.max(w.tube.skin, w.ends.skin); }
  const f = held(T_REF); if (key === 'burnMin' || key === 'burnMax') return f.action; if (key === 'wear') return 100 * ((f.frames[f.frames.length - 1].throat / d.throatD) ** 2 - 1);
  const two = twoLevels(f); return key === 'boost' ? two.boost : key === 'sustain' ? two.sustain : NaN;
}

// ---- what can be changed ----
/** A change that has a strength: `at(j)` is the motor j steps further, `at(0)` the motor itself. */
interface Lever { kind: string; least: number; most: number; at(j: number): MotorDesign }
/** What an engineer reaches for first, line by line; the other sizes come after it. At the `|` the best of what has been found can be shown, before the search is over. */
const FIRST: Record<string, string> = {
  impulse: 'length grainLength | exitD throatD nozzle insulation', area: 'slotD slotW coreD tipD valleyD d ends segments | length', burst: 'wall | throatD nozzle domeWall dome bolts pins.n pins.size', heat: 'insulation endInsulation cover | hotInsulation wall',
  nozzle: 'exitD | throatD', port: 'coreD valleyD d | slotD tipD throatD nozzle', length: 'coneDeg exitD | length contour dome submerged', burnMin: 'nozzle throatD | coreD slotD valleyD tipD d', burnMax: 'nozzle throatD | coreD slotD valleyD tipD d',
  wear: 'nozzle throatD |', skin: 'insulation cover endInsulation | wall', thrust: 'nozzle throatD | length coreD slotD valleyD tipD d', boost: 'rear.share slotD rear.slotD rear.slotW rear.tipD rear.valleyD d |', sustain: 'rear.share d rear.slotD coreD slotD |', tail: 'tubeL |', ash: '',
};
/** The choices that can move a line. Those that never do are not fired. `!`: some do it only with a size of their own, and that is looked for too. */
const STOCK: Record<string, string> = {
  impulse: 'propellant port insul contour insert nozzles seat zones caseMat mount tips', area: 'port rear grooves tips draft', burst: 'caseMat joint closureMat propellant port tips rear', heat: 'insul caseMat zones propellant port', nozzle: 'propellant insert nozzles', port: 'port draft rear tips', length: 'contour seat nozzles joint',
  burnMin: 'propellant port', burnMax: 'propellant port', wear: 'insert propellant nozzles', skin: 'insul caseMat propellant port', thrust: 'propellant port tips insert', boost: 'rear! port grooves! tips', sustain: 'rear! port grooves! tips', tail: 'seat!', ash: 'propellant',
};

/** Lines whose natural answer is another thing and not another size: there the stock is tried before the sizes. */
const THING = ['wear', 'ash', 'tail', 'burnMin', 'burnMax'];

function levers(d: MotorDesign, key: string): Lever[] {
  const all: Lever[] = [], fields = fieldsOf(d, false).filter((f) => f.key !== 'caseOd');
  const size = (kind: string, name: string, to: (v: number) => MotorDesign) => { const f = fields.find((q) => q.key === name); if (!f) return; const now = getField(d, name), [lo, hi] = rangeOf(f, d), step = stepOf(f, d), n = (v: number) => Math.ceil(v / step - 1e-6); if (Number.isFinite(now)) all.push({ kind, least: -Math.max(0, n(now - lo)), most: Math.max(0, n(hi - now)), at: (j) => (j ? to(Math.min(hi, Math.max(lo, now + j * step))) : d) }); };
  for (const f of fields) size(f.key, f.key, (v) => setField(d, f.key, v));
  size('length', 'grainLength', (v) => setField(d, 'grainLength', v, false, true)); // with the nozzle, so that the pressure stays
  const k = d.exitD / d.throatD; size('nozzle', 'throatD', (v) => { const e = setField(d, 'throatD', v); return setField(e, 'exitD', k * e.throatD); }); // the throat, and the cone with it
  const thick = ['insulation', 'endInsulation', 'hotInsulation'].filter((q) => fields.some((f) => f.key === q)), step = stepOf(fields.find((f) => f.key === 'insulation')!, d); if (thick.length > 1) all.push({ kind: 'cover', least: 0, most: 60, at: (j) => (j ? thick.reduce((e, q) => setField(e, q, getField(d, q) * (1 + (j * step) / d.insulation)), d) : d) }); // all of the insulation, by the same share
  if ((d.joint ?? 'flange') === 'flange' && d.bolts) { const b = d.bolts; all.push({ kind: 'bolts', least: 4 - b.n, most: boltRoom(d, b.size) - b.n, at: (j) => (j ? setBolts(d, { n: b.n + j }) : d) }); }
  const order = (FIRST[key] ?? '').split(' ').filter((q) => q !== '|'), at = (q: Lever) => { const i = order.indexOf(q.kind); return i < 0 ? order.length : i; }; return all.sort((a, b) => at(a) - at(b));
}

// ---- the search ----
interface Candidate { kind: string; d: MotorDesign; at: number; lever: Lever | null } // at: how many steps
interface Sure { c: Candidate; r: Review; breaks: Lost[]; worse: Lost[]; meets: string[]; rank: number }
const gapOf = (is: number, q: Pick<Check, 'better' | 'need'>) => (Number.isNaN(is) ? Infinity : q.better === 'more' ? q.need - is : is - q.need); // 0 or less: the line is met
/** How far a line is off, as a share of what it asks for. */
const offBy = (c: Check) => Math.min(9, Math.max(0, gapOf(c.is, c)) / (Math.abs(c.need) || 1));
/** A size belongs to a family: three advices should be three ideas, and not three ways to say one. */
const FAMILY: Record<string, string> = { grainLength: 'length', throatD: 'nozzle', endInsulation: 'cover', insulation: 'cover', hotInsulation: 'cover', 'pins.n': 'bolts', 'pins.size': 'bolts', boltSize: 'bolts' };
const familyOf = (kind: string) => FAMILY[kind] ?? kind;

/** What differs, as the card says it: "Wall 1.2 → 1.4 mm". A nozzle that was only sized with the change is named in short. */
export function sayChange(a: MotorDesign, b: MotorDesign, kind = ''): string {
  const w = wordsOf(a, b).map((t) => t.replace(/^(.*?): (.*) to (.*)$/, (_, what: string, x: string, y: string) => (/^[−\d.]+$/.test(x) ? `${what} ${x} → ${y}` : what === 'Propellant' ? `${x} → ${y.replace('Propellant ', '')}` : `${what}: ${x} → ${y}`)).replace('Insulation, thickness', 'Insulation').replace('Case, material', 'Case material')).map((t, _, all) => (all.length > 1 ? t.replace(/^Route of the case: .* → (.)/, (_m, c: string) => c.toLowerCase()) : t)), own = (t: string) => !/^(Throat|Exit) diameter /.test(t);
  const main = ['nozzle', 'throatD', 'exitD'].includes(kind) ? w : w.filter(own), rest = w.length - main.length; if (!main.length) return w.join(', ');
  return `${main.length > 3 ? `${main.slice(0, 2).join(', ')}, and ${main.length - 2} more sizes` : main.join(', ').replace(/(Insulation .*), Insulation /, '$1, ')}${!rest ? '' : kind === 'nozzles' ? ', sized to suit' : ', with a nozzle to suit'}`;
}

/** `late`: is the time up? Then the search ends with what it has. */
export function* adviceSteps(d: MotorDesign, o: Order, key: string, late: () => boolean = () => false): Generator<Found, Found> {
  const bb = burnBackOf(d), was = review(d, bb, o), line = was.checks.find((c) => c.key === key), list: Advice[] = []; let shown: Advice | null = null;
  const tell = (more: Partial<Found> = {}): Found => ({ key, list: shown ? [shown] : [], near: null, burst: false, done: false, ...more }); if (!line || line.pass) return tell({ done: true });
  const bursts = !!(was.hot.burst || was.cold.burst); if (key === 'impulse' && bursts) { const I = [o.tCold, o.tHot].map((tempC) => fire(d, { tempC, holds: true }, bb).impulse); if (Math.min(...I) >= o.impulse) return tell({ burst: true, done: true }); }
  const day = was.hot.impulse < was.cold.impulse ? o.tHot : o.tCold; // of the two days the one that counts now. The search looks at that one, and the full check at both
  const gap = (e: MotorDesign) => gapOf(key === 'impulse' ? fire(e, { tempC: day }, burnBackOf(e)).impulse / 1e3 : measure(e, o, key), key === 'heat' ? { ...line, need: caseLimit(e, o) } : line), start = gapOf(line.is, line);
  const bid = bidOf(d, o, bb), W = o.weights, price = (r: Review, e: MotorDesign) => costOf(e, r.mass.parts, r.nominal.propMass, o.qty).total, cost = price(was, d), up = (now: number, to: number) => Math.max(0, to / now - 1);
  /** How much of a motor a change touches: the sizes by their share, a choice as a whole. */
  const moved = (e: MotorDesign, kind: string) => { const size = Object.hasOwn(e, kind) || kind in FAMILY || ['length', 'nozzle', 'cover'].includes(kind); return size ? Math.min(1, wordsOf(d, e).reduce((s, t) => { const n = t.match(/: ([\d.]+) to ([\d.]+)/); return s + (n ? Math.abs(+n[1] - +n[2]) / Math.max(+n[1], +n[2], 1e-9) : 0.5); }, 0)) : 0.6; };
  /** The full check of a motor, against that of the design. Rank, the least first: what it loses, how far it takes what is missed already, what it takes from the bid, how much it touches, and to its credit what else it meets. */
  const judge = (c: Candidate): Sure => {
    const r = review(c.d, burnBackOf(c.d), o), old = new Map(was.checks.map((q) => [q.key, q])), lost = (q: Check): Lost => ({ key: q.key, label: q.label, value: q.value, limit: q.limit }), others = r.checks.filter((q) => q.key !== key), off = others.filter((q) => !q.pass && old.get(q.key)?.pass !== false), further = others.filter((q) => !q.pass && old.get(q.key)?.pass === false && offBy(q) > offBy(old.get(q.key)!) + 0.02), meets = others.filter((q) => q.pass && old.get(q.key)?.pass === false);
    off.sort((a, b) => Number(b.key === 'burst') - Number(a.key === 'burst')); // a motor that bursts gives no impulse either: the burst is the news
    return { c, r, breaks: off.map(lost), worse: further.map(lost), meets: meets.map((q) => q.label), rank: off.reduce((s, q) => s + 1 + 5 * offBy(q), 0) + further.reduce((s, q) => s + 3 * (offBy(q) - offBy(old.get(q.key)!)), 0) + (W.mass * up(was.mass.total, r.mass.total)) / 12 + ((W.cost + W.days) * up(cost, price(r, c.d))) / 20 + 0.2 * moved(c.d, c.kind) - 0.12 * meets.length };
  };
  const advise = (v: Sure): Advice => { const e = v.c.d, b: Bid = bidOf(e, o, burnBackOf(e)); return { d: e, kind: v.c.kind, words: sayChange(d, e, v.c.kind), value: v.r.checks.find((q) => q.key === key)!.value, breaks: v.breaks, worse: v.worse, meets: v.meets, mass: b.mass - bid.mass, cost: b.cost - bid.cost, days: b.days - bid.days, lost: [bid.lost, b.lost] }; };
  const sure: Sure[] = [], reach: { c: Candidate; gap: number }[] = [], confirm = (c: Candidate) => { const v = judge(c); if (v.r.checks.find((q) => q.key === key)?.pass) sure.push(v); };
  const best = () => { const v = sure.sort((a, b) => a.rank - b.rank)[0]; if (!shown && v && !v.breaks.length && v.rank < 0.35) shown = advise(v); }; // only one that will still be good when all is known

  /** The sizes, each to both sides: in steps that double, and then back to the first step that is enough. */
  function* sizes(): Generator<Found> { const stage = new Set((FIRST[key] ?? '').split('|')[0].split(' ')); let early = true; for (const l of levers(d, key)) {
    if (late() || new Set(sure.filter((v) => !v.breaks.length && v.rank < 0.25).map((v) => familyOf(v.c.kind))).size >= MOST_ADVICE) break; if (early && !stage.has(l.kind)) { early = false; best(); yield tell(); } // three good ideas are enough of this kind
    let most = { j: 0, gap: start }, met = 0, moves = true;
    for (const way of [1, -1]) {
      const end = way > 0 ? l.most : -l.least; if (end < 1 || !moves) continue;
      for (let j = 1, last = 0, tries = 0; ; j *= 2) {
        const n = Math.min(j, end), g = gap(l.at(way * n)); tries++; yield tell(); if (n === 1 && Math.abs(g - start) < 1e-9) { moves = false; break; } if (g < most.gap - 1e-9) most = { j: way * n, gap: g };
        if (g <= 0) { let a = last, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (gap(l.at(way * m)) <= 0) b = m; else a = m; yield tell(); } if (!met || b < Math.abs(met)) met = way * b; break; }
        if (n === end || (tries > 2 && Math.sign(most.j) !== way) || late()) break; last = n;
      }
    }
    if (met) { confirm({ kind: l.kind, d: l.at(met), at: met, lever: l }); yield tell(); } else if (most.j) reach.push({ c: { kind: l.kind, d: l.at(most.j), at: most.j, lever: l }, gap: most.gap });
  } }
  const tried = (kind: string, e: MotorDesign) => { if (e === d) return false; const g = gap(e), c: Candidate = { kind, d: e, at: 1, lever: null }; if (g <= 0) confirm(c); else reach.push({ c, gap: g }); return g <= 0; };
  /** The choices of the stock, and the ways to make the case. */
  function* stock(): Generator<Found> { for (const name of (STOCK[key] ?? '').split(' ').filter(Boolean)) {
    const c = choiceOf(name.replace('!', '')); if (c.shown && !c.shown(d)) continue;
    for (const { option: q, no } of offered(c, d, o)) {
      if (no || c.now(d) === q.v || late()) continue; const e = c.fit === 'pressure' || (c.fit === 'strength' && key !== 'burst') ? swap(d, c, q.v).design : c.set(d, q.v), ok = tried(c.key, e); yield tell();
      if (!ok && name.endsWith('!')) for (const own of q.sizes ?? []) { // the size that comes with it, from end to end
        const f = fieldsOf(e, false).find((v) => v.key === own); if (!f || late()) continue; const [lo, hi] = rangeOf(f, e), step = stepOf(f, e), n = Math.round((hi - lo) / step), at = (i: number) => setField(e, own, lo + i * step), jump = Math.max(1, Math.ceil(n / 10)); let from = 0, least = Infinity;
        for (let i = 0; i <= n; i += jump) { const g = gap(at(i)); if (g < least) { least = g; from = i; } yield tell(); } if (least < Infinity) tried(c.key, at(from)); yield tell();
      }
    }
  } if (key === 'burst' && !late()) { const m = makeOf(d); for (const look of looksFor(m.route)) if (look !== m.look) tried('look', setMake(d, { look })); yield tell(); for (const route of routesFor(d.caseMat ?? 'd6ac')) if (route !== m.route) tried('route', setMake(d, { route })); yield tell(); if ((d.joint ?? 'flange') === 'flange' && d.bolts) for (const s of boltSizes(d)) if (s > d.bolts.size) tried('boltSize', setBolts(d, { size: s })); yield tell(); } }
  for (const part of THING.includes(key) ? [stock, sizes] : [sizes, stock]) { yield* part(); best(); yield tell(); }

  // the best of each family. What was shown first stays first. A change that wrecks another line is no advice, and one with a price in another line does not stand beside two without
  const wrecks = (v: Sure) => v.breaks.length > 2 || v.r.checks.some((q) => { const old = was.checks.find((c) => c.key === q.key), more = offBy(q) - (old ? offBy(old) : 0); return q.key !== key && more > (v.breaks.some((b) => b.key === q.key) ? 0.35 : 0.45); }); if (shown) list.push(shown);
  for (const v of sure.sort((a, b) => a.rank - b.rank)) { if (list.length >= MOST_ADVICE || (list.length && v.rank > sure[0].rank + 0.6)) break; if (wrecks(v) || list.some((q) => familyOf(q.kind) === familyOf(v.c.kind)) || (v.breaks.length && list.filter((q) => !q.breaks.length).length > 1)) continue; list.push(advise(v)); yield tell(); }
  if (list.length) return tell({ list, done: true });

  // none meets it, or only at the ruin of another line: which comes nearest, and what does it run up against? A size goes only as far as it loses nothing
  let near: Near | null = null, least = Infinity; const left = (v: Sure) => offBy(v.r.checks.find((q) => q.key === key)!) / offBy(line);
  const weigh = (v: Sure, stop: Lost | null) => { const worth = left(v) + 0.06 * Math.min(8, v.rank); if (left(v) < 0.7 && worth < least && (left(v) ? !wrecks(v) : v.breaks.length < 3) && !(v.r.hot.burst && !was.hot.burst)) { least = worth; near = { ...advise(v), stop }; } };
  for (const v of sure.slice(0, 3)) { weigh(v, null); yield tell(); }
  for (const { c } of reach.sort((a, b) => a.gap - b.gap).slice(0, 8)) {
    if (late() && near) break; let v = judge(c), stop: Lost | null = null; yield tell();
    if (v.breaks.length && c.lever) { let a = 0, b = Math.abs(c.at), good: Sure | null = null; stop = v.breaks[0]; while (b - a > 1) { const m = (a + b) >> 1, q = judge({ ...c, d: c.lever.at(Math.sign(c.at) * m), at: Math.sign(c.at) * m }); if (q.breaks.length) { b = m; stop = q.breaks[0]; } else { a = m; good = q; } yield tell(); } if (!good) continue; v = good; }
    weigh(v, stop); yield tell();
  }
  return tell({ near, done: true });
}
export function adviceFor(d: MotorDesign, o: Order, key: string, late?: () => boolean): Found { const s = adviceSteps(d, o, key, late); for (;;) { const r = s.next(); if (r.done) return r.value; } }

/** The longest that a search may take, ms. On a slow machine it then ends with what it has found. */
export const LONGEST = 7500;
/** The search with pauses, for a worker and for the page: `slice` ms of work, and then a rest of `rest` ms. `tell` gets the first answer and the last one. `wanted` is asked after each rest. */
export async function look(d: MotorDesign, o: Order, key: string, q: { slice: number; rest: number; tell(f: Found): void; wanted(): boolean }) {
  const from = performance.now(), steps = adviceSteps(d, o, key, () => performance.now() - from > LONGEST); let told = 0, was = from;
  for (;;) { const { value: f, done } = steps.next(); if (done || f.list.length > told) { told = f.list.length; q.tell(f); } if (done) return; if (performance.now() - was < q.slice) continue; await new Promise((r) => setTimeout(r, q.rest)); if (!q.wanted()) return; was = performance.now(); }
}

// ---- in words ----
const kilos = (v: number) => (v < 0.95 ? `${Number(v.toPrecision(1))} kg` : `${amount(v)} kg`); // under a kilogram one digit is enough, and it is all that the search is good for
/** What a change does to the bid: "+0.5 kg, +£20, +2 days". What stays the same is not named, unless all of it does. More motors lost are named only if it is a good many more. */
export function sayPrice(a: Pick<Advice, 'mass' | 'cost' | 'days' | 'lost'>): string {
  const w = [more(a.mass, kilos), more(a.cost, pounds), more(a.days, (v) => `${Math.round(v)} day${Math.round(v) === 1 ? '' : 's'}`)].filter((t) => t !== 'same'), [was, is] = a.lost; if (is > 1.3 * was && is - was > 0.003) w.push(`${oneIn(is)} lost, not ${oneIn(was)}`);
  return w.length ? w.join(', ') : 'Mass, cost and days stay the same';
}
const lineIn = (q: Lost) => `${q.label}, ${q.value} (${q.limit})`, all = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);
/** What it does to the other lines of the order, a sentence for each kind. `bad`: a line is lost. */
export const sayOthers = (a: Advice): { text: string; bad: boolean }[] => [...(a.meets.length ? [{ text: `${all(a.meets)} ${a.meets.length > 1 ? 'are' : 'is'} met too.`, bad: false }] : []), ...(a.breaks.length ? [{ text: `Then not met: ${a.breaks.map(lineIn).join('; ')}.`, bad: true }] : []), ...(a.worse.length ? [{ text: `Further off: ${a.worse.map(lineIn).join('; ')}.`, bad: true }] : [])];
