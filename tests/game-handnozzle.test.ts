// The board on which a nozzle is drawn by hand. First the flow in it against cases with an exact answer, and against the slower flow solver of the CFD view, because everything else on the board stands on it.
// Then its own rules (order, range, snapping, undo), the numbers that it shows while a point is dragged against the full calculation, what a shape costs, and that a link brings every point back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FlowSolver, SIZE } from '../src/lib/game/cfd.ts';
import { SANDBOX, FIELDS, LATER, burnBackOf, getField, idOf, rangeOf, readDesign, setField, tidy } from '../src/lib/game/contract.ts';
import { DRAWN_CONE, coneDays, costOf } from '../src/lib/game/cost.ts';
import { drawingOf } from '../src/lib/game/drawing.ts';
import { designOf } from '../src/lib/game/files.ts';
import { BEGINNINGS, CLIMB, addPoint, beginAs, bentWords, betterStep, drawnOn, dropPoint, flowIn, followed, movePoint, nozzleLive, pointsOf, randomWall, refusal, setLine, setSize, shapeFault, sizesNow, snapPoint, stepsAt, unanswered, verdictOf, wallIn, wallNow, wallWords } from '../src/lib/game/handnozzle.ts';
import { makeSteps } from '../src/lib/game/handport.ts';
import { usualCheck } from '../src/lib/game/usual.ts';
import { judge, motorFor, slotsOf } from '../src/lib/game/league.ts';
import { makeOrder } from '../src/lib/game/orders.ts';
import { linkOf, readLink } from '../src/lib/game/link.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { bendOf, exitLoss, fire, nozzleLoss, type MotorDesign } from '../src/lib/game/motor.ts';
import { FINE, NO_ANSWER, ROUGH, climbOf, columnsOf, flowOf, lambdaOf, leavesAt, linesOf, machIn, march, shareOf, throatFlow } from '../src/lib/game/nozzleflow.ts';
import { bellOf, oneOf, wallAt } from '../src/lib/game/nozzlepath.ts';
import { solidsOf } from '../src/lib/game/outline.ts';
import { POINTS_LEAST, POINTS_MOST, SPAN, cone15, soundProfile, wallOf, wayIn, type Profile } from '../src/lib/game/profile.ts';
import { choiceOf, randomMotor, wordsOf } from '../src/lib/game/options.ts';
import { sizeOf } from '../src/lib/game/size.ts';
import { aboutOf } from '../src/lib/game/sheet.ts';
import { sketch } from '../src/lib/game/sketch.ts';
import { whatIf } from '../src/lib/game/results.ts';
import { entriesOf, search } from '../src/game/find.ts';
import { gripsOf } from '../src/game/shape.ts';
import { machFromArea, thrustCoefficient } from '../src/lib/nozzle.ts';

const RAD = Math.PI / 180, lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, near = (a: number, b: number, by: number, m = '') => assert.ok(Math.abs(a - b) <= by, `${m} ${a} against ${b}, more than ${by} apart`), sum = (a: Float64Array) => a.reduce((s, v) => s + v, 0);
const P = (o: Partial<Profile> = {}): Profile => ({ deg: 42, in: 2, out: 0.382, len: 0.8, pts: [[0.1, 0.13], [0.25, 0.336], [0.45, 0.5626], [0.7, 0.7891]], curve: true, ...o }), with_ = (d: MotorDesign, o: Partial<Profile>): MotorDesign => tidy({ ...d, profile: { ...P(), ...o } });

// ---- the flow ----
/** Gas that streams away from a point, as in a part of a sphere: between straight walls every number of it is known. The march begins with it at an area of 1.3 throats and ends at the exit. */
function source(deg: number, eps: number, g: number, M: number) {
  const a = deg * RAD, r0 = Math.sqrt(1.3), re = Math.sqrt(eps), tan = Math.tan(a), apex = -r0 / tan, x = new Float64Array(M + 1), r = Float64Array.from({ length: M + 1 }, (_, j) => (j / M) * r0), W = [0, 1, 2, 3].map(() => new Float64Array(M)), flux = [0, 1, 2].map(() => new Float64Array(M));
  const gas = (X: number, R: number) => { const s2 = (X - apex) ** 2 + R * R, m = machFromArea(2 * s2 * (1 - Math.cos(a)), g), T = 1 / (1 + ((g - 1) / 2) * m * m), V = m * Math.sqrt(g * T), l = Math.sqrt(s2); return [T ** (1 / (g - 1)), (V * (X - apex)) / l, (V * R) / l, T ** (g / (g - 1))]; };
  for (let j = 0; j < M; j++) { gas(0, (r[j] + r[j + 1]) / 2).forEach((v, k) => { W[k][j] = v; }); for (let q = 0; q < 8; q++) { const R = r[j] + ((q + 0.5) / 8) * (r[j + 1] - r[j]), [d, u, v, p] = gas(0, R), s = (R * (r[j + 1] - r[j])) / 8; flux[0][j] += d * u * s; flux[1][j] += (d * u * u + p) * s; flux[2][j] += d * u * v * s; } }
  const len = (re - r0) / tan, m = march({ M, b: 0, foot: 0, start: { x, r, W }, flux }, { len, wall: (q) => r0 + q * tan }, g); let F = 0, mass = 0; for (let i = 0; i < 2000; i++) { const R = ((i + 0.5) / 2000) * re, [d, u, , p] = gas(len, R), s = (R * re) / 2000; F += (d * u * u + p) * s; mass += d * u * s; }
  return { m, flux, share: shareOf(m.flux, eps, g).lambda, exact: shareOf([Float64Array.of(mass), Float64Array.of(F)], eps, g).lambda, rule: (1 + Math.cos(a)) / 2 };
}
test('between straight walls the flow gives the exact answer: (1 + cos a) ÷ 2, with mass and momentum closed', () => {
  for (const [deg, eps, g] of [[15, 8, 1.18], [5, 5, 1.18], [30, 12, 1.25], [20, 40, 1.18], [10, 3, 1.3]]) {
    const { m, flux, share, exact, rule } = source(deg, eps, g, 24), say = `${deg}°, area ratio ${eps}`; assert.ok(m.ok, say); near(exact, rule, 2e-4, `the case itself, ${say}`); near(share, rule, 2e-4, say);
    near(sum(m.flux[0]) / sum(flux[0]), 1, 1e-9, `mass, ${say}`); near((sum(flux[1]) + m.push) / sum(m.flux[1]), 1, 1e-9, `momentum, ${say}`);
  }
  assert.ok(Math.abs(source(20, 40, 1.18, 48).share - source(20, 40, 1.18, 48).exact) < Math.abs(source(20, 40, 1.18, 12).share - source(20, 40, 1.18, 12).exact) + 1e-6, 'more cells are not worse');
});

