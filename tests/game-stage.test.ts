// The sums behind the picture of the game: camera fit, bands of the burn map, names beside the exploded motor, picture quality,
// the memory of the burn-back, and the reason after a burst.
import test from 'node:test';
import assert from 'node:assert/strict';
import { burnBack } from '../src/lib/grain.ts';
import { bandOf, behind, fitView, freeParts, makePace, secs, sizeLines, spread, SLOW, thinned, topStep, type Body, type Inset, type V3 } from '../src/lib/game/view.ts';
import { CONTRACT, SANDBOX, burnBackOf, nameIt, paintIt, randomDesign, setField } from '../src/lib/game/contract.ts';
import { fire, grainOf, LOOK_MOTOR, type FiringConditions, type MotorDesign } from '../src/lib/game/motor.ts';
import { marginOf, sayWhy, whyItBurst } from '../src/lib/game/repair.ts';

const rng = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
/** Where a point falls in the picture, px from the middle of the free part, for a camera that looks from pos to target. */
const seen = (p: V3, pos: V3, target: V3, fov: number, H: number) => {
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const f = unit(sub(target, pos)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), v = sub(p, pos), k = H / 2 / Math.tan((fov * Math.PI) / 360) / dot(v, f); return { x: dot(v, r) * k, y: dot(v, u) * k, z: dot(v, f) };
};

test('the camera fit keeps every point inside the free part, and fills it', () => {
  const r = rng(11), W = 856, H = 630, fov = 34;
  for (let n = 0; n < 200; n++) {
    const points = Array.from({ length: 30 }, (): V3 => [(r() - 0.5) * 1.6, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5]), toward: V3 = [r() - 0.5, r() * 0.8, 0.2 + r()], keep: Inset = { l: 200 * r(), r: 300 * r(), t: 150 * r(), b: 150 * r() };
    const v = fitView(points, toward, fov, W, H, keep), at = points.map((p) => seen(p, v.pos, v.target, fov, H)), hw = (W - keep.l - keep.r) / 2, hh = (H - keep.t - keep.b) / 2, mx = Math.max(...at.map((q) => Math.abs(q.x))) / hw, my = Math.max(...at.map((q) => Math.abs(q.y))) / hh;
    assert.ok(mx <= 1 + 1e-6 && my <= 1 + 1e-6 && at.every((q) => q.z > 0), `${n}: ${mx}, ${my}`); assert.ok(Math.max(mx, my) > 1 - 1e-6, `${n}: not as near as it can be`);
  }
});

test('the free parts of a picture lie clear of every card', () => {
  const cards = [{ x0: 0, y0: 0, x1: 856, y1: 60 }, { x0: 506, y0: 430, x1: 844, y1: 618 }, { x0: 12, y0: 500, x1: 292, y1: 618 }], all = freeParts(856, 630, cards); assert.ok(all.length > 1);
  for (const q of all) for (const c of cards) assert.ok(c.x1 <= q.l || c.x0 >= 856 - q.r || c.y1 <= q.t || c.y0 >= 630 - q.b);
  assert.deepEqual(freeParts(300, 300, [{ x0: 0, y0: 0, x1: 300, y1: 300 }]), [{ l: 0, t: 0, r: 0, b: 0 }]); // nothing is free: use it all
  assert.deepEqual(freeParts(520, 430, [{ x0: 0, y0: 0, x1: 520, y1: 110 }, { x0: 170, y0: 190, x1: 508, y1: 418 }]), [{ l: 0, t: 110, r: 0, b: 0 }]); // a strip of a quarter is not enough: go behind the card, not behind the tools
});

