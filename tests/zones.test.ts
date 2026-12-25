import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PHASES, ZONE_PLAN, REBUILT, BRIEFING, CORE, route, around, hrefOf } from '../src/data/zones.mjs';

const DOCS = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
const fileOf = (slug: string) => ['.md', '.mdx'].map((ext) => join(DOCS, (slug || 'index') + ext)).find((f) => existsSync(f));
const titleOf = (slug: string) => {
  const src = readFileSync(fileOf(slug)!, 'utf8');
  return src.match(/^title:\s*(.+?)\s*$/m)![1].replace(/^(['"])(.*)\1$/, '$2');
};
const TABLER = JSON.parse(readFileSync(fileURLToPath(new URL('../node_modules/@tabler/icons/tabler-nodes-outline.json', import.meta.url)), 'utf8'));

test('83 topics in 9 phases: each phase in one block, in the order of PHASES, and every key unique', () => {
  assert.equal(ZONE_PLAN.length, 83);
  assert.equal(PHASES.length, 9);
  const order = ZONE_PLAN.map((z) => z[0]).filter((p, i, a) => i === 0 || a[i - 1] !== p);
  assert.deepEqual(order, PHASES.map((p) => p.k));
  assert.equal(new Set(ZONE_PLAN.map((z) => z[1])).size, ZONE_PLAN.length, 'topic keys unique');
  assert.equal(new Set(PHASES.map((p) => p.n)).size, PHASES.length, 'phase names unique');
});

test('every topic has its page, and every docs page is on the route or in the briefing', () => {
  for (const [, key] of ZONE_PLAN) assert.ok(key in REBUILT, `${key} has a page`);
  for (const [key, slug] of Object.entries(REBUILT)) {
    assert.ok(ZONE_PLAN.some((z) => z[1] === key), `${key} is a topic`);
    assert.ok(fileOf(slug), `page for ${key}: ${slug}`);
  }
  for (const b of BRIEFING) assert.ok(fileOf(b.slug), b.slug);
  const known = new Set(['', ...Object.values(REBUILT), ...BRIEFING.map((b) => b.slug)]);
  const walk = (dir: string, pre = ''): string[] =>
    readdirSync(dir).flatMap((f) => {
      const full = join(dir, f);
      if (statSync(full).isDirectory()) return walk(full, `${pre}${f}/`);
      return /\.mdx?$/.test(f) ? [`${pre}${f.replace(/\.mdx?$/, '')}`.replace(/^index$/, '')] : [];
    });
  for (const slug of walk(DOCS)) assert.ok(known.has(slug), `orphan page: ${slug}`);
});

test('one name per topic: the label in the rail is the title of its page, short enough for one line', () => {
  for (const z of route()) {
    if (z.key === 'home') continue; // the home page is titled REF·DB; the rail calls it the overview
    assert.equal(z.label, titleOf(z.slug!), `${z.key}: rail label and page title`);
    assert.ok(z.label.length <= 24, `${z.key}: "${z.label}" is too long for one line of the rail`);
  }
  assert.equal(new Set(ZONE_PLAN.map((z) => z[2].toLowerCase())).size, ZONE_PLAN.length, 'labels unique');
});

test('every icon is a Tabler outline icon, and no two topics or phases share one', () => {
  const icons = [...PHASES.map((p) => p.ico), ...ZONE_PLAN.map((z) => z[3])];
  for (const i of icons) assert.ok(TABLER[i], `no Tabler outline icon "${i}"`);
  const dup = icons.filter((i, k) => icons.indexOf(i) !== k);
  assert.deepEqual(dup, [], 'icons used twice');
});

test('the key topics: real route items, not the whole route, with their own previous and next', () => {
  const r = route();
  assert.equal(new Set(CORE).size, CORE.length, 'no key topic listed twice');
  assert.equal(CORE.length, 42);
  for (const k of CORE) assert.ok(r.some((z) => z.key === k), `${k} is on the route`);
  assert.deepEqual(r.filter((z) => z.core).map((z) => z.key).sort(), [...CORE].sort());
  assert.ok(r.find((z) => z.key === 'home')!.core && r.find((z) => z.key === 'primer-srm')!.core, 'the home page and How a solid motor works are key topics');
  assert.ok(CORE.length < r.length, 'ADVANCED still adds topics');
  const key = (z: { core: boolean }) => z.core;
  assert.deepEqual([around('home', key).prev, around('home', key).next?.key], [null, 'primer-srm']);
  assert.deepEqual([around('pv', key).prev?.key, around('pv', key).next?.key], ['primer-nozzle', 'primer-composite']);
  // from a specialised page: the nearest key topics on each side, or the next pages on the route
  assert.deepEqual([around('thermal', key).prev?.key, around('thermal', key).next?.key], ['primer-closures', 'threads']);
  assert.deepEqual([around('thermal').prev?.key, around('thermal').next?.key], ['handcalc', 'diffexp']);
  assert.equal(around(r.filter((z) => z.core).at(-1)!.key, key).next, null, 'the last key topic has no next key topic');
  assert.deepEqual(around('not-a-zone'), { prev: null, next: null });
});

test('the How to use guide gives the current banner numbers', () => {
  const r = route();
  const core = r.filter((z) => z.core);
  const md = readFileSync(join(DOCS, 'start/how-to-use.md'), 'utf8');
  const keyEx = [...md.matchAll(/\*([A-Z][a-z]+) · Key topic (\d+) of (\d+)\*/g)];
  assert.ok(keyEx.length > 0, 'the guide has an example of the key-topic banner');
  for (const [, phase, at, of] of keyEx) {
    const z = core[Number(at) - 1];
    assert.equal(PHASES.find((p) => p.k === z.phase)!.n.toLowerCase(), phase.toLowerCase(), `update the key-topic example in how-to-use.md`);
    assert.equal(Number(of), core.length);
  }
  const stepEx = [...md.matchAll(/\*([A-Z][a-z]+) · Topic (\d+) of (\d+)\*/g)];
  assert.ok(stepEx.length > 0, 'the guide has an example of the ADVANCED banner');
  for (const [, name, step, steps] of stepEx) {
    const ph = PHASES.find((p) => p.n.toLowerCase() === name.toLowerCase())!;
    assert.ok(ph, name);
    assert.equal(Number(steps), r.filter((z) => z.phase === ph.k).length);
    assert.ok(Number(step) >= 1 && Number(step) <= Number(steps));
  }
  assert.match(md, new RegExp(`in ${['', '', '', '', '', '', '', '', '', 'nine'][PHASES.length]} phases`), 'the number of phases in the guide');
});

test('the place of each topic in its phase derives from the plan', () => {
  const r = route();
  for (const p of PHASES) {
    const zs = r.filter((z) => z.phase === p.k);
    assert.deepEqual(zs.map((z) => z.step), zs.map((_, i) => i + 1), `${p.n}: steps 1, 2, …`);
    assert.ok(zs.every((z) => z.of === zs.length));
  }
  assert.deepEqual([r.find((z) => z.key === 'pv')!.phase, r.find((z) => z.key === 'pv')!.step], ['size', 1]);
  assert.equal(r.find((z) => z.key === 'residual')!.phase, 'make', 'residual stress comes from making the part');
  assert.equal(r.find((z) => z.key === 'matspec')!.phase, 'spec', 'the material specification is a release document');
  assert.equal(r.filter((x) => x.slug === null).length, 0, 'every topic has its page');
  assert.equal(hrefOf({ key: 'read', slug: null }, '/'), '/legacy/?z=read', 'a topic without a page opens the v1 archive');
  assert.equal(hrefOf(r.find((x) => x.key === 'pv')!, '/ref-db/'), '/ref-db/motor/case-sizing/');
  assert.equal(hrefOf(r.find((x) => x.key === 'home')!, '/'), '/');
});
