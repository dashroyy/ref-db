// Small things that misled a beginner: a limit that changed without a word, "low" after a number that was called high, and a rule of thumb that was folded away before it was learned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALL_KNOWN, ruleOpen } from '../src/lib/game/callrule.ts';
import { burnBackOf, caseLimit, choose, limitSays, linesOf, ownLimit, setField } from '../src/lib/game/contract.ts';
import { CHANCE, chanceOf, chanceWord, inALot, lotsSay, planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { lostOf, pathOf, type Here } from '../src/lib/game/path.ts';
import { DEAR, EVEN, riskOf } from '../src/lib/game/risk.ts';
import { startFor } from '../src/lib/game/orders.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('a material that moves the limit of “Case behind insulation” says so: in the line, and at the moment it changes', () => {
  const o = MISSIONS[0].order, steel = startFor(o), carbon = choose(steel, 'caseMat', 'carbon'), heat = (d: typeof steel) => linesOf(o, d).find((l) => l.key === 'heat')!; assert.equal(o.tCase, 250); assert.equal(caseLimit(steel, o), 250); assert.equal(caseLimit(carbon, o), 120); assert.ok(ownLimit(carbon, o) && !ownLimit(steel, o));
  assert.equal(heat(steel).limit, '≤ 250 °C'); assert.ok(!/material/.test(heat(steel).when)); assert.equal(heat(carbon).limit, '≤ 120 °C'); assert.equal(heat(carbon).when, 'the material’s limit, at +50 °C', 'the row says whose limit it is, in the room that it has'); assert.ok(`${heat(carbon).limit}, ${heat(carbon).when}`.length <= 42); assert.match(heat(carbon).say, /Here it does: Wound carbon\/epoxy \(T700\) stands 120 °C, and the contract would allow 250 °C\.$/, 'and the opened line says it in full'); assert.ok(!/Here it does/.test(heat(steel).say));
  assert.match(limitSays(steel, carbon, o), /^The limit of “Case temperature” is 120 °C now: Wound carbon\/epoxy \(T700\) stands no more\. The contract allows 250 °C\.$/); assert.match(limitSays(carbon, steel, o), /^The limit of “Case temperature” is the 250 °C of the contract again: .* stands that\.$/); assert.equal(limitSays(steel, setField(steel, 'wall', 2), o), '', 'nothing to say while it stays'); assert.equal(limitSays(steel, choose(steel, 'caseMat', 'maraging'), o), '');
  const panel = src('game/panel.ts'); assert.match(panel, /const limit = sandbox \? '' : limitSays\(design, d, order\);/); assert.match(panel, /if \(said \|\| limit\) note = \{ d, head: said \|\| limit,/, 'it stands on the card when the material is taken');
});

