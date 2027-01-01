// The one message that says what is wrong and gives a way on (#mishap in src/pages/game/index.astro). It is plain script in the page, so it is run here as the browser runs it, on a page of a few bare objects.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import test from 'node:test'; import vm from 'node:vm';
import { OF_DEVICE, fileOf, ofCompany, readFile } from '../src/lib/game/companyfile.ts';
const read = (f: string) => fs.readFileSync(path.join(import.meta.dirname, '..', f), 'utf8'), page = read('src/pages/game/index.astro'), look = read('src/game/looktest.ts');
const code = [...page.matchAll(/<script is:inline>\n([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('window.mishap ='))!;
interface E { [k: string]: any } // eslint-disable-line
function open(store: Record<string, string> = {}, o: { refused?: boolean; fails?: number } = {}) {
  const made: E[] = [], timers: (() => void)[] = [], heard: Record<string, ((e: E) => void)[]> = {}, files: string[] = [], downs: string[] = [], log = console; let loads = 0;
  const el = (id = ''): E => ({ id, hidden: false, dataset: {}, className: '', textContent: '', append(e: E) { e.parentNode = this; }, focus() {}, contains(e: E) { return e.parentNode === this; }, click() { downs.push(this.download); } });
  const ids = [...page.match(/<div id="mishap"[\s\S]*?<\/div><p id="mishap-s"[^>]*>/)![0].matchAll(/id="(mishap-[a-z]+)"/g)].map((m) => el(m[1])), box = el('mishap'), body = el('body'), dialogs: E[] = []; box.hidden = true; made.push(...ids);
  const kept = (s: Record<string, string>) => ({ get length() { if (o.refused) throw new Error('SecurityError'); return Object.keys(s).length; }, key: (i: number) => Object.keys(s)[i] ?? null, getItem: (k: string) => s[k] ?? null, setItem: (k: string, v: string) => { s[k] = v; }, removeItem: (k: string) => { delete s[k]; } });
  const document = { body, getElementById: () => box, querySelectorAll: (q: string) => (q === '#mishap [id]' ? ids : q === 'dialog[open]' ? dialogs : []), querySelector: () => ({}), createElement: () => el(), addEventListener: () => {} };
  const w: E = { document, localStorage: kept(store), sessionStorage: kept(o.fails ? { 'refdb-motor-fails': String(o.fails) } : {}), location: { reload() { loads++; } }, performance: { now: () => 0 }, URL: { createObjectURL: (b: { t: string }) => { files.push(b.t); return 'blob:'; }, revokeObjectURL() {} }, Blob: class { t: string; constructor(p: string[]) { this.t = p.join(''); } }, setTimeout: () => 0, clearInterval: (i: number) => { timers[i - 1] = () => {}; }, setInterval: (f: () => void) => timers.push(f), addEventListener: (k: string, f: (e: E) => void) => (heard[k] ??= []).push(f), console: { ...log, error() {} }, Error, Date, JSON, Object, String, Number };
  w.window = w; vm.runInNewContext(code, w); const part = (k: string) => ids.find((e) => e.id === `mishap-${k}`)!;
  return { w, box, body, dialogs, part, files, downs, store, loads: () => loads, tick: (n = 1) => { for (let i = 0; i < n; i++) for (const f of [...timers]) f(); }, fire: (k: string, e: E) => heard[k].forEach((f) => f(e)), keys: () => ids.filter((e) => !e.hidden && !/-(t|p|s|report)$/.test(e.id)).map((e) => e.id.slice(7)) };
}
const fault = (message = 'x is undefined', file = 'https://a.b/_astro/index.js') => { const error = new TypeError(message); error.stack = `TypeError: ${message}\n at f (${file}:1:2)`; return { target: null, filename: file, error }; };
const COMPANY = { 'refdb-motor-company': JSON.stringify({ name: 'Skerrow Thrust Co.', mark: { text: 'ST', shape: 'shield', hue: 175 }, founded: '2026-12-01' }), 'refdb-motor-career': '{"done":[]}', 'refdb-found': '{}', 'refdb-motor-size': '115', other: 'x' };

test('a file of the game that does not come is told at once, with a way on', () => {
  const g = open(); g.fire('error', { target: { tagName: 'SCRIPT', type: 'module' } }); assert.equal(g.box.hidden, false); assert.equal(g.box.className, 'whole'); assert.match(g.part('t').textContent, /did not load/); assert.deepEqual(g.keys(), ['go'], 'nobody is offered a copy of nothing'); g.part('go').onclick(); assert.equal(g.loads(), 1);
  const s = open(); s.fire('error', { target: { tagName: 'LINK', rel: 'modulepreload' } }); assert.equal(s.box.hidden, true); s.fire('error', { target: { tagName: 'LINK', rel: 'stylesheet' } }); assert.equal(s.box.hidden, false);
});
test('a slow connection is told after 25 s, and the word goes when the game comes', () => {
  const g = open(); g.tick(49); assert.equal(g.box.hidden, true); g.tick(1); assert.equal(g.box.hidden, false); assert.deepEqual(g.keys(), ['go', 'on']); g.body.dataset.ready = 'yes'; g.tick(1); assert.equal(g.box.hidden, true);
  const h = open(); h.tick(50); h.part('on').onclick(); assert.equal(h.box.hidden, true); h.tick(20); assert.equal(h.box.hidden, true, 'who waits is asked once'); h.fire('error', { target: { tagName: 'SCRIPT', type: 'module' } }); assert.equal(h.box.hidden, false, 'a fault is still told');
});
test('a code that the browser cannot read, or that fails as it is read, is told when the game does not come after all', () => {
  const g = open(); g.fire('error', fault()); g.tick(12); assert.equal(g.box.hidden, true); g.tick(2); assert.equal(g.box.hidden, false); assert.match(g.part('t').textContent, /could not start/);
  const h = open(); h.fire('error', fault()); g.tick(3); h.body.dataset.ready = 'yes'; h.tick(20); assert.equal(h.box.hidden, true);
});
test('a file that came in part, or that this browser is too old to read, is told at once', () => { const g = open(), e = fault(); e.error = Object.assign(new SyntaxError('Unexpected end of input'), { stack: e.error.stack }); g.fire('error', e); assert.equal(g.box.hidden, false); assert.match(g.part('p').textContent, /too old/); });
test('a fault while one plays is told once, and only if it is one of the game itself', () => {
  const g = open(COMPANY); g.body.dataset.ready = 'yes'; g.tick(1);
  for (const e of [fault('x', 'chrome-extension://abc/a.js'), fault('x', 'https://a.b/game/'), fault('ResizeObserver loop limit exceeded'), fault('Failed to fetch'), { target: null, filename: '', error: null, message: 'Script error.' }]) g.fire('error', e); g.fire('unhandledrejection', { reason: fault('Load failed').error }); assert.equal(g.box.hidden, true);
  g.fire('error', fault()); assert.equal(g.box.hidden, false); assert.equal(g.box.className, ''); assert.deepEqual(g.keys(), ['go', 'copy', 'on']); g.part('on').onclick(); assert.equal(g.box.hidden, true); g.fire('error', fault()); assert.equal(g.box.hidden, true); g.w.mishap('stuck'); assert.equal(g.box.hidden, false, 'a picture that stands still is another matter');
});
test('over an open window the message stands in that window, or nothing in it could be pressed', () => { const g = open(); g.body.dataset.ready = 'yes'; const d = { id: 'board', append(e: E) { e.parentNode = this; } }; g.dialogs.push(d); g.w.mishap('fault'); assert.equal(g.box.parentNode, d); });
test('the copy is the file that Settings makes', () => {
  const g = open({ ...COMPANY }); g.w.mishap('stuck'); g.part('copy').onclick(); const r = readFile(g.files[0]); assert.ok('file' in r); assert.equal(r.summary.name, 'Skerrow Thrust Co.'); const own = JSON.parse(fileOf(COMPANY, new Date(0))), q = JSON.parse(g.files[0]); assert.deepEqual({ ...q, saved: '' }, { ...own, saved: '' }); assert.match(g.downs[0], /^company-\d{4}-\d\d-\d\d\.rocket\.json$/);
  const keep = vm.runInNewContext(`(${code.match(/KEEP = (\(k\) => .*?), FAILS/)![1]})`); for (const k of ['refdb-motor-career', 'refdb-motor-workshop', 'refdb-found', 'refdb-motor-', 'refdb-other', 'x', ...OF_DEVICE]) assert.equal(keep(k), ofCompany(k), k);
});
test('a game that will not start twice running offers to begin again, and never without a copy first', () => {
  const g = open({ ...COMPANY }); g.w.mishap('start'); assert.ok(!g.keys().includes('new')); const h = open({ ...COMPANY }, { fails: 1 }); h.w.mishap('start'); assert.ok(h.keys().includes('new'));
  h.part('new').onclick(); assert.equal(h.files.length, 1); assert.ok(h.store['refdb-motor-company']); assert.equal(h.loads(), 0); h.part('new').onclick(); assert.deepEqual(Object.keys(h.store), ['refdb-motor-size', 'other']); assert.equal(h.loads(), 1);
});
test('every message but the one of a slow connection leads to the form for a problem', () => { for (const k of ['load', 'read', 'start', 'card', 'stuck', 'fault', 'slow']) { const g = open(); g.w.mishap(k); assert.equal(g.part('report').hidden, k === 'slow', k); } assert.match(page, /id="mishap-report" href=\{plainUrl\(\)\} target="_blank" rel="noopener noreferrer"/); });
test('a browser that refuses its store still gets the message', () => { const g = open({}, { refused: true }); g.w.mishap('card'); assert.equal(g.box.hidden, false); assert.deepEqual(g.keys(), ['go', 'site']); });
test('the game calls it when it cannot start and when its picture stands still', () => { assert.match(look, /mishap\(card \? 'card' : 'start', e\)/); assert.match(look, /if \(stuck > 3 && was - stuckAt > 1500\) \{ stuckAt = Infinity; mishap\('stuck', e\); \}/); assert.match(page, /#mishap \{ position: fixed/); assert.match(look, /getPropertyValue\('--app'\)\) \{ document\.body\.dataset\.ready = 'failed'; return mishap\('load'\); \}/); assert.match(page, /--app: var/); });
test('what went wrong is kept for the speed report that a player can copy, and not without end', () => { const g = open(); g.body.dataset.ready = 'yes'; for (let i = 0; i < 9; i++) g.fire('error', fault(`no ${i}`)); assert.equal(g.w.mishap.noted.length, 5); assert.match(g.w.mishap.noted[0], /^TypeError: no 0 at f \(index\.js:1:2\)/); });
