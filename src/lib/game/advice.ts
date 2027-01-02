// "Is one change enough?" For a line of the order that a design misses: up to three rows of the pane, each of which can meet it alone. None is a guess. Each size goes step by
// step until the line is met, each choice of the stock is put in and fired, and review(), the judge of the check, has the last word. A change that costs another line says which
// one. The page names the rows and the lines, never the direction or the amount: to find those is the game.
//
//   adviceSteps(d, o, key)  the search in small jobs, for a worker or for the page between two pictures. Each step gives what is known by then
//   adviceFor(d, o, key)    all of it at once
//   wayOf(d, advice)        what the page says of one change: its rows, and what else happens
//   measure(d, o, key)      the number of one line without the rest of the review, because the search asks for it some hundred times
import type { BurnBack } from '../grain.ts';
import { rowAt, type Cure } from './begin.ts';
import { bothFitSteps, type BothFit } from './bothfit.ts';
import { boltRoom, boltSizes, burnBackOf, caseLimit, fieldsOf, getField, maxExpected, rangeOf, review, ringLimit, setBolts, setField, tidy, twoLevels, weakJet, type Check, type Order, type Review } from './contract.ts';
import { costOf } from './cost.ts';
import { bondOf } from './heat.ts';
import { hotWall } from './hotwall.ts';
import { looksFor, makeOf, routesFor, setMake } from './make.ts';
import { T_REF, fire, metalOf, portToThroat, propOf, type MotorDesign } from './motor.ts';
import { CHOICES, PART_NAMES, choiceOf, offered, wordsOf, type Part } from './options.ts';
import { overall } from './outline.ts';
import { ringOf } from './ringheat.ts';
import { stepOf } from './span.ts';
import { swap } from './swap.ts';

/** Another line of the order. */
export interface Lost { key: string; label: string }
/** One change. `kind`: what was moved. `d`: the motor with it, for the tests; the page never shows it. `breaks`: lines that were met and would not be. `worse`: lines that were missed and would be further off. `meets`: lines that were missed and would be met too. `dear`: so many £ more for each motor, where that is more than a tenth of its cost: a throat of pyrolytic graphite met the line on the wear alone, and cost a batch of 1,200 motors £5 million. */
export interface Advice { d: MotorDesign; kind: string; breaks: Lost[]; worse: Lost[]; meets: string[]; dear?: number }
/** The change that comes nearest, if no single one meets the line. `stop`: the line that one step more would lose; null: the size ends there, or there is no step more. `left`: the share of the gap that is still open with it, 0 if it meets the line (at the price of another). */
export interface Near extends Advice { stop: Lost | null; left: number }
/** Why nothing comes near, from what the search tried. `price`: what would bring the line close costs these other lines. `short`: the best row alone closes only a small part of the gap. `still`: no row alone brings it closer. */
export type None = { why: 'price'; lines: Lost[] } | { why: 'short' } | { why: 'still' };
/** `burst`: the motor bursts in one of the firings, and that alone cuts this line short. So the line of the burst comes first. `none`: there when no single change is enough and none comes near. */
export interface Found { key: string; list: Advice[]; near: Near | null; burst: boolean; done: boolean; none?: None; /** Where no single change is enough and none comes near: the two changes that come nearest together, by their kinds, and the motor with both (for the names of the rows and for the tests). The page names the two rows, and nothing else. */ two?: { kinds: [string, string]; d: MotorDesign }; /** Where no single change is enough without a price: the sizes that are, moved together (bothfit.ts). 'wait': they are looked for. Null: none were found. Only look() asks for them. */ both?: BothFit | 'wait' | null }
export const MOST_ADVICE = 3;
/** GAME: a change that makes the motor dearer by more than this share is said to be dear. */
const DEAR = 0.1;

