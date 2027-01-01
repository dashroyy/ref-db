import { sayLimit } from '../src/lib/game/linenames.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, FIELDS, LATER, OPENING, bidOf, linesOf, review, type Extra } from '../src/lib/game/contract.ts';
import { FIRST } from '../src/lib/game/depth.ts';
import { CHOICES } from '../src/lib/game/options.ts';
import { accepted, compare } from '../src/lib/game/score.ts';
import { CHOICE_WORDS, wordFor } from '../src/lib/game/words.ts';
import { LINE_FIGURES, OTHER_FIGURES, SIZE_FIGURES, figureOf, nowOf, placeOf, scoreNow } from '../src/lib/game/figureof.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { idOf } from '../src/lib/game/contract.ts';
import { readFileSync } from 'node:fs';
import { sceneOf, hasFigure, inSight } from '../src/game/figures.ts';
import { TWO_LEVELS } from '../src/game/scenes/linecurves.ts';
import { pens, type Scene } from '../src/game/scene.ts';
import { placeBeside } from '../src/game/words.ts';

const EXTRAS: Extra['key'][] = ['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'thrust', 'boost', 'sustain', 'tail'];
const ALL = { ...CONTRACT, tRing: 250, extra: EXTRAS.map((key) => ({ key, limit: 1 })) };

/** A canvas that counts: how often it is drawn on, what is written, and whether a number is no number. */
function paper() {
  const words: string[] = [], bad: string[] = []; let marks = 0, depth = 0; const grad = { addColorStop(at: number, c: string) { if (!(at >= 0 && at <= 1)) bad.push(`stop ${at}`); if (/NaN|undefined/.test(c)) bad.push(c); } };
  const g = new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}(${a.join(', ')})`); if (k === 'save') depth++; if (k === 'restore') depth--; if (k === 'fillText') words.push(String(a[0])); if (/^(fill|stroke|fillRect|fillText|strokeRect|drawImage)$/.test(k)) marks++; return k === 'measureText' ? { width: 8 * String(a[0]).length } : /Gradient$/.test(k) ? grad : undefined; }),
    set: (o, k: string, v) => { if (typeof v === 'string' ? /NaN|undefined/.test(v) : typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k} = ${v}`); o[k] = v; return true; },
  });
  return { g: g as unknown as CanvasRenderingContext2D, words, bad, get marks() { return marks; }, get depth() { return depth; } };
}
(globalThis as Record<string, unknown>).document ??= { createElement: () => ({ getContext: () => paper().g }) };
function plays(name: string, s: Scene) {
  for (let i = 0; i <= 12; i++) { const q = paper(), t = (s.seconds * i) / 12; s.draw(pens(q.g, t, s.seconds)); assert.deepEqual(q.bad.slice(0, 3), [], `${name} at ${t.toFixed(1)} s draws something that is no number`); assert.equal(q.depth, 0, `${name}: save and restore go in pairs`); if (i < 12) assert.ok(q.marks > 3, `${name} at ${t.toFixed(1)} s is empty`); /* at the very end it may have gone, before it starts again */ }
  assert.ok(s.still > 0 && s.still < s.seconds, `${name}: the still is a moment of it`); assert.ok(s.alt.length > 40 && !/[!]/.test(s.alt), `${name} has words for somebody who does not see it`);
  const q = paper(); s.draw(pens(q.g, s.still, s.seconds)); return q.words;
}

