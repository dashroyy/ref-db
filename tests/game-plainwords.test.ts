// The words of the contracts: somebody who knows nothing about rocket motors has to understand at once what to design. Every text that a contract can have is held to it: those written by hand, the 36 uses of the drawn ones with every
// demand that they can have, and some that are really drawn. And every number in the words is the number of the line that is checked.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { batchPays } from '../src/lib/game/company.ts';
import { CONTRACT, SANDBOX, burnBackOf, choose, linesOf, setField, type Extra, type Order } from '../src/lib/game/contract.ts';
import { COUNTED, DESIGN, FIT_MIN, NOTES, ROOM_MIN, SHOULD, USES, WINS, WORDS_SAY, goalsOf, holdsUp, letterOf, plainText, reqIdOf, sayDemand, sayWhy, winsOf } from '../src/lib/game/contractwords.ts';
import { LINE_NAMES, LINE_WORDS, nameOfLine, sayLimit, type LineName } from '../src/lib/game/linenames.ts';
import { MISSIONS, SPECIALS, benchOf } from '../src/lib/game/missions.ts';
import { BRIEFS, CUSTOMERS, LEVELS, codeFor, makeOrder, type BriefKey } from '../src/lib/game/orders.ts';
import { aboutOf } from '../src/lib/game/desk.ts';
import { NAMES, RULES } from '../src/lib/game/score.ts';
import { WEIGHED } from '../src/lib/game/begin.ts';
import { filmOf, onceAt, portSays } from '../src/lib/game/film.ts';
import { ROUTES, looksFor, makeOf, setMake, waysOf } from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { AWARDS } from '../src/lib/game/awards.ts';
import { NEWS } from '../src/lib/game/news.ts';
import { STYLES } from '../src/lib/game/styles.ts';

/** Words of the trade that no contract may use, and what to say in their place. */
const JARGON: [word: RegExp, say: string][] = [
  [/\bimpulses?\b/i, 'push, or total push'], [/\bthrust\b/i, 'push'], [/\bburst (factor|pressure)|\bmaximum expected|\bsafety factor/i, 'it can hold so many times its highest pressure'], [/\bports?\b/i, 'the hole through the charge'], [/\bthroats?\b/i, 'the opening of the nozzle'],
  [/\bwebs?\b/i, 'the way that the flame has to burn'], [/\bgrains?\b/i, 'the charge'], [/\berosi(ve|on)\b/i, 'wear'], [/\bexpansion\b/i, 'the shape of the nozzle'], [/\bskirts?\b/i, 'the end of the tube'], [/\bblow-?downs?\b|\btail-?off\b/i, 'the end of the push'], [/\bstages?\b/i, 'first motor, upper motor'], [/\bpayloads?\b/i, 'what the rocket carries, and what that is'],
  [/\bboost(ers?|s)?\b/i, 'strong start, first motor'], [/\bsustain(er)?\b/i, 'steady push after the start'], [/\baction time\b|\bburn time\b/i, 'how long it pushes'], [/\bchamber pressure\b|\bpeak pressure\b/i, 'its highest pressure'], [/\bpropellants?\b/i, 'the charge'], [/\bliners?\b|\binhibit/i, 'the rubber inside'], [/\binsulat/i, 'the rubber inside'], [/\bclosures?\b/i, 'the lid'],
  [/\bacceptance\b|\bqualif/i, 'the customer takes the motors'], [/\bdemonstration\b|\bdemonstrator\b/i, 'test'], [/\bscatter\b|\btolerances?\b|\bdispersion\b/i, 'no two motors are the same'], [/\bspecifi(ed|cation)|\bspec\b|\brequirements?\b|\bcompliance\b/i, 'what it must do'], [/\bbids?\b|\btenders?\b/i, 'offer'], [/\bratios?\b|÷/i, 'so many times'], [/\bconditioned\b|\bconditioning\b/i, 'on a cold or a hot day'], [/\bnominal\b|\bamplitude\b|\binterface\b|\benvelope\b|\bmass fraction\b|\bmargins?\b/i, 'an everyday word'], [/[≥≤⌀σ]/, 'at least, at most, wide'], [/\b(MEOP|RSS|FOS|NDT|Isp)\b/, 'the thing itself'],
];
/** Nothing in this game is a weapon. */
const NEVER = /\b(weapons?|missiles?|warheads?|targets?|munitions?|ammunition|bombs?|guid(ed|ance)|homing|intercept\w*|army|navy|military|defen[cs]e|soldiers?|enem(y|ies)|combat|fire at|shoot\w*|artillery)\b/i;
const AMERICAN = /\b(?!(?:size|prize|seize)[sd]?\b)(color|center|meter|gray|aluminum|fiber|mold|program(?!m)|\w+(ize|izes|ized|izing))\b/i;
const flat = (s: string) => s.replace(/\u00a0/g, ' '), count = (s: string) => flat(s).split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length, sentences = (s: string) => flat(s).split(/(?<=[.!?])\s+/).filter(Boolean);
/** The parts of a contract that are read as one sentence each. */
const partsOf = (o: Order) => { const l = letterOf(o); return [...l.who, ...l.must.flatMap((d) => [d.shall, ...(d.why ? [sayWhy(d)] : [])]), ...l.may, ...l.goals.flatMap((g) => [g.should, g.counts]), ...l.notes].flatMap(sentences); };
/** What is read at a glance: who, the requirements without their reasons, what the supplier may do, and the goals. The reasons and the notes fold. The two checks that are the same for every motor were not counted
 * before either, when they stood as one small paragraph under the list. */
