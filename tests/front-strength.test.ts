// The strength of the front ends (src/lib/closures.ts, src/lib/game/front.ts) against elastic-plastic finite elements that share no code with the game: axisymmetric, 8-node elements, contact at every joint, no hardening, and the strength of each
// metal as its flow stress. A joint has given way where its load does not rise any more, or where 35% of strain is reached beside an edge. The numbers below are what that solver gave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { flangeBolts, ringTips } from '../src/lib/closures.ts';
import { OPENING, tidy } from '../src/lib/game/contract.ts';
import { frontOf, frontOpens, usualFront, type Front } from '../src/lib/game/front.ts';
import { lidHeat } from '../src/lib/game/heat.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { hotWall } from '../src/lib/game/hotwall.ts';

const on = (D: number, wall: number, front: Front): MotorDesign => tidy({ ...OPENING, caseOd: D, wall, jointEff: 0.9, grainLength: (OPENING.grainLength * D) / 200, throatD: (OPENING.throatD * D) / 200, exitD: (OPENING.exitD * D) / 200, insulation: (OPENING.insulation * D) / 200, front });

test('a spring ring tips in its groove before it shears: the hand value lies under every solved joint', () => {
  const steel = { uts: 1520, yield: 1310 }, spring = { uts: 1070, yield: 1000 }; // a: bore radius, T: wall with its ring, g: groove, h: ring, L: land, mm; the strength of the lid, and the pressure at which the solved joint gave way, MPa
  const solved: [a: number, T: number, g: number, h: number, L: number, lid: number, p: number][] = [[99.2, 6.85, 0.976, 6, 5.32, 1100, 26.7], [98.4, 6.18, 1.33, 8.99, 6.95, 1100, 41.3], [98.4, 7.59, 1.98, 4.14, 9.86, 570, 26.9], [99.2, 4.27, 1.3, 5.6, 5.44, 1100, 27.7], [99.2, 6.1, 2.02, 6.68, 4.84, 570, 28.1], [98.4, 6.24, 2.41, 3.98, 7.1, 1100, 30], [98.4, 7.56, 3.19, 4.65, 9.65, 570, 38.8], [24.5, 1.46, 0.676, 3.35, 2.05, 570, 50.4], [98.4, 4.86, 2.37, 8.84, 5.72, 570, 29], [98.4, 5.43, 2.76, 5.57, 8.07, 1100, 32.6], [24.5, 1.11, 0.651, 0.995, 1.06, 570, 14.4], [98.4, 4.32, 2.76, 6.18, 5.16, 570, 16.6], [99.2, 2.65, 1.94, 1.32, 4, 570, 5.33], [24.5, 1.46, 1.14, 1.81, 1.45, 570, 17]];
  const parts = solved.map(([a, T, g, h, L, lid, p]) => p / ringTips({ a, T, g, h, L, caseMat: steel, closureMat: { uts: lid, yield: lid }, ringMat: spring }).p); for (const [i, q] of parts.entries()) assert.ok(q > 1 && q < 1.9, `joint ${i}: solved ÷ hand ${q}`);
  // the ring that was made for its shear and its groove alone, 200 mm and 15 MPa: 2.04 mm deep and 5.11 mm high. Solved, it gave way at 22.6 MPa with a dished lid, under the 23.4 that it was called good for
  assert.ok(ringTips({ a: 98.38, T: 4.618, g: 2.043, h: 5.108, L: 5.108, caseMat: steel, closureMat: { uts: 570, yield: 500 }, ringMat: spring }).p < 18); assert.equal(ringTips({ a: 98.38, T: 2, g: 2.043, h: 5, L: 5, caseMat: steel, closureMat: steel, ringMat: spring }).p, 0, 'no wall is left');
});