test('every line that an order can have has a picture, under its own key', () => {
  assert.deepEqual(new Set(linesOf(ALL).map((l) => l.key)), new Set(LINE_FIGURES));
  for (const l of linesOf(ALL)) { assert.equal(figureOf(l.label), l.key, l.label); assert.ok(hasFigure(l.key), l.key); }
});
test('the pictures of the lines draw at every moment, before and after a check, and say few words', () => {
  const r = review(TWO_LEVELS, undefined, ALL);
  for (const l of linesOf(ALL)) for (const now of [undefined, nowOf(l), nowOf(l, r.checks.find((c) => c.key === l.key))]) { const words = plays(l.key, sceneOf(l.key as never, now)), own = words.filter((w) => !now || ![now.value, now.limit].some((v) => v && w.includes(v))); assert.ok(own.join(' ').split(' ').length <= 15, `${l.key}: ${own.join(' ')}`); }
});
test('the foot says the numbers of the row and nothing about what to change', () => {
  const r = review(TWO_LEVELS, undefined, ALL);
  for (const c of r.checks) { const words = plays(c.key, sceneOf(c.key as never, nowOf(c, c))).join(' '); assert.ok(words.includes(`Contract: ${sayLimit(c.limit)}`), words); assert.ok(words.includes(`This motor ${c.value}`), words); assert.doesNotMatch(words, /thicker|thinner|wider|narrower|longer|shorter|more than|less than|too (small|large)/i); }
  for (const l of linesOf(ALL)) assert.doesNotMatch(plays(l.key, sceneOf(l.key as never, nowOf(l))).join(' '), /This motor/);
});
test('on the track a value stands on the side of the limit that the check says', () => {
  for (const c of review(TWO_LEVELS, undefined, ALL).checks) { if (!Number.isFinite(c.is) || c.is === c.need) continue; const at = placeOf(c, c.is), lim = placeOf(c, c.need); assert.equal(c.better === 'more' ? at >= lim : at <= lim, c.pass, c.key); }
});
test('the motor with two levels is the ready-made one', () => { assert.equal(idOf(TWO_LEVELS), idOf(buildTemplate(TEMPLATES.find((q) => q.key === 'boost')!))); });
test('the box with a picture never lies on the row that it explains', () => {
  const box = { w: 320, h: 270 };
  for (const v of [{ w: 1600, h: 900 }, { w: 1280, h: 800 }, { w: 5120, h: 1440 }, { w: 390, h: 844 }, { w: 844, h: 390 }]) for (let top = 0; top < v.h - 30; top += 17) for (const [left, right] of [[0, 295], [v.w - 304, v.w], [8, v.w - 8]]) {
    const r = { left, right, top, bottom: top + 30 }, at = placeBeside(r, box, v), h = Math.min(box.h, at.most ?? Infinity), y = at.over ? r.top - 8 - h : at.y; assert.ok(at.x + box.w <= r.left || at.x >= r.right || y >= r.bottom || y + h <= r.top, JSON.stringify({ v, r, at })); assert.ok(at.x >= 0 && at.x + box.w <= v.w && y >= -1 && y + h <= v.h + 1, JSON.stringify({ v, r, at }));
  }
});
test('in a wide table the box of a word lies on no other word of it', () => {
  for (const h of [90, 270]) for (let top = 60; top < 780; top += 13) { const r = { left: 90, right: 1190, top, bottom: top + 28 }, at = placeBeside(r, { w: 320, h }, { w: 1280, h: 800 }, 260), y = at.y; assert.ok(at.x >= 260 && at.x + 320 <= 1272, JSON.stringify(at)); assert.ok(y >= r.bottom || y + h <= r.top); assert.ok(y >= 0 && y + h <= 800); }
  assert.equal(placeBeside({ left: 0, right: 295, top: 100, bottom: 130 }, { w: 320, h: 90 }, { w: 1280, h: 800 }, 200).x, 305); // beside the list, if there is room
});

