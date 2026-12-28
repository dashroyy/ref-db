// The logo of a company (mark.ts), its symbols (signs.ts) and where it stands on a motor (livery.ts). Only names and small tables are typed: this file runs in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readCompany } from '../src/lib/game/company.ts';
import { CONTRACT, SANDBOX, setField } from '../src/lib/game/contract.ts';
import { clampsOn, layoutOf, loneClamp, paintAt, roomOn, type Words } from '../src/lib/game/livery.ts';
import { FACES, FILLS, INKS, PANEL, PAPER, SHAPES, WEARS, LETTERS, contrast, layersOf, lum, onTop, paintOf, readMark, sameMark, type Mark } from '../src/lib/game/mark.ts';
import { ARTS, ART_GROUPS, type ArtKey } from '../src/lib/game/signs.ts';
import { ideaFor, ideasFor } from '../src/lib/game/styles.ts';
import { PAINTS } from '../src/lib/game/stock.ts';

const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/** The numbers of a path, as points: only what the drawings here use. Curves count with their corners, which is enough to see whether something leaves its box. */
function reach(d: string) {
  const box = [Infinity, Infinity, -Infinity, -Infinity], see = (x: number, y: number) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }; let x = 0, y = 0, sx = 0, sy = 0;
  for (const [, cmd, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const C = cmd.toUpperCase(), low = cmd !== C; let v: number[]; if (C === 'A') { v = []; for (const m of rest.matchAll(/\s*,?(-?[\d.]+)[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)[\s,]*([01])[\s,]*([01])[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g)) v.push(...m.slice(1).map(Number)); } else v = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    if (C === 'Z') { x = sx; y = sy; continue; } const n = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C]; assert.ok(n, `an unknown command ${cmd}`); assert.equal(v.length % n!, 0, `${cmd} with ${v.length} numbers in ${d.slice(0, 60)}`);
    for (let i = 0; i < v.length; i += n!) { if (C === 'H') x = low ? x + v[i] : v[i]; else if (C === 'V') y = low ? y + v[i] : v[i]; else { x = low ? x + v[i + n! - 2] : v[i + n! - 2]; y = low ? y + v[i + n! - 1] : v[i + n! - 1]; } if (C === 'M' && !i) { sx = x; sy = y; } see(x, y); }
  } return box;
}

test('a logo from before there was a choice stays as it was', () => {
  const old = { text: 'SP', shape: 'shield', hue: 22 }; assert.deepEqual(readMark(old), old); assert.equal(JSON.stringify(readMark(old)), '{"text":"SP","shape":"shield","hue":22}');
  const [frame, letters] = layersOf(readMark(old)); assert.equal(layersOf(readMark(old)).length, 2); assert.equal(frame.line, 'hsl(22 45% 30%)'); assert.equal(frame.wide, 2); assert.equal(frame.fill, undefined); assert.equal(letters.text, 'SP'); assert.equal(letters.fill, 'hsl(22 45% 30%)'); assert.equal(letters.size, 16 * 0.95); assert.equal(layersOf(readMark({ ...old, text: 'W' }))[1].size, 16 * 0.95, 'one letter was as large as two');
  assert.equal(layersOf(readMark(old), PANEL)[0].line, 'hsl(22 38% 76%)'); for (const h of [4, 22, 44, 82, 140, 175, 205, 228, 270, 315]) assert.ok(INKS.some((i) => i.hue === h), `the old colour ${h} can still be chosen`);
  const co = readCompany(JSON.stringify({ name: 'Skerrow Propulsion', mark: old, founded: '2026-12-01' })); assert.deepEqual(co!.mark, old); assert.equal(readCompany('{"name":"Skerrow Propulsion"}')!.mark.text, 'SP');
});