test('the gas goes through the throat as the textbook has it, and the start of the march does not matter', () => {
  // the first terms of Hall's series for a round throat: mass ÷ that of a one-dimensional one. It is good for wide rounds, and there the solver has to meet it
  const hall = (R: number, g: number) => 1 - ((g + 1) / R ** 2) * (1 / 96 - ((8 * g - 27) / 2304) / R), g = 1.18; for (const R of [2, 3]) near(throatFlow(P({ in: R }), g).mass, hall(R, g), 3.5e-3, `round of ${R}`);
  const by = [0.5, 1, 2, 3].map((q) => throatFlow(P({ in: q }), g).mass); by.forEach((v, i) => { assert.ok(v < 1 && v > 0.96, String(v)); if (i) assert.ok(v > by[i - 1], `a wider round lets more through: ${by}`); });
  const lam = (size: typeof FINE, a?: number, b?: number) => { const T = throatFlow(P(), g, size, a, b), w = wallOf(P(), 1, Math.sqrt(8), 0.8 * cone15(1, Math.sqrt(8))); return shareOf(march(T, w, g).flux, 8, g).lambda; }, settled = lam(FINE, 1500, 1500); near(lam(FINE), settled, 4e-4, 'settled'); near(lam(ROUGH), settled, 4e-3, 'the coarse one, while the hand moves the way in');
});

test('every nozzle keeps its mass and its momentum from the throat to the lip, and its gas stays between one-dimensional limits', () => {
  for (const [p, eps] of [[P(), 8], [P({ curve: undefined }), 8], [P({ in: 0.8, out: 0.6, len: 1 }), 20], [P({ len: 1.2 }), 4]] as [Profile, number][]) {
    const f = flowOf(p, eps, 1.18), T = f.throat; assert.ok(f.m.ok); near(sum(f.m.flux[0]) / sum(T.flux[0]), 1, 1e-9, 'mass'); near((sum(T.flux[1]) + f.m.push) / sum(f.m.flux[1]), 1, 1e-9, 'momentum'); const ideal = thrustCoefficient(1.18, eps, 1, 0, 1); assert.ok(f.lambda < 1 && f.cf < ideal.cfVac && f.cf > 0.9 * ideal.cfVac, `${f.cf} against ${ideal.cfVac}`);
    const last = f.m.stations.at(-1)!, M = Array.from(last.W[0], (_, j) => machIn(last.W, j, 1.18)), one = machFromArea(eps, 1.18); assert.ok(Math.min(...M) > 0.8 * one && Math.max(...M) < 1.35 * one, `${M} about ${one}`);
    // the lines that the gas follows do not cross, end at the lip, and the last cell goes along the wall
    const lines = linesOf(f, [0.04, 0.36, 0.97]); for (let i = 0; i < lines[0].length; i++) assert.ok(lines[0][i][1] < lines[1][i][1] && lines[1][i][1] < lines[2][i][1]); assert.ok(columnsOf(f).length > 60); const at = leavesAt(f); near(at.at(-1)![1], Math.atan(f.wall.slope(f.wall.len - 1e-9)) / RAD, 2, 'along the wall'); near(at[0][1], 0, 2.5, 'on the axis');
  }
});

