// The live lines: a forecast of what the lines of an order would read with a change. It is the check itself, so it has to agree with a real check for any design; stale work is dropped; nothing of it is kept or sent.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { CONTRACT, bidOf, burnBackOf, choose, fieldsOf, getField, rangeOf, review, reviewSteps, setField, toContract, type Check, type Order } from '../src/lib/game/contract.ts';
import { EDGE, FORE_SAYS, forecastOf, forecastSteps, lineOfLoss, makeAsker, marksOf, othersOf, sayFore, sayGain, sayJust, shortOf, spareSays, turnsOf } from '../src/lib/game/forecast.ts';
import { CHANCE, planOf, termsOf } from '../src/lib/game/making.ts';
import { cautionOf, lostOf } from '../src/lib/game/path.ts';
import { swap } from '../src/lib/game/swap.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { linesOf } from '../src/lib/game/contract.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { worthOf } from '../src/lib/game/worth.ts';
import { stepOf } from '../src/lib/game/span.ts';

const STARTER = toContract(startFor(CONTRACT)).design, read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const told = (all: Check[]) => all.map((c) => `${c.key} ${c.value} ${c.pass} ${c.limit}`);
/** The check as the page makes it: with the full burn-back that the bench holds once the hand has let go. */
const checked = (d: MotorDesign, o: Order) => review(d, burnBackOf(d, 240, 96), o).checks;
/** The changes of a player: every size of the first rows one and five steps to each side, and a few options. */
function changesOf(d: MotorDesign): MotorDesign[] {
  const out: MotorDesign[] = [], fields = fieldsOf(d, false);
  for (const key of ['wall', 'insulation', 'endInsulation', 'grainLength', 'throatD', 'exitD', 'coreD', 'slotD', 'tipD', 'rear.share', 'rear.slotD']) { const f = fields.find((q) => q.key === key); if (!f) continue; const now = getField(d, key), [lo, hi] = rangeOf(f, d), step = stepOf(f, d); for (const k of [-5, -1, 1, 5]) { const v = Math.min(hi, Math.max(lo, now + k * step)); if (v !== now) out.push(setField(d, key, v)); } }
  for (const [key, v] of [['caseMat', 'carbon'], ['caseMat', 'titanium'], ['insul', 'cork'], ['propellant', 'b']] as const) { const c = choiceOf(key); if (c.options.some((q) => q.v === v) && c.now(d) !== v) out.push(choose(d, key, v)); }
  return out.filter((e) => e !== d);
}

test('the check runs in steps, and the steps are the check', () => {
  for (const [d, o] of [[STARTER, CONTRACT], [MISSIONS[1].chief, MISSIONS[1].order]] as const) {
    const s = reviewSteps(d, burnBackOf(d), o); let n = 0, r = s.next(); while (!r.done) { n++; r = s.next(); } assert.ok(n >= 4, `${n} rests: after each firing and after the heat`);
    assert.deepEqual(told(r.value.checks), told(review(d, burnBackOf(d), o).checks)); assert.equal(r.value.pass, review(d, burnBackOf(d), o).pass);
  }
});

for (const m of [{ name: 'demonstration', draft: STARTER, order: CONTRACT }, ...MISSIONS]) test(`the forecast is the check: ${m.name}, with every change`, () => {
  let n = 0; for (const d of [m.draft, ...changesOf(m.draft)]) {
    const there = structuredClone({ d, o: m.order }), real = checked(d, m.order); n++; // as it goes to the worker, which works out its own burn-back
    const f = forecastOf(there.d, there.o); assert.deepEqual(told(f.checks), told(real), `${m.name}: change ${n}`); assert.equal(f.weakest, review(d, burnBackOf(d), m.order).hot.weakest);
  }
  assert.ok(n > 12, `${n} designs`);
});