/** The number of a line, as in review(). A test holds the two together. */
export function measure(d: MotorDesign, o: Order, key: string, bb?: BurnBack): number {
  if (key === 'length') return overall(d).length; if (key === 'tail') return d.tubeL ? d.tubeL * d.caseOd : 0; if (key === 'ash') return 100 * propOf(d).ash;
  const b = bb ?? burnBackOf(d), at = (tempC: number) => fire(d, { tempC }, b), held = (tempC: number) => { const f = at(tempC); return f.burst ? fire(d, { tempC, holds: true }, b) : f; };
  if (key === 'port') return portToThroat(d, b); if (key === 'nozzle') return weakJet(d, at(o.tCold), b).ratio; if (key === 'area') return at(T_REF).areaRatio;
  if (key === 'impulse') return Math.min(at(o.tHot).impulse, at(o.tCold).impulse) / 1e3; if (key === 'burst') { const f = held(o.tHot); return f.burstPressure / maxExpected(d, f).p; }
  if (key === 'thrust') return Math.max(...held(o.tHot).frames.map((q) => q.F)) / 1e3; if (key === 'heat' || key === 'skin') { const w = hotWall(d, held(o.tHot), 0, caseLimit(d, o)); return key === 'heat' ? w.peak : Math.max(w.tube.skin, w.ends.skin); }
  if (key === 'ring') { const f = held(o.tHot); return ringOf(d, f, bondOf(d, f, metalOf(d).heat).ends).peak; }
  const f = held(T_REF); if (key === 'burnMin' || key === 'burnMax') return f.action; if (key === 'wear') return 100 * ((f.frames[f.frames.length - 1].throat / d.throatD) ** 2 - 1);
  const two = twoLevels(f); return key === 'boost' ? two.boost : key === 'sustain' ? two.sustain : NaN;
}

// ---- what can be changed ----
/** A change that has a strength: `at(j)` is the motor j steps further, `at(0)` the motor itself. */
interface Lever { kind: string; least: number; most: number; at(j: number): MotorDesign }
/** What an engineer reaches for first, line by line; the other sizes come after it. At the `|` the best of what has been found can be shown, before the search is over. */
const FIRST: Record<string, string> = {
  impulse: 'length grainLength | exitD throatD nozzle insulation', area: 'slotD slotW coreD tipD valleyD d ends segments | length', burst: 'wall | throatD nozzle domeWall dome bolts pins.n pins.size', heat: 'insulation endInsulation cover | hotInsulation aftInsulation wall',
  ring: 'insertT | endInsulation aftInsulation throatD', nozzle: 'exitD | throatD', port: 'coreD valleyD d | slotD tipD throatD nozzle', length: 'coneDeg exitD | length contour profile.len dome submerged', burnMin: 'nozzle throatD | coreD slotD valleyD tipD d', burnMax: 'nozzle throatD | coreD slotD valleyD tipD d',
  wear: 'nozzle throatD | insertT', skin: 'insulation cover endInsulation | wall', thrust: 'nozzle throatD | length coreD slotD valleyD tipD d', boost: 'rear.share slotD rear.slotD rear.slotW rear.tipD rear.valleyD d |', sustain: 'rear.share d rear.slotD coreD slotD |', tail: 'tubeL |', ash: '',
};
/** The choices that can move a line. Those that never do are not fired. `!`: some do it only with a size of their own, and that is looked for too. */
const STOCK: Record<string, string> = {
  impulse: 'propellant port insul contour insert nozzles seat zones caseMat mount tips', area: 'port rear grooves tips draft', burst: 'caseMat joint closureMat propellant port tips rear', heat: 'insul caseMat zones propellant port', ring: 'coneMat closureMat insert caseMat propellant', nozzle: 'propellant insert nozzles', port: 'port draft rear tips', length: 'contour seat nozzles joint',
  burnMin: 'propellant port', burnMax: 'propellant port', wear: 'insert propellant nozzles', skin: 'insul caseMat propellant port', thrust: 'propellant port tips insert', boost: 'rear! port grooves! tips', sustain: 'rear! port grooves! tips', tail: 'seat!', ash: 'propellant',
};

/** Lines whose natural answer is another thing and not another size: there the stock is tried before the sizes. */
const THING = ['wear', 'ash', 'tail', 'burnMin', 'burnMax'];

/** The way in to a drawn throat and its two radii: each step of them is another flow through the throat, a quarter of a second, and none moves a line by much. */
const THROAT = ['profile.deg', 'profile.in', 'profile.out'];

