// What the row of an option says of the order (lib/game/listed.ts): its count of missed lines is the card's, for every option of every list on the campaign's contracts, and its words say what follows.
// The find box takes an option that is named in it, and a check never drops a trial without a word.
import test from 'node:test';
import { ONE_STAR } from './game-samples.ts';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { burnBackOf, review, setField, type Check, type Order, type Review } from '../src/lib/game/contract.ts';
import { backSays, linesOfOption, mendersOf, rowSays, type RowSays } from '../src/lib/game/listed.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { CHOICES, choiceOf, offered, type Choice } from '../src/lib/game/options.ts';
import { factsOf, linesFor, swap } from '../src/lib/game/swap.ts';
import { bidFrom } from '../src/lib/game/worth.ts';

const read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'), told = (all: Check[]) => all.map((c) => `${c.key} ${c.value} ${c.pass}`), missed = (r: Pick<Review, 'checks'>) => r.checks.filter((c) => !c.pass).length;
/** The motor with an option, as the list of the page makes it: a fair swap, sized with the quick burn-back that draws its curves. */
const withOption = (d: MotorDesign, c: Choice, v: string) => (c.now(d) === v ? d : swap(d, c, v, true, 32).design);
/** The card after the option is taken and checked: review with the full burn-back of the bench. */
const card = (d: MotorDesign, o: Order) => review(d, burnBackOf(d, 240, 96), o);
/** Every row of a list, as the page fills it. */
function rowsOf(d: MotorDesign, o: Order, key: string): Map<string, RowSays> {
  const c = choiceOf(key), t = termsOf(null, o), now = linesOfOption(d, o), nf = factsOf(d, 32), np = planOf(d, nf.bb, t), out = new Map<string, RowSays>();
  for (const { option, no } of offered(c, d, o)) { if (no) continue; const own = c.now(d) === option.v, e = withOption(d, c, option.v), f = factsOf(e, 32), p = planOf(e, f.bb, t); out.set(option.v, rowSays({ key: c.key, own, d: e, now, to: linesOfOption(e, o), ...(now.pass ? { bid: { o, a: bidFrom(nf.mass, np), b: bidFrom(f.mass, p), plan: p } } : {}) })); }
  return out;
}
/** The beginner's contract 2 at its fourth check: slots at the nozzle end, a round bore, the sizes of the lesson and a wall of 1.1 mm. */
// the share and the width of the slots put the boost just over its limit of 2.4 with the fine march, and just under it with the quick one
const SLED = (() => { const m = MISSIONS[1]; let d = swap(ONE_STAR, choiceOf('rear'), 'slots', true, 32).design; d = swap(d, choiceOf('port'), 'circular', true, 32).design; for (const [k, v] of [['rear.share', 0.31], ['rear.slots', 10], ['rear.slotW', 8.5], ['rear.slotD', 152], ['wall', 1.1]] as const) d = setField(d, k, v); return { d, o: m.order }; })();

for (const m of MISSIONS) test(`one number of missed lines: ${m.name}, every option of every list`, () => {
  const d = m.draft, o = m.order, now = card(d, o); let n = 0;
  for (const c of CHOICES) { if (c.shown && !c.shown(d)) continue; for (const { option, no } of offered(c, d, o)) { if (no) continue; const e = withOption(d, c, option.v), list = linesOfOption(e, o); n++;
    if (e === d) assert.equal(missed(list), missed(now), `${c.key}: the option marked "now" says what the card says`);
    assert.deepEqual(told(list.checks), told(card(e, o).checks), `${c.key} ${option.v}: the list says what the card will say once the option is taken`); } }
  assert.ok(n > 60, `${n} options`);
});

