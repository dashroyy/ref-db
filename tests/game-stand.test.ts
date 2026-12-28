import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standParts } from '../src/game/stand.ts';

test('nothing of the stand reaches into the case, which the section opens', () => {
  for (const R of [0.02, 0.0375, 0.05, 0.075, 0.1, 0.15, 0.2, 0.3]) for (const L of [1.2 * R, 3 * R, 8 * R]) for (const open of [false, true]) { // half the length. The leads are glued to the skin of a closed case, and end in it
    const axis = 1.25, x0 = 0, parts = standParts(axis, -L - 0.5, x0, L, R, open); let deep = 0, who = '';
    for (const [k, g] of Object.entries(parts)) { if (k === 'lead' && !open) { g.dispose(); continue; } const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), r = Math.hypot(p.getY(i) - axis, p.getZ(i)); if (Math.abs(x - x0) < L && R - r > deep) { deep = R - r; who = `${k} at ${x.toFixed(3)}, ${(p.getY(i) - axis).toFixed(3)}, ${p.getZ(i).toFixed(3)}`; } } g.dispose(); }
    assert.ok(deep < 0.0005, `case ⌀ ${2000 * R} × ${2000 * L} mm${open ? ', open' : ''}: ${who} lies ${(1000 * deep).toFixed(1)} mm deep in it`);
  }
});

test('the stand is dressed: sensors with a body and a sleeve, slanted warning tape, and it stays a small model', () => {
  const tris = (R: number, L: number) => Object.fromEntries(Object.entries(standParts(1.25, -L - 0.5, 0, L, R, false)).map(([k, g]) => { const n = g.attributes.position.count / 3; g.dispose(); return [k, n]; })), a = tris(0.1, 0.46), all = Object.values(a).reduce((s, v) => s + v, 0);
  assert.ok(all < 32000, `${all} triangles`); assert.ok(a.lead > 7500 && a.lead < 9000, `five sensors and their leads: ${a.lead}`); // before the dressing: 26,608 in all, 6,920 of them leads
  const tape = standParts(1.25, -0.96, 0, 0.46, 0.1, false).soft, p = tape.attributes.position, c = tape.attributes.tint; let slanted = 0; // a black stripe of the tape has an edge that is neither upright nor level
  for (let i = 0; i < p.count; i += 3) { if (c.getX(i) > 0.4) continue; for (let k = 0; k < 3; k++) { const a = i + k, b = i + ((k + 1) % 3), dz = Math.abs(p.getZ(a) - p.getZ(b)), dy = Math.abs(p.getY(a) - p.getY(b)), dx = Math.abs(p.getX(a) - p.getX(b)); if (dx < 1e-4 && Math.abs(dz - dy) < 1e-4 && dy > 0.02 && dy < 0.06) slanted++; } }
  assert.ok(slanted >= 6, `${slanted} slanted edges on the tape across the end`);
});
