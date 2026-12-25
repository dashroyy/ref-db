// The board on which a port is drawn by hand: its own rules (order, range, mirror, snapping, undo), the numbers that it shows while a point is dragged against the
// full calculation, what a shape costs, and that a link brings every point back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runs } from '../src/lib/game/sketch.ts';
import { acrossOf } from '../src/lib/game/drawing.ts';
import { designOf } from '../src/lib/game/files.ts';
import { aboutOf, chargeWords } from '../src/lib/game/sheet.ts';
import { whatIf } from '../src/lib/game/results.ts';
import { entriesOf, search } from '../src/game/find.ts';
import { penAt } from '../src/game/shape.ts';
import { DRAWN_MOST, burnBack, frontAt, frontOf, frontRadii, halfSector, lastWeb, partsAt, piecesAt, soundPort, type Port } from '../src/lib/grain.ts';
import { FIELDS, PORTS, SANDBOX, burnBackOf, cornerRange, idOf, rangeOf, readDesign, setCorners, setField, setPort, sizeThroat, tidy } from '../src/lib/game/contract.ts';
import { HAND, coreOf } from '../src/lib/game/cost.ts';
import { LEAST, STARTS, addCorner, besides, broughtTo, degOf, drawnWords, dropCorner, gridsOf, guideWords, handOf, keepsPort, levelStep, liveOf, makeSteps, moveCorner, radiiOf, randomHand, roughOf, setArms, setCurve, setRound, shareOf, sharpOf, snapCorner, splitOf, startFrom, whyOf } from '../src/lib/game/handport.ts';
import { chargeOf, fire, grainOd, type MotorDesign } from '../src/lib/game/motor.ts';
import { factsOf, swap } from '../src/lib/game/swap.ts';
import { choiceOf, randomMotor, wordsOf } from '../src/lib/game/options.ts';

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

const HAND0 = setPort(SANDBOX, 'drawn'), with_ = (d: MotorDesign, p: Partial<Drawn>): MotorDesign => tidy({ ...d, port: { ...handOf(d), ...p } });
/** A motor of any size with any drawn port. */
const anyMotor = (r: () => number): MotorDesign => { const d = setField(HAND0, 'caseOd', 80 + 320 * r(), true, true), p = anyDrawn(r), k = d.caseOd / 200; return setField(tidy({ ...d, port: { ...p, round: 0, pts: p.pts.map(([u, q]): [number, number] => [u, +(q * k).toFixed(1)]) } }), 'round', p.round ?? 0, true); };

test('a corner goes where the hand puts it, in its order and inside the charge, and what stops it is said', () => {
  const r = lcg(12); for (let i = 0; i < 400; i++) {
    const d = anyMotor(r), P = handOf(d).pts, n = P.length, j = Math.floor(n * r()), [lo, hi] = radiiOf(d), u = -0.2 + 1.4 * r(), v = lo - 20 + (hi - lo + 40) * r(), { d: e, stop } = moveCorner(d, j, u, v), Q = handOf(e).pts, say = `${JSON.stringify(P)} ${j} to ${u}, ${v}: ${JSON.stringify(Q)}`;
    assert.equal(Q.length, n); Q.forEach((q, m) => { if (m !== j) assert.deepEqual(q, P[m], say); assert.ok(q[1] >= lo - 1e-9 && q[1] <= hi + 1e-9 && (!m || q[0] > Q[m - 1][0]), say); }); assert.equal(Q[0][0], 0); assert.equal(Q[n - 1][0], 1);
    const room = j > 0 && j < n - 1 && u >= P[j - 1][0] + LEAST && u <= P[j + 1][0] - LEAST; if (room) assert.ok(Math.abs(Q[j][0] - u) < 6e-5, say); if (v >= lo && v <= hi) assert.ok(Math.abs(Q[j][1] - v) <= 0.051, say); assert.equal(stop === 'case', v > hi + 1e-6, say); assert.equal(stop === 'core', v < lo - 1e-6, say); if (stop === 'before' || stop === 'after') assert.ok(!room, say);
    assert.deepEqual(handOf(tidy(e)), handOf(e), 'the board shows what the contract keeps'); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(e)))!), idOf(e));
  }
  const [lo, hi] = cornerRange(HAND0); assert.deepEqual([lo, hi], [10, 92]); assert.deepEqual(radiiOf(HAND0), [10, 92]); assert.equal(grainOd(HAND0), 188); // 2 mm of propellant stay at the case
});