test('the cause of "4 lines missed" beside "3 of 8 lines not met": the quick burn-back of the list read a number at its limit differently', () => {
  const { d, o } = SLED, onCard = card(d, o), quick = linesFor(d, o, 32); assert.equal(missed(onCard), 3, told(onCard.checks).join(', ')); assert.equal(missed(quick), 4, 'the march of 32 lengths reads the boost just under its limit');
  assert.ok(onCard.checks.find((c) => c.key === 'boost')!.pass && !quick.checks.find((c) => c.key === 'boost')!.pass);
  assert.equal(missed(linesOfOption(d, o)), 3, 'the list counts with the check of the card now');
  for (const { option, no } of offered(choiceOf('insul'), d, o)) { if (no) continue; const e = withOption(d, choiceOf('insul'), option.v); assert.equal(missed(linesOfOption(e, o)), missed(card(e, o)), option.v); }
  const rows = rowsOf(d, o, 'insul'); assert.equal(rows.get('epdm')!.text, '3 lines missed'); assert.deepEqual([rows.get('cork')!.text, rows.get('cork')!.more, rows.get('cork')!.tone], ['2 lines missed', 'Case heat 246 °C → 146 °C', 'good']);
  const picker = read('game/picker.ts'); assert.match(picker, /linesOfOption\(e\.d!, at!\.order\)/); assert.ok(!/linesFor\(/.test(picker), 'the list has no check of its own');
});

test('honest rows, contract 1: the light cases name the rows that move what they miss, and the gain that does not hold is not shown', () => {
  const m = MISSIONS[0], rows = rowsOf(m.draft, m.order, 'caseMat'), carbon = rows.get('carbon')!, aged = rows.get('tista')!, maraging = rows.get('maraging')!;
  assert.deepEqual([carbon.text, carbon.more, carbon.tone], ['misses 3 lines', 'moved by Closure joint, Throat, Insulation at the ends and more', ''], 'not painted as worse than staying'); // the third is the ring at the nozzle end, where the resin has its own limit too: since version 9
  assert.match(maraging.text, /^\+\d+\.\d points$/); assert.equal(maraging.tone, '');
  assert.deepEqual([aged.text, aged.tone], ['batch will probably be sent back', 'warn']); /* 'may' before version 8: of 80 motors more are lost on average than the customer takes, where of 8 it took luck */ assert.match(aged.more, /^about \d+ of 120 motors lost$/); assert.ok(!/points/.test(aged.text + aged.more), 'no "+8.4 points" on an option whose batch may come back');
  assert.match(rows.get('d6ac')!.text, /^\d+\.\d points$/);
  for (const [v, r] of rows) { assert.ok(!/breaks|all of them lost/.test(r.text + r.more), v); if (/^misses/.test(r.text)) assert.ok(r.rows.length && r.more.startsWith('moved by ') && r.tone === '', `${v}: ${r.text} · ${r.more}`); assert.ok((r.text + r.more).length <= 100, `${v}: few words`); }
  const e = withOption(m.draft, choiceOf('caseMat'), 'tista'), f = factsOf(e, 32), p = planOf(e, f.bb, termsOf(null, m.order)), back = backSays(e, p, 31.1); assert.match(back!, /^The batch will probably be sent back\. The chance to lose a motor in a lot of \d+ is (high|very high): \d+%\. On paper your offer is worth 31\.1 points, but putting that right costs points, so the row shows no gain\.$/);
  assert.equal(backSays(m.draft, planOf(m.draft, factsOf(m.draft, 32).bb, termsOf(null, m.order)), 22.7), null);
});

test('honest rows, contract 2: the step of the lesson is not red, and says which row moves the line that it would miss', () => {
  const m = MISSIONS[1], rear = rowsOf(ONE_STAR, m.order, 'rear'), port = rowsOf(ONE_STAR, m.order, 'port'); // the first draft until January 2027
  assert.deepEqual([rear.get('same')!.text, rear.get('same')!.more, rear.get('same')!.tone], ['2 lines missed', 'Strong start 0.85', '']);
  assert.deepEqual([rear.get('slots')!.text, rear.get('slots')!.more, rear.get('slots')!.tone], ['3 lines missed', 'Strong start 0.85 → 0.97; new: Case heat, moved by Insulation', '']);
  assert.match(port.get('circular')!.more, /^Strong start 0\.85 → 0\.42; meets Steadiness; new: /); assert.equal(port.get('rod')!.tone, 'good');
  for (const all of [rear, port]) for (const [v, r] of all) assert.ok(!/thicker|thinner|longer|shorter|wider|narrower|larger|smaller|raise|lower|increase|reduce|\d\s?(mm|MPa|°C|kN)/i.test(r.text + r.more), `${v}: no direction and no amount`);
});

test('a row says how far the line in hand moves, and its numbers are those of the forecast', async () => {
  const { forecastOf } = await import('../src/lib/game/forecast.ts'); const m = MISSIONS[1], d = ONE_STAR, o = m.order, now = linesOfOption(d, o), c = choiceOf('rear');
  for (const line of ['boost', 'sustain']) for (const { option } of offered(c, d, o)) { const own = c.now(d) === option.v, e = withOption(d, c, option.v), r = rowSays({ key: 'rear', own, d: e, now, to: linesOfOption(e, o), line }), was = now.checks.find((q) => q.key === line)!, is = forecastOf(e, o).checks.find((q) => q.key === line)!, short = line === 'boost' ? 'Strong start' : 'Steadiness';
    assert.ok(r.more.startsWith(own || is.value === was.value ? `${short} ${was.value}` : `${short} ${was.value} → ${is.value}`), `${option.v} ${line}: ${r.more}`); }
  assert.equal(rowSays({ key: 'rear', own: false, d: withOption(d, c, 'slots'), now, to: linesOfOption(withOption(d, c, 'slots'), o), line: 'boost' }).more, 'Strong start 0.85 → 0.97; new: Case heat, moved by Insulation');
  assert.match(rowSays({ key: 'rear', own: false, d: withOption(d, c, 'slots'), now, to: linesOfOption(withOption(d, c, 'slots'), o) }).more, /^Strong start 0\.85 → 0\.97;/, 'without a line in hand: the first that the motor misses');
  const panel = read('game/panel.ts'), picker = read('game/picker.ts'); assert.match(panel, /missed: !sandbox && !!checked && !\(checked\.d === design && checked\.r\.pass\), line: came\?\.line \}\)/, 'also for a motor that has changed since its check'); assert.match(picker, /to: e\.lines, line: at!\.line \}\)/);
});