test('the march gives what the flow solver of the CFD view gives, for nozzles of every kind', () => {
  const { N1, M1, NJ } = SIZE, g = 1.18, eps = 8, re = Math.sqrt(eps), id = thrustCoefficient(g, eps, 1, 0, 1), full = (Math.PI / eps) * Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)));
  for (const [name, p] of [['a steep cone', wallNow(drawnOn(setField(SANDBOX, 'coneDeg', 20, true)))], ['short and wide', wallNow(beginAs(SANDBOX, 'short'))], ['a contour with a sharp throat', { deg: 30, in: 0.8, out: 0.6, len: 0.9, pts: [[0.15, 0.2], [0.4, 0.45], [0.7, 0.78]], curve: true }], ['straight pieces', { deg: 50, in: 2, out: 0.5, len: 0.8, pts: [[0.2, 0.25], [0.55, 0.65]] }]] as [string, Profile][]) {
    const s = new FlowSolver({ gamma: g, rt: 1, re, x: p.len * cone15(1, re), coneDeg: 15, hand: p, blend: 1, pa: 0.01, rhoA: 0.05 }); while (s.steps < 1000) s.step(0, N1, 0.6); let F = 0, m = 0; for (let j = 0; j < M1; j++) { const a = (((j + 1) / M1) ** 2 - (j / M1) ** 2) * Math.PI, k = (N1 - 1) * NJ + j; F += (s.W[0][k] * s.W[1][k] ** 2 + s.W[3][k]) * a; m += s.W[0][k] * s.W[1][k] * a; }
    near(flowOf(p, eps, g).lambda, 1 - (id.cfVac - F / (Math.PI / eps) / (m / full)) / id.cfMom, 3e-3, name);
  }
});

test('the contoured cone of the game, drawn by four points, has the same wall and nearly the same loss', () => {
  for (const eps of [5, 8, 20]) for (const share of [0.7, 0.8, 1]) { const d = tidy({ ...setField(SANDBOX, 'exitD', SANDBOX.throatD * Math.sqrt(eps), true), contour: share }), e = drawnOn(d), { rt, re, len } = sizesNow(d), b = bellOf(rt, re, len, share), w = wallIn(e); let off = 0; for (let i = 1; i < 60; i++) off = Math.max(off, Math.abs(w.wall((i * len) / 60) - b.wall((i * len) / 60)) / rt); assert.ok(off < 0.012, `${off} throat radii apart`); near(exitLoss(e, (e.exitD / e.throatD) ** 2), exitLoss(d, (d.exitD / d.throatD) ** 2), 0.007, `${share} at ${eps}`); }
});

test('a nozzle is taken over as it is: the wall of the drawing is that of the motor, for every kind of nozzle', () => {
  const r = lcg(5); let cones = 0; for (let n = 0; n < 60; ) { const d = randomMotor(r); if (d.profile) continue; n++; const o = oneOf(d), k = sizeOf(d), e = drawnOn(d), w = wallIn(e), { len, rt, re } = sizesNow(d), got = sizesNow(e); near(got.len / len, 1, 0.002, 'length'); near(got.re, re, 1e-9); near(got.rt, rt, 1e-9); assert.equal(refusal(e, true), null); if (!d.contour) cones++;
    for (let i = 0; i <= 40; i++) { const x = (Math.min(len, got.len) * i) / 40; near(w.wall(x) / rt, wallAt(o.path, x / k + o.throatX) * k / rt, 0.2, `${JSON.stringify(e.profile)} at ${x} of ${len}`); } } assert.ok(cones > 20);
  for (const a of [12, 15, 20]) { const d = setField(SANDBOX, 'coneDeg', a, true), w = wallIn(drawnOn(d)), { len } = sizesNow(d); near(Math.atan(w.slope(0.98 * len)) / RAD, a, 0.1, 'half-angle'); near(nozzleLive(drawnOn(d), 6).lost, nozzleLive(d, 6).lost, a > 15 ? 0.004 : 0.0015, `${a}°`); }
});

// ---- the editor ----
const D0 = drawnOn(tidy({ ...SANDBOX, contour: 0.8 }));
const anyDrawn = (r: () => number): MotorDesign => { const d = setField(SANDBOX, 'caseOd', 60 + 500 * r(), true, true), n = POINTS_LEAST + Math.floor(r() * (POINTS_MOST - POINTS_LEAST + 1)), pts = Array.from({ length: n }, (): [number, number] => [r(), r()]); return with_(d, { deg: 15 + 45 * r(), in: 0.5 + 2.5 * r(), out: 0.3 + 1.2 * r(), len: 0.5 + 1.1 * r(), pts, curve: r() < 0.5 }); };

test('whatever is typed or comes through a link becomes a wall that can be made: in order, never back to the axis, from the throat to the exit', () => {
  const r = lcg(9); for (let i = 0; i < 400; i++) { const d = anyDrawn(r), p = wallNow(d), w = wallIn(d), { rt, re, len } = sizesNow(d), say = JSON.stringify(p); assert.ok(p.pts.length >= POINTS_LEAST && p.pts.length <= POINTS_MOST, say); p.pts.forEach(([u, v], j) => { assert.ok(u > (j ? p.pts[j - 1][0] : 0) && u < 1 && v >= (j ? p.pts[j - 1][1] : 0) && v <= 1, say); });
    for (const k of ['deg', 'in', 'out', 'len'] as const) assert.ok(p[k] >= SPAN[k][0] - 1e-9 && p[k] <= SPAN[k][1] + 1e-9, say); let was = rt - 1e-6; for (let j = 0; j <= 200; j++) { const v = w.wall((len * j) / 200); assert.ok(v >= was - 1e-6, `${say} at ${j}: ${v} after ${was}`); was = v; } near(w.wall(0), rt, 1e-6); near(w.wall(len), re, 1e-6); assert.equal(soundProfile(p), p, 'read twice, nothing changes'); assert.equal(idOf(tidy(d)), idOf(d)); }
  for (const bad of [null, 5, 'x', {}, { pts: [] }, { pts: [[0.5, 0.5]] }, { pts: [[NaN, 1], ['a', 2]] }, { pts: 'no' }]) { const d = readDesign({ ...SANDBOX, profile: bad }); assert.equal(d?.profile, undefined, JSON.stringify(bad)); assert.equal(idOf(d!), idOf(readDesign(SANDBOX)!)); }
  for (const x of [NaN, Infinity, -5, 1e9]) { const d = readDesign({ ...SANDBOX, profile: { ...P(), deg: x, len: x, in: x, out: x, pts: [[0.3, x], [0.5, 0.4], [0.7, 0.8]] } }); if (d?.profile) { assert.ok(Object.values(d.profile).flat(2).every((v) => typeof v === 'boolean' || Number.isFinite(v)), JSON.stringify(d.profile)); assert.ok(Number.isFinite(exitLoss(d, 8))); } }
});

