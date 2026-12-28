// The whole logo of a company: that each way to set the name fits its field, that nothing strange gets into a logo, that an older page draws something sensible, and that the suggestions are different and keep what is locked. This file runs in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathOf, readFont } from '../src/game/outlines.ts';
import { fieldOf, isNew, lockup, troubles } from '../src/lib/game/lockup.ts';
import { DUOS, FACES, FILLS, INKS, LAYS, NAMES, PANEL, PAPER, RIMS, SHAPES, TAG, THICKS, TRIMS, contrast, layersOf, nearest, paintOf, paintsOf, readMark, type Face, type Layer, type Mark, type Move } from '../src/lib/game/mark.ts';
import { ARTS, ART_GROUPS, type ArtKey } from '../src/lib/game/signs.ts';
import { findArts } from '../src/lib/game/signwords.ts';
import { DUETS, STYLES, ideasFor, type StyleKey } from '../src/lib/game/styles.ts';

const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[], wide = (F: Face, t: string) => (F.pair / 2) * 0.86 * Array.from(t).length;
const NAMES_ = ['Skerrow Thrust Co.', 'X', 'Brackendale & Sons, Motors', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWW', 'Луна', 'Ormsgarth Rocket Company Ltd'], FIELDS = [[1000, 1000], [1400, 480], [540, 62], [96, 140], [2640, 760]];
const NEW = ['lay', 'duo', 'rim', 'trim', 'ink', 'thick', 'hex', 'hex2', 'art2', 'low', 'tag', 'size', 'turn', 'flip', 'dx', 'dy'] as const;
/** Everything that is drawn, with the moves of all that it stands in. What is cut out draws nothing. */
function flat(all: Layer[], m: Move = [1, 0, 0, 1, 0, 0]): { l: Layer; m: Move }[] { const by = (a: Move, b?: Move): Move => (b ? [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]] : a); return all.flatMap((l) => { const at = by(by(m, l.m), l.t); return l.all ? flat(l.all, at) : [{ l, m: at }]; }); }
const random = (roll: () => number): Mark => { const one = <T,>(a: readonly T[]) => a[Math.floor(roll() * a.length)], maybe = <T,>(p: number, f: () => T) => (roll() < p ? f() : undefined), arts = keys(ARTS); return readMark({ text: one(['ST', 'A', 'WM']), shape: one(keys(SHAPES)), hue: one(INKS).hue, two: maybe(0.7, () => one(INKS).hue), fill: one(keys(FILLS)), art: maybe(0.6, () => one(arts)), face: maybe(0.8, () => one(keys(FACES))), caps: maybe(0.5, () => true), lay: maybe(0.85, () => one(keys(LAYS))), duo: maybe(0.5, () => one(keys(DUOS))), rim: maybe(0.4, () => one(keys(RIMS))), trim: maybe(0.6, () => one(keys(TRIMS))), ink: maybe(0.5, () => one(keys(NAMES))), thick: maybe(0.3, () => one(keys(THICKS))), art2: maybe(0.3, () => one(arts)), low: maybe(0.5, () => true), tag: maybe(0.6, () => one(['Est. 2026', 'Solid motors', 'A line of twenty-four ch'])), hex: maybe(0.2, () => '#7a3fd1'), hex2: maybe(0.2, () => '#e8f0a0') }); };

test('every way to set a name fits into its field, with the whole name and with numbers only', () => {
  const roll = dice(4), seen = new Set<string>(); for (let i = 0; i < 1500; i++) {
    const m = random(roll), name = NAMES_[i % 6], [W, H] = FIELDS[Math.floor(roll() * 5)], own = i % 4 ? '' : 'TR-7', ground = [PAPER, PANEL, '#8a2a1e', '#d6d5ce'][i % 4], q = lockup({ name, mark: m, own, ground, or: 'plain', wide }, W, H)!, at = `${name} ${W} × ${H} ${JSON.stringify(m)}`; seen.add(m.lay ?? 'beside');
    assert.ok(q.w > 0 && q.h > 0 && q.w <= W * 1.0001 && q.h <= H * 1.0001 && q.size > 0, at); assert.ok(Math.max(q.w / W, q.h / H) > 0.999, `${at}: it is as large as it can be`); const all = flat(q.all); for (const { l, m: a } of all) for (const v of [...a, l.x, l.y, l.k, l.size ?? 1, l.wide ?? 1]) assert.ok(Number.isFinite(v), at);
    for (const { l, m: a } of all) if (l.text !== undefined) { const F = l.face ?? FACES[m.face ?? 'plain'], half = (l.size! * wide(F, l.text)) / 2; for (const [x, y] of [[l.x - half, l.y], [l.x + half, l.y - F.cap * l.size!]]) { const X = a[0] * x + a[2] * y + a[4], Y = a[1] * x + a[3] * y + a[5]; assert.ok(X > -0.03 * q.w - 1 && X < 1.03 * q.w + 1 && Y > -0.03 * q.h - 1 && Y < 1.03 * q.h + 1, `${at}: ${l.text} at ${X.toFixed(1)}, ${Y.toFixed(1)} of ${q.w.toFixed(1)} × ${q.h.toFixed(1)}`); } }
    const said = all.map(({ l }) => l.text ?? '').join('').toUpperCase().replace(/\s/g, ''); for (const c of new Set(name.toUpperCase().replace(/[\sOО]/g, ''))) assert.ok(said.includes(c), `${at}: ${c}`); if (own) assert.ok(said.includes('TR-7'), at);
  } assert.equal(seen.size, 7); for (const [W, H] of [[0, 5], [5, 0]]) assert.equal(lockup({ name: 'A', mark: readMark({}), ground: PAPER, or: 'plain', wide }, W, H), null); assert.equal(lockup({ name: '', mark: readMark({}), ground: PAPER, or: 'plain', wide }, 5, 5), null);
});