test('a new corner stands on the line and changes nothing, a corner can go, and those on the axes stay', () => {
  const r = lcg(31); let none = 0; for (let i = 0; i < 300; i++) {
    const d = with_(anyMotor(r), { round: 0 }), p = handOf(d), u = r(), q = addCorner(d, u); if (!q) { none++; assert.ok(p.pts.length >= DRAWN_MOST || p.pts.some((c, j) => j && c[0] - p.pts[j - 1][0] < 2 * LEAST + 1e-4)); continue; } const Q = handOf(q.d).pts; assert.equal(Q.length, p.pts.length + 1); assert.deepEqual(Q.filter((_, j) => j !== q.i), p.pts); assert.ok(q.i > 0 && q.i < Q.length - 1);
    if (!p.curve) { const R = grainOd(d) / 2; close(frontAt(handOf(q.d), 0, R).perimeter, frontAt(p, 0, R).perimeter, 0.004); const S = Math.PI / p.arms; assert.ok(Math.abs(frontRadii(p, 0, [Q[q.i][0] * S])[0] - Q[q.i][1]) < 0.06); }
    const back = dropCorner(q.d, q.i)!; assert.equal(idOf(back), idOf(d)); assert.equal(dropCorner(d, 0), null); assert.equal(dropCorner(d, p.pts.length - 1), null);
  }
  assert.ok(none < 80); let d: MotorDesign | null = HAND0; for (let i = 0; i < 40; i++) d = addCorner(d!, (i % 11) / 11)?.d ?? d; assert.equal(handOf(d!).pts.length, DRAWN_MOST); assert.equal(addCorner(d!, 0.5), null);
});

test('arms, corner radius and line are set in their ranges, and the corners keep their share of the angle', () => {
  const d = startFrom(HAND0, 'turns'), p = handOf(d); for (const [n, to] of [[1, 2], [7, 7], [40, 12]]) { const q = handOf(setArms(d, n)); assert.equal(q.arms, to); assert.deepEqual(q.pts, p.pts); } assert.equal(handOf(setRound(d, 3.14)).round, 3.1); assert.equal(handOf(setRound(d, 99)).round, 12); assert.equal(handOf(setRound(setRound(d, 5), 0)).round, undefined);
  assert.equal(handOf(setCurve(d, true)).curve, true); assert.equal(handOf(setCurve(setCurve(d, true), false)).curve, undefined); close(degOf(p, 0.35), 0.35 * 45, 1e-9); close(shareOf(p, degOf(p, 0.35)), 0.35, 1e-9);
});

test('the port is the same in every arm, and each arm is its own mirror image', () => {
  const r = lcg(8); for (let i = 0; i < 60; i++) { const p = anyDrawn(r), S = Math.PI / p.arms, y = 20 * r(), a = Array.from({ length: 9 }, () => 7 * r()), at = frontRadii(p, y, a); for (const f of [(v: number) => -v, (v: number) => v + 2 * S, (v: number) => 2 * S - v, (v: number) => v + 6 * S]) frontRadii(p, y, a.map(f)).forEach((v, j) => close(v, at[j], 1e-9)); }
});