const glanceOf = (o: Order) => { const l = letterOf(o); return [o.title, ...l.who, ...l.must.filter((d) => d.key !== 'port' && d.key !== 'nozzle').map((d) => d.shall), ...l.may, ...l.goals.map((g) => g.should)].join(' '); }, notesOf = (o: Order) => { const l = letterOf(o); return [...l.must.map((d) => sayWhy(d)), ...l.notes].join(' '); };
const MOST = 20, USUAL = 15; // words in one sentence: the longest one that there may be, and the average of a contract
const WRITTEN = [CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order)];

/** Orders as they can be drawn: each kind, each of its uses, each level, with every special demand that it may have, and numbers of the usual size. Only the words are of interest, so nothing is worked out. */
const DRAWN: Order[] = (() => {
  let s = 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, within = (a: number, b: number, step: number) => +(Math.round((a + (b - a) * r()) / step) * step).toFixed(3), out: Order[] = [];
  const LIMIT: Record<Extra['key'], () => number> = { ash: () => 0.06, length: () => within(700, 3400, 10), burnMin: () => within(3, 25, 0.1), burnMax: () => within(1.5, 8, 0.1), wear: () => within(3, 20, 0.5), skin: () => within(85, 140, 1), thrust: () => within(8, 240, 1), boost: () => within(1.9, 2.4, 0.1), sustain: () => 2, tail: () => within(100, 420, 5) };
  for (const [key, uses] of Object.entries(USES) as [BriefKey, (typeof USES)[BriefKey]][]) for (const [n, u] of uses.entries()) for (const level of [1, 2, 3] as const) {
    const B = BRIEFS[key], own = B.own ?? [], more = (B.more ?? (['length', 'wear', 'skin', 'thrust'] as Extra['key'][])).filter((k) => !own.includes(k)), T = [[-20, 50], [-40, 60], [-54, 71]][level - 1];
    for (const k of [[], ...more.map((v) => [v]), more]) out.push({ ...CONTRACT, code: codeFor(level, 1 + n), level, seed: 1 + n, customer: B.customer, brief: key, ...u, od: within(110, 310, 10), qty: within(B.qty[0], B.qty[1], 1), tCold: B.temps?.[0] ?? T[0], tHot: B.temps?.[1] ?? T[1], impulse: 1000 * within(11, 640, 1), burstFactor: B.factors[Math.floor(r() * B.factors.length)], ...(B.noPrint ? { noPrint: true as const } : {}), tCase: [120, 150, 165, 180][Math.floor(r() * 4)], tRing: level === 3 && n % 2 ? 200 : 250, areaRatio: own.includes('boost') || B.ports === 'end' ? 9 : within(1.15, 2, 0.05), extra: [...own, ...k].map((q) => ({ key: q, limit: LIMIT[q]() })), weights: B.weights });
  }
  return out;
})();

