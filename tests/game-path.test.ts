// The path of a first contract: what the strip over the picture says in every state of the game, and where its pointer goes. Whatever the player does, there is one next deed, its button is on the page, and a line that is missed is never told how to be met.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTRACT, SANDBOX, linesOf, type Extra, type Order } from '../src/lib/game/contract.ts';
import { MEANS, STEPS, followed, pathOf, type Here } from '../src/lib/game/path.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), strip = src('game/path.ts'), code = ['looktest', 'panel', 'advise', 'rack', 'picker', 'callhelp', 'makepage', 'path'].map((f) => src(`game/${f}.ts`)).join('\n');
const BURST = { key: 'burst', label: 'Burst ÷ maximum expected' }, HEAT = { key: 'heat', label: 'Case behind insulation' };
const at = (o: Partial<Here> = {}): Here => ({ tab: 'design', bench: 'contract', who: 'Halden Dynamics', qty: 8, lines: 6, read: false, missed: null, stale: false, row: null, list: false, tries: 0, made: false, call: ['c-peak', 'c-time', 'c-imp'], own: true, gone: 'no', batch: null, ...o });
/** Every state that the page can report, the ones that make no sense too. */
function* all(): Generator<Here> {
  for (const tab of ['design', 'make', 'fire'] as const) for (const bench of ['contract', 'sandbox', 'lesson'] as const) for (const missed of [null, [], [BURST], [HEAT, BURST]]) for (const stale of [false, true]) for (const read of [false, true]) for (const made of [false, true]) for (const call of [['c-peak', 'c-time', 'c-imp'], ['c-imp'], [], 'locked'] as Here['call'][]) for (const gone of ['no', 'count', 'burning', 'held', 'lost'] as const) for (const batch of [null, 'firing', 'taken', 'back'] as const) for (const own of [true, false])
    for (const row of [null, { key: 'rear.share', label: 'Length of that port', told: true }]) for (const list of [false, true]) for (const tries of [0, 3]) yield at({ tab, bench, missed, stale, read, made, call, gone, batch, own, row, list, tries });
}

test('in every state there is one short sentence, and a deed that names a place, or something to wait for', () => {
  let n = 0; for (const h of all()) {
    const q = pathOf(h); n++; assert.ok(q.say.length > 10 && q.say.length <= 105 && /[.?]$/.test(q.say) && !/undefined|NaN|\bclick\b|the left|the right|!/i.test(q.say), q.say); assert.ok(q.say.split(/\s+/).length <= 20, q.say);
    assert.ok(q.at.length || h.batch === 'firing' || h.gone === 'count' || h.gone === 'burning', `${q.say} has no place`); assert.ok(!q.step || !q.done.includes(q.step), 'a step is due and done'); assert.equal(new Set(q.done).size, q.done.length);
  }
  assert.ok(n > 1e4);
});

test('the way of a first contract, one deed after the other', () => {
  const step = (o: Partial<Here>) => { const q = pathOf(at(o)); return `${q.step} ${q.at[0]}`; }, met = { read: true, missed: [] };
  assert.equal(step({}), 'order #card .lines'); assert.equal(step({ read: true }), 'check #b-check');
  assert.equal(step({ read: true, missed: [BURST, HEAT] }), "change #card [data-k='cure-burst'] button:not(.ask)"); assert.equal(step({ read: true, missed: [BURST], row: { key: 'wall', label: 'Wall' } }), 'change #f-wall');
  assert.equal(step({ read: true, missed: [BURST], stale: true }), 'check #b-check'); assert.equal(step({ read: true, missed: [BURST], tries: 3 }), "change #card [data-k='ask-burst']");
  assert.equal(step(met), 'make [data-go=make]'); assert.equal(step({ ...met, tab: 'make', made: true }), 'make #b-range'); assert.equal(step({ ...met, made: true }), 'call #b-range');
  assert.equal(step({ ...met, tab: 'fire' }), 'call #c-peak'); assert.equal(step({ ...met, tab: 'fire', call: ['c-imp'] }), 'call #c-imp'); assert.equal(step({ ...met, tab: 'fire', call: [] }), 'fire #b-fire');
  assert.equal(step({ ...met, tab: 'fire', call: 'locked', gone: 'held' }), 'deliver #b-batch'); assert.equal(step({ ...met, tab: 'fire', batch: 'taken' }), 'null #b-next'); assert.equal(pathOf(at({ ...met, batch: 'taken' })).done.length, STEPS.length);
});