test('a point goes where the hand puts it, and what stops it is said', () => {
  const r = lcg(21); let free = 0, stopped = 0; for (let i = 0; i < 500; i++) { const d = anyDrawn(r), Q = pointsOf(d), n = Q.length, j = Math.floor((n - 1) * r()), { rt, re, len } = sizesNow(d), x = (-0.2 + 1.4 * r()) * len, v = rt - 0.1 * re + (1.2 * re - rt) * r(), { d: e, stop } = movePoint(d, j, x, v), E = pointsOf(e), say = `${JSON.stringify(Q)} ${j} to ${x}, ${v}: ${JSON.stringify(E)} ${stop}`; assert.equal(E.length, n); E.forEach((q, m) => { if (m !== j) { near(q[0], Q[m][0], 0.01, say); near(q[1], Q[m][1], 0.01, say); } });
    if (!stop) { free++; near(E[j][0], x, 0.001 * len, say); near(E[j][1], v, 0.001 * re + 0.01, say); } else { stopped++; if (stop === 'before') assert.ok(x < (j ? Q[j - 1][0] : 0) + 0.04 * len, say); if (stop === 'after') assert.ok(x > Q[j + 1][0] - 0.04 * len, say); if (stop === 'in') assert.ok(v < (j ? Q[j - 1][1] : rt) + 0.1, say); if (stop === 'out') assert.ok(v > Q[j + 1][1] - 0.1, say); }
    assert.equal(idOf(tidy(e)), idOf(e), 'the board shows what the contract keeps'); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(e)))!), idOf(e)); } assert.ok(free > 40 && stopped > 100, `${free} ${stopped}`);
});

test('with the lip go the length and the exit, and the other points keep their share', () => {
  const Q = pointsOf(D0), n = Q.length - 1, { d, stop } = movePoint(D0, n, Q[n][0] + 10, Q[n][1] + 4), E = pointsOf(d); assert.equal(stop, null); near(E[n][0], Q[n][0] + 10, 0.2); near(E[n][1], Q[n][1] + 4, 0.06); near(d.exitD, D0.exitD + 8, 0.11); assert.deepEqual(wallNow(d).pts, wallNow(D0).pts); assert.equal(d.throatD, D0.throatD);
  assert.equal(movePoint(D0, n, 1e4, Q[n][1]).stop, 'long'); assert.equal(movePoint(D0, n, 1, Q[n][1]).stop, 'short'); assert.equal(movePoint(D0, n, Q[n][0], 1e4).stop, 'wide'); assert.equal(movePoint(D0, n, Q[n][0], 1).stop, 'narrow'); const wide = movePoint(D0, n, Q[n][0], 1e4).d; near(wide.exitD, rangeOf(FIELDS.find((f) => f.key === 'exitD')!, wide)[1], 0.11);
});

test('a new point stands on the wall, a point can go, the last two and the lip stay, and Undo has every step', () => {
  const r = lcg(31); for (let i = 0; i < 200; i++) { const d = with_(anyDrawn(r), { curve: undefined, pts: anyDrawn(r).profile!.pts }), n = wallNow(d).pts.length, { len } = sizesNow(d); if (wallIn(d).knots.length < n + 2) continue; /* a point in the round of the throat, which the board refuses */ const q = addPoint(d, len * r()); if (!q) { assert.ok(n >= POINTS_MOST || len > 0); continue; } const E = pointsOf(q.d); assert.equal(E.length, n + 2); near(E[q.i][1], wallIn(d).wall(E[q.i][0]), 0.02 + 5e-4 * sizesNow(d).re, 'on the wall'); assert.equal(idOf(dropPoint(q.d, q.i)!), idOf(d)); }
  let d = D0; for (let i = 0; i < 9; i++) d = dropPoint(d, 0) ?? d; assert.equal(wallNow(d).pts.length, POINTS_LEAST); assert.equal(dropPoint(d, 0), null); assert.equal(dropPoint(D0, 4), null, 'the lip'); for (let i = 0; i < 20; i++) d = addPoint(d, ((i % 7) / 7) * sizesNow(d).len)?.d ?? d; assert.equal(wallNow(d).pts.length, POINTS_MOST);
  const s = makeSteps(D0), a = movePoint(D0, 0, 13, 27).d, b = setLine(a, false); s.put(a); s.put(b); assert.equal(s.undo(), a); assert.equal(s.undo(), D0); assert.ok(!s.back()); assert.equal(s.redo(), a); assert.equal(s.redo(), b); assert.ok(!s.ahead());
});