test('a corner goes to the grid, and lines up with its neighbours when it is near', () => {
  const d = with_(HAND0, { arms: 4, pts: [[0, 60], [0.3, 60], [0.6, 25], [1, 25]], round: 0, curve: false }), p = handOf(d), S = Math.PI / 4, xy = (u: number, r: number) => [r * Math.cos(u * S), r * Math.sin(u * S)], ridge = (u: number, r: number) => [r * Math.cos(S - u * S), r * Math.sin(S - u * S)];
  let q = snapCorner(d, 1, 0.41, 47.3, 1, 1, 0.5); assert.deepEqual(q.guides, []); assert.equal(q.r, 47); close(degOf(p, q.share), Math.round(degOf(p, 0.41)), 1e-9); q = snapCorner(d, 1, 0.41, 47.34, 0, 0, 0.5); assert.deepEqual([q.share, q.r], [0.41, 47.34]);
  q = snapCorner(d, 1, 0.4, 59.7, 1, 1, 0.8); assert.ok(q.guides.some((g) => g.kind === 'ring') && q.r === 60); assert.match(guideWords(q.guides[0]), /As far out as point 1/);
  // an arm with parallel sides: point 2 as far from the axis of the arm as point 3. And the end of the arm, square to its axis
  const y3 = xy(0.6, 25)[1], u = Math.asin(y3 / 52) / S; q = snapCorner(d, 1, u + 0.004, 52.2, 1, 1, 1); assert.deepEqual(q.guides.map((g) => [g.kind, g.of]), [['side', 'arm']]); close(xy(q.share, q.r)[1], y3, 1e-6); assert.match(guideWords(q.guides[0]), /parallel to the axis of the arm/);
  const sq = snapCorner(d, 1, 0.2, 60 / Math.cos(0.2 * S) + 0.2, 1, 1, 0.5), end = sq.guides.find((g) => g.kind === 'end'); assert.ok(end && end.of === 'arm'); close(xy(sq.share, sq.r)[0], 60, 1e-6); assert.ok(Math.abs(degOf(p, sq.share) - degOf(p, 0.2)) <= 0.5, 'along the end the point stays at the angle of the hand: the radius follows from it'); assert.match(guideWords(end), /Square/);
  // the ridge: its two sides parallel, and its end flat. A corner on an axis moves along it only
  const flat = snapCorner(d, 2, 0.6, ridge(1, 25)[0] / Math.cos(0.4 * S) + 0.1, 1, 1, 0.4); assert.ok(flat.guides.some((g) => g.kind === 'ring' || g.of === 'ridge')); const first = snapCorner(d, 0, 0.3, 60.3, 1, 1, 0.5); assert.equal(first.share, 0); assert.equal(first.r, 60); assert.equal(snapCorner(d, 3, 0.3, 40.2, 2, 1, 0.5).share, 1);
  const r = lcg(4); for (let i = 0; i < 500; i++) { const e = anyMotor(r), P = handOf(e).pts, j = Math.floor(P.length * r()), v = snapCorner(e, j, r(), 10 + 80 * r(), gridsOf(e)[i % 4], 1, 3 * r()); assert.ok(Number.isFinite(v.share + v.r) && v.r > 0, JSON.stringify([P, j, v])); const at = moveCorner(e, j, v.share, v.r); assert.ok(handOf(at.d).pts.length === P.length); }
  assert.deepEqual(gridsOf(SANDBOX), [0.5, 1, 2, 5]); assert.ok(gridsOf({ ...SANDBOX, caseOd: 40 })[1] < 0.5 && gridsOf({ ...SANDBOX, caseOd: 1000 })[1] === 5);
});

test('steps go back and forward, and what is held in one go is one step', () => {
  const s = makeSteps(0); assert.equal(s.undo(), 0); s.put(1); s.put(2); assert.equal(s.back(), 2); assert.equal(s.undo(), 1); assert.equal(s.ahead(), 1); assert.equal(s.redo(), 2); assert.equal(s.redo(), 2); s.undo(); s.put(3); assert.equal(s.ahead(), 0); assert.equal(s.undo(), 1);
  const q = makeSteps('a'); q.put('b', 'move 2', 0); q.put('c', 'move 2', 400); q.put('d', 'move 2', 900); assert.equal(q.back(), 1); assert.equal(q.now(), 'd'); q.put('e', 'move 3', 950); q.put('f', 'move 3', 2100); assert.equal(q.back(), 3); q.undo(); q.undo(); assert.equal(q.now(), 'd'); assert.equal(q.undo(), 'a'); q.put('z', 'move 2', 2200); assert.equal(q.undo(), 'a', 'an undo ends the step'); for (let i = 0; i < 300; i++) q.put(String(i)); assert.ok(q.back() <= 100 && q.now() === '299');
});

