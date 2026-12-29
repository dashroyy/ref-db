// The thrust curve of the day: can it be drawn, on every day to come, and is the distance what the page says it is?
import test from 'node:test';
import assert from 'node:assert/strict';
import { burnBackOf, readDesign } from '../src/lib/game/contract.ts';
import { bestOf, curveIn, dayPort, dayStart, dayText, offBy, putDay, readDays, sayDays, sayOff } from '../src/lib/game/daycurve.ts';
import { STARTS, addCorner, degOf, handOf, liveOf, moveCorner, radiiOf, setArms, setCurve, setRound, shareOf, startFrom, type Hand } from '../src/lib/game/handport.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';

const T0 = Date.UTC(2026, 11, 25), dateAt = (i: number) => new Date(T0 + 864e5 * i).toISOString().slice(0, 10), firing = (d: MotorDesign) => fire(d, { tempC: 20, holds: true }, burnBackOf(d));
/** The port `p` made on the board, from the round bore that the day begins with: only with the keys and boxes that a player has. `mm`, `deg`: how finely the points are set. */
function drawIt(from: MotorDesign, p: Hand, mm: number, deg: number): { d: MotorDesign; stops: string[] } {
  const stops: string[] = [], step = (v: number, g: number) => +(Math.round(v / g) * g).toFixed(1); let d = setCurve(setArms(from, p.arms), !!p.curve); const last = p.pts.length - 1, [lo, hi] = radiiOf(d), rad = (r: number) => Math.min(hi, Math.max(lo, step(r, mm)));
  for (let i = 1; i < last; i++) { const got = addCorner(d, p.pts[i][0]); assert.ok(got, 'there is room for the point'); d = got.d; }
  const put = (i: number) => { const share = i && i < last ? shareOf(p, step(degOf(p, p.pts[i][0]), deg)) : p.pts[i][0], m = moveCorner(d, i, share, rad(p.pts[i][1])); d = m.d; return m.stop; };
  for (let i = 0; i <= last; i++) put(i); for (let i = 0; i <= last; i++) { const s = put(i); if (s) stops.push(`point ${i + 1}: ${s}`); } if (p.round) d = setRound(d, p.round); return { d, stops };
}

test('every curve of the next 400 days is that of a port which can be drawn with the points, arms and boxes of the board', () => {
  const ports = new Set<string>(); let far = 0;
  for (let i = 0; i < 400; i++) {
    const date = dateAt(i), goal = dayPort(date), p = handOf(goal), from = dayStart(date); assert.equal(from.throatD, goal.throatD); assert.equal(from.grainLength, goal.grainLength); assert.notEqual(JSON.stringify(from.port), JSON.stringify(goal.port));
    const { d, stops } = drawIt(from, p, 0.1, 0.1); assert.deepEqual(stops, [], `${date}: nothing stops a point`); assert.deepEqual(handOf(d).pts.map(([, r]) => r), p.pts.map(([, r]) => r), date);
    const off = offBy(firing(d), firing(goal)); assert.ok(off < 0.005, `${date}: ${(100 * off).toFixed(2)}% off, ${JSON.stringify(p)}`); far = Math.max(far, off); ports.add(JSON.stringify(p));
    const f = firing(goal); assert.ok(f.peak > 5 && f.peak < 9.5, `${date}: ${f.peak} MPa`);
  }
  assert.equal(ports.size, 400, 'no two days alike');
});

test('a hand on the usual grid comes close, and a shape of the board alone does not', () => {
  for (let i = 0; i < 400; i += 16) { const date = dateAt(i), goal = dayPort(date), f = firing(goal), off = offBy(firing(drawIt(dayStart(date), handOf(goal), 1, 1).d), f); assert.ok(off < 0.1, `${date}: ${(100 * off).toFixed(1)}% off on whole mm and degrees`);
    if (i % 32 === 0) for (const s of STARTS) { const o = offBy(firing({ ...goal, port: startFrom(goal, s.key).port }), f); assert.ok(o > 0.03, `${date}: ${s.key} is ${(100 * o).toFixed(1)}% off as it comes`); } }
});

test('the distance is the area between the curves over the area under the target', () => {
  const box = (F: number, t: number) => ({ frames: [{ t: 0, F }, { t, F }] }) as never; const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 2e-3, `${a} against ${b}`);
  near(offBy(box(10, 4), box(10, 4)), 0); near(offBy(box(11, 4), box(10, 4)), 0.1); near(offBy(box(9, 4), box(10, 4)), 0.1); near(offBy(box(10, 5), box(10, 4)), 0.25); near(offBy(box(10, 3), box(10, 4)), 0.25); near(offBy(box(0, 4), box(10, 4)), 1);
  for (const [a, b] of [[0, 0.02], [0.02, 0.05], [0.05, 0.1], [0.1, 0.5]]) assert.notEqual(sayOff(a), sayOff(b));
});

test('the same curve for everybody on a date, and only for a date', () => { const a = JSON.stringify(dayPort('2027-03-01')); for (let i = 0; i < 12; i++) dayPort(dateAt(i)); assert.equal(JSON.stringify(dayPort('2027-03-01')), a); assert.throws(() => dayPort('2027-02-30')); assert.throws(() => dayPort('today')); });

test('the browser keeps the best port of a day, and nothing broken comes back', () => {
  const date = dateAt(0), p = handOf(dayPort(date)); let v = putDay({}, date, 0.2, p); assert.equal(putDay(v, date, 0.3, null), v, 'a worse one changes nothing'); v = putDay(v, date, 0.05, p); assert.equal(v[date].off, 0.05); assert.deepEqual(readDays(JSON.stringify(v)), JSON.parse(JSON.stringify(v)));
  const back = bestOf(v, date)!; assert.ok(offBy(firing(back), firing(dayPort(date))) < 1e-6); assert.equal(liveOf(back).d.throatD, dayPort(date).throatD); assert.match(sayDays(v, date), /^Best today 5\.0% off\.$/); assert.match(sayDays(v, dateAt(1)), /^Not drawn yet today\. 1 day drawn before\.$/); assert.equal(sayDays({}, date), '');
  for (const bad of [null, '', '7', '[]', '{"x":1}', '{"2026-12-25":{"off":"a"}}', '{"2026-12-25":null}']) assert.deepEqual(readDays(bad), {}); for (const port of [null, 5, { kind: 'end' }, { kind: 'drawn' }]) { const d = bestOf({ [date]: { off: 0.1, port } }, date); assert.ok(!d || readDesign(d), JSON.stringify(port)); }
});

test('a result that is sent to a friend opens the curve of its day, and nothing else does', () => {
  const s = dayText('25 December', '2026-12-25', 0.0132, 'https://example.org/game/'); assert.equal(s, 'Thrust curve of 25 December: my port is 1.3% off.\nRocket Engineer Simulator 2027, https://example.org/game/#curve=2026-12-25');
  const at = (h: string, today = '2027-01-10') => curveIn(h, today); assert.equal(at(s.slice(s.indexOf('#'))), '2026-12-25'); assert.equal(at('#curve=2027-01-10'), '2027-01-10');
  for (const h of ['', '#still', '#curve', '#curve=', '#curve=2027-01-11', '#curve=2026-12-24', '#curve=2027-02-30', '#curve=2027-01-05x', '#c=3-abc', '#d=2027-01-05']) assert.equal(at(h), null, h);
});