test('a point snaps to the line of its neighbours, and else to the grid', () => {
  const Q = pointsOf(D0), x = 40, on = Q[0][1] + ((x - Q[0][0]) * (Q[2][1] - Q[0][1])) / (Q[2][0] - Q[0][0]); assert.deepEqual(snapPoint(D0, 1, x + 0.3, on + 0.2, 1, 0.5), { x, r: on, line: true }); const q = snapPoint(D0, 1, x + 0.3, on + 3.4, 1, 0.5); assert.equal(q.line, false); assert.equal(q.r, Math.round(on + 3.4)); assert.equal(q.x, x); for (const od of [40, 100, 200, 500, 800]) { const g = stepsAt(setField(D0, 'caseOd', od, true, true)); assert.equal(g.length, 4); assert.ok(g.every((v, i) => v > 0 && (!i || v > g[i - 1]))); }
});

test('the starting shapes are different, all of them have an answer, and what is said of them is so', () => {
  const lost = Object.fromEntries(BEGINNINGS.map((s) => { const d = beginAs(SANDBOX, s.key); assert.equal(refusal(d), null, s.key); assert.ok(s.name && s.say.endsWith('.')); return [s.key, { lost: 100 * nozzleLive(d, 6).lost, len: sizesNow(d).len, d }]; })); near(lost.cone.lost, 1.7, 0.15, 'the words say 1.7%'); assert.ok(lost.short.lost > 4.5 && lost.short.lost < 5, 'nearly 5%'); assert.ok(lost.long.lost < 1); near(lost.long.len / lost.cone.len, 1.5, 0.08, 'half as long again'); assert.ok(lost.bell.lost < lost.cone.lost); near(lost.bell.len / lost.cone.len, 0.8, 0.05, 'four fifths'); near(Math.atan(wallIn(lost.short.d).slope(0.9 * lost.short.len)) / RAD, 25, 0.3); assert.equal(new Set(Object.values(lost).map((q) => idOf(q.d))).size, 4);
  for (const od of [45, 90, 400, 800]) for (const s of BEGINNINGS) assert.equal(refusal(beginAs(setField(SANDBOX, 'caseOd', od, true, true), s.key), true), null, `${s.key} at ${od} mm`);
});

test('what the calculation cannot answer for is refused, with the piece of the wall and a reason', () => {
  const says = (d: MotorDesign, w: RegExp, at?: number) => { const l = nozzleLive(d, 6); assert.ok(l.fault, 'refused'); assert.match(l.fault!.say, w); assert.match(l.fault!.say, /\.$/); if (at !== undefined) assert.equal(l.fault!.at, at); assert.equal(refusal(d), l.fault!.say); assert.equal(betterStep(d), shapeFault(d) ? null : betterStep(d)); assert.equal(verdictOf(l, nozzleLive(SANDBOX, 6)).good, false); };
  says(with_(SANDBOX, { pts: [[0.1, 0.5], [0.5, 0.7]], curve: undefined }), /opens at \d+° behind the throat\. Above 45°/, 0); says(with_(SANDBOX, { pts: [[0.3, 0.2], [0.4, 0.9]], curve: undefined }), /behind point 1/, 1); says(with_(SANDBOX, { pts: [[0.5, 0.05], [0.75, 0.4]], curve: undefined }), /opens by only/, 0); says(with_(SANDBOX, { out: 1.5, pts: [[0.03, 0.05], [0.5, 0.6]], curve: undefined }), /in the round behind the throat/, 0);
  says(with_(SANDBOX, { len: 1, pts: [[0.12, 0.27], [0.2, 0.28], [0.6, 0.6]], curve: undefined }), /shock|pressure climbs/); // a hard turn back behind a steep start
  // the firing never sees a hole all the same: a link may bring such a wall, and then a low value of the game stands for the share
  const d = with_(SANDBOX, { len: 1, pts: [[0.12, 0.3], [0.2, 0.3], [0.6, 0.35]], curve: undefined }); assert.ok(Number.isFinite(exitLoss(d, 8)) && exitLoss(d, 8) >= NO_ANSWER - 1e-9 && exitLoss(d, 8) < 1); assert.ok(CLIMB.warn < CLIMB.most);
});

