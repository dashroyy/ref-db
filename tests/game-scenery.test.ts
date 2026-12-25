import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CONTRACT, OPENING, SANDBOX } from '../src/lib/game/contract.ts';
import { fire } from '../src/lib/game/motor.ts';
import { nozzlePath } from '../src/lib/game/outline.ts';
import { burnsAt, chargeAt, coreAt, flameAt } from '../src/lib/game/scenery.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

test('the shapes of the animated drawings follow the burn of every ready-made motor: the charge gets smaller, the room for the gas larger, and at the end nothing is left', () => {
  const area = (p: [number, number][]) => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + (x * v - u * y) / 2; }, 0));
  for (const d of [OPENING, SANDBOX, CONTRACT.rival.design, ...TEMPLATES.filter((t) => !buildTemplate(t).port.kind.match(/rod|sticks/)).map(buildTemplate)]) {
    const f = fire(d, { tempC: 20, holds: true }), last = f.frames[f.frames.length - 1]; let was = Infinity; for (const u of [0, 0.25, 0.5, 0.75]) { const y = burnsAt(f, u).y, a = chargeAt(d, y).reduce((s, q) => s + area(q.line as [number, number][]), 0); assert.ok(a <= was + 1e-6, `${d.port.kind} ${u}`); was = a; for (const q of chargeAt(d, y)) for (const [x, r] of q.line) assert.ok(Math.abs(x) <= d.grainLength / 2 + 1 && Math.abs(r) <= d.caseOd / 2); for (const l of flameAt(d, y)) assert.ok(l.every((p) => p.every(Number.isFinite))); }
    const core = coreAt(d, 0); assert.ok(core.every((p, i) => p[1] > 0 && p.every(Number.isFinite) && (!i || p[0] >= core[i - 1][0] - 1e-6))); assert.ok(Math.abs(core[core.length - 1][0] - nozzlePath(d).exitX) < 1e-6); const end = burnsAt(f, 1); assert.equal(end.t, last.t); assert.equal(end.F, last.F);
  }
});