test('the name can be read on every ground, and a chosen colour that cannot is said to change', () => {
  for (const ground of [PAPER, PANEL, '#8a2a1e', '#d6d5ce', '#e2711b']) for (const i of INKS) for (const two of INKS) for (const ink of keys(NAMES)) for (const { l } of flat(lockup({ name: 'Skerrow Co', mark: readMark({ text: 'S', shape: 'bare', fill: 'solid', art: 'star', hue: i.hue, two: two.hue, ink, lay: 'word' }), ground, or: 'plain', wide }, 900, 300)!.all)) if (l.text) assert.ok(contrast(l.fill!, ground) >= 3, `${i.name} and ${two.name} on ${ground}`);
  assert.deepEqual(troubles(readMark({ hue: 228, two: 363 })), []); assert.match(troubles(readMark({ hue: 228, two: 160 }))[0], /nearly alike/); assert.match(troubles(readMark({ hue: 50, ink: 'one' }))[0], /light paper/); assert.match(troubles(readMark({ hue: 228, ink: 'one' }))[0], /dark ground/); for (const [a, b] of DUETS) { assert.deepEqual(troubles(readMark({ hue: a, two: b })), [], `${a} and ${b} go together`); assert.ok(INKS.some((i) => i.hue === a) && INKS.some((i) => i.hue === b)); }
});

test('nothing strange stays in a logo, and what is left out is the logo as it was', () => {
  const bad = { lay: 'toString', duo: 5, rim: [], trim: 'none', ink: '#ff0000', thick: true, hex: 'red', hex2: '#12345', art2: '<svg>', low: 'yes', tag: '\u202e\u0007', size: 'big', turn: NaN, flip: 1, dx: {}, dy: Infinity }, plain = readMark({ text: 'ST', shape: 'disc', hue: 4, art: 'star', two: 50 }); assert.deepEqual(readMark({ ...plain, ...bad }), plain);
  assert.equal(readMark({ hex: '#a1b2c3' }).hex, '#a1b2c3'); assert.equal(readMark({ hex: '#A1B2C3' }).hex, undefined); assert.equal(readMark({ hex2: '#a1b2c3' }).hex2, undefined, 'a second colour of your own stands beside the nearest of the list'); assert.equal(readMark({ low: true }).low, undefined); assert.equal(Array.from(readMark({ tag: 'x'.repeat(90) }).tag!).length, TAG); assert.equal(readMark({ tag: '<b>hot</b>' }).tag, '<b>hot</b>'); // it is text wherever it is shown
  const far = readMark({ size: 9999, turn: 9999, dx: 99, dy: -99 }); assert.deepEqual([far.size, far.turn, far.dx, far.dy], [150, 180, 8, -8]); assert.equal(readMark({ size: 100, turn: 0, dx: 0 }).size, undefined); const roll = dice(9); for (let i = 0; i < 400; i++) { const m = random(roll); assert.deepEqual(readMark(JSON.parse(JSON.stringify(m))), m); assert.equal(JSON.stringify(readMark(m)), JSON.stringify(m)); assert.ok(JSON.stringify(m).length < 460); }
});

