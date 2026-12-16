// The basic and advanced split inside the key topic pages: <Adv label="..."> blocks (src/components/Adv.astro).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { route } from '../src/data/zones.mjs';

const DOCS = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
const fileOf = (slug: string) => ['.md', '.mdx'].map((ext) => join(DOCS, (slug || 'index') + ext)).find((f) => existsSync(f));

test('key topic pages: every <Adv> block is balanced and labelled, and every calculator is inside one', () => {
  let blocks = 0;
  for (const z of route().filter((q) => q.core && q.slug)) {
    const src = readFileSync(fileOf(z.slug!)!, 'utf8').replace(/\r\n/g, '\n');
    const lines = src.split('\n');
    let open = false;
    let fence = false;
    lines.forEach((ln, i) => {
      const at = `${z.slug}:${i + 1}`;
      if (ln.startsWith('```')) fence = !fence;
      if (fence) return;
      if (/^<Adv[ >]/.test(ln)) {
        assert.ok(!open, `${at} nested <Adv>`);
        assert.match(ln, /^<Adv label="[^"{}—]{8,90}">$/, `${at} label`);
        assert.equal(lines[i + 1], '', `${at} blank line after <Adv>`);
        open = true;
        blocks++;
      } else if (/^<\/Adv>/.test(ln)) {
        assert.ok(open, `${at} </Adv> with no <Adv>`);
        assert.equal(lines[i - 1], '', `${at} blank line before </Adv>`);
        open = false;
      } else if (/^<[A-Z]\w*Calc\b/.test(ln)) {
        assert.ok(open, `${at} a calculator outside <Adv>: ${ln}`);
      } else if (/^## (On the drawing|Why this matters|References)/.test(ln)) {
        assert.ok(!open, `${at} "${ln}" must stay in the basic page`);
      }
    });
    assert.ok(!open, `${z.slug}: <Adv> not closed`);
    if (/^<Adv /m.test(src)) assert.match(src, /^import Adv from '\.\.\/\.\.\/\.\.\/components\/Adv\.astro';$/m, `${z.slug}: import`);
  }
  assert.ok(blocks >= 40, `${blocks} blocks`);
});

test('pages that ADVANCED alone shows have no <Adv> blocks: they show in full', () => {
  for (const z of route().filter((q) => !q.core && q.slug)) {
    assert.doesNotMatch(readFileSync(fileOf(z.slug!)!, 'utf8'), /^<Adv /m, z.slug!);
  }
});