test('the numbers while a point is dragged are those of the full calculation, near enough to steer by', () => {
  const r = lcg(66), rel = (a: number, b: number) => Math.abs(a / b - 1); let worst = 0; for (let i = 0; i < 40; i++) {
    const d = i < 8 ? startFrom(HAND0, STARTS[i % STARTS.length].key) : anyMotor(r), full = liveOf(d, 7), rough = roughOf(d, 7), next = roughOf(d, 7, rough), say = `${JSON.stringify(d.port)} ${rough.peak} ${full.peak}`; if (full.d.throatD < 21 || Math.abs(full.peak - 7) > 0.05) continue; // a throat at the end of its range
    for (const q of [rough, next]) { assert.ok(Math.abs(q.web - full.web) < 1e-6 && Math.abs(q.left - full.left) < 0.01, say); assert.ok(rel(q.prop, full.prop) < 0.01 && rel(q.impulse, full.impulse) < 0.02 && rel(q.ratio, full.ratio) < 0.05, `${say} ${q.ratio} ${full.ratio}`); } worst = Math.max(worst, rel(next.peak, 7), rel(next.port, full.port)); assert.ok(rel(next.peak, 7) < 0.04, say);
    const held = liveOf(d), f = factsOf(d); assert.equal(held.d, d); close(held.peak, f.peak, 1e-9); close(held.impulse, f.impulse, 1e-9); close(held.prop, f.prop, 1e-9); close(held.port, f.port, 1e-9);
  }
  assert.ok(worst < 0.05, String(worst)); // the throat is the one that the list of choices would size
  const s = swap(SANDBOX, choiceOf('port'), 'drawn'), was = factsOf(SANDBOX).peak; assert.equal(idOf(liveOf(choiceOf('port').set(SANDBOX, 'drawn'), was).d), idOf(s.design)); assert.equal(sizeThroat(HAND0, was).throatD, s.design.throatD);
});

test('the edge is made of round parts that grow and sides that get shorter, and both together are the burning edge', () => {
  const r = lcg(19); for (let i = 0; i < 80; i++) { const p = anyDrawn(r), y = lastWeb(p, R) * r(), q = piecesAt(p, y, R), f = frontAt(p, y, R), len = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]); close(q.side + q.round, f.perimeter, 1e-9); close(q.pieces.reduce((s, c) => s + (c.arc ? 2 * c.r * Math.asin(Math.min(1, len(c.from, c.to) / 2 / c.r)) : len(c.from, c.to)), 0) * 2 * p.arms, f.perimeter, 1e-3); close(q.pieces.filter((c) => c.grows).reduce((s, c) => s + (c.arc ? 2 * c.r * Math.asin(Math.min(1, len(c.from, c.to) / 2 / c.r)) : len(c.from, c.to)), 0) * 2 * p.arms, q.round || 1e-12, q.round ? 1e-3 : 1); }
  // by hand: each round part of a star is an arc from the normal of one flank to that of the other. A round port has no sides, and grows by 2π for each mm
  const star = { kind: 'drawn', arms: 8, pts: [[0, 62], [1, 26]] } as Drawn, S = Math.PI / 8, a = Math.atan2(26 * Math.sin(S), 62 - 26 * Math.cos(S)); close(piecesAt(star, 3, R).round, 8 * 2 * 3 * (Math.PI / 2 - a), 1e-9); assert.equal(piecesAt(star, 0, R).round, 0);
  const round = { kind: 'drawn', arms: 6, pts: [[0, 38], [1, 38]], curve: true } as Drawn; assert.equal(piecesAt(round, 0, R).side, 0); close(piecesAt(round, 10, R).round - piecesAt(round, 0, R).round, 2 * Math.PI * 10, 1e-6);
});

test('the edge is what it was at the start, and what the round parts gain, less what the ridges take', () => {
  const r = lcg(31); for (let i = 0; i < 60; i++) { const p = anyDrawn(r), q = splitOf(p, R, 60), sum = q.y.map((_, j) => q.round[j] + q.side[j]); q.y.forEach((_, j) => close(sum[0] + q.gain[j] - q.loss[j], sum[j], 1e-9)); assert.ok(q.gain.every((v, j) => !j || v >= q.gain[j - 1] - 1e-9), 'a round part never shrinks by itself'); }
  // a round port has no ridges: it gains 2π for each mm. The arms of a star turn by twice the angle between a flank and the square to the axis, for as long as the flanks last
  const round = splitOf({ kind: 'drawn', arms: 6, pts: [[0, 38], [1, 38]], curve: true }, R), n = round.y.findIndex((v) => v >= round.web * (1 - 1e-5)); close(round.gain[n], 2 * Math.PI * round.web, 1e-3); assert.ok(round.loss.slice(0, n + 1).every((v) => Math.abs(v) < 0.01 * round.gain[n]));
  const star = { kind: 'drawn', arms: 8, pts: [[0, 62], [1, 26]] } as Drawn, S = Math.PI / 8, a = Math.atan2(26 * Math.sin(S), 62 - 26 * Math.cos(S)); close(piecesAt(star, 3, R).open, 16 * (Math.PI / 2 - a), 1e-9); assert.equal(piecesAt(star, 0, R).pieces.filter((q) => q.arc && q.r > 0).length, 0);
});