test('six hundred logos from before the layouts are drawn as they always were', () => { // the lists are those of that time, because the lists of today may grow
  const SHAPES_ = 'plate round disc seal gear shield crest home hex bolt octagon diamond triangle arch nose flag pennant speed bare'.split(' '), FILLS_ = 'line solid ring edge halves slant base quarters sash chevron stripes'.split(' '), FACES_ = 'plain stencil italic heavy square wide fine slab roman script'.split(' '), WEARS_ = 'paint plate band none'.split(' '), HUES = [4, 14, 22, 30, 44, 50, 82, 140, 160, 175, 196, 205, 228, 270, 315, 340, 360, 361, 362, 363];
  const ARTS_ = 'port slots nozzle shock motor curve flange burn bars winding swift delta rocket liftoff flame fire comet star north planet atom sun sunrise lightning gear nut wrench hammer dividers compass propeller gauge works anchor lighthouse tower mountains pine leaf acorn clover wind feather bird horse bull cat hare butterfly fish beetle crown sword parachute robot duck kettle tea carrot chilli chevrons spiral rings diamonds dart key bell cube drop flower tractor train'.split(' ');
  const roll = dice(71), one = <T,>(a: readonly T[]) => a[Math.floor(roll() * a.length)], maybe = <T,>(p: number, f: () => T) => (roll() < p ? f() : undefined), digits = (_: string, v: unknown) => (typeof v === 'number' ? +v.toPrecision(8) : v), grounds = [PAPER, PANEL, '#8a2a1e', '#d6d5ce', '#ffffff'], out: string[] = [];
  for (let i = 0; i < 600; i++) { const v = { text: one(['A', 'ST', 'W', 'WM', 'É']), shape: one(SHAPES_), hue: roll() < 0.8 ? one(HUES) : Math.floor(360 * roll()), art: maybe(0.6, () => one(ARTS_)), fill: maybe(0.85, () => one(FILLS_)), two: maybe(0.7, () => one(HUES)), face: maybe(0.6, () => one(FACES_)), caps: maybe(0.2, () => true), wear: maybe(0.2, () => one(WEARS_)) }; out.push(JSON.stringify([readMark(v), layersOf(readMark(v), grounds[i % 5])], digits)); }
  assert.equal(createHash('sha256').update(out.join('\n')).digest('hex').slice(0, 16), '5832435fc885de26');
});

test('anything becomes a logo, and nothing strange stays in it', () => {
  for (const v of [null, undefined, 5, 'x', [], {}, { text: 5, shape: 'x', hue: 'red', art: 'constructor', fill: '__proto__', face: 'toString', two: NaN, wear: {} }, { art: ['rocket'] }]) { const m = readMark(v); assert.ok(m.text && Object.hasOwn(SHAPES, m.shape) && Number.isFinite(m.hue)); assert.equal(m.art, undefined); assert.equal(m.fill, undefined); assert.equal(m.face, undefined); assert.equal(m.two, undefined); assert.equal(m.wear, undefined); assert.ok(layersOf(m).length); }
  const full: Mark = { text: 'AB', shape: 'gear', hue: 363, art: 'port', fill: 'sash', two: 361, face: 'slab', caps: true, wear: 'band' }; assert.deepEqual(readMark({ wear: 'band', caps: true, two: 361, more: 1, fill: 'sash', face: 'slab', art: 'port', hue: 363, shape: 'gear', text: 'ab' }), full);
  assert.equal(JSON.stringify(readMark(JSON.parse(JSON.stringify(full)))), JSON.stringify(full)); assert.ok(sameMark({ ...full }, full)); assert.ok(!sameMark({ ...full, two: undefined }, full)); assert.equal(readMark({ fill: 'line' }).fill, undefined); assert.equal(readMark({ hue: 365 }).hue, 5); assert.equal(readMark({ hue: -10 }).hue, 350); assert.equal(readMark({ caps: 'yes' }).caps, undefined);
});

test('every symbol stands in one group and inside its box', () => {
  const all = ART_GROUPS.flatMap(([, a]) => a), names = new Set<string>(); assert.equal(all.length, Object.keys(ARTS).length); assert.equal(new Set(all).size, all.length); for (const [name, a] of ART_GROUPS) { assert.ok(name); assert.ok(a.length >= 8 && a.length <= 20, name); }
  for (const k of all) { const { name, d } = ARTS[k as ArtKey], [x0, y0, x1, y1] = reach(d); assert.ok(!names.has(name), name); names.add(name); assert.ok(x0 >= -1 && y0 >= -1 && x1 <= 257 && y1 <= 257, `${k}: ${[x0, y0, x1, y1]}`); assert.ok(Math.max(x1 - x0, y1 - y0) > 150, `${k} is small`); assert.match(d, /^[MmLlHhVvCcSsQqTtAaZz\d\s.,-]+$/); }
  for (const [k, s] of Object.entries(SHAPES)) { if (k === 'bare') continue; const [x0, y0, x1, y1] = reach(s.d); assert.ok(x0 >= 0 && y0 >= 0 && x1 <= 36 && y1 <= 36, `${k}: ${[x0, y0, x1, y1]}`); }
});

