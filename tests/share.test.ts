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

test('a shared link to the game shows its name, a sentence and a picture, and the tab has the icon of the site', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8').split('</head>')[0];
  const about = /const about = '(.+)';/.exec(page)![1]; assert.ok(about.length >= 50 && about.length <= 165, `${about.length} characters`);
  for (const k of ['name="description"', 'property="og:title"', 'property="og:description"', 'property="og:image"', 'name="twitter:card"', 'rel="icon"']) assert.ok(page.includes(k), k);
  const jpg = readFileSync(new URL('../public/share/game.jpg', import.meta.url)); assert.equal(jpg.readUInt16BE(0), 0xffd8); assert.ok(jpg.length < 160_000, `${jpg.length} bytes`);
  let i = 2; while (jpg[i + 1] < 0xc0 || jpg[i + 1] > 0xc2) i += 2 + jpg.readUInt16BE(i + 2); // the part of the file that holds the size
  assert.deepEqual([jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)], [1200, 630]);
});
