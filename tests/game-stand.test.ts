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
