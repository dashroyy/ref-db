// The logos of the customers (brands.ts): every customer has one of its own, that can be seen on paper, on the panels and in one colour. This file runs in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANDS, brandOf, tonesOn, type Look } from '../src/lib/game/brands.ts';
import { PANEL, PAPER, contrast, type Layer } from '../src/lib/game/mark.ts';
import { CUSTOMERS, type CustomerKey } from '../src/lib/game/orders.ts';

const KEYS = Object.keys(CUSTOMERS) as CustomerKey[], LOOKS: Look[] = ['sign', 'whole', 'seal'];
/** The corners of what a layer draws. Curves count with their corners. */
function reach(l: Layer) {
  const box = [Infinity, Infinity, -Infinity, -Infinity], e = (l.wide ?? 0) / 2, [a, , , d, tx, ty] = l.m ?? [1, 0, 0, 1, 0, 0], see = (x: number, y: number) => { const X = a * (l.x + l.k * x) + tx, Y = d * (l.y + l.k * y) + ty; box[0] = Math.min(box[0], X - e); box[1] = Math.min(box[1], Y - e); box[2] = Math.max(box[2], X + e); box[3] = Math.max(box[3], Y + e); }; let x = 0, y = 0, sx = 0, sy = 0;
  for (const [, cmd, rest] of l.d!.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const C = cmd.toUpperCase(), low = cmd !== C; let v: number[]; if (C === 'A') { v = []; for (const m of rest.matchAll(/\s*,?(-?[\d.]+)[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)[\s,]*([01])[\s,]*([01])[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g)) v.push(...m.slice(1).map(Number)); } else v = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    if (C === 'Z') { x = sx; y = sy; continue; } const n = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C]; assert.ok(n && v.length % n === 0, `${cmd} with ${v.length} numbers in ${l.d!.slice(0, 60)}`);
    for (let i = 0; i < v.length; i += n!) { if (C === 'H') x = low ? x + v[i] : v[i]; else if (C === 'V') y = low ? y + v[i] : v[i]; else { x = low ? x + v[i + n! - 2] : v[i + n! - 2]; y = low ? y + v[i + n! - 1] : v[i + n! - 1]; } if (C === 'M' && !i) { sx = x; sy = y; } see(x, y); }
  } return box;
}

test('every customer has a logo of its own, and no two share a drawing or a pair of colours', () => {
  assert.deepEqual(Object.keys(BRANDS).sort(), [...KEYS].sort()); const drawn = new Set<string>(), tones = new Set<string>();
  for (const k of KEYS) { const b = BRANDS[k]; for (const p of [...b.sign, ...b.whole.word]) { assert.match(p.d, /^[MmLlHhVvCcQqAaZz\d\s.-]+$/, k); assert.ok(!drawn.has(p.d) || p.only, `${k} draws what another one draws`); drawn.add(p.d); } tones.add(b.paper.join()); for (const c of [...b.paper, ...b.panel]) assert.match(c, /^#[0-9a-f]{6}$/); } assert.equal(tones.size, KEYS.length);
});

test('a logo fills its box and does not leave it', () => {
  for (const k of KEYS) for (const what of LOOKS) for (const tones of [tonesOn(k, PAPER), '#000000']) { const { w, h, all } = brandOf(k, what, tones), r = all.map(reach), at = `${k} ${what}`, box = [Math.min(...r.map((q) => q[0])), Math.min(...r.map((q) => q[1])), Math.max(...r.map((q) => q[2])), Math.max(...r.map((q) => q[3]))]; assert.ok(all.length, at); assert.ok(box[0] >= -3 && box[1] >= -3 && box[2] <= w + 3 && box[3] <= h + 3, `${at}: ${box.map((v) => v.toFixed(1))} in ${w} × ${h}`); assert.ok(box[2] - box[0] > 0.7 * w && box[3] - box[1] > 0.5 * h, `${at} is small in its box` /* an arc counts with its ends */); }
});

test('both colours are seen on paper and on the panels, and one colour is enough', () => {
  for (const k of KEYS) {
    for (const ground of [PAPER, PANEL]) { const [a, b] = tonesOn(k, ground); assert.ok(Math.max(contrast(a, ground), contrast(b, ground)) >= 4.5, `${k} on ${ground}`); if (k !== 'osmund') { assert.ok(contrast(a, ground) >= 4.5, `${k}: its letters on ${ground}`); assert.ok(contrast(b, ground) >= 3, `${k}: its second colour on ${ground}`); } else assert.ok(contrast(a, b) >= 4.5, 'its letters stand on its own sign'); }
    for (const what of LOOKS) { const two = brandOf(k, what, ['#111111', '#222222']).all, one = brandOf(k, what, '#333333').all; assert.deepEqual([...new Set(two.map((l) => l.fill ?? l.line))].sort(), ['#111111', '#222222'], `${k} ${what} has two colours`); assert.deepEqual([...new Set(one.map((l) => l.fill ?? l.line))], ['#333333']); }
  }
});
