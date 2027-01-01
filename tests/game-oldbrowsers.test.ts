// What an older phone cannot even read stops the whole page, not only the line that it stands in: one such letter in any file of the game and nothing starts.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import test from 'node:test'; import vm from 'node:vm';
import { numbersIn } from '../src/lib/game/files.ts';
import { pieces } from '../src/lib/game/words.ts';
import { evaluate } from '../src/lib/game/contract.ts';
const ROOT = path.join(import.meta.dirname, '..');
/** Every file that the page of the game brings, through its imports, its workers and what it fetches later. */
const files = (() => { const all = new Set<string>(), go = (f: string) => { if (all.has(f)) return; all.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from|import|new URL\()\s*\(?['"](\.[^'"]+\.ts)['"]/g)) go(path.join(path.dirname(f), m[1])); }; go(path.join(ROOT, 'src/game/looktest.ts')); return [...all]; })();
test('no file of the game asks a regular expression to look back: Safari before 16.4 cannot read that and would not start the page', () => {
  assert.ok(files.length > 200, `${files.length} files`); for (const f of files) assert.doesNotMatch(fs.readFileSync(f, 'utf8').replace(/^\s*(\/\/|\*).*$/gm, ''), /\(\?<[=!]/, path.relative(ROOT, f));
});
test('the same readings as before without it', () => {
  assert.deepEqual(pieces('C_F_x = p^0.35 + 1_a^2 + x^(1/(1−n)) *_b'), [{ t: 'C' }, { t: 'F', as: 'sub' }, { t: 'x', as: 'sub' }, { t: ' = p' }, { t: '0.35', as: 'sup' }, { t: ' + 1_a' }, { t: '2', as: 'sup' }, { t: ' + x' }, { t: '1/(1−n)', as: 'sup' }, { t: ' *' }, { t: 'b', as: 'sub' }]);
  assert.deepEqual(numbersIn('– 1,200 ± 3 – −4 –, 5–6').map((q) => `${q.v}|${q.u}`), ['|', '1200|3', '|', '-4|', '|', '5|', '6|']);
  assert.equal(evaluate('1,000 + 2,5 + 12,000,5'), NaN); assert.equal(evaluate('1,000'), 1000); assert.equal(evaluate('2*(1,250 + 1,5)'), 2503); assert.equal(evaluate('0,125'), 0.125);
});
test('the keyboard of a phone is not taken for a phone on its side, and an iPhone does not zoom at a box', () => {
  const page = fs.readFileSync(path.join(ROOT, 'src/pages/game/index.astro'), 'utf8'), code = page.match(/window\.fitSize = [\s\S]*?\n      \};/)![0], on = new Set<string>(), w: Record<string, unknown> = { innerWidth: 412, innerHeight: 700, matchMedia: () => ({ matches: true }), getComputedStyle: () => ({ fontSize: '10px' }), document: { activeElement: null as unknown, documentElement: { style: { setProperty() {} }, classList: { toggle: (k: string, v: boolean) => { if (v) on.add(k); else on.delete(k); } } } } };
  w.window = w; vm.createContext(w); vm.runInContext(code, w); const fit = () => { vm.runInContext('fitSize(null)', w); return on.has('low'); };
  assert.equal(fit(), false); (w.document as { activeElement: unknown }).activeElement = { tagName: 'INPUT' }; w.innerHeight = 380; assert.equal(fit(), false, 'the keyboard is open'); (w.document as { activeElement: unknown }).activeElement = null; assert.equal(fit(), true); w.innerWidth = 844; w.innerHeight = 390; assert.equal(fit(), true); w.innerWidth = 390; w.innerHeight = 844; assert.equal(fit(), false);
  assert.match(page, /iP\(hone\|ad\|od\).*maximum-scale=1/);
});
test('no toolbar makes the page wider than the screen: on a tablet that pushed every window over the edge and told the layout a width that was not there', () => {
  const page = fs.readFileSync(path.join(ROOT, 'src/pages/game/index.astro'), 'utf8'); assert.match(page, /[^.\w-]\.tools \{ overflow-x: auto;/); assert.match(page, /minimum-scale=1/); assert.match(page, /\(touch && root\.clientWidth\) \|\| innerWidth/);
});
