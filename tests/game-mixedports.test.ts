// A charge with one number of arms in front and another behind: five arms drawn by hand before seven slots, say. Every length is drawn with its own port, and not with the smallest sector of them all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargeMesh, pictureSector, type Block } from '../src/game/chargemesh.ts';
import { PRINT, printSet, stlFile } from '../src/game/print.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { chargeOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { frontOf, frontRadii, halfSector, partsAt, repeatsOf, type Port } from '../src/lib/grain.ts';
import { sectorOf, webAt } from '../src/lib/grain3d.ts';

const TAU = 2 * Math.PI, WHOLE = { from: 0, to: TAU }, CUT = { from: Math.PI / 2, to: TAU };
const star = (points: number, more = {}): Port => ({ kind: 'star', points, tipD: 130, valleyD: 60, ...more }), slots = (n: number): Port => ({ kind: 'slots', slots: n, coreD: 60, slotW: 12, slotD: 130 }), drawn = (arms: number, more: { round?: number; curve?: boolean } = { round: 1.6 }): Port => ({ kind: 'drawn', arms, pts: [[0, 60], [0.35, 25], [1, 45]], ...more });
const PAIRS: [string, Port, Port][] = [['5 arms, 7 slots', drawn(5), slots(7)], ['5 arms, 7 points', drawn(5), star(7)], ['7 slots, 5 arms', slots(7), drawn(5)], ['6 points, 8 slots', star(6), slots(8)], ['8 slots, 6 points', slots(8), star(6)], ['5 points, 7 points', star(5), star(7)], ['4 arms, 8 slots', drawn(4), slots(8)], ['7 wide points, 5 slots', star(7, { open: 0.3, fillet: 4 }), slots(5)], ['5 smooth arms, 7 slots', drawn(5, { curve: true }), slots(7)], ['3 points, 10 slots', star(3), slots(10)],
  ['6 points, 6 slots', star(6), slots(6)], ['5 arms, 5 slots', drawn(5), slots(5)], ['5 arms, a round bore', drawn(5), { kind: 'circular', d: 80 }]];
const of = (front: Port, rear: Port, draft: number): MotorDesign => ({ ...SANDBOX, port: front, rear: { port: rear, share: 0.4 }, ...(draft ? { draft } : {}) });