test('the size lines stand clear of the motor, and are seen at their full length from every side', () => {
  const o: Body = { x0: -0.55, x1: 0.68, tail: 0.055, wide: { x: 0.5, r: 0.118 }, case: { x: -0.48, r: 0.1 }, k: 1 }, len = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), r = rng(7); let end = 0;
  for (let n = 0; n < 400; n++) {
    const eye: V3 = [6 * (r() - 0.5), 4 * (r() - 0.4), 6 * (r() - 0.5)]; if (Math.hypot(eye[1], eye[2]) < 0.4 && Math.abs(eye[0]) < 1.4) continue; const all = sizeLines(o, eye), mid = (o.x0 + o.x1) / 2, s = [eye[0] - mid, eye[1], eye[2]].map((v) => v / Math.hypot(eye[0] - mid, eye[1], eye[2]));
    for (const { key, a, b, ext } of all) {
      const want = key === 'length' ? 1.23 : key === 'dia' ? 0.236 : 0.2, d = [0, 1, 2].map((i) => (b[i] - a[i]) / len(a, b)); assert.ok(Math.abs(len(a, b) - want) < 1e-9, `${key} ${len(a, b)}`); assert.equal(ext.length, 2);
      if (Math.hypot(s[1], s[2]) > 0.15) assert.ok(Math.abs(d[0] * s[0] + d[1] * s[1] + d[2] * s[2]) < 0.966 && (key === 'length' || Math.abs(d[1] * s[1] + d[2] * s[2]) < 1e-9), `${key} runs away from the eye`);
      for (let i = 0; i <= 10; i++) { const p = [0, 1, 2].map((j) => a[j] + (i / 10) * (b[j] - a[j])), rad = Math.hypot(p[1], p[2]); assert.ok(rad > 0.118 + 0.01 || p[0] < o.x0 - 0.01 || p[0] > o.x1 + 0.01, `${key} lies in the motor`); }
      for (const [p, q] of ext) assert.ok(Math.min(len(q, a), len(q, b)) < 0.025, 'each thin line runs just past the end of its size line'); // 18 mm at a case of 200 mm
    }
    if (!all.some((l) => l.key === 'length')) { end++; assert.ok(all.some((l) => l.key === (eye[0] > mid ? 'dia' : 'case')), 'the nearer end has its size'); } else assert.equal(all[0].key, 'length');
  }
  assert.ok(end > 5); assert.deepEqual([-3, 3].map((x) => sizeLines(o, [x, 0.01, 0.01]).map((l) => l.key).join()), ['case', 'dia']); // from either end the other one is hidden
  assert.ok(behind(o, [-3, 0, 0], [0.5, 0.05, 0]) && !behind(o, [-3, 0, 0], [0.5, 0.3, 0]) && !behind(o, [0.2, 0.5, 1.5], [0.5, 0, 0]));
});

test('the burn map has 7 to 17 bands for every burn time', () => {
  for (let t = 0.02; t < 400; t *= 1.01) { const n = t / bandOf(t); assert.ok(n > 6.7 && n <= 17, `${t} s: ${n} bands`); }
  assert.equal(bandOf(8), 0.5); assert.equal(bandOf(1.6), 0.1); assert.equal(secs(0.5), '0.5 s'); assert.equal(secs(2), '2 s');
});

test('names beside the motor stay in order, apart and inside the picture', () => {
  const r = rng(5);
  for (let n = 0; n < 200; n++) {
    const names = Array.from({ length: 1 + Math.floor(5 * r()) }, () => ({ at: 800 * r(), w: 50 + 60 * r() })), x = spread(names, 8, 792), order = names.map((_, i) => i).sort((a, b) => names[a].at - names[b].at);
    order.forEach((i, k) => { assert.ok(x[i] >= 8 - 1e-6 && x[i] + names[i].w <= 792 + 1e-6); if (k) assert.ok(x[i] - x[order[k - 1]] - names[order[k - 1]].w >= 8 - 1e-6); });
  }
  const tight = spread(Array.from({ length: 6 }, () => ({ at: 150, w: 90 })), 8, 292); assert.ok(tight.every((v) => v >= 8 - 1e-6 && v + 90 <= 292 + 1e-6)); // more than fits
});

test('the picture quality steps down when it helps, and only then', () => {
  const play = (cost: (s: string) => number) => { const p = makePace('high'); let steps = 0; for (let i = 0; i < 2000; i++) if (p.frame(cost(p.step))) steps++; return { p, steps }; };
  assert.equal(play(() => 16).p.step, 'high'); // smooth
  assert.equal(play((s) => ({ ultra: 60, high: 38, medium: 24, low: 12 })[s]!).p.step, 'low');
  assert.equal(play((s) => (s === 'high' ? 30 : 15)).p.step, 'medium');
  const slow = play(() => 33.3); assert.equal(slow.p.step, 'high'); assert.ok(slow.p.heldAt > SLOW); // a screen of 30 a second: a lower quality would not help
  const far = makePace('ultra'); for (let i = 0; i < 90; i++) far.frame(far.step === 'ultra' ? 120 : 15); assert.equal(far.step, 'medium'); // very slow: two steps at once
  const p = makePace('high'); for (let i = 0; i < 2000; i++) { p.frame(i % 60 < 20 ? 400 : 16); } assert.equal(p.step, 'high'); // a few slow frames are no reason
});

test('a computer that is far too slow for the quality does not wait for sixty frames', () => {
  const secs = (ms: number, more: (p: ReturnType<typeof makePace>, i: number) => void = () => {}) => { const p = makePace('ultra'); let t = 0; for (let i = 0; i < 500 && p.step === 'ultra'; i++) { more(p, i); p.frame(ms); t += ms / 1000; } return t; };
  assert.ok(secs(120) < 3); assert.ok(secs(500) < 9); assert.ok(secs(2000) < 15); assert.ok(secs(40) < 3); // sixty of half a second are 35 s
  assert.ok(secs(500, (p, i) => { if (i % 5 === 4) p.rest(2, true); }) < 16); assert.ok(secs(500, (p, i) => { if (i % 5 === 4) p.rest(2); }) > 100); // short looks at the bench, with pauses between them, count together. A new motor begins again
  const p = makePace('ultra'); for (let i = 0; i < 30; i++) p.frame(16); for (let i = 0; i < 20; i++) p.frame(400); assert.equal(p.step, 'ultra'); // it was smooth: a hold-up is no reason
  const again = makePace('medium', 60, 'ultra'); assert.equal(again.step, 'medium'); assert.equal(again.first, 'ultra');
});