// ---- the numbers beside it ----
test('the numbers that follow the hand are those of the full firing', () => {
  const r = lcg(77); for (let i = 0; i < 5; i++) { const base = randomWall(setField(SANDBOX, 'caseOd', 100 + 300 * r(), true, true), r); if (!base.profile) continue; const bb = burnBackOf(base), f = fire(base, { tempC: 20, holds: true }, bb), q = f.frames[Math.floor(f.frames.length / 3)], l = nozzleLive(base, q.p), eps = (base.exitD / q.throat) ** 2; near(l.lost, 1 - exitLoss(base, eps), 0.002, 'share'); near((q.F / (q.p * 1e6 * Math.PI * (q.throat / 2000) ** 2)) / l.cf, 1, 0.006, `thrust coefficient at ${q.p} MPa`); }
  const e = drawnOn(SANDBOX), l = nozzleLive(e, 6), off = nozzleLoss(e); assert.ok(off.particles > 0 && l.cf > 1.3 && l.cf < 1.6); near(l.throughput, 0.995, 0.004); assert.ok(l.leaves > 1 && l.leaves < 4); near(nozzleLive(e, 6, true).lost, l.lost, 0.004, 'with the coarse throat, while the hand moves it');
  // a better wall gives more impulse in the firing too, and by as much as the board says
  const good = beginAs(SANDBOX, 'long'), short = beginAs(SANDBOX, 'short'), I = (d: MotorDesign) => fire(d, { tempC: 20, holds: true }, burnBackOf(d)).impulse; near(I(good) / I(short), nozzleLive(good, 6).cf / nozzleLive(short, 6).cf, 0.004);
});

test('what the board refuses brings nothing in the firing, and what it takes counts there as the board says, also near the edge', () => {
  const r = lcg(3); let ok = 0, no = 0, loose = 0; for (let i = 0; i < 400; i++) { const b = beginAs(SANDBOX, ['cone', 'bell', 'short', 'long'][Math.floor(4 * r())]), p = wallNow(b), d = tidy({ ...b, exitD: SANDBOX.throatD * Math.sqrt(3 + 9 * r()), profile: { ...p, len: p.len * (0.8 + 0.4 * r()), pts: p.pts.map(([u, w]): [number, number] => [u + 0.08 * (r() - 0.5), w + 0.22 * (r() - 0.5)]) } }), counts = exitLoss(d, (d.exitD / d.throatD) ** 2); if (refusal(d)) { no++; if (counts > NO_ANSWER + 1e-9) loose++; } else { ok++; near(counts, flowIn(d).lambda, 0.0015, JSON.stringify(d.profile)); } }
  assert.ok(ok > 150 && no > 60, `${ok} taken, ${no} refused`); assert.ok(loose <= 0.03 * no, `${loose} of ${no} refused ones count as if they were not`);
});

test('the step that the board offers is a small one, keeps the length and the exit, and does what it says', () => {
  const d = drawnOn(setField(SANDBOX, 'coneDeg', 20, true)), s = betterStep(d)!; assert.ok(s); assert.match(s.words, /^point \d (in|out) to [\d.]+ mm$/); near(1 - flowIn(d).lambda, s.from, 1e-9); near(1 - flowIn(s.d).lambda, s.to, 1e-9); assert.ok(s.to < s.from - 3e-4); assert.equal(s.d.exitD, d.exitD); assert.equal(wallNow(s.d).len, wallNow(d).len); let q = d; for (let i = 0; i < 12; i++) q = betterStep(q)?.d ?? q; assert.ok(1 - flowIn(q).lambda < 0.021, 'step by step it comes to a contour'); assert.equal(refusal(q), null);
});

test('a sharp round in front of the throat heats and wears it faster, by the formula of Bartz, and every other nozzle has the heat of the plain formula', () => {
  const at = (v: number) => bendOf(setSize(D0, 'in', v)); near(at(1) / at(2), 2 ** 0.1, 1e-6); near(at(0.5) / at(2), 4 ** 0.1, 1e-6); assert.equal(bendOf(SANDBOX), 1); near(at(2), 1, 1e-12, 'two throat radii is what the numbers of the site stand for');
  const lost = (v: number) => fire(setSize(D0, 'in', v), { tempC: 20, holds: true }).throat!, a = lost(0.5), b = lost(2); assert.ok(a.start < b.start && a.lost.at(-1)! > 1.1 * b.lost.at(-1)!, `${a.lost.at(-1)} and ${b.lost.at(-1)} mm`);
});

// ---- the rest of the game ----
test('a drawn wall costs more and takes longer, more with each point, and a gauge is paid once for a batch', () => {
  const L = (d: MotorDesign) => nozzleLive(d, 6), cone = L(SANDBOX), a = L(drawnOn(SANDBOX)), b = L(addPoint(drawnOn(SANDBOX), 100)!.d), c = L(setLine(drawnOn(SANDBOX), true)); assert.ok(a.each > cone.each && b.each > a.each && c.each > a.each && a.once > 0 && cone.once === 0); assert.ok(a.days > cone.days && b.days > a.days && c.days > a.days, `${[cone.days, a.days, b.days, c.days]}`); assert.equal(coneDays(SANDBOX), 0); assert.equal(coneDays(drawnOn(SANDBOX)), DRAWN_CONE.days + 2 * DRAWN_CONE.pointDays);
  const costs = readFileSync(new URL('../src/lib/game/cost.ts', import.meta.url), 'utf8'), i = costs.indexOf('export const DRAWN_CONE'); assert.match(costs.slice(Math.max(0, i - 500), i), /GAME/, 'the prices are marked as invented'); assert.ok(Number.isFinite(costOf(D0, massOf(D0, 20).parts, 20, 12).total));
});

