import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { brief, summary } from '../src/lib/describe.ts';
import { PHASES } from '../src/data/zones.mjs';

test('a description is cut at a sentence, or at a word with an ellipsis', () => {
  assert.equal(brief('How a case is sized. The rest.'), 'How a case is sized');
  assert.equal(brief('Fits: ISO 286, e.g. H7/g6, and press fits. More.'), 'Fits: ISO 286, e.g. H7/g6, and press fits');
  assert.equal(summary('One two. Three four. Five six seven eight.', 25), 'One two. Three four.');
  assert.equal(summary('One two three four five six.', 20), 'One two three four…');
  assert.equal(summary('No full stop at the end'), 'No full stop at the end');
});

test('every page has a description that fits a search result, and no two pages have the same one', () => {
  const root = new URL('../src/content/docs/', import.meta.url), seen = new Map<string, string>();
  for (const f of readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.mdx?$/.test(f))) {
    const d = /^description: *(.+)$/m.exec(readFileSync(new URL(f.replace(/\\/g, '/'), root), 'utf8'))?.[1].replace(/^(['"])(.*)\1$/, '$2') ?? '';
    const s = summary(d);
    assert.ok(s.length >= 40 && s.length <= 171, `${f}: ${s.length} characters: ${s}`);
    assert.ok(!seen.has(s), `${f} and ${seen.get(s)}`); seen.set(s, f);
  }
});

test('each phase has its picture for a shared link: PNG, 1200 by 630, and small', () => {
  for (const k of ['site', ...PHASES.map((p) => p.k)]) {
    const png = readFileSync(new URL(`../public/share/${k}.png`, import.meta.url));
    assert.equal(png.toString('latin1', 1, 4), 'PNG', k);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], k);
    assert.ok(png.length < 160_000, `${k}: ${png.length} bytes`);
  }
});