function plain(o: Order, name: string) {
  const all = partsOf(o), text = [o.title, ...all].join(' ');
  for (const [word, say] of JARGON) assert.doesNotMatch(text, word, `${name}: say “${say}”`); assert.doesNotMatch(text, NEVER, name); assert.doesNotMatch(text, AMERICAN, name); assert.doesNotMatch(flat(text), /(^|[\s(])-\d|--|\bTBD\b|undefined|NaN|\s{2}/, `${name}: a true minus, and no gap`);
  for (const p of all) assert.ok(count(p) <= MOST, `${name}, ${count(p)} words: ${p}`);
  const long = all.map(count); assert.ok(long.reduce((a, b) => a + b, 0) / long.length <= USUAL, `${name}: ${long}`);
  // who and what for in at most two short sentences, and a title that says what it is
  assert.ok(o.text.length <= 2 && o.text.every((t) => sentences(t).length === 1 && t.endsWith('.')), `${name}: ${o.text}`); assert.match(o.text.join(' '), /\b(motors?|yours)\b/i, name); assert.ok(o.title.length <= 42 && count(o.title) <= 9, o.title);
}

test('every contract that is written by hand: plain words, short sentences, readable at a glance', () => {
  for (const o of WRITTEN) { plain(o, o.code); const n = count(glanceOf(o)); assert.ok(n <= 185, `${o.code}: ${n} words`); assert.ok(count(notesOf(o)) <= 120, `${o.code}: ${count(notesOf(o))} words of reasons and notes, which fold`); }
  // what the player begins with: “You start with …”, and not what to do about it
  for (const { order } of [...MISSIONS, ...SPECIALS]) { const b = benchOf(order.code); assert.match(b, /^You start with /, order.code); for (const s of sentences(b)) assert.ok(count(s) <= MOST, s); assert.ok(count(b) <= 30, `${order.code}: ${count(b)}`); for (const [word, say] of JARGON.filter(([w]) => !w.test('propellant'))) assert.doesNotMatch(b, word, `${order.code}: ${say}`); }
  for (const s of SPECIALS) { const all = [s.about.replace(/^Special: /, ''), s.learnt, s.why, s.how]; for (const t of all) { for (const q of sentences(t)) assert.ok(count(q) <= MOST, `${s.code}: ${q}`); for (const [word, say] of JARGON.filter(([w]) => !w.test('propellant'))) assert.doesNotMatch(t, word, `${s.code}: ${say}`); } assert.ok(count(s.why) <= 45 && count(s.how) <= 45, s.code); } // what a special contract taught
  assert.match(benchOf('0-demo'), /^You start with /); assert.equal(benchOf('1-abc'), benchOf('0-demo'));
});

test('every contract that can be drawn: all 36 uses at each level, with every special demand', () => {
  assert.equal(Object.values(USES).flat().length, 36); assert.ok(DRAWN.length >= 400, `${DRAWN.length}`); assert.deepEqual(Object.keys(USES).sort(), Object.keys(BRIEFS).sort());
  const seen = new Set<string>(); for (const o of DRAWN) { plain(o, `${o.brief}, ${o.title}`); for (const e of o.extra) seen.add(e.key); const n = count(glanceOf(o)); assert.ok(n <= 245, `${o.title}: ${n} words with ${o.extra.length} special demands`); assert.ok(count(notesOf(o)) <= 150, `${o.title}: ${count(notesOf(o))} words of reasons and notes`); }
  assert.equal(seen.size, 10, 'every special demand that there is'); assert.equal(new Set(Object.values(USES).flat().map((u) => u.title)).size, 36, 'no two uses with one name');
});

test('one pattern, as in a requirement document: each requirement one sentence with one “shall”, each goal one with “should”, and the reason apart', () => {
  assert.equal(DESIGN, 'Requirements'); assert.equal(WINS, 'Goals'); assert.equal(NOTES, 'Notes'); assert.match(WORDS_SAY, /^“shall” is binding: .* “should” is wanted, and scored\.$/);
  // the subject is the thing: the motor, a part of it, or the supplier
  const SUBJECT = /^(After the start, the push|At the nozzle’s end the jet|The (motor|case|supplier|burning surface inside|tube round the fuel|outside of that tube|exhaust|gas|hole through the fuel)) shall /, n = (t: string, w: RegExp) => (flat(t).match(w) ?? []).length;
  for (const o of [...WRITTEN, ...DRAWN]) {
    const l = letterOf(o); for (const [i, d] of l.must.entries()) {
      assert.equal(n(d.shall, /\bshall\b/g), 1, `${o.code} ${d.id}: one “shall” in “${d.shall}”`); assert.equal(n(d.shall, /\b(must|should|will|may|has to|have to)\b/g), 0, d.shall); assert.match(flat(d.shall), SUBJECT, d.shall); assert.equal(sentences(d.shall).length, 1, d.shall); assert.match(d.shall, /\.$/); assert.ok(count(d.shall) <= MOST, d.shall);
      assert.match(d.shall, /\d|one motor|shall not be 3D-printed/, `${d.shall}: a number that can be checked`); assert.equal(d.id, `R${i + 1}`, 'numbered in the order of the list'); assert.ok(d.name && count(d.name) <= 6 && !/shall|must/.test(d.name), d.name); assert.ok(d.brief && !/[.:]$/.test(d.brief), d.brief);
      // the reason stands apart, as a note: no “because” before it, no full stop of its own, and no word that binds
      if (d.why) { assert.ok(!/^because |\.$|\b(shall|must)\b/.test(d.why), d.why); assert.match(sayWhy(d), /^Why: [a-z0-9“].*\.$/, d.why); assert.ok(count(sayWhy(d)) <= MOST, d.why); } else assert.equal(sayWhy(d), '');
      assert.equal(sayDemand(d), d.shall); assert.equal(sayDemand(d, true), `${d.name}: ${d.brief}`);
    }
    assert.equal(new Set(l.must.map((d) => d.key)).size, l.must.length, 'each requirement once'); assert.ok(l.must.filter((d) => d.why).length >= Math.min(3, l.must.length - 3), `${o.title}: reasons`); assert.ok(l.must.length >= 8 && l.must.length <= 16, `${o.title}: ${l.must.length}`);
    // the number of motors is the last requirement, and the supplier's own
    const many = o.qty === 1 ? 'one motor' : `${o.qty.toLocaleString('en-GB')} motors`, last = l.must[l.must.length - 1]; assert.equal(last.key, 'count'); assert.equal(flat(last.shall), `The supplier shall deliver ${many}.`); assert.equal(l.count, last.shall);
    // the goals: four, each one “should”, the heaviest first, with what it counts
    assert.equal(l.goals.length, 4); for (const [i, g] of l.goals.entries()) { assert.equal(n(g.should, /\bshould\b/g), 1, g.should); assert.equal(n(g.should, /\b(shall|must|will|may)\b/g), 0, g.should); assert.equal(g.id, `G${i + 1}`); assert.equal(g.should, SHOULD[g.key]); assert.equal(g.counts, `${COUNTED[g.key]} ${g.key === 'reliability' ? 'count' : 'counts'} ${o.weights[g.key]}%.`); if (i) assert.ok(o.weights[l.goals[i - 1].key] >= o.weights[g.key], 'the heaviest first'); }
    assert.deepEqual(l.goals, goalsOf(o.weights)); assert.deepEqual(Object.values(COUNTED), Object.values(NAMES), 'under the names of the score');
    // what the supplier may do, and what the customer will do: neither binds
    for (const t of l.may) { assert.match(t, /^The supplier may /); assert.equal(n(t, /\b(shall|should|must)\b/g), 0, t); } for (const t of l.notes) assert.equal(n(t, /\b(shall|should|must)\b/g), 0, t); assert.ok(l.notes.some((t) => /^The customer will fire every motor once, /.test(flat(t))));
    const t = flat(plainText(o)); for (const p of [o.title, DESIGN, WINS, NOTES, many, ...l.must.map((d) => `${d.id} ${d.name}. ${flat(d.shall)}`), ...l.goals.map((g) => `${g.id} ${g.should}`), ...l.may]) assert.ok(t.includes(flat(p)), `${o.code}: ${p}`);
    // each line of the bench has its number
    const ids = reqIdOf(o); for (const line of linesOf(o)) assert.match(ids.get(line.key) ?? '', /^R\d+$/, `${o.code}: ${line.key}`);
  }
});

test('the numbers in the words are those of the lines, and they point the same way', () => {
  const of = (s: string) => (flat(s).replace(/(\d),(?=\d{3})/g, '$1').match(/[−]?\d+(\.\d+)?/g) ?? []).map((v) => +v.replace('−', '-'));
  const orders = [...WRITTEN, ...DRAWN, ...([[1, 11], [2, 12], [3, 13], [1, 14], [2, 15], [3, 16]] as [1 | 2 | 3, number][]).map(([l, s]) => makeOrder(l, s))]; // the last six are drawn in full
  for (const o of orders) {
    plain(o, o.code); const must = new Map(letterOf(o).must.map((d) => [d.key as string, d])), two = (k: string) => (k === 'ring' ? 'heat' : k); // the ring at the nozzle end is the second place of the requirement on the heat of the case
    for (const l of linesOf(o)) {
      const d = must.get(two(l.key))!; assert.ok(d, `${o.code}: nothing is said of ${l.key}`); assert.equal(d.name, nameOfLine(two(l.key)), 'under the plain name of the line'); const need = of(l.limit)[0]; assert.ok(of(d.shall).includes(need), `${o.code}, ${l.key}: ${need} in “${d.shall}”`); assert.ok(of(d.brief).includes(need), d.brief);
      if (l.key !== 'burst') assert.match(d.shall, l.better === 'more' ? /at least/ : /at most|within/, `${l.key}: ${d.shall}`); else assert.match(d.shall, /shall hold/);
    }
    assert.ok(of(must.get('fits')!.shall).includes(o.od)); assert.deepEqual(of(must.get('temps')!.shall), [o.tCold, o.tHot]); assert.deepEqual([ROOM_MIN, FIT_MIN], [2, 0.4]); for (const k of must.keys()) assert.ok(['fits', 'temps', 'print', 'count'].includes(k) || linesOf(o).some((l) => l.key === k), `${k}: nothing is asked that no line checks`); assert.equal(must.has('print'), !!o.noPrint);
    const t = +holdsUp(o.impulse).replace(/[^\d.]/g, '') * (/tonne/.test(holdsUp(o.impulse)) ? 1000 : 1), true_ = o.impulse / 9.80665; assert.ok(t <= true_ && t > 0.9 * true_, `${o.impulse} N·s hold up ${t} kg`);
  }
});

test('what wins the job says the weights of the customer in words, the heaviest first', () => {
  const KEY = { mass: /light/, cost: /cost/, days: /deliver/, reliability: /failed/ };
  for (const o of [...WRITTEN, ...DRAWN]) { const [first, then] = winsOf(o.weights), w = o.weights, top = Math.max(...Object.values(w)), keys = Object.keys(KEY) as (keyof typeof KEY)[]; if (keys.every((k) => w[k] === top)) { assert.match(first, /^All four count the same/); for (const k of keys) assert.match(first, KEY[k]); continue; } for (const k of keys) { assert.equal(KEY[k].test(first), w[k] === top, `${o.code}: ${first}`); assert.equal(KEY[k].test(then), w[k] !== top, then); } const rest = keys.filter((k) => w[k] !== top).sort((a, b) => then.search(KEY[a]) - then.search(KEY[b])); for (let i = 1; i < rest.length; i++) assert.ok(w[rest[i - 1]] >= w[rest[i]], then); }
});

test('every line has one plain name, and the name that engineers use stands behind it', () => {
  const all = Object.entries(LINE_NAMES) as [string, LineName][]; assert.equal(new Set(all.map(([, l]) => l.name)).size, all.length); assert.equal(all.length, 17);
  for (const [key, l] of all) {
    assert.ok(count(l.name) <= 6 && l.short.length <= 12, l.name); for (const [word, say] of JARGON) assert.doesNotMatch(`${l.name} ${l.short}`, word, `${l.name}: ${say}`); assert.ok(LINE_WORDS[l.name].includes(l.term), l.name); assert.ok(l.term.length > 3 && l.term !== l.name, key);
    for (const s of sentences(l.says)) assert.ok(count(s) <= 32, `${l.name}: ${s}`);
  }
  const lines = DRAWN.flatMap((o) => linesOf(o)); for (const l of lines) { assert.equal(l.label, nameOfLine(l.key)); assert.equal(l.term, (LINE_NAMES as Record<string, LineName>)[l.key].term); const s = sayLimit(l.limit); assert.match(s, /^(min|max) /); assert.equal(s.slice(4), l.limit.slice(2), 'the same number'); assert.equal(s.startsWith('min'), l.better === 'more'); }
  assert.deepEqual([...new Set(lines.map((l) => l.key))].sort(), Object.keys(LINE_NAMES).sort(), 'and every line can be drawn');
});

test('what stands round a contract is plain too: levels, rules, the four things that count, the pages', () => {
  const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''), near = [...Object.values(LEVELS).flatMap((l) => [l.name, l.about]), ...RULES, ...Object.values(WEIGHED), ...Object.values(NAMES), aboutOf(1, 5), aboutOf(2, 6), aboutOf(3, 7), aboutOf(0, MISSIONS[1].order.seed), aboutOf(0, SPECIALS[0].order.seed)];
  for (const t of near) { for (const [word, say] of JARGON.filter(([w]) => !w.test('drawing'))) assert.doesNotMatch(t, word, `${t}: ${say}`); assert.doesNotMatch(t, /\bbatch acceptance\b|\breliability\b/i); for (const s of sentences(t)) assert.ok(count(s) <= 34, `${count(s)}: ${s}`); }
  for (const f of ['board.ts', 'letter.ts', 'scored.ts', 'daycard.ts']) for (const m of src(f).matchAll(/'([A-Z][^'\n]* [^'\n]*)'|`([A-Z][^`\n]* [^`\n]*)`/g)) assert.doesNotMatch(m[1] ?? m[2], /\b(bids?|tender|demonstration|burst factor|impulse)\b/i, f);
  assert.match(src('panel.ts'), /'Read the contract'/); assert.match(src('panel.ts'), /sayLimit\(l\.limit\)/); assert.match(src('board.ts'), /mustsOf\(o, small\)/); assert.match(src('letter.ts'), /letterOf\(o\)/); assert.match(src('letter.ts'), /sayWhy\(d\)/);
  for (const c of Object.values(CUSTOMERS)) assert.ok(!('voice' in c)); assert.ok(batchPays(CONTRACT) > 0);
});

