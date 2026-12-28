// While a firing runs the picture has the window (src/lib/game/theatre.ts): when, which panels step aside, and that the page and its style block follow the same rule.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { STAY, folds, onShow, staysWide } from '../src/lib/game/theatre.ts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), page = read('src/pages/game/index.astro'), code = read('src/game/looktest.ts');

test('the picture has the window from the count until a few seconds after the burn', () => {
  const end = 6.6, at = (t: number, more = {}) => onShow({ firing: true, t, end, ...more });
  assert.ok(!at(-1e9), 'nothing runs'); assert.ok(at(-5) && at(-0.1), 'in the count'); assert.ok(at(0) && at(3) && at(end), 'while it burns');
  assert.ok(at(end + STAY - 0.01) && !at(end + STAY) && !at(60), 'and a few seconds more, with the smoke'); assert.ok(STAY >= 3 && STAY <= 6);
  assert.ok(!onShow({ firing: false, t: 3, end }), 'no firing, no show'); assert.ok(!at(end + 1, { skip: true }), 'the heat that soaks out is read from the panels');
});
test('the left panel always leaves, the right one unless the screen is very wide, and none on a phone', () => {
  assert.deepEqual(folds({}), { left: true, right: true }); assert.deepEqual(folds({ vast: true }), { left: true, right: false }); assert.deepEqual(folds({ phone: true }), { left: false, right: false }); assert.deepEqual(folds({ phone: true, vast: true }), { left: false, right: false });
});
test('the style block does what the rule says', () => {
  const when = "body[data-show='yes'][data-mode='range']:not([data-batch='yes'])", rule = (sel: string) => { const i = page.indexOf(`${sel} {`); assert.ok(i >= 0, `no rule for ${sel}`); return { at: i, text: page.slice(i + sel.length + 2, page.indexOf('}', i)) }; };
  const desk = rule(`html:not(.phone) ${when} main`), wide = rule(`html.vast ${when} main`);
  assert.match(desk.text, /'box box' minmax\(0, 1fr\) 'left foot' auto/, 'the picture takes the whole width, with the keys and the curves under it'); assert.ok(!/dock/.test(desk.text), 'and the right panel has no place');
  assert.match(rule(`html:not(.phone) ${when} .dock`).text, /display: none/); assert.match(rule(`html:not(.phone) ${when} aside.left.range > .roll`).text, /display: none/, 'of the left panel only the keys stay');
  assert.match(wide.text, /'box foot dock' minmax\(0, 1fr\) 'box left dock' auto/, 'a very wide screen keeps its right panel'); assert.match(rule(`html.vast ${when} .dock`).text, /display: flex/); assert.ok(wide.at > desk.at, 'the wide rule comes last: both weigh the same');
  assert.ok(!page.includes(`.phone ${when}`) && !page.includes(`html.phone ${when}`), 'a phone has no rule of its own for it');
  assert.ok(page.indexOf(".vast body:not([data-make='yes'], [data-batch='yes']) main {") < desk.at, 'after the layout that it replaces');
});
test('the page writes the rule to <body data-show>, takes it back on another tab, and the automatic camera stays as long', () => {
  assert.match(code, /const show = onShow\(\{ firing: !!firing, t, end: last, skip \}\) \? 'yes' : ''; if \(\(document\.body\.dataset\.show \?\? ''\) !== show\) document\.body\.dataset\.show = show;/);
  assert.match(code, /document\.body\.dataset\.mode = m; document\.body\.dataset\.show = '';/); assert.match(code, /!staysWide\(t, f\.burnTime\) \? 'range\.motor'/);
  assert.ok(staysWide(6.6, 6.6) && staysWide(6.6 + STAY, 6.6) && !staysWide(6.6 + STAY + 0.01, 6.6));
});
