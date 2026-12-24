import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

// What comes from outside stays outside: scripts of other hosts, and what a link writes into a calculator.
const ROOT = new URL('../', import.meta.url), files = (dir: string): string[] => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((f) => (f.name === 'node_modules' ? [] : f.isDirectory() ? files(`${dir}${f.name}/`) : /\.(astro|html?|mdx?|[cm]?[jt]s|css|svg)$/.test(f.name) ? [`${dir}${f.name}`] : [])), read = (f: string) => readFileSync(new URL(f, ROOT), 'utf8');
const OTHER = String.raw`(?:https?:)?//`, says = (what: string) => new RegExp(what, 'i');
/** Everything in a text that makes a browser load code from another host: a script, a frame, a style sheet, or a module. */
const loads = (t: string) => [...(t.match(/<(?:script|i?frame|embed|object|link)\b[^>]*>/gi) ?? []).filter((tag) => says(String.raw`\s(?:src|data|href)\s*=\s*["']?\s*${OTHER}`).test(tag) && (!/^<link/i.test(tag) || /\brel\s*=\s*["']?[^"'>]*(?:stylesheet|preload|manifest)/i.test(tag))), ...(t.match(new RegExp(String.raw`(?:(?:\b(?:import|importScripts|Worker|SharedWorker)\s*\(\s*|\b(?:from|import)\s+|\.src\s*=\s*)["'\`]|@import\s+(?:url\(\s*)?["']?)${OTHER}.{0,60}`, 'g')) ?? [])];

test('no page loads code from another host: it could read what a browser keeps for this site, such as the key of a company on the weekly table', () => {
  for (const bad of ['<script defer src="https://a.example/x.js"></script>', "<script src='//a.example/x.js'>", '<iframe title="x" src=https://a.example>', '<link href="https://a.example/x.css" rel="stylesheet">', "import('https://a.example/x.js')", "import x from 'https://a.example/x.js'", '@import url(https://a.example/x.css);', 's.src = "//a.example/x.js"', "new Worker('https://a.example/x.js')"]) assert.equal(loads(bad).length, 1, bad);
  for (const good of ['<script src="/x.js">', '<a href="https://a.example">', '<link rel="canonical" href="https://a.example/">', "import x from './x.ts'", '// from https://a.example']) assert.equal(loads(good).length, 0, good);
  const all = ['src/', 'public/', 'service/src/'].flatMap(files); assert.ok(all.length > 300 && all.includes('public/legacy/index.html')); assert.deepEqual(all.flatMap((f) => loads(read(f)).map((what) => `${f}: ${what.slice(0, 160)}`)), []);
});
test('the revision that a link writes into the release calculator is text there, never markup', () => {
  const lines = read('src/components/ReleaseCalc.astro').split('\n').filter((l) => /\$\{(?:esc\()?(?:rev|revText|r)\b/.test(l)), shown = lines.filter((l) => !/copyText = |const revText = /.test(l)); assert.ok(shown.length >= 3); for (const l of shown) assert.ok(!/\$\{(?:rev|revText|r)(?:\s*\|\|\s*'[^']*')?\}/.test(l), l.trim().slice(0, 200));
});