test('a link, a file and a saved design bring every point back, and the words name what changed', () => {
  const r = lcg(55); let n = 0; for (let i = 0; i < 24; i++) { const d = randomWall(randomMotor(r), r); if (!d.profile) continue; n++; assert.equal(refusal(d), null, JSON.stringify(d.profile)); const back = readLink(linkOf(d)); assert.ok(back); assert.equal(idOf(back), idOf(d)); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(d)))!), idOf(d)); } assert.ok(n > 14, String(n));
  const c = choiceOf('contour'), d = c.set(SANDBOX, 'drawn'); assert.equal(c.now(d), 'drawn'); assert.equal(idOf(c.set(d, 'cone')), idOf(SANDBOX)); assert.equal(c.now(c.set(d, 'bell')), 'bell'); assert.equal(c.set(d, 'bell').profile, undefined); assert.equal(idOf(c.set(d, 'drawn')), idOf(d), 'the drawing stays when it is chosen again'); assert.match(aboutOf(d), /drawn nozzle/); assert.match(wallWords(D0), /smooth line/);
  const moved = movePoint(D0, 1, 33, 38).d; assert.equal(bentWords(D0, D0).length, 0); assert.match(bentWords(D0, moved)[0], /^Point 2 of the nozzle: /); assert.ok(wordsOf(D0, moved).some((w) => w.includes('Point 2'))); assert.match(bentWords(D0, dropPoint(D0, 1)!)[0], /5 to 4/); assert.match(bentWords(D0, setLine(D0, false))[0], /smooth to straight/); assert.ok(wordsOf(SANDBOX, d).some((w) => /Drawn by hand/.test(w)));
  const f = designOf(D0).filter((q) => /wall|lip/i.test(q.label)); assert.equal(f.filter((q) => /radius/.test(q.label)).length, 5); assert.ok(f.every((q) => q.v !== undefined && !Number.isNaN(q.v)));
});

test('on a contract the table takes a drawn nozzle as it was sent, and works its points out like those of any motor', () => {
  const s = slotsOf('2026-12-21', Date.parse('2026-12-24T12:00Z'))[0], o = makeOrder(s.level, s.seed), good = o.rival.design, d = drawnOn(good), sent = JSON.parse(JSON.stringify(d)) as unknown, m = motorFor(o, sent); assert.ok(m, 'it fits the contract'); assert.equal(idOf(m!), idOf(d)); const p = judge(o, m!), was = judge(o, good); assert.ok(p > 0 && p <= was, `${p} points, against ${was} with the plain cone: the same thrust for more money`);
  // like every size, those of the wall are brought into their range on the way in: nothing that is sent can ask for endless points or for no numbers
  const wall = (v: unknown) => motorFor(o, { ...d, profile: { ...d.profile, ...(v as object) } })!.profile!, many = wall({ pts: Array.from({ length: 2000 }, (_, i) => [i / 2000, i / 2000]) }), odd = wall({ pts: [['a', 1], [0.3, 0.4], [0.5, 0.6]], deg: 1e9, len: -4 });
  assert.ok(many.pts.length <= POINTS_MOST); assert.ok([odd.deg, odd.in, odd.out, odd.len, ...odd.pts.flat()].every(Number.isFinite)); assert.ok(odd.deg <= SPAN.deg[1] && odd.len >= SPAN.len[0]);
  const steep = motorFor(o, { ...d, profile: { deg: 42, in: 2, out: 0.4, len: 0.5, pts: [[0.12, 0.3], [0.35, 0.62], [0.7, 0.85]], curve: true } })!; assert.ok(refusal(steep)); assert.ok(judge(o, steep) < p, 'a wall that the board refuses wins nothing by being sent past it');
});

test('the drawn nozzle is found, sketched, drawn and held like the others, and what-if moves its sizes', () => {
  assert.equal(search(entriesOf(SANDBOX, null), 'draw the nozzle')[0].draw, 'nozzle'); assert.equal(search(entriesOf(SANDBOX, null), 'draw the port')[0].draw, 'port'); const c = choiceOf('contour'), all = c.options.map((o) => sketch(c, o.v, c.set(SANDBOX, o.v), SANDBOX)); assert.equal(new Set(all).size, 3); for (const s of all) assert.doesNotMatch(s, /NaN|undefined/); assert.doesNotMatch(sketch(c, 'cone', SANDBOX, D0), /NaN/);
  assert.doesNotMatch(drawingOf(D0).svg, /NaN/); const g = gripsOf(D0).find((q) => q.key === 'profile.len')!; near(g.value(D0, 0), wallNow(D0).len, 1e-9); assert.ok(g.value(D0, 10) > wallNow(D0).len); for (const f of LATER.filter((q) => q.key.startsWith('profile.'))) { assert.ok(f.has!(D0) && !f.has!(SANDBOX)); assert.equal(typeof getField(D0, f.key), 'number'); }
  const rows = whatIf(D0, true).map((q) => q.key); for (const k of ['profile.len', 'profile.in', 'profile.out']) assert.ok(rows.includes(k), k);
});

