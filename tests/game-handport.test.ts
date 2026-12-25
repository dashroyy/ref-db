// The board on which a port is drawn by hand: its own rules (order, range, mirror, snapping, undo), the numbers that it shows while a point is dragged against the
// full calculation, what a shape costs, and that a link brings every point back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { frontOf, halfSector, lastWeb, partsAt, soundPort, type Port } from '../src/lib/grain.ts';

type Drawn = Extract<Port, { kind: 'drawn' }>;
const R = 96, lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, close = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.max(1e-9, Math.abs(b)), `${m} ${a} against ${b}`);
/** Any port that a hand can draw: corners anywhere, sharp or round, or a smooth line. */
const anyDrawn = (r: () => number): Drawn => { const n = 2 + Math.floor(r() * 11); return soundPort({ kind: 'drawn', arms: 2 + Math.floor(r() * 11), pts: Array.from({ length: n }, (_, i): [number, number] => [i ? (i === n - 1 ? 1 : r()) : 0, 10 + 82 * r()]), ...(r() < 0.4 ? { round: 12 * r() } : {}), ...(r() < 0.4 ? { curve: true } : {}) }) as Drawn; };

test('a corner sends out an arc only between its two edges, and the front is the same as with whole circles', () => {
  const r = lcg(3); for (let i = 0; i < 200; i++) {
    const p = anyDrawn(r), h = halfSector(p), whole = { ...h, circles: h.circles.map((c) => c.slice(0, 3)) }, last = lastWeb(p, R);
    for (const y of [0, 1e-3, 0.05 * last, last * r(), 0.95 * last]) { const a = frontOf(partsAt(h, y), h.S, R, true), b = frontOf(partsAt(whole, y), h.S, R, true); assert.ok(Math.abs(a.perimeter - b.perimeter) < 1e-5 && Math.abs(a.area - b.area) < 1e-4, `${JSON.stringify(p)} at ${y}: ${a.perimeter} against ${b.perimeter}`); }
  }
  // the reason for it: a smooth line has a hundred corners, and most of them never show. Fewer arcs than corners, and none twice as wide as an arm
  const smooth = soundPort({ kind: 'drawn', arms: 5, pts: [[0, 64], [0.3, 60], [0.55, 34], [1, 27]], curve: true }), h = halfSector(smooth), arcs = partsAt(h, 5).filter((q) => q.arc); assert.ok(arcs.length < h.circles.length && arcs.every((q) => q.a1 !== undefined && q.a1 - q.a0! < h.S)); assert.equal(halfSector(smooth), h, 'the same port is worked out once');
  close(frontOf(partsAt(h, 0), h.S, R, true).perimeter, h.edges.reduce((s, [a, b, c, d]) => s + Math.hypot(c - a, d - b), 0) * 10, 1e-9);
});