test('a symbol without a frame fits into its box in every finish, and no two finishes are the same', () => {
  for (const k of Object.keys(ARTS) as ArtKey[]) { const [x0, y0, x1, y1] = reach(ARTS[k].d), seen = new Set<string>(); for (const fill of Object.keys(FILLS) as (keyof typeof FILLS)[]) { const all = layersOf(readMark({ text: 'A', shape: 'bare', fill, art: k, hue: 205 })); seen.add(JSON.stringify(all)); for (const l of all) { const e = (l.wide ?? 0) / 2; assert.ok(l.x + x0 * l.k - e >= -0.2 && l.y + y0 * l.k - e >= -0.2 && l.x + x1 * l.k + e <= 36.2 && l.y + y1 * l.k + e <= 36.2, `${k} ${fill}`); } } assert.equal(seen.size, Object.keys(FILLS).length, k); }
});

test('a logo can be seen on every paint and on a band of every colour, and without a frame it keeps its colour as far as it can', () => {
  const grounds = [PAPER, PANEL, ...Object.keys(PAINTS).map((k) => paintAt(k)).filter((c) => c !== null), ...INKS.map((i) => i.full)], hex = (c: string) => { const q = /^hsl\((\d+) (\d+)% (\d+)%\)$/.exec(c); if (!q) return c; const [h, s, l] = [+q[1], +q[2] / 100, +q[3] / 100], f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
  for (const g of grounds) for (const i of INKS) for (const art of [undefined, 'swift'] as const) { for (const l of layersOf(readMark({ text: 'SP', shape: 'shield', hue: i.hue, art }), g)) assert.ok(contrast(hex(l.line ?? l.fill!), g) >= 2.7, `an outline in ${i.name} on ${g}`); assert.ok(contrast(layersOf(readMark({ text: 'SP', shape: 'bare', fill: 'solid', hue: i.hue, art }), g)[0].fill!, g) >= 2.7, `${i.name} without a frame on ${g}`); }
  const orange = layersOf(readMark({ shape: 'bare', fill: 'solid', hue: 30, art: 'leaf' }), PAPER)[0].fill!, n = parseInt(orange.slice(1), 16); assert.ok((n >> 16) - (n & 255) > 150, `orange stays orange on paper: ${orange}`);
});

test('letters stand on the base of a frame, and are not cut by it', () => {
  for (const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) for (const face of Object.keys(FACES) as (keyof typeof FACES)[]) for (const text of ['W', 'WM']) { if (shape === 'bare') continue; const l = layersOf(readMark({ text, shape, face, fill: 'base', hue: 160 })).find((q) => q.text && !q.clip)!; assert.ok(l.y <= 22.6 && l.y - FACES[face].cap * l.size! > 2, `${shape} ${face} ${text}: ${l.y}`); }
});

test('every frame, finish and colour gives a picture in which the middle can be seen', () => {
  let n = 0; for (const shape of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) for (const fill of Object.keys(FILLS) as (keyof typeof FILLS)[]) for (const [i, ink] of INKS.entries()) for (const two of [undefined, INKS[(i + 7) % INKS.length].hue]) for (const ground of [PAPER, PANEL]) {
    const m = readMark({ text: 'WM', shape, fill, hue: ink.hue, two, art: i % 2 ? 'port' : undefined }), all = layersOf(m, ground); n++; assert.ok(all.length >= 1 && all.length <= 6);
    for (const l of all) { assert.ok(l.fill || l.line, 'each layer shows something'); assert.ok((l.d === undefined) !== (l.text === undefined)); assert.ok(Number.isFinite(l.x + l.y + l.k)); for (const c of [l.fill, l.line]) if (c) assert.match(c, /^(#[0-9a-f]{6}|hsl\(\d+ 45% 30%\)|hsl\(\d+ 38% 76%\))$/); }
    if (shape !== 'bare' && fill !== 'line') { const paint = all[0].fill!, top = [...all].reverse().find((l) => !l.clip && (l.d === undefined || l.k < 0.2))!.fill!, under = fill === 'edge' ? paintOf(two ?? 363) : paint; assert.ok(contrast(top, under) >= 2.2, `${shape} ${fill} ${ink.name} ${two}: ${contrast(top, under).toFixed(2)}`); }
  } assert.ok(n > 15000);
  for (const i of INKS) { assert.ok(contrast(onTop(i.full), i.full) >= 2.6, i.name); assert.ok(contrast(onTop(i.full, LETTERS), i.full) >= LETTERS, `letters on ${i.name}`); } for (const k of Object.keys(PAINTS)) { const p = paintAt(k); if (p) assert.ok(contrast(onTop(p, LETTERS), p) >= LETTERS, `letters on ${k}`); } assert.ok(Math.abs(lum('#ffffff') - 1) < 1e-9 && lum('#000000') === 0); assert.ok(Math.abs(contrast('#ffffff', '#000000') - 21) < 1e-9); assert.match(paintOf(123), /^#[0-9a-f]{6}$/);
});

test('suggestions: different, valid, the same for the same dice, and a symbol for the words of the name', () => {
  for (const [name, seed] of [['Skerrow Propulsion', 3], ['Brackendale & Sons, Motors', 8], ['X', 1], ['Луна', 5]] as const) { const a = ideasFor(name, 8, dice(seed)), b = ideasFor(name, 8, dice(seed)); assert.deepEqual(a, b); assert.equal(new Set(a.map((m) => JSON.stringify(m))).size, 8); assert.equal(new Set(a.map((m) => `${m.shape} ${m.fill}`)).size, 8); for (const m of a) { assert.deepEqual(readMark(m), m); assert.ok(!(m.caps && m.face === 'script')); assert.ok(m.face); } assert.ok(a.some((m) => !m.art) && a.some((m) => m.art)); }
  for (const [name, arts] of [['Phoenix Rocketry', ['flame', 'fire', 'burn']], ['Rubber Duck Motors', ['duck']], ['Kestrel Propulsion', ['swift', 'bird', 'feather']], ['Smith Rocketry', ['rocket', 'split', 'liftoff', 'delta']]] as const) for (let s = 1; s < 9; s++) assert.ok((arts as readonly string[]).includes(ideasFor(name, 8, dice(s)).find((m) => m.art)!.art!), `${name} ${s}`);
  const sober = ['Skerrow Propulsion', 'Smith & Sons', 'Halvorsen Rocket Works', 'Red Star Motors', 'Blue Compass Rocketry', 'Phoenix Rocketry']; for (const name of sober) for (let s = 1; s < 120; s++) for (const m of ideasFor(name, 12, dice(s))) { // nothing that reads badly, is a toy, or looks like the sign of somebody real
    const at = `${name} ${s}: ${JSON.stringify(m)}`; if (m.art) assert.ok(!['hare', 'kettle'].includes(m.art), at); else assert.ok(m.fill !== 'quarters' && !(m.shape === 'bare' && m.fill === 'stripes') && !/^(SS|KK|BS)$/.test(m.text), at); if (['star', 'north', 'compass', 'port'].includes(m.art!)) assert.ok(m.hue !== 228 && m.hue !== 205, at); if (m.fill === 'quarters' || m.fill === 'halves') assert.ok(!['nozzle', 'motor', 'propeller', 'shock', 'compass', 'winding'].includes(m.art!), at); }
  for (const [name, hue] of [['Red Lion Rocketry', 4], ['Black Knight Missiles', 360], ['Silverdale Motors', 361], ['Goldcrest Rockets', 50]] as const) for (let s = 1; s < 40; s++) assert.ok(ideasFor(name, 8, dice(s)).filter((m) => m.hue === hue).length >= 3, `${name}: a colour in the name counts`);
  for (let s = 1; s < 200; s++) { const i = ideaFor(dice(s)); assert.ok(i.name.length <= 28 && i.name); assert.deepEqual(readMark(i.mark), i.mark); }
});

const words = (name: string, own = '', logo = true): Words => ({ name, own, logo, cap: 0.7, capOwn: 0.69, wide: (t) => 0.5 * t.length, wideOwn: (t) => 0.55 * t.length });
test('the layout uses its field and never leaves it', () => {
  assert.equal(layoutOf(words('', ''), 500, 60), null); assert.equal(layoutOf(words('A'), 0, 60), null); let two = 0, above = 0;
  for (const name of ['X', 'Skerrow Propulsion', 'Brackendale & Sons, Motors', 'WWWWWWWWWWWWWWWWWWWWWWWWWWWW', '']) for (const own of ['', 'TR-7', 'Swift 200 Mk 2 Long']) for (const logo of [true, false]) for (const [W, H] of [[540, 62], [140, 96], [90, 96], [1200, 62], [60, 46], [1000, 330]]) {
    if (!name && !own) continue; const q = words(name, own, logo), l = layoutOf(q, W, H)!, at = `${name}/${own} ${W}×${H}`; assert.ok(l, at); assert.ok(l.w <= W + 1e-6 && l.h <= H + 1e-6 && l.w > 0 && l.h > 0, `${at}: ${l.w}×${l.h}`); assert.equal(l.rows.filter((r) => !r.own).map((r) => r.text).join(' '), name); assert.equal(l.rows.filter((r) => r.own).map((r) => r.text).join(''), own);
    let foot = -Infinity; for (const r of l.rows) { const w = (r.own ? q.wideOwn(r.text) : q.wide(r.text)) * r.size, x = l.centred ? r.x - w / 2 : r.x; assert.ok(r.size > 0 && x >= -1e-6 && x + w <= l.w + 1e-6, at); assert.ok(r.y - (r.own ? 0.69 : 0.7) * r.size >= -1e-6 && r.y <= l.h + 1e-6, at); assert.ok(r.y - 0.7 * r.size > foot, `${at}: rows apart`); foot = r.y; if (l.logo && !l.centred) assert.ok(r.x > l.logo.x + l.logo.side, at); if (l.logo && l.centred) assert.ok(r.y - 0.7 * r.size > l.logo.y + l.logo.side, at); }
    if (l.rows.filter((r) => !r.own).length > 1) two++; if (l.centred) above++; if (l.logo) assert.ok(l.logo.x >= 0 && l.logo.y >= 0 && l.logo.x + l.logo.side <= l.w + 1e-6 && l.logo.y + l.logo.side <= l.h + 1e-6);
  } assert.ok(two > 3, 'long names go on two rows'); assert.ok(above > 0, 'and a logo goes above the name where it is narrow');
});

test('there is room for a name on every motor, clear of the clamps', () => {
  for (const base of [CONTRACT.start ?? SANDBOX, SANDBOX]) for (const D of [80, 120, 200, 400]) for (const L of [160, 200, 290, 300, 500, 875, 2000]) { let d = setField(base, 'caseOd', D, true, true); d = setField(d, 'grainLength', L, true, true); const r = roomOn(d), k = d.caseOd / 200, half = d.grainLength / 2 / k, n = clampsOn(d.grainLength / 2000), s = roomOn(d, true); assert.ok(r.wide > 60, `${D}×${L}: ${r.wide}`); assert.ok(Math.abs(r.x) + r.wide / 2 <= half * 0.86, `${D}×${L} stays on the straight part`);
    if (n === 1) { const c = loneClamp(d.grainLength / 2000, d.caseOd / 2000), end = (1000 * (c.x + c.half)) / k; assert.ok(s.x - s.wide / 2 > end + 5 / k, `${D}×${L}: beside the one clamp`); assert.ok(s.x + s.wide / 2 <= half * 0.86 && s.wide > (D > 300 ? 25 : 60), `${D}×${L}: ${s.wide.toFixed(0)} mm for the name`); assert.ok(1000 * (c.x - c.half) >= -0.86 * half * k - 1e-6, 'the clamp is on the straight part'); } else assert.deepEqual(s, r);
    if (n > 1) for (let i = 0; i < n; i++) { const at = -0.7 * half + (1.4 * half * i) / (n - 1); const gap = Math.abs(at - r.x) - r.wide / 2; assert.ok(gap > 20 / k, `${D}×${L}: clamp ${i}`); if (r.wide > 330 && at > r.x) assert.ok((gap * k - 16 - D / 40) / (30 + D / 20) > 1.35, `${D}×${L}: clamp ${i} hides a letter from down the range`); } assert.equal(r.r, 100); assert.ok(r.tall / 2 < 0.6 * r.r); }
  assert.equal(paintAt('bare'), null); assert.equal(paintAt(undefined), null); assert.equal(paintAt('toString'), null); assert.match(paintAt('white')!, /^#[0-9a-f]{6}$/); assert.equal(roomOn({ ...SANDBOX, paint: 'red' }).paint, paintAt('red')); assert.equal(roomOn(SANDBOX).metal, true); assert.equal(roomOn({ ...SANDBOX, caseMat: 'carbon' }).metal, false); assert.ok(Object.keys(WEARS).length === 4 && Object.keys(FACES).length === 10);
});