test('in steps on the page it reads the same, and a charge that changes along the way too', () => {
  for (const m of [MISSIONS[1], MISSIONS[5], MISSIONS[8]]) for (const d of [m.chief, ...changesOf(m.chief).slice(0, 6)]) { const s = forecastSteps(d, m.order); let r = s.next(); while (!r.done) r = s.next(); assert.deepEqual(told(r.value.checks), told(checked(d, m.order)), m.name); }
});

test('line by line against the last check: what was met and would be missed is told apart', () => {
  const m = MISSIONS[0], was = checked(m.draft, m.order), carbon = choose(m.draft, 'caseMat', 'carbon'), is = forecastOf(carbon, m.order).checks, t = turnsOf(was, is); assert.ok(was.every((c) => c.pass), 'the first draft of contract 1 meets every line');
  const broke = t.filter((q) => q.turn === 'broke').map((q) => q.key); assert.ok(broke.includes('heat') && broke.length >= 1, `carbon breaks the heat: ${broke}`); assert.ok(t.find((q) => q.key === 'heat')!.limited, 'and the limit of the heat is that of the resin now');
  assert.ok(t.filter((q) => q.turn === 'met').every((q) => q.is.pass && q.was!.pass)); assert.ok(t.some((q) => !q.moved) || t.every((q) => q.moved));
  const same = turnsOf(was, was); assert.ok(same.every((q) => !q.moved && q.turn === 'met'), 'the change taken back: as before');
  const d2 = MISSIONS[1], w2 = checked(d2.draft, d2.order), mended = turnsOf(w2, forecastOf(d2.chief, d2.order).checks); assert.ok(mended.some((q) => q.turn === 'mended'), 'the chief design mends what the draft misses'); assert.ok(sayFore(mended).ok);
});

test('the foot of the card: a count, and never a direction or an amount', () => {
  const m = MISSIONS[0], was = checked(m.draft, m.order), t = turnsOf(was, forecastOf(choose(m.draft, 'caseMat', 'carbon'), m.order).checks), s = sayFore(t), n = t.filter((q) => !q.is.pass).length;
  assert.equal(s.head, `Forecast: ${n} of ${t.length} lines would be missed`); assert.match(s.rest, /met at the last check\. Check to make it count\.$/); assert.match(sayFore(t, true).rest, /Take the option and check, to make it count\.$/);
  assert.deepEqual(sayFore(turnsOf(was, was)), { ok: true, tone: 'ok', head: 'Forecast: every line would be met.', rest: ' The check makes it count, and says whether the batch would be taken.' }); assert.equal(sayFore(turnsOf(was, was), false, true).rest, ' Check to make it count.', 'with the risk in the forecast there is nothing left for the check to decide'); assert.equal(sayFore(turnsOf(was, was), true).rest, ' Take the option and check, to make it count.');
  for (const text of [s.head + s.rest, FORE_SAYS, sayFore(turnsOf(was, was)).head]) assert.ok(!/thicker|thinner|longer|shorter|wider|narrower|larger|smaller|raise|lower|increase|reduce|\d\s?(mm|MPa|°C|kN|%)/i.test(text), text);
});