function levers(d: MotorDesign, key: string): Lever[] {
  const all: Lever[] = [], fields = fieldsOf(d, false).filter((f) => f.key !== 'caseOd' && !THROAT.includes(f.key) && !(f.key === 'aftInsulation' && d.aftInsulation === undefined) /* it goes with the ends until it has a size of its own */);
  const size = (kind: string, name: string, to: (v: number) => MotorDesign) => { const f = fields.find((q) => q.key === name); if (!f) return; const now = getField(d, name), [lo, hi] = rangeOf(f, d), step = stepOf(f, d), n = (v: number) => Math.ceil(v / step - 1e-6); if (Number.isFinite(now)) all.push({ kind, least: -Math.max(0, n(now - lo)), most: Math.max(0, n(hi - now)), at: (j) => (j ? to(Math.min(hi, Math.max(lo, now + j * step))) : d) }); };
  for (const f of fields) size(f.key, f.key, (v) => setField(d, f.key, v));
  size('length', 'grainLength', (v) => setField(d, 'grainLength', v, false, true)); // with the nozzle, so that the pressure stays
  const k = d.exitD / d.throatD; size('nozzle', 'throatD', (v) => { const e = setField(d, 'throatD', v); return setField(e, 'exitD', k * e.throatD); }); // the throat, and the cone with it
  const thick = ['insulation', 'endInsulation', 'aftInsulation', 'hotInsulation'].filter((q) => fields.some((f) => f.key === q)), step = stepOf(fields.find((f) => f.key === 'insulation')!, d); if (thick.length > 1) all.push({ kind: 'cover', least: 0, most: 60, at: (j) => (j ? thick.reduce((e, q) => setField(e, q, getField(d, q) * (1 + (j * step) / d.insulation)), d) : d) }); // all of the insulation, by the same share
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
const FAMILY: Record<string, string> = { grainLength: 'length', throatD: 'nozzle', endInsulation: 'cover', aftInsulation: 'cover', insulation: 'cover', hotInsulation: 'cover', 'pins.n': 'bolts', 'pins.size': 'bolts', boltSize: 'bolts' };
const familyOf = (kind: string) => FAMILY[kind] ?? kind;

/** `late`: is the time up? Then the search ends with what it has. */
export function* adviceSteps(d: MotorDesign, o: Order, key: string, late: () => boolean = () => false): Generator<Found, Found> {
  const bb = burnBackOf(d), was = review(d, bb, o), line = was.checks.find((c) => c.key === key), list: Advice[] = []; let shown: Advice | null = null;
  const tell = (more: Partial<Found> = {}): Found => ({ key, list: shown ? [shown] : [], near: null, burst: false, done: false, ...more }); if (!line || line.pass) return tell({ done: true });
  const bursts = !!(was.hot.burst || was.cold.burst); if (key === 'impulse' && bursts) { const I = [o.tCold, o.tHot].map((tempC) => fire(d, { tempC, holds: true }, bb).impulse); if (Math.min(...I) >= o.impulse) return tell({ burst: true, done: true }); }
  const day = was.hot.impulse < was.cold.impulse ? o.tHot : o.tCold; // of the two days the one that counts now. The search looks at that one, and the full check at both
  const gap = (e: MotorDesign) => gapOf(key === 'impulse' ? fire(e, { tempC: day }, burnBackOf(e)).impulse / 1e3 : measure(e, o, key), key === 'heat' ? { ...line, need: caseLimit(e, o) } : key === 'ring' ? { ...line, need: ringLimit(e, o) } : line), start = gapOf(line.is, line);
  const W = o.weights, price = (r: Review, e: MotorDesign) => costOf(e, r.mass.parts, r.nominal.propMass, o.qty).total, cost = price(was, d), up = (now: number, to: number) => Math.max(0, to / now - 1);
  /** How much of a motor a change touches: the sizes by their share, a choice as a whole. */
  const moved = (e: MotorDesign, kind: string) => { const size = Object.hasOwn(e, kind) || kind in FAMILY || ['length', 'nozzle', 'cover'].includes(kind); return size ? Math.min(1, wordsOf(d, e).reduce((s, t) => { const n = t.match(/: ([\d.]+) to ([\d.]+)/); return s + (n ? Math.abs(+n[1] - +n[2]) / Math.max(+n[1], +n[2], 1e-9) : 0.5); }, 0)) : 0.6; };
  /** The full check of a motor, against that of the design. Rank, the least first: what it loses, how far it takes what is missed already, what it takes from the bid, how much it touches, and to its credit what else it meets. */
  const judge = (c: Candidate): Sure => {
    const r = review(c.d, burnBackOf(c.d), o), old = new Map(was.checks.map((q) => [q.key, q])), lost = (q: Check): Lost => ({ key: q.key, label: q.label }), others = r.checks.filter((q) => q.key !== key), off = others.filter((q) => !q.pass && old.get(q.key)?.pass !== false), further = others.filter((q) => !q.pass && old.get(q.key)?.pass === false && offBy(q) > offBy(old.get(q.key)!) + 0.02), meets = others.filter((q) => q.pass && old.get(q.key)?.pass === false);
    off.sort((a, b) => Number(b.key === 'burst') - Number(a.key === 'burst')); // a motor that bursts gives no impulse either: the burst is the news
    return { c, r, breaks: off.map(lost), worse: further.map(lost), meets: meets.map((q) => q.label), rank: off.reduce((s, q) => s + 1 + 5 * offBy(q), 0) + further.reduce((s, q) => s + 3 * (offBy(q) - offBy(old.get(q.key)!)), 0) + (W.mass * up(was.mass.total, r.mass.total)) / 12 + ((W.cost + W.days) * up(cost, price(r, c.d))) / 20 + 0.2 * moved(c.d, c.kind) - 0.12 * meets.length };
  };
  const advise = (v: Sure): Advice => { const more = price(v.r, v.c.d) - cost; return { d: v.c.d, kind: v.c.kind, breaks: v.breaks, worse: v.worse, meets: v.meets, ...(more > DEAR * cost ? { dear: more } : {}) }; };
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
      if (no || c.now(d) === q.v || late() || (c.key === 'contour' && q.v === 'drawn')) continue; /* a drawn nozzle starts as the one that is there: drawing it is for the player */ const e = c.fit === 'pressure' || (c.fit === 'strength' && key !== 'burst') ? swap(d, c, q.v).design : c.set(d, q.v), ok = tried(c.key, e); yield tell();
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
  // and if none comes near either, why: the lines that the nearest ones would cost, the first of them the dearest to have
  const dear = new Map<string, Lost>(); let any = false; const costs = (...q: Lost[]) => { for (const l of q) if (dear.size < 3) dear.set(l.key, l); };
  const weigh = (v: Sure, stop: Lost | null) => { const worth = left(v) + 0.06 * Math.min(8, v.rank), close = left(v) < 0.7, fine = (left(v) ? !wrecks(v) : v.breaks.length < 3) && !(v.r.hot.burst && !was.hot.burst); any = true; if (close && !fine) costs(...v.breaks, ...v.worse); if (close && fine && worth < least) { least = worth; near = { ...advise(v), stop, left: left(v) }; } };
  for (const v of sure.slice(0, 3)) { weigh(v, null); yield tell(); }
  for (const { c } of reach.sort((a, b) => a.gap - b.gap).slice(0, 8)) {
    if (late() && near) break; let v = judge(c), stop: Lost | null = null; yield tell();
    if (v.breaks.length && c.lever) { let a = 0, b = Math.abs(c.at), good: Sure | null = null; stop = v.breaks[0]; while (b - a > 1) { const m = (a + b) >> 1, q = judge({ ...c, d: c.lever.at(Math.sign(c.at) * m), at: Math.sign(c.at) * m }); if (q.breaks.length) { b = m; stop = q.breaks[0]; } else { a = m; good = q; } yield tell(); } if (!good) { any = true; costs(stop); continue; } v = good; }
    weigh(v, stop); yield tell();
  }
  // none comes near: which two come nearest together? Two of the nearest changes in one motor, or a choice with a size of its own. A pair counts only if it closes clearly more of the gap than either
  // alone; the best few are checked in full, and weighed like the nearest single one. Only the names of the two rows go to the page
  let two: Found['two']; if (!near) {
    const top = reach.filter((q, i, all) => all.findIndex((v) => familyOf(v.c.kind) === familyOf(q.c.kind)) === i).slice(0, 6), same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), real = 0.05 * start, pairs: { kinds: [string, string]; d: MotorDesign; g: number }[] = [];
    for (let i = 0; i < top.length && !late(); i++) for (let j = i + 1; j < top.length && !late(); j++) { const a = top[i].c, b = top[j].c; try { const e = tidy({ ...a.d, ...Object.fromEntries(Object.entries(b.d).filter(([k, v]) => !same(v, (d as unknown as Record<string, unknown>)[k]))) } as MotorDesign), g = gap(e); if (g < Math.min(top[i].gap, top[j].gap) - real) pairs.push({ kinds: [a.kind, b.kind], d: e, g }); } catch { /* two changes that do not go into one motor */ } yield tell(); }
    for (const q of top.filter((v) => !v.c.lever && CHOICES.some((c) => c.key === v.c.kind)).slice(0, 3)) { const c = choiceOf(q.c.kind), own = c.options.find((v) => v.v === c.now(q.c.d))?.sizes ?? [];
      for (const key of own) { const f = fieldsOf(q.c.d, false).find((v) => v.key === key); if (!f || late()) continue; const [lo, hi] = rangeOf(f, q.c.d), step = stepOf(f, q.c.d), n = Math.round((hi - lo) / step); let best = { g: q.gap, d: q.c.d }; for (let i = 0; i <= 6; i++) { const e = setField(q.c.d, key, lo + Math.round((n * i) / 6) * step), g = gap(e); if (g < best.g) best = { g, d: e }; yield tell(); } if (best.g < q.gap - real) pairs.push({ kinds: [q.c.kind, key], d: best.d, g: best.g }); } }
    let least = Infinity; for (const p of pairs.sort((a, b) => a.g - b.g).slice(0, 7)) { if (late() && two) break; const v = judge({ kind: p.kinds[0], d: p.d, at: 1, lever: null }), w = left(v) + 0.06 * Math.min(8, v.rank); if (w < least && !wrecks(v) && !(v.r.hot.burst && !was.hot.burst)) { least = w; two = { kinds: p.kinds, d: p.d }; } yield tell(); }
  }
  return tell({ near, done: true, ...(two ? { two } : {}), ...(near ? {} : { none: dear.size ? { why: 'price', lines: [...dear.values()] } : any ? { why: 'short' } : { why: 'still' } }) });
}
export function adviceFor(d: MotorDesign, o: Order, key: string, late?: () => boolean): Found { const s = adviceSteps(d, o, key, late); for (;;) { const r = s.next(); if (r.done) return r.value; } }