test('the shapes to start from burn as their words say, and the board says why', () => {
  const at = (key: string, d = HAND0) => { const e = startFrom(d, key), q = splitOf(handOf(e), grainOd(e) / 2); return { d: e, live: liveOf(e, 7.3), why: whyOf(q), q }; }, all = Object.fromEntries(STARTS.map((s) => [s.key, at(s.key)]));
  for (const s of STARTS) { const q = all[s.key]; assert.ok(handOf(q.d).pts.every(([u, r], i) => Math.abs(u - s.port.pts[i][0]) < 1e-9 && r === s.port.pts[i][1]), 'nothing of it is cut off'); assert.ok(q.live.port >= 2 && q.live.web > 20 && Math.abs(q.live.peak - 7.3) < 0.1, `${s.key}: ${q.live.port}`); assert.ok(s.say.length < 95 && !/[!—]/.test(s.say)); close(q.why.ratio, q.live.ratio, 0.04, s.key); }
  assert.equal(all.round.why.way, 'climbs'); assert.ok(all.round.live.ratio > 2 && all.round.q.side.every((v) => v === 0) && /All of the edge is round/.test(all.round.why.say));
  assert.equal(all.star.why.way, 'level'); assert.ok(all.star.live.ratio < 1.05); const i = all.star.q.y.findIndex((y) => y > all.star.q.web) - 1; close(all.star.q.round[i], all.star.q.side[0], 0.02); assert.ok(all.star.q.side[i] < 1); // from nothing to all of it, and the other way round
  assert.equal(all.cross.why.way, 'climbs'); assert.ok(Object.values(all).every((q) => q.live.left <= all.cross.live.left)); assert.ok(!sharpOf(handOf(all.flower.d), 1) && all.flower.live.ratio < 1.12 && sharpOf(handOf(all.star.d), 1)); assert.ok(all.wheel.live.ratio > 1.4 && all.wheel.live.left < 0.05 && all.wheel.q.side[0] > 1.25 * all.wheel.q.around);
  assert.ok(all.turns.live.ratio < 1.1 && all.turns.live.left < 0.65 * all.cross.live.left); assert.ok(!sharpOf(handOf(setRound(all.star.d, 3)), 1) && !sharpOf(handOf(all.round.d), 1));
  for (const s of STARTS) for (const od of [80, 400]) { const q = at(s.key, setField(HAND0, 'caseOd', od, true, true)); close(q.why.ratio, all[s.key].why.ratio, 0.05, `${s.key} at ${od}`); } assert.equal(startFrom(HAND0, 'nothing'), HAND0);
});

test('a port that reaches the case at once does not burn level, however level its edge is until then', () => {
  const of = (r: number) => { const d = tidy({ ...HAND0, port: { kind: 'drawn', arms: 8, pts: [[0, r], [1, 26]] } }), l = liveOf(d); return { l, w: whyOf(splitOf(handOf(d), grainOd(d) / 2), l.left) }; }, far = of(92), good = of(62);
  assert.ok(far.l.web < 2.5 && far.l.left > 0.8 && far.l.ratio < 1.05); assert.notEqual(far.w.way, 'level'); assert.equal(far.w.head, 'Level only at first'); assert.match(far.w.say, /only 2\.0 mm .* 89% of the propellant/); assert.equal(good.w.head, 'It burns level');
  for (const s of STARTS) { const d = startFrom(HAND0, s.key), q = splitOf(handOf(d), grainOd(d) / 2); assert.deepEqual(whyOf(q, liveOf(d).left), whyOf(q), s.key); }
});