test('an older page, and an older service, leave out what is new and still have a logo', () => { // they know the first nine fields, and their readMark drops the others
  for (const style of keys(STYLES)) for (const m of ideasFor('Skerrow Thrust Co.', 20, dice(3), { style, year: '2026' })) { const old = Object.fromEntries(Object.entries(m).filter(([k]) => !(NEW as readonly string[]).includes(k))), back = readMark(old); assert.deepEqual(back, old); assert.ok(!isNew(back)); assert.ok(layersOf(back, PAPER).length > 0); assert.equal(back.art ? 1 : 0, m.art ? 1 : 0); }
  for (const h of ['#ff0000', '#0a0a0a', '#fefefe', '#2255cc', '#33aa55']) assert.ok(INKS.some((i) => i.hue === nearest(h))); assert.equal(nearest('#f0f0ee'), 363); for (const i of INKS) assert.equal(nearest(paintOf(i.hue)), i.hue); assert.deepEqual(paintsOf(readMark({ hue: 4, hex: '#cc2211' })), ['#cc2211', undefined]);
});

test('suggestions: every style comes, no two are alike, and what is locked stays', () => {
  const sort = (m: Mark) => `${m.lay} ${m.shape} ${m.fill} ${m.art}`; for (const name of NAMES_) for (let s = 1; s < 25; s++) { const a = ideasFor(name, 8, dice(s), { year: '2026' }); assert.equal(new Set(a.map(sort)).size, 8, `${name} ${s}`); assert.ok(new Set(a.map((m) => m.lay)).size >= 4); assert.ok(new Set(a.map((m) => m.hue)).size >= 4, `${name} ${s}`); assert.ok(a.filter((m) => m.lay === 'ring').length === 2 && a.some((m) => m.lay === 'banner') && a.some((m) => m.lay === 'plate')); for (const m of a) { assert.deepEqual(readMark(m), m); assert.deepEqual(troubles(m).filter((t) => /alike/.test(t)), [], JSON.stringify(m)); if (m.duo) assert.equal(Array.from(m.text).length, 2); if (m.tag) assert.ok(!name.toLowerCase().includes(m.tag.toLowerCase())); } }
  const keep = { hue: 82, two: 362, hex: undefined, hex2: undefined }, sign = { art: 'anchor' as ArtKey, text: 'QQ' }; for (const style of keys(STYLES)) for (const m of ideasFor('Skerrow', 6, dice(8), { style, keep: { ...keep, ...sign, face: 'slab' } })) { assert.deepEqual([m.hue, m.two, m.art, m.text, m.face], [82, 362, 'anchor', 'QQ', 'slab']); } for (const m of ideasFor('Skerrow', 12, dice(8), { keep: { text: 'QQ', art: undefined } })) assert.ok(m.art === undefined && m.text === 'QQ');
  for (const k of keys(STYLES) as StyleKey[]) assert.ok(STYLES[k].name && STYLES[k].hint); for (const [name, hue] of [['Skerrow Thrust Co.', 22], ['Trusty Motors', 22]] as const) assert.ok(ideasFor(name, 40, dice(2)).filter((m) => m.hue === hue).length < 8, `${name} has no rust in it`);
});

test('the search finds a symbol by its name, its group and what else it is called', () => {
  assert.equal(findArts('').length, Object.keys(ARTS).length); for (const [ask, art] of [['bird', 'swift'], ['bird', 'bird'], ['STAR', 'north'], ['castle', 'tower'], ['moun', 'summit'], ['cog', 'gear'], ['workshop', 'bolt'], ['bee cells', 'trihex']] as const) assert.ok(findArts(ask).includes(art), `${ask}: ${findArts(ask)}`); assert.deepEqual(findArts('zeppelin'), []); assert.ok(findArts('sea').length > 2 && findArts('sea').length < 12); assert.equal(ART_GROUPS.length, 7);
});

test('the letters of a file are the outlines of the typeface', async () => {
  for (const [file, cap] of [['barlow-condensed/files/barlow-condensed-latin-600-normal', 0.7], ['cinzel/files/cinzel-latin-700-normal', 0.7], ['yellowtail/files/yellowtail-latin-400-normal', 0.73], ['krona-one/files/krona-one-latin-ext-400-normal', 0.77]] as const) {
    const b = readFileSync(`node_modules/@fontsource/${file}.woff`), o = await readFont(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), c = file.includes('ext') ? 'Ő' : 'H', q = o.glyph(c.codePointAt(0)!)!; assert.ok(q.length >= 1, file); assert.equal(o.glyph(0x4e00), null);
    const ys = q.flat().map((p) => p.y / o.up), d = pathOf(q, 10 / o.up, 5, 100); assert.ok(Math.max(...ys) >= cap - 0.05 && Math.min(...ys) < 0.05, `${file}: ${Math.max(...ys)}`); assert.match(d, /^M[-\d. MLQz]+z$/); assert.ok(!/NaN/.test(d));
  } assert.deepEqual(fieldOf(readMark({ lay: 'ring' })), [1000, 1000]);
});