test('the game sizes a ring so that it does not tip, and a player who makes it lower is told', () => {
  for (const [D, wall] of [[50, 0.5], [200, 0.762], [200, 1.618], [500, 4.045]]) for (const lid of ['flat', 'dished'] as const) for (const ring of [undefined, 'in', 'both'] as const) {
    const d = on(D, wall, { kind: 'ring', lid, ...(ring ? { ring } : {}) }), s = frontOf(d)!; assert.ok(s.holds >= s.want * 0.999, `${D} ${wall} ${lid} ${ring}: ${s.holds}`); assert.ok(s.rise < 0.02 * D, 'a higher ring, and not a thick case, keeps it straight');
  }
  const low = on(200, 1.618, { kind: 'ring', h: 5.11, rise: 3 }), s = frontOf(low)!; assert.equal(s.first, 'ring'); assert.ok(s.holds < 0.8 * s.want); const alone = frontOf(on(200, 1.618, { kind: 'ring', h: 5.11 }))!; assert.ok(alone.rise < 3.1 && alone.first === 'ring' && alone.holds < s.want, 'with a low ring alone the end ring does not grow behind the back of the player: the front is weaker, and says so'); assert.ok(frontOf(usualFront(low))!.holds >= s.want * 0.999);
  const thin = frontOf(on(200, 0.762, { kind: 'ring' }))!; assert.ok(Math.abs(thin.h - 2.5 * thin.g) < 1e-9, 'at 7 MPa the usual ring is high enough');
});

test('the bolts of a narrow flange carry 2.2 times their share, and the faces open at the seal as in the solved joint', () => {
  const s = frontOf(on(200, 1.618, { kind: 'bolts', lid: 'dished' }))!; assert.equal(s.size, 10); assert.equal(s.n, 26); // solved with 26 bolts of M10: at 23.4 MPa they are at their strength and stretch by 0.4%. The 30 of M8 that the factor 1.6 gave stretched by 2.7%
  const plain = flangeBolts({ ds: 2 * s.a, n: 26, area: 58, boltMat: { uts: 1040, yield: 936 }, pry: 1 }).s; assert.ok(1040 / plain / s.want >= 2.2 * 0.999);
  for (const [D, wall, p, lid, um] of [[200, 0.762, 7, 'dished', 54], [200, 1.618, 15, 'dished', 131], [500, 1.904, 7, 'dished', 126], [500, 4.045, 15, 'dished', 304], [200, 0.762, 7, 'flat', 115], [200, 1.618, 15, 'flat', 221], [500, 1.904, 7, 'flat', 283]] as const) { const o = frontOpens(on(D, wall, { kind: 'bolts', lid }), p)!.mm * 1e3; assert.ok(o / um > 0.75 && o / um < 1.3, `${D} mm, ${p} MPa, ${lid}: ${o} µm, solved ${um}`); }
});

test('a lid draws in at its seal while the case swells: the gap of both', () => {
  // solved: the gap at the middle of the O-rings, µm, of a 200 mm motor
  for (const [wall, p, kind, lid, um] of [[1.65, 15, 'ring', 'flat', 148], [1.65, 15, 'thread', 'flat', 189], [1.65, 15, 'pins', 'flat', 133], [1.65, 15, 'ring', 'dished', 187], [1.65, 15, 'thread', 'dished', 376], [1.65, 15, 'pins', 'dished', 87], [0.8, 7, 'thread', 'flat', 107], [0.8, 7, 'thread', 'dished', 205], [0.8, 7, 'ring', 'dished', 157]] as const) {
    const o = frontOpens(on(200, wall, { kind, lid }), p)!.mm * 1e3; assert.ok(o / um > 0.75 && o / um < 2, `${kind}, ${lid}, ${p} MPa: ${o} µm, solved ${um}`);
  }
});

test('the lid is cooler than the case, but not as cool as its mass alone says, and never cooler than the motor was fired', () => {
  for (const lid of ['flat', 'dished'] as const) {
    const d = on(200, 1.65, { kind: 'ring', lid }), f = fire(d, { tempC: 60 }), wall = hotWall(d, f, 0, 1e4).ends.peak, q = lidHeat(d, f)!, share = (q.peak - 60) / (wall - 60); assert.ok(q.peak > 60 && q.peak < wall, `${q.peak}, case ${wall}`);
    assert.ok(share > (lid === 'flat' ? 0.15 : 0.5) && share < 0.95, `${lid}: ${share} of the rise of the case. By mass alone it would be 0.10 and 0.43`); assert.ok(q.end < 65, 'it gets warm after the burn, when nothing pushes on it');
  }
});