test('the advice levels the burn: each step that is offered does, and so does what the words say', () => {
  let n = 0; for (const s of STARTS.filter((q) => ['cross', 'wheel'].includes(q.key))) { let d = startFrom(HAND0, s.key), was = whyOf(splitOf(handOf(d), R)).ratio; const first = was; for (let i = 0; i < 8; i++) { const q = levelStep(d); if (!q) break; const now = whyOf(splitOf(handOf(q.d), R)).ratio; assert.ok(now < was && q.to < q.from && /^(point \d+ (in|out) to [\d.]+ mm|\d+ arms instead of \d+)$/.test(q.words), q.words); d = q.d; was = now; n++; } assert.ok(was < 1.12 && was < 0.85 * first, `${s.key}: ${first} to ${was}`); }
  assert.ok(n > 3); assert.equal(levelStep(startFrom(HAND0, 'star')), null); // more arms, or a ridge that reaches further in, make the start longer
  const p = handOf(HAND0), ratio = (q: Drawn) => whyOf(splitOf(q, R)).ratio; assert.match(whyOf(splitOf(p, R)).how, /longer edge at the start: more arms, or ridges that reach further in/); assert.ok(ratio({ ...p, arms: 7 }) < ratio(p) && ratio({ ...p, pts: [[0, 60], [1, 24]] }) < ratio(p));
  const w = handOf(startFrom(HAND0, 'wheel')); assert.match(whyOf(splitOf(w, R)).how, /shorter edge at the start: fewer arms, or ridges that reach in less/); assert.ok(ratio({ ...w, arms: 5 }) < ratio(w) && ratio({ ...w, pts: [[0, 66], [0.6, 66], [0.72, 36], [1, 34]] }) < ratio(w));
  const r = lcg(5); for (let i = 0; i < 150; i++) { const q = whyOf(splitOf(anyDrawn(r), R, 24)); assert.ok(q.head && q.say && q.ratio >= 1 && !/NaN|undefined|Infinity/.test(q.say + q.how), q.say); }
});

test('a core of your own is dearer than any other, and more so with many arms, many corners and sharp ones', () => {
  const of = (p: Partial<Drawn>) => coreOf(with_(HAND0, p)), plain = coreOf(SANDBOX), round = coreOf(setPort(SANDBOX, 'circular')), star = of({}); assert.ok(star.cost > plain.cost && star.days > plain.days && plain.cost > round.cost);
  const more: [string, Partial<Drawn>, Partial<Drawn>][] = [['arms', { arms: 6 }, { arms: 9 }], ['corners', { pts: [[0, 60], [1, 30]] }, { pts: [[0, 60], [0.3, 58], [0.6, 32], [1, 30]] }], ['a smaller radius', { round: 3 }, { round: 1 }], ['a sharp line against a smooth one', { curve: true }, { curve: false }]]; for (const [what, a, b] of more) { const p = of(a), q = of(b); assert.ok(q.cost > p.cost && q.days >= p.days, what); }
  assert.equal(of({ round: 3 }).cost, of({ round: 8 }).cost); close(star.cost, (HAND.base + 6 * HAND.arm + 12 * HAND.corner) * (1 + HAND.fine), 1e-9); assert.equal(star.days, Math.round(HAND.days + 3 + 0.6 + 4)); const most = of({ arms: 12, pts: Array.from({ length: 12 }, (_, i): [number, number] => [i / 11, i % 2 ? 40 : 60]) }); assert.ok(most.cost < 5 * plain.cost && most.days < 65 && Number.isInteger(most.days));
  close(factsOf(HAND0).cost - factsOf(SANDBOX).cost, (2 * (star.cost - plain.cost)) / 12, 1e-6); close(liveOf(HAND0).core.cost, 2 * star.cost, 1e-9); // paid once, and shared by a batch of twelve
});

test('the board says when one section does not speak for the whole charge', () => {
  const set = (d: MotorDesign, k: string, v: string) => choiceOf(k).set(d, v), flower = startFrom(HAND0, 'flower'), way = (d: MotorDesign) => [besides(d), liveOf(d).ratio, whyOf(splitOf(handOf(d), grainOd(d) / 2)).ratio] as const;
  const plain = way(flower), rear = way(set(flower, 'rear', 'slots')), ends = way(setField(flower, 'ends', 2, true)), both = way(set(set(flower, 'draft', 'taper'), 'rear', 'slots')); assert.equal(plain[0], ''); close(plain[1], plain[2], 0.02);
  assert.equal(rear[0], 'the port at the nozzle end'); assert.equal(ends[0], 'the burning ends'); assert.equal(both[0], 'the port at the nozzle end and the tapered core'); for (const q of [rear, ends, both]) assert.ok(Math.abs(q[1] / q[2] - 1) > 0.03, `${q}`); for (const q of [rear, ends, both]) assert.equal(q[2], plain[2]);
});