test('the chance to lose a motor has one scale of words, the same everywhere: what follows a number that was high is not called low', () => {
  assert.deepEqual([0, 0.05, 0.099, 0.1, 0.14, 0.249, 0.25, 0.28, 0.499, 0.5, 0.97, 1].map(chanceWord), ['low', 'low', 'low', 'moderate', 'moderate', 'moderate', 'high', 'high', 'high', 'very high', 'very high', 'very high']); assert.equal(CHANCE.dear, DEAR); assert.equal(CHANCE.even, EVEN);
  for (const m of MISSIONS) for (const d of [m.draft, m.chief]) { const bb = burnBackOf(d), t = termsOf(null, m.order), p = planOf(d, bb, t), l = lostOf(d, p), r = riskOf(d, bb, t); assert.equal(l.word, chanceWord(p.any)); assert.equal(chanceOf(p), `${l.word}: ${l.any}`);
    if (r) { assert.ok(r.text.startsWith(`${lotsSay(m.order.qty)}The chance to lose ${inALot(m.order.qty)} is ${l.word}: ${l.any}, most likely to `), r.text); assert.ok(p.any >= DEAR && l.word !== 'low' && l.word !== 'moderate', 'the page speaks up from “high” on'); if (r.fix) assert.ok(r.text.endsWith(`, which is ${chanceWord(r.fix.p.any)}.`), 'and says what the better number is called'); }
    if (l.few) { const h: Here = { tab: 'make', bench: 'contract', who: 'x', qty: 8, lines: 6, read: true, missed: [], stale: false, row: null, list: false, tries: 0, made: true, call: [], own: true, gone: 'no', batch: null, nth: 3, won: null, lost: l, bid: null, seen: [], draft: false, asked: false, touch: false, back: false }; assert.equal(pathOf(h).say, `The chance to lose ${inALot(m.order.qty)} is ${l.word}: ${l.any}. Take it to the range.`); assert.ok(['low', 'moderate'].includes(l.word)); } }
  assert.ok(!/is low:/.test(src('lib/game/path.ts') + src('lib/game/risk.ts')), 'no word of its own anywhere'); assert.match(src('game/makepage.ts'), /The chance to lose \$\{inALot\(t\.qty\)\}` : 'The chance to lose this one'\} is \$\{chanceOf\(p\)\}\. \$\{firstSays\(t\.qty\)\}/);
});

test('the rule of thumb for the call stays open until a call has brought 80 points, on the fifth contract as on the first', () => {
  assert.equal(CALL_KNOWN, 80); assert.ok(ruleOpen(0) && ruleOpen(52) && ruleOpen(79.9)); assert.ok(!ruleOpen(80) && !ruleOpen(100));
  assert.match(src('game/looktest.ts'), /learning = ruleOpen\(panel\.bestCall\), key = `\$\{o\.code\} \$\{panel\.checked\} \$\{D\.propellant\} \$\{learning\}`/); assert.match(src('game/looktest.ts'), /callHelp\(D, bb, T, learning, site, panel\.checked,/); assert.match(src('game/panel.ts'), /get bestCall\(\) \{ return Math\.max\(0, \.\.\.Object\.values\(desk\.calls\)\.map\(\(c\) => c\.points\)\); \}/); assert.match(src('game/callhelp.ts'), /open: open \?\? first,/);
});

test('on a phone: “Show me” opens the fold that hides its place, a key at the foot goes back to the lines, a lesson has a key to its rows, and the list of options is taller', () => {
  const strip = src('game/path.ts'), panel = src('game/panel.ts'), page = src('pages/game/index.astro');
  assert.match(strip, /export function unfold\(at: string\[\]\): void \{/); assert.match(strip, /if \(now\) \{ unfold\(now\.at\); void point\(show, target,/, 'only when the player asks to be shown'); assert.match(strip, /d\.open = true; any = true;/); assert.ok(!/\.click\(\)|dispatchEvent/.test(strip), 'it unfolds, and presses no key of the game');
  assert.match(panel, /const toLines = \(\): \(Node \| string\)\[\] => \(phone\(\) \? \[' ', h\('button', \{ type: 'button', className: 'why', 'data-k': 'to-lines', id: 'b-lines', textContent: 'Back to the lines'/); assert.match(panel, /' No delivery yet\.', \.\.\.toLines\(\)\]\]/); assert.match(panel, /\.\.\.\(old && !old\.pass \? toLines\(\) : \[\]\)/, 'also while the last check stands in grey'); assert.match(page, /\.phone \.act \{ position: fixed;/, 'the foot is always in reach there');
  assert.match(panel, /phone\(\) && !l\.make && !all \? \[h\('button', \{ type: 'button', className: 'wide', id: 'b-place', 'data-k': 'place', textContent: `Go to the rows of the /); assert.match(panel, /onclick: \(\) => \{ hooks\.select\(l\.part as Item\); hooks\.look\(\); \}/);
  assert.match(page, /\.phone #pick-s \{ height: auto; min-height: 3\.4rem; max-height: 8\.6rem; \} \.phone \.pick-f \.big svg \{ height: 6\.4rem; \}/);
  assert.match(page, /\.phone:not\(\.low\) #state:has\(\.sent\):has\(\.fold\[aria-expanded='false'\]\) > :is\(\.rest, \.risk\) \{ display: none; \}/, 'the caution alone at the foot of a phone: the rest is behind More');
});