test('a line that no other row moves is the only red one', () => {
  const m = MISSIONS[0], now = linesOfOption(m.draft, m.order), odd: Review = { ...now, pass: false, checks: now.checks.map((c, i) => (i ? c : { ...c, key: 'unheard', label: 'A line of its own', pass: false })) };
  const r = rowSays({ key: 'caseMat', own: false, d: m.draft, now, to: odd, bid: { o: m.order, a: { mass: 1, cost: 1, days: 1, lost: 0 }, b: { mass: 1, cost: 1, days: 1, lost: 0 }, plan: planOf(m.draft, factsOf(m.draft, 32).bb, termsOf(null, m.order)) } });
  assert.deepEqual([r.text, r.more, r.tone], ['misses A line of its own', '', 'bad']); assert.deepEqual(mendersOf('insul', m.draft, now, []), []);
  assert.ok(mendersOf('insul', m.draft, now, [now.checks.find((c) => c.key === 'heat')!]).every((w) => !/^Insulation material$/.test(w)), 'never the row of the list itself');
});

test('the find box takes an option, and a check says when one was only tried', () => {
  const find = read('game/find.ts'), look = read('game/looktest.ts'), picker = read('game/picker.ts'), panel = read('game/panel.ts');
  assert.match(find, /hooks\.go\(e, true\)/, 'a hit that the player picks'); assert.match(find, /return \(hit: Hit\) => hooks\.go\(hit\);/, 'Guide leads to the same places and takes nothing');
  assert.match(look, /if \(picked && hit\.v\) panel\.pickOption\(hit\.choice, hit\.v\);/); assert.match(panel, /pickOption\(key: string, v: string\) \{ byName = true; try \{ return picker\.take\(key, v\); \} finally \{ byName = false; \} \}/);
  assert.match(picker, /const take = \(key: string, v: string\) => \{ open\(key, v, true\);[^\n]*use\(e\); return true; \};/); assert.match(panel, /if \(byName\) \{ note = \{ d, head: `Taken: \$\{words\}\.`, text: \[said, made, limit, 'Undo brings back the motor that you had\.'\]/);
  // a press beside the list ends a trial; the check that follows finds it, says so on the card, and offers the option
  assert.match(picker, /rest\(k === 'pointerdown'\)/); assert.match(picker, /if \(outside && c\) lost = \{ name: tried\.o\.name, key: c\.key, v: tried\.o\.v, at: performance\.now\(\) \}/);
  assert.match(panel, /const t = picker\.dropped\(\); checked = \{ d: design, r: review\(design, burn\(\) \?\? undefined, order\) \}/); assert.match(panel, /head: `“\$\{t\.name\}” was only tried\.`, text: 'It is not in the motor, so this check is without it\.', go: \{ text: `Use \$\{t\.name\}`/);
  assert.match(picker, /\|\| v\) foot\.replaceChildren\(/, 'a list that opens at an option has its key to take it in sight');
});