test('a round bore, a star and slots start on the board as they are, and what has no such port starts from another shape', () => {
  for (const kind of ['circular', 'star', 'slots'] as const) { const d = setPort(SANDBOX, kind), e = setPort(d, 'drawn'), f = factsOf(d), g = factsOf(e); assert.ok(keepsPort(d) && keepsPort(e)); for (const k of ['peak', 'impulse', 'time'] as const) close(g[k], f[k], 0.012, `${kind} ${k}`); assert.equal(idOf(setPort(e, 'drawn')), idOf(e)); }
  assert.deepEqual(handOf(setPort(setField(setPort(SANDBOX, 'circular'), 'd', 86, true), 'drawn')).pts, [[0, 43], [1, 43]]); for (const kind of ['end', 'rod', 'sticks'] as const) assert.ok(!keepsPort(setPort(SANDBOX, kind)), kind);
  assert.equal(penAt(SANDBOX), 60); close(penAt(startFrom(HAND0, 'flower')), 66, 1e-6); for (const kind of ['end', 'rod', 'sticks'] as const) assert.equal(penAt(setPort(SANDBOX, kind)), 0, 'no pencil in the charge'); // the pencil on the edge of the port
});

test('a port drawn at random burns sensibly, whatever the motor', () => {
  const r = lcg(77), seen = new Set<string>(); for (let i = 0; i < 24; i++) {
    const d = { ...setField(SANDBOX, 'caseOd', 100 + 220 * r(), true, true) }, e = randomHand(d, r), l = liveOf(e), p = handOf(e), say = JSON.stringify(p); seen.add(say); assert.deepEqual(tidy(e).port, p, 'as it stands it can go into a link'); assert.ok(l.ratio < 1.9 && l.left < 0.26 && l.port > 1.2 && l.web > 0.09 * e.caseOd, `${say}: ${l.ratio}, ${l.left}, ${l.port}`); if (e.throatD < rangeOf(FIELDS.find((f) => f.key === 'throatD')!, e)[1] - 0.2) assert.ok(l.peak > 4.8 && l.peak < 10.2, `${say}: ${l.peak} MPa`);
  } assert.ok(seen.size > 20); assert.equal(JSON.stringify(randomHand(SANDBOX, lcg(5))), JSON.stringify(randomHand(SANDBOX, lcg(5))));
  const m = lcg(7); let n = 0; for (let i = 0; i < 260 && n < 3; i++) { const d = randomMotor(m); if (d.port.kind !== 'drawn') continue; n++; assert.ok(STARTS.some((s) => s.port.pts.length === handOf(d).pts.length)); } assert.equal(n, 3);
});