/** What the skin of a piece holds between two places along the axis, m³, from its triangles alone: the sum over the plane of the section, each triangle cut to that part. */
function between(b: Block, x0: number, x1: number): number {
  let vol = 0; for (const { pos, index } of [b.skin, b.fire]) for (let i = 0; i < index.length; i += 3) {
    let p = [0, 1, 2].map((k) => { const j = 3 * index[i + k]; return [pos[j], pos[j + 1], pos[j + 2]]; });
    for (const [at, way] of [[x0, 1], [x1, -1]] as const) { const out: number[][] = []; p.forEach((a, k) => { const c = p[(k + 1) % p.length], u = way * (a[0] - at), v = way * (c[0] - at); if (u >= 0) out.push(a); if (u >= 0 !== v >= 0) out.push(a.map((q, d) => q + ((c[d] - q) * u) / (u - v))); }); p = out; }
    // through the faces that look outward from the axis: ∫ r²/2 dθ dx, which leaves out the flat faces at the two ends
    for (let k = 1; k + 1 < p.length; k++) { const [a, c, e] = [p[0], p[k], p[k + 1]], ny = (c[2] - a[2]) * (e[0] - a[0]) - (c[0] - a[0]) * (e[2] - a[2]), nz = (c[0] - a[0]) * (e[1] - a[1]) - (c[1] - a[1]) * (e[0] - a[0]); vol += (((a[1] + c[1] + e[1]) / 3) * ny + ((a[2] + c[2] + e[2]) / 3) * nz) / 4; }
  } return vol;
}
test('the mesh of each length holds its own port: its area times its length, with and without a draught', () => {
  for (const [name, a, b] of PAIRS) for (const draft of [0, 4]) for (const arc of [WHOLE, CUT]) {
    const d = of(a, b, draft), m = chargeMesh(d, arc), c = m.charge, share = (arc.to - arc.from) / TAU; m.move(0); assert.equal(c.pieces.length, 1);
    for (const l of c.pieces[0].lengths) {
      const x0 = l.from + 0.01, x1 = l.to - 0.01, half = halfSector(l.port!), R = (l.od ?? c.od) / 2 - 0.15, hole = [[0, 1], [0.5, 4], [1, 1]].reduce((s, [t, w]) => s + (w / 6) * frontOf(partsAt(half, (draft * (x0 + (x1 - x0) * t)) / c.length), half.S, R).area, 0) * (x1 - x0); // the port alone, as the rules of its own shape have it
      if (share < 1 && Math.abs(((share * repeatsOf(l.port!)) % 1) - 0.5) > 1e-6 && (share * repeatsOf(l.port!)) % 1) continue; // a cut that goes through an arm beside its middle leaves no simple share of it
      const got = (Math.PI * R * R * (x1 - x0) * share - 1e9 * between(m.blocks[0], (x0 - c.length / 2) / 1000, (x1 - c.length / 2) / 1000)) / share; assert.ok(Math.abs(got / hole - 1) < 0.01, `${name}, draught ${draft}, ${l.port!.kind}: the port in the mesh has ${got.toFixed(0)} mm³, and by itself ${hole.toFixed(0)}`);
    }
  }
});
test('its corners stand at the angles of its own arms, in front and behind', () => {
  for (const [name, a, b] of PAIRS) {
    const p = chargeOf(of(a, b, 0)).pieces[0], S = pictureSector(p); for (const l of p.lengths) for (let i = 0; i < 40; i++) { const t = 0.01 + i * 0.157, r = frontRadii(l.port!, 0, [t, t + 2 * S, -t, 2 * S - t]); for (const v of r) assert.ok(Math.abs(v - r[0]) < 1e-6, `${name}: ${l.port!.kind} does not repeat itself`); } if (repeatsOf(a) === repeatsOf(b)) assert.equal(S, sectorOf(p), name);
    const m = chargeMesh(of(a, b, 0), WHOLE); m.move(0); const { pos } = m.blocks[0].fire, far = [a, b].map(() => 0), half = m.charge.length / 2; for (let j = 0; j < pos.length; j += 3) { const x = 1000 * pos[j] + half, r = 1000 * Math.hypot(pos[j + 1], pos[j + 2]), k = x < p.lengths[0].to - 1 ? 0 : x > 0.61 * m.charge.length ? 1 : -1, port = [a, b][k]; if (!port) continue; far[k] = Math.max(far[k], r); assert.ok(Math.abs(r - frontRadii(port, 0, [Math.atan2(pos[j + 2], pos[j + 1])])[0]) < 0.05, `${name}: ${r} mm`); }
    [a, b].forEach((q, k) => assert.ok(far[k] > Math.max(...frontRadii(q, 0, Array.from({ length: 5040 }, (_, i) => (TAU * i) / 5040))) - 0.05, `${name}: a point is cut off`));
  }
});
test('what is drawn is what the flame has reached, also where one port runs into the other', () => {
  for (const [name, a, b] of PAIRS) for (const y of [4, 15]) { const m = chargeMesh(of(a, b, 3), WHOLE), c = m.charge, p = c.pieces[0]; m.move(y); const { pos } = m.blocks[0].fire; let n = 0; for (let j = 0; j < pos.length; j += 3) { const u = 1000 * pos[j + 1], v = 1000 * pos[j + 2]; if (Math.hypot(u, v) > c.od / 2 - 0.3) continue; n++; const x = 1000 * pos[j] + c.length / 2, w = webAt(c, p, x, u, v); assert.ok(Math.abs(w - y) < 0.05, `${name}: at ${x.toFixed(1)} mm the flame is at ${w.toFixed(3)}, not ${y}`); } assert.ok(n > 1000, name); }
});
test('the model to print has the same ports', async () => {
  const d = of(drawn(5), slots(7), 0), s = printSet(d, { ...PRINT, cut: false }), q = s.parts.find((p) => p.key === 'charge')!.meshes[0], form = q.form!; assert.ok(form.kind === 'charge'); const l = form.lengths[0], port = l.port!, tips = new Set<number>(); let most = 0; for (let j = 0; j < q.v.length; j += 3) if (Math.abs(q.v[j] - (l.x[0] + l.x[1]) / 2) < (l.x[1] - l.x[0]) / 3) { const r = Math.hypot(q.v[j + 1], q.v[j + 2]); if (r < l.R - 0.01) most = Math.max(most, r); }
  for (let j = 0; j < q.v.length; j += 3) if (Math.abs(q.v[j] - (l.x[0] + l.x[1]) / 2) < (l.x[1] - l.x[0]) / 3) { const r = Math.hypot(q.v[j + 1], q.v[j + 2]), t = Math.atan2(q.v[j + 2], q.v[j + 1]); if (r < l.R - 0.01) assert.ok(Math.abs(r - frontRadii(port, 0, [t])[0]) < 0.08, `${r}`); if (Math.abs(r - most) < 0.01) tips.add(Math.round((t * 5) / TAU + 5) % 5); }
  assert.equal(tips.size, 5); assert.ok((await stlFile(s, PRINT)).length > 1000);
});