test('every row that Simple can show has a picture and words', () => {
  const size = (k: string) => [...FIELDS, ...LATER].find((f) => f.key === k), keyOf: Record<string, string> = { port: 'shape' };
  for (const k of Object.keys(FIRST)) { const f = size(k), c = CHOICES.find((q) => q.key === k), label = f?.label ?? (k === 'caseMat' ? 'Case material' : c!.label); assert.equal(figureOf(label), keyOf[k] ?? k, label); assert.ok(wordFor(label) ?? CHOICE_WORDS[k], label); }
  assert.deepEqual(new Set(Object.keys(FIRST).map((k) => keyOf[k] ?? k)), new Set(SIZE_FIGURES));
});
test('the pictures of the sizes, the score, the call and the batch draw at every moment and say few words', () => {
  for (const k of [...SIZE_FIGURES, ...OTHER_FIGURES]) { const words = plays(k, sceneOf(k)).join(' '); assert.ok(words.split(' ').length <= 18, `${k}: ${words}`); assert.doesNotMatch(words, /undefined|NaN|!/); }
  const bid = bidOf(OPENING), lines = compare(CONTRACT, bid); for (const lit of [undefined, 'mass', 'reliability']) for (const call of [null, 0, 88]) plays('score', sceneOf('score', scoreNow(lines, call, lit)));
  plays('score', sceneOf('score', { rows: [], lit: 'cost' }));
});
test('the picture of the score shows the points of the score', () => {
  const lines = compare(CONTRACT, bidOf(OPENING)), words = plays('score', sceneOf('score', scoreNow(lines, 50))); for (const l of lines) assert.ok(words.includes(String(Math.round(l.points))), `${l.key} ${l.points}`);
});
test('of eighty motors a customer takes ten lost and not twenty, as the picture says: each of its eight motors stands for ten', () => { const s = sceneOf('batch'), at = (t: number) => { const q = paper(); s.draw(pens(q.g, t, s.seconds)); return q.words.join(' '); }; assert.match(at(5.6), /10 of 80 lost the customer takes the batch/); assert.match(at(12.1), /20 of 80 lost the batch comes back/); assert.ok(accepted({ qty: 80 }, 10) && !accepted({ qty: 80 }, 11)); });
test('the picture of the call shows what the temperature does, on the side of the order, and then the points', () => {
  const at = (now: object | undefined, t: number) => { const s = sceneOf('call', now), q = paper(); s.draw(pens(q.g, t, s.seconds)); return q.words.join(' '); };
  for (const [now, side, all] of [[undefined, 'warmer', ['higher', 'shorter']], [{ tempC: 44 }, 'warmer', ['higher', 'shorter']], [{ tempC: -25 }, 'colder', ['lower', 'longer']]] as const) { plays('call', sceneOf('call', now)); const s = at(now, sceneOf('call', now).still); for (const w of [side, ...all, 'about the same']) assert.ok(s.includes(w), `${w} in: ${s}`); assert.ok(sceneOf('call', now).alt.includes(side)); assert.match(at(now, 13.7), /100 points/); }
  plays('call', sceneOf('call', { only: 'score' })); assert.match(at({ only: 'score' }, 2.8), /22 points/); assert.doesNotMatch(at({ only: 'score' }, 0.5), /warmer/);
});
test('a frame in a folded line gets no picture, though the browser gives it a size', () => {
  const e = (folded: boolean, rects: number) => ({ closest: (q: string) => (folded && q === 'details:not([open])' ? {} : null), getClientRects: () => Array(rects) }) as never; assert.ok(!inSight(e(true, 1))); assert.ok(!inSight(e(false, 0))); assert.ok(inSight(e(false, 1)));
});
test('the sign of a picture has room of its own, so that it lies over no neighbour', () => {
  const css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), rem = (rule: RegExp) => { const m = css.match(rule); assert.ok(m, String(rule)); return +m[1]; };
  // with a mouse: the sign is as wide as it is drawn to the left of the end of the label, and the label ends with at least that much room
  const wide = rem(/\n {2}\.q\.q\.q\.has-film \{[^}]*\} \.q\.has-film svg \{[^}]*? width: ([\d.]+)rem/), back = rem(/\n {2}\.q\.q\.q\.has-film \{[^}]*\} \.q\.has-film svg \{[^}]*margin-left: -([\d.]+)rem/), room = rem(/html:not\(\.phone, \.touch\) \.t:has\(\+ \.has-film\) \{ padding-right: ([\d.]+)rem/); assert.equal(back, wide); assert.ok(room >= wide + 0.3, `${room} rem for ${wide}`);
  // with a finger: the same with a larger sign
  const touch = (rule: string) => rem(new RegExp(`:is\\(\\.touch, \\.phone\\) ${rule}: -?([\\d.]+)rem`)), big = touch('\\.q\\.has-film svg \\{ width'); assert.equal(touch('\\.q\\.q\\.q\\.has-film \\{[^}]*margin-left'), big); assert.ok(touch('\\.t:has\\(\\+ \\.has-film\\) \\{ padding-right') >= big + 0.3);
  // and its class is its own: a picture of the Compare table once shared it, and drew the sign as large as itself
  for (const m of css.matchAll(/([^{}]*\.has-film[^{}]*)\{/g)) for (const one of m[1].split(/,(?![^(]*\))/)) if (one.includes('.has-film')) assert.match(one, /\.q\.(q\.q\.)?has-film|#tip\.has-film|\.t:has\(\+ \.has-film\)|\.word:has\(> \.has-film\)/, one);
  // a line of the order has a number beside its label: there the sign is cut off, or stands at the end of the second line
  assert.match(css, /\.lines \.word:has\(> \.has-film\) \{[^}]*overflow: clip;/); assert.match(css, /\.lines :is\(\.bad, [^{]*\) \.word \.q\.q\.q\.has-film \{ position: absolute; right: var\(--pad\);/);
});