/** The longest that a search may take, ms. On a slow machine it then ends with what it has found. */
export const LONGEST = 7500;
/** And the search for sizes that go together, ms. It runs beside an answer that stands already. */
const LONGEST_BOTH = 20_000;
/** Is there a row that is enough, costs no other line and is not dear? Then nobody needs two. A motor that bursts has another line to put right first. */
export const needsBoth = (f: Found) => f.done && !f.burst && !f.list.some((a) => !a.breaks.length && !a.worse.length && !a.dear);
/** The search with pauses, for a worker and for the page: `slice` ms of work, and then a rest of `rest` ms. `tell` gets the first answer and the last one. `wanted` is asked after each rest. */
export async function look(d: MotorDesign, o: Order, key: string, q: { slice: number; rest: number; tell(f: Found): void; wanted(): boolean }) {
  const from = performance.now(), steps = adviceSteps(d, o, key, () => performance.now() - from > LONGEST); let told = 0, was = from; const rest = async () => { await new Promise((r) => setTimeout(r, q.rest)); was = performance.now(); return q.wanted(); };
  let all: Found; for (;;) { const { value: f, done } = steps.next(); all = f; if (done ? !needsBoth(f) : f.list.length > told) { told = f.list.length; q.tell(f); } if (done) break; if (performance.now() - was >= q.slice && !(await rest())) return; }
  if (!needsBoth(all)) return; if (!review(d, burnBackOf(d), o).checks.some((c) => c.key === key && !c.pass)) return q.tell(all); // it is met
  // the answer stands while the sizes that go together are looked for, with a time of their own
  q.tell({ ...all, both: 'wait' }); const again = performance.now(), fit = bothFitSteps(d, o, key, () => performance.now() - again > LONGEST_BOTH); for (;;) { const { value, done } = fit.next(); if (done) return q.tell({ ...all, both: value ?? null }); if (performance.now() - was >= q.slice && !(await rest())) return; }
}