test('the captions of the film of the making, the lines of what is new and the logo maker are as plain as a contract', () => {
  const said = new Map<string, string>(), routes = new Set<string>(), put = (from: string, ...all: string[]) => { for (const t of all) said.set(t, from); };
  for (const m of ['d6ac', 'aluminium', 'carbon', 'maraging', 'titanium']) { const wide = setField(choose(SANDBOX, 'caseMat', m), 'caseOd', m === 'maraging' ? 150 : 320, true); for (const route of waysOf(wide)) for (const [i, look] of looksFor(route).entries()) for (const joint of ['flange', 'thread', 'pins'] as const) {
    const d = { ...setMake(wide, { route, look, proof: i % 2 ? 1.25 : 0, charge: (['none', 'bore', 'xray', 'both'] as const)[i % 4], hip: route === 'lpbf' && i % 2 === 0 }), joint }, p = planOf(d, burnBackOf(d), termsOf(i % 2 ? 12 : 1)); routes.add(makeOf(d).route); put(`film, ${route}`, portSays(d)); for (const s of filmOf(p, d)) put(`film, ${route}`, s.name, s.short, s.say); for (const key of ['store', 'bench', 'gate', 'bar'] as const) { const o = onceAt(key, false, d, i % 2 ? 12 : 1); if (o) put(`workshop, ${route}`, o.say); }
  } }
  assert.deepEqual([...routes].sort(), Object.keys(ROUTES).sort(), 'every way to make a case'); assert.ok(said.size > 60, `${said.size}`); for (const n of NEWS) put('what is new', n.text);
  // and the achievements: their names, and the sentence that says how each is earned. The hidden ones carry the words of their easter eggs, which are held to their own rules
  for (const a of AWARDS) if (!a.key.startsWith('egg-')) put('an achievement', a.name, a.how);
  // and the window in which a company gets its name and logo: a newcomer may be asked for them before the first contract
  const maker = readFileSync(new URL('../src/game/maker.ts', import.meta.url), 'utf8').replace(/^\s*(\/\/|\/\*\*).*$/gm, ''); for (const [, a, b] of maker.matchAll(/'([A-Z][^'\n]* [^'\n]*)'|`([A-Z][^`\n]* [^`\n]*)`/g)) put('the logo maker', a ?? b.replace(/\$\{[^}]*\}/g, '…')); for (const v of Object.values(STYLES)) put('the logo maker', v.name, v.hint);
  for (const [t, from] of said) { for (const [word, say] of JARGON) assert.doesNotMatch(t, word, `${from}: “${t}”, say “${say}”`); assert.doesNotMatch(t, NEVER, `${from}: ${t}`); assert.doesNotMatch(t, AMERICAN, `${from}: ${t}`); for (const s of sentences(t)) assert.ok(count(s) <= (/logo/.test(from) ? 20 : 16), `${from}, ${count(s)} words: ${s}`); }
});