test('the parts round a drawn wall are bodies with their sides in order, and hold it', () => {
  const r = lcg(8); let n = 0; for (let i = 0; i < 40; i++) { const d = randomWall(randomMotor(r), r); if (!d.profile) continue; n++; const o = oneOf(d), k = sizeOf(d); for (const s of solidsOf(d).filter((q) => q.part === 'cone' || q.part === 'throat')) { assert.ok(s.outline.every(([x, q]) => Number.isFinite(x) && q >= 0)); let area = 0; s.outline.forEach(([x, q], j) => { const [u, v] = s.outline[(j + 1) % s.outline.length]; area += x * v - u * q; }); assert.ok(Math.abs(area) > 1, `${s.part} of ${JSON.stringify(d.profile)}`); }
    const { len } = sizesNow(d), w = wallIn(d); for (let j = 0; j <= 20; j++) near(wallAt(o.path, (len * j) / 20 / k + o.throatX) * k, w.wall((len * j) / 20), 0.012 * sizesNow(d).re + 0.05, 'the wall of the parts is the wall of the drawing'); near(wayIn(d.profile, 1).wall(-1e-6), 1, 1e-4); } assert.ok(n > 25);
});

test('the board keeps its words short of a promise, and the page has it', () => {
  const board = readFileSync(new URL('../src/game/nozzleboard.ts', import.meta.url), 'utf8'), page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'); assert.match(board, /good to about 0\.5% of the push, and to about 1% where/); assert.match(board, /game values/); assert.match(page, /#draw, #bend/); assert.ok(existsSync(new URL('../src/lib/game/nozzleflow.ts', import.meta.url))); assert.equal(lambdaOf(P(), 1.18, 8, 0.8), lambdaOf(P(), 1.18, 8, 0.8));
});
test('a drawn nozzle without an answer says so wherever the motor is judged, and shows the loss that the firing counts', () => {
  const good = beginAs(SANDBOX, 'bell'), bad = setField(good, 'throatD', 68); assert.equal(unanswered(good), null); assert.equal(unanswered(SANDBOX), null); assert.equal(nozzleLive(good, 6).fault, null);
  const text = unanswered(bad)!; assert.match(text, /^The calculation has no answer for the drawn nozzle .* so 15% of the push counts as lost\. .+\.$/); near(nozzleLive(bad, 6).lost, 0.15, 1e-9, 'the board'); near(1 - exitLoss(bad, (bad.exitD / bad.throatD) ** 2), 0.15, 1e-9, 'the firing');
  assert.ok(!usualCheck(bad).notes.some((n) => /specific impulse is low/.test(n.text)), 'one reason, and the right one');
});
test('a drawn nozzle keeps its last answer while the throat wears: no step in the push where the drawing would have none for a new nozzle of that size', () => {
  const D = beginAs(SANDBOX, 'bell'), size = (t: number) => setField(D, 'throatD', t); let edge = D.throatD, crossed = 0; while (unanswered(size(edge + 0.25)) === null && edge < D.throatD + 20) edge += 0.25; assert.ok(edge < D.throatD + 20);
  for (const insert of [undefined, 'moulded']) for (const less of [0, 0.5, 1]) {
    const d = { ...size(edge - less), ...(insert ? { insert } : {}) } as MotorDesign, f = fire(d, { tempC: 20, holds: true }, burnBackOf(d)), share = f.frames.map((v) => exitLoss(d, (d.exitD / v.throat) ** 2)), most = Math.max(...share.slice(1).map((v, i) => Math.abs(v - share[i])));
    assert.ok(most < 0.003, `${insert} ${d.throatD} mm: a step of ${most}`); assert.ok(Math.min(...share) > 0.95); if (f.frames[f.frames.length - 1].throat > edge + 0.5) crossed++;
  } assert.ok(crossed >= 3, `${crossed} wear past the edge`);
  // at the edge the board and the firing say the same of the nozzle on the bench
  for (let t = edge - 3; t <= edge + 2; t += 0.25) { const d = setField(beginAs(SANDBOX, 'bell'), 'throatD', t), l = nozzleLive(d, 6); if (l.fault) near(l.lost, 1 - exitLoss(d, (d.exitD / d.throatD) ** 2), 1e-9, `${t} mm`); assert.equal(unanswered(d) === null, l.lost < 0.14, `${t} mm`); }
});
test('a drawn nozzle goes along with a new throat or exit where it would lose its answer, in steps of any size, and stays as it is everywhere else', () => {
  let went = 0; for (const { key } of BEGINNINGS) { const D = beginAs(SANDBOX, key); for (const [size, step, n] of [['throatD', 1.5, 24], ['throatD', 9, 4], ['throatD', 0.25, 110], ['exitD', -4, 18], ['exitD', -15, 5]] as const) {
    let d = D; for (let i = 1; i <= n; i++) { const e = setField(d, size, D[size] + i * step), q = followed(d, e); assert.equal(unanswered(q), null, `${key}: ${size} ${e[size]}`); if (q !== e) { went++; assert.notEqual(unanswered(e), null, 'only where it has to'); assert.equal(q[size], e[size]); assert.equal(q.profile!.pts.length, D.profile!.pts.length); assert.deepEqual(readDesign(JSON.parse(JSON.stringify(q))), q); } d = q; }
  } } assert.ok(went > 8, `${went} times`);
  const D = beginAs(SANDBOX, 'bell'), e = setField(D, 'throatD', D.throatD + 2); assert.equal(followed(D, e), e, 'it still has an answer'); assert.equal(followed(SANDBOX, setField(SANDBOX, 'throatD', 70)).profile, undefined); const bad = setField(D, 'throatD', 80); assert.equal(followed(bad, setField(bad, 'throatD', 81)).profile, bad.profile, 'one without an answer before is left alone');
});