// ---- in words ----
/** A row to go to: of the design pane, or a group of the Make pane. */
export type Row = Cure & { make?: 'route' | 'look' };
/** Each row once, however many ways lead over it. */
export const rowId = (r: Pick<Row, 'part' | 'key'>) => `${r.part} ${r.key}`, once = <T extends Pick<Row, 'part' | 'key'>>(all: T[], but: T[] = []) => all.filter((r, i) => all.findIndex((q) => rowId(q) === rowId(r)) === i && !but.some((q) => rowId(q) === rowId(r)));
const SAME: Record<string, string[]> = { length: ['grainLength'], nozzle: ['throatD'], cover: ['insulation', 'endInsulation', 'aftInsulation', 'hotInsulation'], bolts: ['bolts'], boltSize: ['bolts'] }, PANE: Part[] = ['case', 'insulation', 'charge', 'propellant', 'closure', 'throat', 'cone', 'plug', 'seal', 'motor'];
/** The rows that a change belongs to. More than one only where several have to go together. */
export function rowsOf(kind: string, d: MotorDesign): Row[] {
  if (kind === 'route' || kind === 'look') return [{ key: kind, part: 'case', choice: true, label: kind === 'route' ? 'Route of the case' : 'Inspection of the case', now: '', make: kind }];
  return (SAME[kind] ?? [kind]).flatMap((k): Row[] => { if (k === 'aftInsulation' && d.aftInsulation === undefined) return []; if (k === 'bolts') return [{ key: k, part: 'bolts', choice: false, label: 'Bolts', now: `${d.bolts!.n} × M${d.bolts!.size}` }]; for (const part of PANE) { const r = rowAt(part, k, d); if (r) return [{ ...r, label: r.label === 'Material' ? `${PART_NAMES[part]} material` : r.label === 'Shape' ? 'Cone shape' : r.label }]; } return []; }); // here the row stands without its part
}
/** One way in the answer: its rows, and what else happens, in words. Never the direction or the amount: to find those is the game. */
export interface Way { rows: Row[]; note: string }
const all = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`), named = (q: Lost[]) => all(q.map((v) => `“${v.label}”`));
/** What a mark cannot say of a change: that the nozzle goes with it. '' where it does not. */
export function withOf(d: MotorDesign, a: Pick<Advice, 'kind' | 'd'>): string { const own = ['nozzle', 'throatD', 'exitD'].includes(a.kind), sized = a.d.throatD !== d.throatD || a.d.exitD !== d.exitD; return own ? (a.kind === 'nozzle' ? 'with the exit in step' : '') : sized ? 'with the nozzle resized to keep the pressure' : ''; }
export function wayOf(d: MotorDesign, a: Advice): Way {
  const goes = withOf(d, a), w = [...(goes ? [goes] : []), ...(a.breaks.length ? [`but then ${named(a.breaks)} ${a.breaks.length > 1 ? 'are' : 'is'} missed`] : []), ...(a.worse.length ? [`${named(a.worse)} ${a.worse.length > 1 ? 'get' : 'gets'} further off`] : []), ...(a.meets.length ? [`meets ${all(a.meets.map((q) => `“${q}”`))} too`] : [])];
  return { rows: rowsOf(a.kind, d), note: w.join(', ') };
}
/** The sizes of a fit in a few words, for its key, each as its row writes it: “Charge length 945 → 960 mm, throat 52.0 → 54.3 mm with the exit in step”. */
export function bothSays(d: MotorDesign, f: Pick<BothFit, 'rows' | 'design'>): string {
  return f.rows.map(({ size, from, to, choice }, i) => { const a = rowsOf(size, d)[0] ?? rowsOf(size, f.design)[0], b = rowsOf(size, f.design)[0]; if (choice) return `${i ? `${a.label[0].toLowerCase()}${a.label.slice(1)}` : a.label}: ${b.now}`; const w = size === 'rear.share' ? 'Length of the port at the nozzle end' : (a?.label ?? size), same = a?.now === b?.now /* a step that the row does not show */, is = !a || same ? `${+from.toFixed(2)}` : a.now, unit = is.replace(/^[\d.,−\s]+/, ''); return `${i ? `${w[0].toLowerCase()}${w.slice(1)}` : w} ${(unit ? is.slice(0, -unit.length) : is).trim()} → ${!b || same ? +to.toFixed(2) : b.now}${size === 'nozzle' ? ' with the exit in step' : size === 'cover' ? ' and the rest of it in step' : ''}`; }).join(', ');
}
/** How much of the gap to the line a change closes, in words: no number, because the page never says how far to go. */
const closes = (left: number) => (left < 0.35 ? 'most of the gap' : left < 0.6 ? 'about half of the gap' : 'a part of the gap');
/**
 * Why one change is not enough, in one plain sentence made of what the search found: how far the nearest change gets and what stops it, or what the changes that would get there cost. '' where there is nothing to add.
 * It names lines, and never a direction or an amount.
 */
export function whyNot(f: Found): string {
  if (!f.done || f.burst || f.list.length) return ''; const n = f.near;
  if (n) return !n.left ? (n.breaks.length + n.worse.length ? `${n.breaks.length + n.worse.length > 1 ? 'These' : 'The two'} lines pull against each other.` : '') : n.stop ? `It closes ${closes(n.left)}, and then it would cost “${n.stop.label}”: the two lines pull against each other.` : `It closes ${closes(n.left)}, and that is as far as it goes alone.`;
  const q = f.none; return !q ? '' : q.why === 'price' ? `What would bring it close costs ${named(q.lines)}: the lines pull against each other.` : q.why === 'short' ? 'Even the best one closes only a small part of the gap.' : 'No row alone brings this line closer.';
}