test('who goes another way is led back: a motor that misses a line is not sent on, wherever the player stands', () => {
  for (const h of all()) if (h.bench === 'contract' && h.own && !h.batch && !h.list && (h.missed === null || h.missed.length || h.stale) && h.gone !== 'count' && h.gone !== 'burning') { const q = pathOf(h); assert.ok(['order', 'check', 'change'].includes(q.step!), `${q.step}: ${q.say}`); assert.ok(!q.at.some((s) => /b-fire|b-batch|b-range/.test(s)), q.say); }
  assert.equal(pathOf(at({ tab: 'fire', missed: [BURST] })).at[0], '#call-warn .missed button'); assert.equal(pathOf(at({ tab: 'fire' })).at[0], '#call-warn button');
  assert.equal(pathOf(at({ bench: 'sandbox' })).at[0], '#m-contract'); assert.equal(pathOf(at({ tab: 'fire', own: false, gone: 'held' })).at[0], '#s-own');
});

test('a step that was left out is not ticked, and one that has to be done again is not ticked either', () => {
  assert.ok(!pathOf(at({ tab: 'fire', missed: [], read: true })).done.includes('make')); assert.ok(pathOf(at({ tab: 'fire', missed: [], read: true, made: true })).done.includes('make'));
  assert.deepEqual(pathOf(at({ missed: [], stale: true, read: true })).done, ['order']); assert.ok(!pathOf(at({ missed: [BURST], read: true })).done.includes('change'));
});

test('a line that is missed gets no direction and no amount', () => {
  const o = { ...CONTRACT, extra: (['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'boost', 'sustain', 'tail', 'thrust'] as Extra['key'][]).map((key) => ({ key, limit: 1 })) } as Order, keys = linesOf(o, SANDBOX).map((l) => l.key); assert.deepEqual(Object.keys(MEANS).sort(), [...keys].sort());
  const TELLS = /\b(thicker|thinner|longer|shorter|wider|narrower|larger|smaller|more|less|increase|reduce|raise|lower|add)\b|\d/i;
  for (const [k, say] of Object.entries(MEANS)) { assert.ok(!TELLS.test(say), `${k}: ${say}`); assert.ok(say.length < 45); }
  for (const l of linesOf(o, SANDBOX)) for (const tries of [0, 3]) for (const row of [null, { key: 'wall', label: 'Wall', told: true }]) assert.ok(!TELLS.test(pathOf(at({ read: true, missed: [l], tries, row })).say.replace('one change', '')), l.key);
});

test('every place of the pointer is on the page', () => {
  const seen = new Set<string>(); for (const h of all()) { const q = pathOf(h); for (const s of [...q.at, ...(q.over ? [q.over] : [])]) seen.add(s); } for (const s of STEPS) for (const q of s.at) seen.add(q);
  const both = page + code; for (const sel of seen) {
    for (const [, id] of sel.matchAll(/#((?:\\.|[\w-])+)/g)) if (!/^[fc]-(?!peak|time|imp)/.test(id)) assert.ok(both.includes(`id="${id}"`) || both.includes(`id: '${id}'`) || (both.includes(`'${id}'`) && /^(c-|call-|b-next|b-improve)/.test(id)), `${sel}: #${id}`);
    for (const [, c] of sel.replace(/'[^']*'/g, '').matchAll(/\.([a-z][\w-]*)/g)) if (c !== 'share') assert.match(both, new RegExp(`\\b${c}\\b`), `${sel}: .${c}`);
    for (const [, k] of sel.matchAll(/data-k='(cure|ask)-/g)) assert.ok(both.includes(`\`${k}-\${`), sel); for (const [, t] of sel.matchAll(/data-go=(\w+)/g)) assert.ok(page.includes(`data-go="${t}"`), sel);
  }
  assert.ok(seen.size > 25);
});

test('the strip is there until the first batch is accepted, unless it was closed, and never presses a button', () => {
  assert.equal(followed(0, null), true); assert.equal(followed(1, null), false); assert.equal(followed(0, 'off'), false); assert.equal(followed(3, 'on'), true);
  assert.ok(!/\.click\(\)|dispatchEvent/.test(strip)); assert.match(strip, /prefers-reduced-motion/);
});

test('what steps back for a beginner is only dimmer: it can be used, and comes forward under the pointer and the keys', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), rule = /@media \(hover: hover\) \{ html:not\(\.phone\) body\[data-path=yes\](.*)\n/.exec(page)![1];
  assert.equal(rule.match(/:not\(:hover, :focus-within\)/g)!.length, rule.match(/:is\((?:\.tools\.studio, footer|\.right-pane\.studio, #model, #stats)\):not/g)!.length); assert.ok(!/pointer-events|visibility|display|disabled/.test(rule)); assert.ok(+/opacity: ([\d.]+); \} \}/.exec(rule)![1] >= 0.5);
});