test('the rest of the game has words, sizes and drawings for a drawn port', () => {
  const d = startFrom(HAND0, 'flower'), p = handOf(d), one = (pts: Drawn['pts'], more: Partial<Drawn> = {}) => wordsOf(d, tidy({ ...d, port: { ...p, pts, ...more } }));
  // what Undo and Compare call a change
  assert.deepEqual(one(p.pts), []); assert.deepEqual(one([[0, 64], [0.4, 62], [1, 32]]), ['Point 1 of the port, radius: 66.0 to 64.0 mm']); assert.deepEqual(one([[0, 66], [0.5, 62], [1, 32]]), ['Point 2 of the port, angle: 12.0° to 15.0°']); assert.deepEqual(one([[0, 66], [0.5, 60], [1, 32]]), ['Point 2 of the port: 62.0 mm at 12.0° to 60.0 mm at 15.0°']);
  assert.deepEqual(one([[0, 64], [0.4, 62], [1, 30]]), ['Points of the port: 2 moved']); assert.deepEqual(one([[0, 66], [1, 32]]), ['Points of the port: 3 to 2']); assert.deepEqual(one(p.pts, { curve: false }), ['Line of the port: smooth to straight']); assert.deepEqual(one(p.pts, { arms: 7 }), ['Arms: 6 to 7']);
  // the what-if table: an arm more is a whole arm, a wider port is one with every point further out, and each of them does something
  const rows = Object.fromEntries(whatIf(setRound(startFrom(HAND0, 'star'), 4), true).map((q) => [q.key, q])), less = whatIf(startFrom(HAND0, 'star'), true, 20, -0.05).find((q) => q.key === 'arms')!; assert.deepEqual([rows.arms.from, rows.arms.to, less.to], ['8', '9', '7']); assert.ok(less.peak < -5 && [rows.arms, rows.round].every((q) => Math.abs(q.time) > 0.3 && Math.abs(q.peak) > 0.05), 'the row changes the port, and not a size that this motor does not have'); assert.equal(rows.pts.to, '105%'); assert.ok(rows.pts.port > 5 && rows.pts.port < 12 && rows.pts.mass < -0.5);
  for (const e of [startFrom(HAND0, 'star'), startFrom(HAND0, 'flower'), setArms(HAND0, 12)]) for (const by of [0.05, -0.05]) for (const c of whatIf(e, true, 20, by)) assert.ok(c.from !== c.to && c.to !== '13', `${c.label}: ${c.from} to ${c.to} is no change, or none that can be had`); // no radius at the corners, and no more arms to be had
  // the data sheet and the files
  assert.equal(chargeWords(d), 'Drawn port, 6 arms'); assert.match(aboutOf(d), /A charge with a drawn port of 6 arms in a/); assert.match(drawnWords(p), /6 arms alike.*A smooth line through the points/); assert.match(drawnWords(handOf(setRound(HAND0, 4))), /Straight lines through the points of half an arm, and R 4 at the corners/);
  const file = designOf(d), of = (label: string) => file.find((q) => q.part === 'Charge' && q.label === label)?.v; assert.deepEqual([of('point 2 of half an arm, radius'), of('point 2 of half an arm, angle from its axis'), of('line between the points'), of('arms')], [62, 12, 'smooth', 6]); assert.equal(file.filter((q) => /^point \d of half/.test(q.label)).length, 6);
  const numbers = (e: MotorDesign) => [...acrossOf(e, 0.4 * e.grainLength, 5).svg.matchAll(/>(\d+)<\/text>/g)].map((m) => +m[1]); assert.deepEqual(numbers(d), [1, 2, 3]); assert.deepEqual(numbers(SANDBOX), []); assert.deepEqual(new Set(numbers(startFrom(HAND0, 'wheel'))), new Set([1, 2, 3, 4]));
  // the cut along the axis goes through an arm above it, and through a ridge below: as for the star that it was drawn from
  for (const s of [1, -1] as const) assert.deepEqual(runs(HAND0, chargeOf(HAND0), s).flatMap((q) => q.line.map((v) => v.map(Math.round))), runs(SANDBOX, chargeOf(SANDBOX), s).flatMap((q) => q.line.map((v) => v.map(Math.round))));
  // the search opens the board
  assert.ok(['draw', 'sketch', 'drawing board'].every((q) => search(entriesOf(SANDBOX, null), q)[0].draw));
});

test('a link brings every point of a drawn port back', () => {
  const r = lcg(23); for (let i = 0; i < 80; i++) { const d = anyMotor(r), e = readDesign(JSON.parse(JSON.stringify(d)))!; assert.deepEqual(e.port, d.port); assert.deepEqual(setCorners(d, handOf(d).pts).port, d.port); } assert.ok(PORTS.drawn); assert.equal(fire(HAND0, { tempC: 20, holds: true }, burnBackOf(HAND0)).burst, null);
});

test('a round bore that is drawn burns like a round bore, up to the moment when the flame is at the case', () => {
  for (const od of [56.4, 141, 188, 235, 310.2]) { const of = (port: Port) => burnBack({ od, length: 900, segments: 1, burningEnds: 0, port }).steps, d = 0.42 * od, top = (s: { burnArea: number }[]) => Math.max(...s.map((q) => q.burnArea)); close(top(of({ kind: 'drawn', arms: 6, pts: [[0, d / 2], [1, d / 2]], curve: true })), top(of({ kind: 'circular', d })), 5e-4, `${od} mm`); }
});

test('the last drawing comes back on a motor of another size with whole steps, and a link keeps it', () => {
  const from = (D: number, pts: [number, number][], round: number) => { const d = setPort(setField(SANDBOX, 'caseOd', D, true, true), 'drawn'); return setRound(setCorners(d, pts, false), round); };
  for (const [D, to] of [[333, 457], [400, 80], [200, 47], [63, 1000]]) { const k = D / 200, was = from(D, [[0, 66 * k], [0.4, 61.3 * k], [1, 27.7 * k]], 6.7 * k), d = broughtTo(setField(SANDBOX, 'caseOd', to, true, true), was), p = handOf(d), q = handOf(was);
    for (const v of [...p.pts.map((c) => c[1]), p.round!]) assert.ok(String(v).length <= 6, `${D} to ${to}: ${v}`); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(d)))!), idOf(d), `${D} to ${to}`); p.pts.forEach((c, i) => assert.ok(Math.abs(c[1] - (q.pts[i][1] * to) / D) <= 0.051, `${D} to ${to}, point ${i + 1}`)); }
});