test('one question at a time: what waited is dropped, and what nobody wants is not told', () => {
  const sent: [number, string][] = [], heard: string[] = [], a = makeAsker<string, string>((n, q) => sent.push([n, q]), (ans, q) => heard.push(`${q}=${ans}`));
  a.ask('d1'); a.ask('d2'); a.ask('d3'); assert.deepEqual(sent, [[1, 'd1']], 'while one is out the others wait'); assert.ok(a.busy);
  a.heard(1, 'A'); assert.deepEqual(heard, ['d1=A']); assert.deepEqual(sent, [[1, 'd1'], [2, 'd3']], 'd2 was stale before its turn: it is never worked out');
  a.heard(1, 'late'); assert.deepEqual(heard, ['d1=A'], 'an answer that comes twice counts once'); a.heard(2, 'C'); assert.deepEqual(heard, ['d1=A', 'd3=C']); assert.ok(!a.busy);
  a.ask('d4'); a.ask('d5'); assert.ok(a.wanted(3)); a.drop(); assert.ok(!a.wanted(3), 'work in steps ends early'); assert.ok(!a.busy); a.heard(3, 'D'); assert.deepEqual(heard, ['d1=A', 'd3=C'], 'after a check, or the change taken back, the answer on its way is not told'); assert.equal(sent.length, 3, 'and d5 is not asked');
  a.ask('d6'); assert.deepEqual(sent[3], [4, 'd6']); assert.deepEqual(a.out, { n: 4, q: 'd6' }); a.heard(4, 'F'); assert.equal(heard[2], 'd6=F');
  // an answer may ask the next question at once, as the card does when it is drawn again
  const order: string[] = [], b = makeAsker<number, number>((n, q) => { order.push(`ask ${q}`); queueMicrotask(() => b.heard(n, q * 2)); }, (ans, q) => { order.push(`${q}→${ans}`); if (q < 3) b.ask(q + 1); }); b.ask(1);
  return new Promise<void>((done) => setTimeout(() => { assert.deepEqual(order, ['ask 1', '1→2', 'ask 2', '2→4', 'ask 3', '3→6']); done(); }, 20));
});

