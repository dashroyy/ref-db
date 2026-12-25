import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { TOOLS, linkOf, toolsOf } from '../src/data/tools.ts';
import { route } from '../src/data/zones.mjs';

const root = new URL('../src/', import.meta.url), read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const docs = readdirSync(new URL('content/docs/', root), { recursive: true, encoding: 'utf8' }).filter((f) => /\.mdx?$/.test(f)).map((f) => f.replace(/\\/g, '/'));

/** The tools that a page really shows, in the order of the page: the components it uses whose markup is a .calc. */
const onPage = (file: string) => {
  const text = read(`content/docs/${file}`);
  const comps = new Map([...text.matchAll(/^import (\w+) from '[./]*components\/([\w/]+)\.astro'/gm)].map((m) => [m[1], m[2]]));
  return [...text.matchAll(/^\s*<([A-Z]\w+)/gm)].flatMap(([, name]) => {
    const file = comps.get(name); if (!file) return [];
    const src = read(`components/${file}.astro`), m = /<div\s+class="calc ([\w-]+)[^>]*>/.exec(src);
    if (!m) return [];
    const head = /class="calc-head"[^>]*>\s*<span[^>]*>([\s\S]*?)<\/span>/.exec(src)?.[1] ?? '';
    const title = head.includes('{title}') ? /title="([^"]+)"/.exec(text.slice(text.indexOf(`<${name}`)))![1] : head;
    return [{ id: m[1], title: title.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim() }];
  });
};

test('the list has every calculator of every page, in the order of the page, with the title of its frame', () => {
  let n = 0;
  for (const file of docs) {
    const page = file.replace(/\.mdx?$/, ''), real = onPage(file), listed = toolsOf(page);
    assert.deepEqual(listed.map((t) => t.id), real.map((t) => t.id), `${page}: src/data/tools.ts is not up to date`);
    real.forEach((t, i) => assert.equal(listed[i].title.replace('’', "'"), t.title.replace('’', "'"), `${page} ${t.id}`));
    n += real.length;
  }
  assert.equal(n, TOOLS.length); // and no entry points to a page or a tool that is not there
  assert.ok(n > 80);
});

test('each entry says what a reader gets, in one sentence', () => {
  for (const t of TOOLS) {
    assert.match(t.does, /^[A-Z].*\.$/, t.id); assert.ok(t.does.length >= 30 && t.does.length <= 125, `${t.id}: ${t.does.length} characters`);
    assert.ok(!/—/.test(t.does + t.title), t.id);
  }
  assert.equal(new Set(TOOLS.map((t) => t.page + t.id)).size, TOOLS.length); // one key for one tool on a page: the link needs it
});

test('a link opens the tool on its page', () => {
  const pages = new Set(route().map((z) => z.slug));
  for (const t of TOOLS) { assert.ok(pages.has(t.page) && existsSync(new URL(`content/docs/${t.page}.mdx`, root)), t.page); assert.equal(linkOf(t, '/x'), `/x/${t.page}/?calc=${t.id}`); }
});