test('the burn-back is kept as long as the charge stays the same', () => {
  const d = SANDBOX, a = burnBackOf(d); for (const e of [setField(d, 'throatD', 45, true), setField(d, 'exitD', 130, true), paintIt(nameIt(d, 'Test'), 'white'), { ...d, dome: 0.8 }]) assert.equal(burnBackOf(e), a);
  for (const e of [setField(d, 'grainLength', 800, true, false), setField(d, 'wall', 2, true), { ...d, ends: 1 as const }]) { const b = burnBackOf(e); assert.notEqual(b, a); assert.deepEqual(b, burnBack(grainOf(e), 160, 240)); }
  assert.notEqual(burnBackOf(d, 160), a); assert.equal(burnBackOf(d).steps.length, a.steps.length);
});

test('after a burst, each size that is given holds the same firing with the burst factor', () => {
  const thin: MotorDesign = { ...SANDBOX, wall: 0.55 }, r = rng(3), cases: [MotorDesign, FiringConditions][] = [[thin, { tempC: 20 }], [thin, { tempC: 60 }], [{ ...LOOK_MOTOR, throatD: 24 }, { tempC: 20 }], [SANDBOX, { tempC: 60, cracks: { count: 12, depth: 50 } }], [SANDBOX, { tempC: 20, weldFlaw: 0.9 * SANDBOX.wall }], [setField({ ...SANDBOX, bolts: { n: 6, size: 6, cls: '8.8' } }, 'throatD', 36, true), { tempC: 20 }]];
  while (cases.length < 26) cases.push([randomDesign(r), { tempC: Math.round(-40 + 100 * r()) }]); let burst = 0, fixed = 0;
  for (const [d, c] of cases) {
    if (!fire(d, c, burnBackOf(d)).burst) continue; burst++; const w = whyItBurst(d, c); assert.ok(w.peak >= w.holds && Number.isFinite(w.holds), `${w.peak} ${w.holds}`); if (w.repairs.length) fixed++;
    for (const q of w.repairs) assert.ok(marginOf(q.design, c).k >= CONTRACT.burstFactor - 1e-9, `${q.text}: ${marginOf(q.design, c).k}`); assert.match(sayWhy(w), /on its way to [\d.]+ MPa/); assert.doesNotMatch(sayWhy(w), /NaN|undefined|Infinity/);
  }
  assert.ok(burst >= 5, `${burst} bursts`); assert.ok(fixed >= burst - 2, `${fixed} of ${burst} have a repair`);
});
test('Automatic begins with the best on a computer, and with what the memory of a phone or a tablet can hold on those', () => {
  for (const gpu of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti)', 'ANGLE (Intel, Intel(R) UHD Graphics 620)', 'Apple M2', 'unknown']) assert.equal(topStep(gpu, 1366, 768, false), 'ultra', gpu);
  for (const gpu of ['Google SwiftShader', 'llvmpipe (LLVM 15)', 'ANGLE (Microsoft, Microsoft Basic Render Driver)']) assert.equal(topStep(gpu, 1920, 1080, false), 'low', gpu);
  for (const [w, h] of [[360, 640], [390, 844], [844, 390], [915, 412], [932, 430]]) assert.equal(topStep('Apple GPU', w, h, true), 'low', `${w} × ${h}`); // on its side a phone is wider than 800 px and still a phone
  assert.equal(topStep('Apple GPU', 1180, 820, true), 'high'); assert.equal(topStep('Mali-G57', 1280, 800, true), 'medium'); assert.equal(topStep('ANGLE (Intel, Iris Xe)', 1440, 900, false), 'ultra');
});
test('a large window on a computer without a graphics card is drawn with fewer points, and nothing else is', () => {
  assert.equal(thinned(0, 1900, 1000), 1); assert.equal(thinned(40, 1900, 1000), 1); assert.equal(thinned(200, 390, 338), 1); assert.equal(thinned(200, 1900, 1000), 0.6); const k = thinned(90, 1000, 800); assert.ok(Math.abs(k * k * 8e5 - 5e5) < 1, `${k}`);
  const p = makePace('low'); for (let i = 0; i < 400 && !p.done; i++) p.frame(100); assert.ok(p.done); assert.equal(p.last, 100);
});