test('nothing of a forecast is stored or sent, and nothing that counts works from it', () => {
  for (const f of ['lib/game/forecast.ts', 'game/live.ts', 'game/forecast.worker.ts']) { const s = read(f).replace(/^\s*\/\/.*$/gm, ''); assert.ok(!/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|document\.cookie|caches\./.test(s), `${f} keeps and sends nothing`); }
  const panel = read('game/panel.ts'), api = panel.slice(panel.indexOf('  return {\n    canShape'));
  // the check is written in three places only, each with review() or with the check that was there, and never with a forecast
  const writes = [...panel.matchAll(/[^.\w]checked = ([^;]{0,80})/g)].map((q) => q[1]); assert.ok(writes.length >= 6); for (const w of writes) assert.ok(/^(null|\{ d: design, r: review\(design, burn\(\) \?\? undefined, order\) \}|\{ \.\.\.checked, d(: design)? \})/.test(w), `checked = ${w}`);
  assert.ok(api.length > 2000 && !/foreNow|foreRow|liveRow|\blive\.|tryD|turnsOf/.test(api.replace(/get liveBeside[^\n]*\n/g, '')), 'what the page asks of the panel (misses, review, found, worth, bid) never reads the forecast');
  assert.match(panel, /get misses\(\) \{ return checked\?\.d === design \? checked\.r\.checks\.filter/); assert.match(panel, /review\(\) \{ if \(checked\?\.d !== design\) \{ checked = \{ d: design, r: review\(design, burn\(\) \?\? undefined, order\) \}/);
  const worker = read('game/forecast.worker.ts'); assert.match(worker, /forecastOf\(d, o, undefined, t\)/, 'the worker runs the check with its own full burn-back, and the plan of the batch with it');
});

test('the page: an answer is marks and not a sentence, what was told stays, and a drag draws the card once for each answer', () => {
  const advise = read('game/advise.ts'), panel = read('game/panel.ts'), live = read('game/live.ts');
  assert.match(advise, /marks = marksOf\(a, missed, l\.key\)/); assert.match(advise, /\.\.\.marks\.map\(markOf\)/); assert.ok(!/but then|gets? further off|together with/.test(advise.replace(/^\s*\/\/.*$/gm, '')), 'no long sentence about other lines in the answer');
  assert.match(advise, /kept\(l: Line, cures: Cure\[\], d: MotorDesign, o: Order, missed: Lost\[\], at: MotorDesign\): HTMLElement \| null \{ const f = known\.get\(/, 'what the last check was told is read, and nothing is asked again');
  assert.match(panel, /adviser\.kept\(l, moves\(l\), checked!\.d, order, lost, design\)/); assert.match(panel, /n\.classList\.add\('kept'\)/); assert.match(read('pages/game/index.astro'), /\.cure\.kept > :first-child::before \{ content: 'Last check'/);
  assert.match(panel, /if \(line && !sandbox\) came = \{ line: line\.replace\(\/-burst\$\/, ''\), key: c\.key \}/); assert.match(panel, /q\.classList\.add\('came'\)/, 'the name that led to the row in hand stays marked');
  assert.match(panel, /if \(!foreAsked\(\)\) card\(\);/); assert.match(panel, /const live = makeLive\(\(\) => \{ if \(begun && !sandbox\) \{ card\(\); foreRows\(\); \} \}\);/);
  assert.match(live, /waits = worker === null && dragging && !isPlain\(d\)/, 'without a worker, the full burn-back of a charge that changes along the way waits for the hand to let go'); assert.match(live, /new Worker\(new URL\('\.\/forecast\.worker\.ts', import\.meta\.url\), \{ type: 'module' \}\)/);
  assert.match(panel, /checked && checked\.d !== design && sameDesign\(checked\.d, design\)\) checked = \{ \.\.\.checked, d: design \}/, 'the change taken back: it is as before');
});

test('joined with the caution and the lessons: a forecast speaks of the lines alone, and what the last check said of the batch stays', () => {
  const panel = read('game/panel.ts'), live = read('game/live.ts'), picker = read('game/picker.ts');
  // the caution waits for the check: under a forecast that of the last check stays, marked, and no green stands beside it
  assert.match(panel, /const backOf = \(d: MotorDesign\) => \{ const p = burns\.any && !sandbox \? knownPlan\(d, hooks\.batch\(\)\) : undefined; return p \? cautionOf\(lostOf\(d, p\), d\) : null; \}, backNow = \(\) => backOf\(design\);/);
  assert.match(panel, /\.\.\.\(fore\.lost \? \[\] : keptCaution\(old!\.pass \? backOf\(checked!\.d\) : null\)\)/, 'only while the forecast has no risk of its own'); assert.match(panel, /n\.prepend\(h\('span', \{ className: 'from' \}, 'Last check'\)\)/); assert.match(panel, /fore\.lost \|\| !\(old!\.pass && backOf\(checked!\.d\)\) \? 'ok' : ''/);
  assert.equal(sayFore([]).rest, ' The check makes it count, and says whether the batch would be taken.');
  // the recipe of a lesson that is done: under the row of a check, under what the last check was told, and under the plain rows of a forecast
  assert.match(panel, /kept: \(\.\.\.a: Parameters<typeof adviser0\.kept>\) => \{ const e = adviser0\.kept\(\.\.\.a\); return e && recipe\(e, a\[0\]\.key\); \}/); assert.match(panel, /\[recipe\(cureBox\(l\.key, 'Change', all, toRow\), l\.key\)\]/); assert.match(read('game/advise.ts'), /said\('lesson', /);
  // the phone's key back to the lines also goes to a line that is red by the forecast
  assert.match(panel, /\.checks details:is\(\.bad, \.fore\.missed, \.fore\.broke\)/); assert.match(panel, /old\?\.pass && fore\.turns\?\.some\(\(t\) => !t\.is\.pass\) \? toLines\(\) : \[\]/);
  // one name of the cost and of the choice of thickness, in the lists too; the worker is started at the check
  assert.ok(!/'Cost of one'|Where it is thick/.test(picker)); assert.match(picker, /a\('cost', COST, '£'/); assert.match(picker, /'One thickness or two': 'Insulation thickness'/);
  assert.match(panel, /live\.drop\(\); live\.warm\(\);/); assert.match(live, /warm: start,/);
});

/** The second beginner's contract 1, as the journal has it: wound aramid, the insulation put right, and then the charge and the throat. `throat` moves the impulse by hairs. */
const atTheTick = (throat: number) => { const m = MISSIONS[0]; let d = swap(m.draft, choiceOf('caseMat'), 'aramid', true, 32).design; for (const [k, v] of [['endInsulation', 6.9], ['insulation', 1.7], ['grainLength', 725], ['throatD', throat]] as const) d = setField(d, k, v); return { d, o: m.order, t: termsOf(null, m.order) }; };

for (const m of MISSIONS) test(`the risk in a forecast is that of the check: ${m.name}, with every change`, () => {
  const t = termsOf(null, m.order); let n = 0, back = 0; for (const d of [m.draft, m.chief, ...changesOf(m.draft), ...changesOf(m.chief).slice(0, 8)]) {
    const there = structuredClone({ d, o: m.order, t }), f = forecastOf(there.d, there.o, undefined, there.t), l = lostOf(d, planOf(d, burnBackOf(d, 240, 96), t)); n++; // the worker against the plan that the card works out after a check
    assert.deepEqual(f.lost, l, `${m.name} ${n}: the same losses`); assert.deepEqual(cautionOf(f.lost, d), cautionOf(l, d), 'a caution in the forecast is the caution of the check, and none is none'); if (cautionOf(l, d)) back++;
    for (const j of f.just) { assert.ok(f.checks.find((c) => c.key === j.key)!.pass, 'only a line that is met is met only just'); assert.ok(j.any >= CHANCE.dear); }
    if (f.checks.every((c) => c.pass) && l.back && l.key === 'short') assert.ok(f.just.some((j) => j.key === 'impulse'), 'a batch that comes back for its impulse has the line marked');
  }
  assert.ok(n > 20, `${n} designs, ${back} with a caution`);
});

test('the tick leads to the edge no more: a line that is met with too little spare for the batch says so, and what spare the batch needs', () => {
  const far = atTheTick(54.4), near = atTheTick(54.8), edge = atTheTick(55.1), of = (q: ReturnType<typeof atTheTick>) => forecastOf(q.d, q.o, undefined, q.t), imp = (f: ReturnType<typeof of>) => f.checks.find((c) => c.key === 'impulse')!;
  const a = of(far), b = of(near), c = of(edge); for (const f of [a, b, c]) assert.ok(f.checks.every((q) => q.pass), 'every line is met in all three');
  assert.ok(imp(a).is > imp(b).is && imp(b).is > imp(c).is && imp(c).is >= 50 && imp(a).is < 50.4, `${imp(a).is} ${imp(b).is} ${imp(c).is}`);
  assert.deepEqual(a.just, [], 'with spare: no mark'); const jb = b.just.find((j) => j.key === 'impulse')!, jc = c.just.find((j) => j.key === 'impulse')!; assert.ok(jb && jc, 'at the edge: marked');
  assert.ok(jc.share > jb.share && jc.any > jb.any && jb.any >= CHANCE.dear); assert.ok(Math.abs(jb.spare! - jc.spare!) < 0.05 && jb.spare! > 0.05 && jb.spare! < 0.6, `the spare is a property of the batch, the same wherever the line stands: ${jb.spare} ${jc.spare}`);
  assert.ok(imp(b).is - 50 < jb.spare! && imp(a).is - 50 >= jb.spare! - 0.02, 'and the mark goes where the line has that spare');
  // the share on paper is that of the plan, within the luck of two samples
  const short = planOf(edge.d, burnBackOf(edge.d), edge.t).risk.short; assert.ok(short > 0 && jc.share / short > 0.5 && jc.share / short < 2, `${jc.share} against ${short}`);
  const says = sayJust(jc, 120); assert.match(says, /^Met, but only just: the chance that a motor in a lot of 12 falls short of it is (high|very high), \d+%\. Motors differ, and so do the days of the contract\. A batch like this needs about 0\.\d kN·s of spare over the limit\.$/); assert.equal(spareSays(jc), `A batch like this needs about ${(Math.ceil(jc.spare! * 10) / 10).toFixed(1)} kN·s of spare over the limit.`);
  assert.ok(!/thicker|thinner|longer|shorter|wider|narrower|larger|smaller|raise|lower|increase|reduce|charge|throat|insulation/i.test(says), 'a property of the batch: no row and no direction');
  assert.equal(lineOfLoss({ key: 'short', back: 'may' }), 'impulse'); assert.equal(lineOfLoss({ key: 'heat', back: 'will' }), 'heat'); assert.equal(lineOfLoss({ key: 'flaw', back: 'will' }), null, 'a flaw is looked for on Make: no line'); assert.equal(lineOfLoss({ key: 'short', back: null }), null);
});

test('a line on its limit does not flicker: it has one mark and one sentence on either side of the limit', () => {
  const m = MISSIONS[0], was = checked(m.draft, m.order), at = (burst: number, wall = 0): Check[] => was.map((c) => (c.key === 'burst' ? { ...c, is: burst, value: burst.toFixed(4), pass: burst >= c.need } : c.key === 'impulse' ? { ...c, is: c.is - wall, value: (c.is - wall).toFixed(1) } : c));
  const need = was.find((c) => c.key === 'burst')!.need, seen = [need * (1 - 1e-4), need * (1 + 1e-4), need * (1 - 3e-4), need * (1 + 5e-5)].map((v, i) => turnsOf(was, at(v, i * 0.1))); // the other size moves on, and the burst wavers by hairs
  for (const t of seen) { assert.ok(t.find((q) => q.key === 'burst')!.edge); assert.deepEqual(othersOf(t, 'impulse').map((q) => `${q.kind} ${q.t.key}`), ['edge burst'], 'one mark, whichever side'); }
  assert.equal(new Set(seen.map((t) => { const v = sayFore(t); return v.tone + v.head + v.rest; })).size, 1, 'and one sentence at the foot'); assert.match(sayFore(seen[0]).head, /^Forecast: “Strength against bursting” stands right on its limit\.$/); assert.equal(sayFore(seen[0]).tone, 'warn');
  assert.notEqual(seen[0].find((q) => q.key === 'burst')!.is.pass, seen[1].find((q) => q.key === 'burst')!.is.pass, 'the verdict itself is that of the check, to the last digit');
  const off = turnsOf(was, at(need * (1 - 3 * EDGE))); assert.ok(!off.find((q) => q.key === 'burst')!.edge); assert.deepEqual(othersOf(off, 'impulse').map((q) => q.kind), ['breaks']); assert.equal(sayFore(off).tone, 'bad');
  assert.deepEqual(othersOf(turnsOf(was, at(need * (1 + 3 * EDGE))), 'impulse'), [], 'met with room again: nothing to show'); assert.deepEqual(othersOf(turnsOf(was, was), null), []);
  assert.deepEqual(othersOf(turnsOf(was, was), null, [{ key: 'impulse' }]).map((q) => `${q.kind} ${q.t.key}`), ['just impulse']);
});

test('the forecast counts the lines as the check will: one that is a hair under its limit is missed too', () => {
  const m = MISSIONS[0], was = checked(m.draft, m.order), now = was.map((c) => (c.key === 'burst' ? { ...c, is: c.need * (1 - 0.0013), value: '2.247', pass: false } : c.key === 'impulse' ? { ...c, is: 49.5, value: '49.5 kN·s', pass: false } : c)), t = turnsOf(was, now), says = sayFore(t);
  assert.ok(t.find((q) => q.key === 'burst')!.edge); assert.match(says.head, new RegExp(`^Forecast: ${now.filter((c) => !c.pass).length} of ${now.length} lines would be missed$`)); assert.match(says.rest, /^, and all were met at the last check\. “Strength against bursting” stands right on its limit\./);
});

test('every line has a short name, and no two of an order are alike', () => {
  for (const o of [CONTRACT, ...MISSIONS.map((m) => m.order)]) { const names = linesOf(o).map((l) => shortOf(l.key, l.label)); assert.equal(new Set(names).size, names.length, `${o.code}: ${names}`); for (const [i, n] of names.entries()) assert.ok(n.length <= 12 && n !== linesOf(o)[i].key, n); }
  assert.equal(shortOf('unknown', 'Some new line'), 'Some new line');
});

test('an answer as marks: what it meets, breaks, sets further off and leaves', () => {
  const missed = [{ key: 'nozzle', label: 'Exit ÷ outside pressure' }, { key: 'burst', label: 'Burst ÷ maximum expected' }, { key: 'heat', label: 'Case behind insulation' }, { key: 'sustain', label: 'Evenness of the sustain' }];
  const m = marksOf({ breaks: [{ key: 'boost', label: 'Boost ÷ sustain thrust' }], worse: [{ key: 'burst', label: 'Burst ÷ maximum expected' }], meets: ['Evenness of the sustain'] }, missed, 'nozzle');
  assert.deepEqual(m.map((q) => `${q.kind} ${q.short}`), ['meets Steadiness', 'breaks Strong start', 'worse Strength', 'leaves Case heat'], 'the line that was asked about has no mark: the row is enough for it');
  assert.equal(m[1].says, '“Boost ÷ sustain thrust” is met now, and would be missed'); assert.equal(m[3].says, '“Case behind insulation” stays missed');
  assert.deepEqual(marksOf({ breaks: [], worse: [], meets: [] }, missed.slice(0, 1), 'nozzle'), [], 'one missed line and a clean answer: nothing to mark');
  for (const q of m) assert.ok(!/thicker|thinner|longer|shorter|wider|narrower|raise|lower|\d/i.test(q.says), q.says);
});
test('a change says what it brings in points, by the sums of the check that follows', () => {
  const o = CONTRACT, d = setField(setField(startFor(o), 'wall', 1), 'insulation', 1.5), t = termsOf(null, o), was = worthOf(o, bidOf(d, o, burnBackOf(d))), lines = review(d, burnBackOf(d), o).checks;
  for (const [key, v] of [['wall', 1.1], ['endInsulation', 9], ['insulation', 1.7], ['grainLength', 800]] as const) { const e = setField(d, key, v), f = forecastOf(e, o, undefined, t), is = worthOf(o, bidOf(e, o, burnBackOf(e))); assert.ok(Math.abs(f.worth! - is) < 1e-6, `${key}: ${f.worth} and ${is}`); const turns = turnsOf(lines, f.checks), say = sayGain(turns, f.worth, was); if (f.checks.every((c) => c.pass)) assert.match(say, is.toFixed(1) === was.toFixed(1) ? /^It brings no points: \d+\.\d on paper, as now\.$/ : is > was ? /^It brings about \+\d+\.\d points: \d+\.\d on paper\.$/ : /^It costs about \d+\.\d points: \d+\.\d on paper\.$/); else assert.equal(say, ''); }
  const met = turnsOf(lines, lines); assert.match(sayGain(met, 41.23, null), /^On paper it would be worth about 41\.2 points\.$/); assert.match(sayGain(met, 41.23, 41.22), /^It brings no points: 41\.2 on paper, as now\.$/); assert.equal(sayGain(met, null, 40), ''); assert.equal(sayGain([{ ...met[0], is: { ...met[0].is, pass: false } }], 50, 40), '', 'no points for a motor that misses a line'); assert.equal(forecastOf(d, o).worth, null, 'without a batch there is no offer');
});
test('the wheel never leaves an option on trial that has gone from under the pointer, and a list gets the room of the summary on a low window', () => {
  const read = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'); assert.match(read('picker.ts'), /if \(near !== beneath\(\)\) rest\(\);/); assert.match(read('looktest.ts'), /if \(list && stats\.open && tight\(\)\) \{ folded = true; stats\.open = false; \}/);
});
