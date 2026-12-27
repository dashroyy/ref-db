import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/lib/game/acoustics.ts';
import { SOUNDS, BIRDS, JETS, JET_HZ, TORN, drops, filter, jetFor, jetNoise, valley, type Made } from '../src/game/sound/make.ts';
import { burnBackOf } from '../src/lib/game/contract.ts';
import { LOOK_MOTOR, fire, type MotorDesign } from '../src/lib/game/motor.ts';

const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a}, not ${b}`);
const rising = (v: number[], what: string) => v.slice(1).forEach((x, i) => assert.ok(x >= v[i], `${what}: ${v.map((q) => q.toPrecision(4)).join(' ')}`)), all = <T,>(g: Made<T>): T => { let q = g.next(); while (!q.done) q = g.next(); return q.value; };
const heard = (o: Partial<A.Heard> = {}): A.Heard => ({ dB: 147, hz: 400, core: 2.2, dist: 6, share: 1, slow: 1, humidity: 50, inside: false, ...o });
const SR = 24000, rms = (d: Float32Array, a = 0, b = d.length) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
/** Strength of one pitch in a row of samples (Goertzel, over many short pieces). */
const tone = (d: Float32Array, f: number, n = 2048) => { let all = 0, m = 0; const k = 2 * Math.cos((2 * Math.PI * f) / SR); for (let i = 0; i + n < d.length; i += n) { let a = 0, b = 0; for (let j = 0; j < n; j++) { const c = d[i + j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / n)) + k * a - b; b = a; a = c; } all += a * a + b * b - k * a * b; m++; } return all / m; };

test('a louder motor is played louder, but never more than 6 dB above the sample motor', () => {
  rising([60, 110, 130, 140, 147, 150, 160, 200].map(A.played), 'played'); assert.equal(A.played(A.REF), 0); assert.equal(A.played(A.REF - 20), -10); assert.ok(A.played(250) <= 6 && A.played(0) >= -34);
  assert.equal(A.jetMix(heard({ share: 0 })).soft, 0); rising([0.01, 0.1, 0.5, 1].map((share) => A.jetMix(heard({ share })).soft), 'with the thrust');
  for (const dB of [40, 147, 300]) for (const hz of [1, 400, 1e5]) for (const dist of [0, 6, 1e3]) for (const slow of [0, 0.12, 1]) for (const v of Object.values(A.jetMix(heard({ dB, hz, dist, slow })))) assert.ok(Number.isFinite(v) && v >= 0, `${dB} dB, ${hz} Hz, ${dist} m, ${slow}: ${v}`);
});

test('the air takes the treble as ISO 9613-1 says', () => {
  for (const [f, perKm] of [[1000, 4.98], [2000, 9.02], [4000, 22.9], [8000, 76.6]]) near(A.airLoss(f, 70, 20) * 1000, perKm, 0.03, `${f} Hz at 20 °C and 70%`);
  assert.ok(A.airLoss(8000, 20) > A.airLoss(8000, 80)); rising([100, 40, 19, 12, 6, 2].map((d) => A.brightTo(d)), 'brighter when closer'); rising([60, 25, 12, 4, 1].map((dist) => A.jetMix(heard({ dist })).wide), 'wider when closer');
});

test('a small motor roars, a big one tears, and a large nozzle is heard lower', () => {
  const small = A.jetMix(heard({ dB: 128 })), big = A.jetMix(heard({ dB: 156 })); assert.ok(small.torn < small.soft && big.torn > big.soft && big.tear > 5 * small.tear);
  // and a small one is not plain noise: a third of it is torn, however soft it is, and the two together are as strong as before
  for (const dB of [100, 118, 125]) { const m = A.jetMix(heard({ dB })), was = A.jetMix(heard({ dB: 156 })); near(m.torn ** 2 / (m.soft ** 2 + m.torn ** 2), 0.96 * A.ROUGH, 0.02, `${dB} dB`); assert.ok(m.torn > 0.6 * m.soft && m.tear > 0 && m.tear < was.tear); } assert.equal(A.crackle(120, 1), A.ROUGH); assert.equal(A.crackle(170, 1), 1); rising([120, 141, 148, 152, 158, 170].map((dB) => A.crackle(dB, 1)), 'crackle');
  assert.ok(A.jetMix(heard({ hz: 150 })).low > A.jetMix(heard({ hz: 900 })).low && A.jetMix(heard({ hz: 1200 })).torn < 0.7 * A.jetMix(heard({ hz: 400 })).torn); assert.equal(A.jetMix(heard({ hz: 400 })).peak, 400); // the pitch of the model is the pitch that is played
  assert.ok(A.jetMix(heard({ dist: 8, inside: true })).tear > A.jetMix(heard({ dist: 8 })).tear);
  const loud = (o: Partial<A.Heard>) => { const m = A.jetMix(heard(o)); return 20 * Math.log10(Math.hypot(m.soft, m.torn)); }, close = loud({ dB: 164, dist: 1 }) - loud({ dB: 147, dist: 7 }); assert.ok(close > 0 && close < 3, `${close}`); // close up it is louder, but a burst still has room above it
});

/** Three motors as the wide view hears them: 40 mm, 200 mm and a metre. The camera stands so that each fills the picture, and the loudness there is almost the same. */
const SIZES = [{ dB: 137, hz: 4014, core: 0.29, dist: 1.1 }, { dB: 138, hz: 544, core: 2.2, dist: 4.4 }, { dB: 137, hz: 79, core: 15.6, dist: 32.4 }];
test('a larger motor is played louder, and nobody hears it get softer on the way to the nozzle', () => {
  const loud = (o: Partial<A.Heard>) => { const m = A.jetMix(heard(o)); return 20 * Math.log10(Math.hypot(m.soft, m.torn)); }, [small, mid, big] = SIZES.map(loud); assert.ok(mid > small + 1.5 && big > mid + 2.5, `${small} ${mid} ${big}`);
  for (const s of SIZES) { const at = (k: number) => loud({ ...s, dist: s.dist * k }), full = A.jetMix(heard({ ...s, dist: s.dist / 3 })), far = A.jetMix(heard({ ...s, dB: s.dB - 12, dist: s.dist * 4 })); rising([1, 0.7, 0.5, 0.3, 0.2].map(at), `${s.dist} m`); assert.ok(at(0.2) - at(1) < 4, 'and there is room for a burst'); assert.ok(full.wide > far.wide + 0.2 && full.low / full.soft > far.low / far.soft, 'close by is measured by the size of the jet'); }
  assert.ok(A.jetMix(heard(SIZES[2])).tear > A.jetMix(heard(SIZES[1])).tear && A.jetMix(heard(SIZES[0])).low < 0.2 * A.jetMix(heard(SIZES[1])).low, 'a big one tears, and a tiny one has nothing that could rumble');
});

test('slow time is heard lower, and never faster than it is', () => {
  rising([0, 0.05, 0.12, 0.25, 0.5, 1].map(A.slowed), 'slowed'); assert.equal(A.slowed(1), 1); assert.equal(A.slowed(15), 1); const q = A.jetMix(heard({ slow: 0.25 })), v = A.jetMix(heard()); assert.ok(q.peak < 0.7 * v.peak && q.bright < v.bright && q.torn < v.torn);
});

test('ignition: a fast rise cracks, a slow one thumps', () => {
  const port = burnBackOf(LOOK_MOTOR).steps[0].portArea, small = A.riseTime({ ...LOOK_MOTOR, throatD: 60 }, port), mid = A.riseTime(LOOK_MOTOR, port), wide = A.riseTime(LOOK_MOTOR, 2 * port); assert.ok(small < mid && mid < wide && mid > 0.005 && mid < 0.08, `${small} ${mid} ${wide}`);
  const fast = A.ignition(0.008, false), slow = A.ignition(0.08, false), calm = A.ignition(0.008, true); assert.ok(fast.crack > 1.8 * slow.crack && fast.hz > slow.hz && calm.crack < 0.5 * fast.crack && calm.thump < fast.thump);
});

test('the charge flutters and hisses only when the pressure is gone', () => {
  assert.equal(A.flutter(5).depth, 0); assert.ok(A.flutter(0.4).depth > 0.5);
  const f = fire(LOOK_MOTOR, { tempC: 20 }), a = A.pushAt(f, 1), b = A.pushAt(f, f.burnTime - 0.01); assert.ok(a.share > 0.5 && a.share <= 1 && b.share < 0.05 && b.p < a.p); assert.equal(A.ticks(0.5), 0); assert.ok(A.ticks(6) > 1.5 && A.ticks(90) < 0.1);
});

test('the hiss of the last gas is loudest when the thrust has gone, and nothing comes back after it', () => {
  const small = { ...LOOK_MOTOR, caseOd: 100, insulation: 2.6, grainLength: 260, port: { kind: 'circular', d: 40 }, throatD: 14, exitD: 38 } as MotorDesign;
  for (const d of [LOOK_MOTOR, { ...LOOK_MOTOR, throatD: 55 }, { ...LOOK_MOTOR, throatD: 38 }, small]) {
    const f = fire(d, { tempC: 20, holds: true }), { top, fades, gone } = A.endOf(f), at = (t: number) => A.lastGas(f, t), h = 0.005; assert.ok(top > 100 && fades > 0.4 * f.burnTime && fades <= gone && gone <= f.burnTime, `${fades} ${gone} ${f.burnTime}`); assert.equal(at(0.5 * fades), 0); assert.ok(at(gone + h) > 0.45 && at(f.burnTime + 7) < 0.01);
    for (let t = fades; t < f.burnTime + 4; t += h) { const was = at(t - h), now = at(t); assert.ok(t < gone + h || now < was, `grows again at ${t}`); if (gone - fades > 0.1) assert.ok(Math.abs(now - was) < 0.06, `jumps at ${t}: ${was} ${now}`); } // the sound has no jump at the end of the burn either
  }
  assert.equal(A.lastGas({ ...fire(LOOK_MOTOR, { tempC: 20 }), burst: { t: 2, p: 9, y: 0 } }, 20), 0); // a burst leaves nothing that could hiss
  const p = [-0.1, 0.1, 1, 2.3].map(A.puffs); rising(p.map((q) => -q.g), 'puffs grow weaker'); rising(p.map((q) => q.wait[0]), 'and rarer'); assert.equal(A.puffs(3).g, 0); assert.ok(p.every((q) => q.wait[0] < q.wait[1]));
});

test('a wave that grows is heard, one that dies out only colours the roar', () => {
  assert.ok(A.ring(-700) < 0.005 && A.ring(0) < 0.13 && A.ring(60) > 0.7); rising([-400, -50, -5, 0, 5, 50, 500].map(A.ring), 'ring'); let v = 0; for (let i = 0; i < 300; i++) v = A.swell(v, 60, 1 / 60); near(v, A.ring(60), 0.02, 'gets there');
  const mode = (f: number, rate: number) => ({ f, rate }) as never, two = A.loudest([mode(500, -10), mode(900, 30), mode(20, 99), mode(700, 5)]); assert.deepEqual(two.map((m) => m.f), [900, 700]);
});

test('the wave of a burst weakens with distance and grows with the gas', () => {
  const b = A.blast(8, 6, 6); assert.ok(b.tnt > 0.01 && b.tnt < 0.2 && b.kPa > 1 && b.kPa < 30 && b.plus > 5e-4 && b.plus < 0.01, JSON.stringify(b)); assert.ok(A.blast(8, 6, 20).kPa < b.kPa && A.blast(16, 6, 6).kPa > b.kPa && A.blast(8, 6, 20).plus > b.plus);
});

test('the valley answers: close walls first, hills last and dull', () => {
  const e = A.echoes([0.7, 0], [1.5, 6]); assert.equal(e.length, A.PLACE.length); rising(e.map((q) => q.late), 'one after the other'); assert.ok(e[0].late > 0.03 && e.at(-1)!.late > 1.5 && e[0].top > 6 * e.at(-1)!.top); for (const q of e) assert.ok(q.gain > 0 && q.gain < 0.1 && Math.abs(q.pan) <= 1);
  const near2 = A.echoes([0, 0], [0, 6], [{ x: 0, z: -34.3, loss: 0, smear: 0, top: 9000 }])[0]; near(near2.late, 0.2, 1e-9, 'a wall 34.3 m behind the stand');
  const [a, b] = all(valley(SR, e)), energy = (d: Float32Array, i: number, j: number) => { let t = 0; for (let k = Math.round(i * SR); k < j * SR && k < d.length; k++) t += d[k] ** 2; return t; }; near(energy(a, 0, 9) + energy(b, 0, 9), 1, 0.01, 'energy'); assert.ok(energy(a, 0, 0.5) > energy(a, 0.5, 1) && energy(a, 0.5, 1.5) > energy(a, 2.5, 3.4) && energy(a, 0, 0.02) === 0);
});

test('the siren is a heavy rotor: it winds up slowly, wails, and has its full voice in the last second', () => {
  assert.ok(A.LEAD >= 5 && A.LEAD <= 7 && A.LAST < 1.5 && A.SIREN in A.SIRENS); const semis = (a: number, b: number) => 12 * Math.log2(a / b);
  for (const [name, v] of Object.entries(A.SIRENS) as [string, A.SirenVoice][]) {
    const T = Array.from({ length: 1201 }, (_, i) => -A.LEAD + (i * (A.LEAD + 6)) / 1200), w = T.map((t) => A.rotorAt(v, t)), at = (t: number) => A.rotorAt(v, t), top = Math.max(...w);
    assert.equal(at(-A.LEAD - 0.1), 0); assert.equal(v.drive[0][0], -A.LEAD); assert.equal(A.driven(v, -A.LEAD - 0.1), 0); v.drive.forEach(([t, on], i) => assert.ok(t < 0 && on === (i % 2 ? 0 : 1), `${name}: switched on and off in turn`)); assert.equal(A.driven(v, -A.LAST), 1, `${name}: a count that is cut short finds its motor on`); assert.equal(A.driven(v, 0), 0); assert.ok(at(-A.LAST) > 0.8 && at(-0.2) > 0.9 && at(-0.2) > 0.98 * top, `${name}: ${at(-A.LAST)} ${at(-0.2)}`);
    for (let i = 1; i < T.length; i++) { assert.ok(Math.abs(w[i] - w[i - 1]) < 0.02, `${name}: no jump`); if (T[i] > -A.LEAD + 1.5) assert.ok(Math.abs(semis(w[i], w[i - 1])) / 0.01 < (name === A.SIREN ? 9 : 15), `${name}: no quick sweep at ${T[i]}`); } assert.ok(at(-A.LEAD + 0.7) < 0.7 * top && at(5) < 0.25 && at(1) > 0.5, `${name}: slow up, slow down`);
    let low = 1; for (let t = -4.2; t < -1.5; t += 0.01) low = Math.min(low, at(t) / top); if (v.drive.length > 2) assert.ok(low < 0.8 && low > 0.6, `${name}: it falls and rises again, ${low}`); else assert.ok(low > 0.8, `${name}: it holds`); assert.ok(at(-3) > A.rotorAt(v, -3, 0) - 1e-9 && A.rotorAt(v, -5.9, 0.14) > at(-5.9));
  }
  const { wail, heavy } = A.SIRENS, down = semis(wail.hz, heavy.hz); assert.ok(down >= 7 && down <= 12 && heavy.up > wail.up && heavy.rough > wail.rough, `${down} semitones lower`); rising([0, 0.2, 0.5, 0.8, 1].map(A.throws), 'faster is louder'); assert.equal(A.throws(1), 1); assert.equal(A.throws(-1), 0);
});

test('the ports of a rotor give a strong row of harmonics, and their differences a growl between them', () => {
  let n = 7; const chance = () => (n = (n * 48271) % 2147483647) / 2147483647, power = (c: ReturnType<typeof A.chopped>, m: number) => (c.cos[m] ** 2 + c.sin[m] ** 2) / 2, sum = (c: ReturnType<typeof A.chopped>, f: (m: number) => boolean) => Array.from(c.cos, (_, m) => (f(m) ? power(c, m) : 0)).reduce((a, b) => a + b, 0);
  const even = A.chopped([[10, 1]], 0, chance), rough = A.chopped([[10, 1]], 0.3, chance), two = A.chopped([[10, 1], [12, 0.8]], 0.3, chance); for (const c of [even, rough, two]) { near(sum(c, () => true), 1, 1e-4, 'strength'); assert.equal(c.cos[0], 0); }
  assert.ok(sum(even, (m) => m % 10 !== 0) < 1e-9, 'ports that are all alike sound at their own pitch only'); const between = sum(rough, (m) => m % 10 !== 0); assert.ok(between > 0.001 && between < 0.1, `${between}`); assert.ok(sum(two, (m) => m % 10 === 0 || m % 12 === 0) > 0.9);
  assert.ok(sum(even, (m) => m > 10) > 0.15 && power(even, 20) > 0.02 && power(even, 40) > 1e-3, 'the harmonics carry it on a small loudspeaker');
});

test('how loud the siren is, the birds and the clicks of a slider', () => {
  for (const firing of [-40, -30, -26, -24, -22, -20, -10]) { const u = A.sirenUnder(firing), siren = A.FULL + u; assert.ok(u <= 0 && u >= A.LEAST, `${firing}`); if (firing >= A.FULL + A.LEAST + A.GAP) assert.ok(siren <= firing - A.GAP + 1e-9 && siren >= Math.min(A.FULL, firing - 3), `it goes with the firing, a little under it: ${siren} for ${firing}`); else assert.equal(u, A.LEAST, 'and it stays strong with a small motor'); } assert.ok(A.hush(true) > A.hush(false));
  assert.equal(A.detent(5, 5, 0, 10, 1), ''); assert.equal(A.detent(5, 6, 0, 10, 1), 'step'); assert.equal(A.detent(9, 10, 0, 10, 1), 'stop'); assert.equal(A.detent(1, 0, 0, 10, 1), 'stop'); assert.equal(A.detent(10, 9, 0, 10, 1), 'step'); assert.equal(A.detent(12, 13, 0, 100, 1), ''); assert.equal(A.detent(19, 21, 0, 100, 1), 'step'); assert.equal(A.detent(1, 2, 3, 3, 1), '');
});

test('the siren goes with the motor from 40 mm to a metre', () => {
  const [small, mid, big] = SIZES.map((s) => { const firing = A.loudOf(A.jetMix(heard(s))); return { firing, siren: A.FULL + A.sirenUnder(firing) }; }); assert.equal(small.siren, A.FULL + A.LEAST); near(mid.siren, mid.firing - A.GAP, 0.01, 'just under a motor of 200 mm'); assert.equal(big.siren, A.FULL); assert.ok(small.siren < mid.siren && mid.siren < big.siren && big.siren < big.firing);
});

test('a small chamber chuffs and a big one hardly does; a small burst bangs and a big one rolls', () => {
  const c = SIZES.map((s) => A.chuffing(s.core)); assert.deepEqual(A.chuffing(2.2), { g: 1, rate: 1, rare: 1 }); assert.ok(c[0].g > 1 && c[2].g < 0.3 && c[0].rate > 1 && c[2].rate < 0.7 && c[0].rare < 1 && c[2].rare > 2);
  const of = (p: number, V: number, dist: number) => A.bang(A.blast(p, V, dist), dist), small = of(6.8, 0.06, 1.1), mid = of(7.6, 16, 4.1), big = of(5.8, 1530, 32); rising([small.k, mid.k, big.k], 'stronger'); rising([small.long, mid.long, big.long], 'longer'); assert.ok(small.long < 0.7 && mid.long > 0.9 && mid.long < 1.1 && big.long > 1.7); assert.ok(of(7.6, 16, 40).k < 0.75 * mid.k, 'weaker from far away'); for (const [p, V, d] of [[0, 0, 0], [30, 1e5, 0.1], [1, 1, 1e4]]) for (const v of Object.values(of(p, V, d))) assert.ok(Number.isFinite(v) && v > 0);
});

test('volumes that were kept are read back, and nonsense is not', () => {
  for (const t of [null, '', 'x', '[]', 'null', '7', '{"all":"loud","range":null,"on":3}']) assert.deepEqual(A.readVolumes(t), A.VOLUMES, String(t)); const v = { on: false, all: 0, range: 35, place: 5, tools: 100 }; assert.deepEqual(A.readVolumes(JSON.stringify(v)), v); assert.equal(A.readVolumes('{"all":900,"tools":-4}').all, 100); assert.equal(A.readVolumes('{"all":900,"tools":-4}').tools, 0);
  assert.equal(A.gainOf(0), 0); assert.equal(A.gainOf(100), 1); rising([0, 10, 40, 70, 100].map(A.gainOf), 'gain'); assert.ok(A.VOLUMES.tools < A.VOLUMES.place && A.VOLUMES.place < A.VOLUMES.range);
  // a first visit is set for a phone: the master is open and the tools are not 18 dB under the range any more. Whoever had stored the volumes of before keeps them
  assert.deepEqual(A.VOLUMES, { on: true, all: 100, range: 100, place: 90, tools: 75 }); assert.ok(20 * Math.log10(A.gainOf(A.VOLUMES.tools) / A.gainOf(A.VOLUMES.range)) > -6); const old = { on: true, all: 80, range: 100, place: 70, tools: 35 }; assert.deepEqual(A.readVolumes(JSON.stringify(old)), old);
});

test('a stamp is heard on a small loudspeaker: it thumps, and its frame clacks', () => {
  /** The share of the energy of a sound that lies above a pitch, or below it. */
  const share = (d: Float32Array, kind: 'low' | 'high', f: number) => { const a = filter(kind, f, 0.707, SR), b = filter(kind, f, 0.707, SR); let part = 0, whole = 0; for (const v of d) { const y = b(a(v)); part += y * y; whole += v * v; } return part / whole; };
  for (const [name, most] of [['accepted', 0.15], ['returned', 0.08]] as const) { const d = all(SOUNDS[name][0](SR)), high = share(d, 'high', 1000), low = share(d, 'low', 300); assert.ok(high > most && high < 0.3, `${name}: ${high} above 1 kHz`); assert.ok(low > 0.6, `${name}: ${low} below 300 Hz, it is still a thump`); } // measured: 0.20 and 0.10 above 1 kHz (0.01 without the clack), 0.68 and 0.79 below 300 Hz
  const d = all(SOUNDS.accepted[0](SR)), e = all(SOUNDS.returned[0](SR)); assert.ok(share(d, 'high', 1000) > share(e, 'high', 1000), 'the stamp of a batch that comes back is the duller one');
});

/** The sound-power spectrum of chemical rockets per hertz, dB against its top, at these multiples of the peak: NASA SP-8072, section 2.1.2, fig. 5, read off the faired curve. */
const FIG5: [times: number, dB: number][] = [[0.25, -5], [0.5, -1.5], [1, 0], [2.5, -1], [5, -3], [10, -7], [25, -14], [50, -21]];
const level = (d: Float32Array, f: number) => 10 * Math.log10([0.89, 0.94, 1, 1.06, 1.12].reduce((v, k) => v + tone(d, f * k, 4096), 0) / 5);
/** How far a noise with its peak at `hz` is from that curve, dB, at each of its points that the row of samples can hold (and that the filter against a standing push leaves alone). */
const fromFig5 = (d: Float32Array, hz: number) => { const top = (level(d, hz) + level(d, 2.5 * hz) + 1) / 2; return FIG5.filter(([k]) => k * hz > 30 && k * hz <= 0.25 * SR).map(([k, want]) => ({ k, off: level(d, k * hz) - top - want })); };
const fronts = (d: Float32Array) => { let a = 0, b = 0, m = 0; for (let i = 1; i < d.length; i++) m += d[i] - d[i - 1]; m /= d.length; for (let i = 1; i < d.length; i++) { const x = d[i] - d[i - 1] - m; a += x * x; b += x ** 3; } return b / d.length / (a / d.length) ** 1.5; };

test('the noise of the jet has the spectrum that was measured for rockets, and the loud one tears', () => {
  const soft = all(jetNoise(SR, 3, 0, 1)), torn = all(jetNoise(SR, 3, TORN, 2));
  // it was a hump that fell with the square of the pitch on both sides: 6 dB down at an eighth and at eight times the peak. The measured spectrum is far wider above the peak (5.5 dB down at eight times)
  for (const [name, d] of [['soft', soft], ['torn', torn]] as const) { near(rms(d), 0.2, 0.05, 'loudness'); const all5 = fromFig5(d, JET_HZ); assert.ok(all5.length >= 6); for (const { k, off } of all5) assert.ok(Math.abs(off) < 3.5, `${name}: ${off.toFixed(1)} dB from the curve at ${k} times the peak`); const at = (f: number) => tone(d, f) + tone(d, f * 1.06) + tone(d, f * 0.94), top = at(JET_HZ); assert.ok(top > 4 * at(JET_HZ / 8) && top > 2 * at(JET_HZ * 8) && top < 10 * at(JET_HZ * 8), `${at(JET_HZ / 8)} ${top} ${at(JET_HZ * 8)}`); }
  // crackle is heard when the skewness of the slope of the pressure is above 3 or so: sudden fronts, slow falls
  assert.ok(Math.abs(fronts(soft)) < 0.3 && fronts(torn) > 3, `${fronts(soft)} ${fronts(torn)}`);
});

test('a big motor keeps the sudden shocks and a small one does not go round in circles: the noise is made at three pitches', () => {
  assert.ok(JETS.includes(JET_HZ)); assert.deepEqual([49, 79, 340, 786, 2600].map(jetFor), [75, 75, 300, 300, 1200]); for (let hz = 60; hz < 3300; hz *= 1.1) assert.ok(hz / jetFor(hz) >= 0.8 && hz / jetFor(hz) < 4, `${hz} Hz is played at ${hz / jetFor(hz)} times the speed`); // slower than that the treble is gone, and faster the same noise is back within a second
  for (const hz of JETS) for (const steep of [0, TORN]) { const d = all(jetNoise(SR, 3, steep, 12, hz)); near(rms(d), 0.2, 0.05, 'loudness'); for (const { k, off } of fromFig5(d, hz)) assert.ok(Math.abs(off) < 3.5, `${hz} Hz, ${steep ? 'torn' : 'soft'}: ${off.toFixed(1)} dB from the curve at ${k} times the peak`); }
  // behind the peak the strength falls slowly at first and then with the square of the pitch, as measured: from 75 Hz to 3 kHz that is 19 dB (it was 32 with the hump of before, which made a big motor a boom)
  const big = all(jetNoise(SR, 3, TORN, 12, 75)), falls = level(big, 75) - level(big, 3000); assert.ok(falls > 16 && falls < 22, `${falls} dB`);
  // the shocks of a big motor are sudden, those of a middle one are heard, and those of a small one lie above what a loudspeaker plays
  const [low, mid, high] = JETS.map((hz) => fronts(all(jetNoise(SR, 3, TORN, 12, hz)))); assert.ok(low > 5 && mid > 3 && high > 1.2 && high < mid, `${low} ${mid} ${high}`);
});

/** How rough a noise is: how much its power comes and goes between 20 and 150 times a second, against its mean. Even noise of this width has about 0.25. */
const rough = (d: Float32Array) => { const l = filter('low', 150, 0.7, SR), h = filter('high', 20, 0.7, SR), i0 = SR / 2; let a = 0, m = 0; d.forEach((v, i) => { const e = v * v, x = h(l(e)); if (i > i0) { a += x * x; m += e; } }); return Math.sqrt(a / (d.length - i0)) / (m / (d.length - i0)); };
test('a small motor rips: its shocks are too short to be heard one by one, but they come in bunches', () => {
  const soft = all(jetNoise(SR, 3, 0, 22, 1200)), torn = all(jetNoise(SR, 3, TORN, 12, 1200)); assert.ok(rough(soft) < 0.35 && rough(torn) > 0.8, `${rough(soft)} ${rough(torn)}`);
  const mix = soft.map((v, i) => Math.sqrt(1 - 0.96 * A.ROUGH) * v + Math.sqrt(0.96 * A.ROUGH) * torn[i]); assert.ok(rough(mix) > 1.3 * rough(soft), `with only a third of it torn: ${rough(mix)}`); assert.ok(rough(all(jetNoise(SR, 3, TORN, 2))) < 0.6, 'a middle one is torn by its fronts');
});

test('the horn of the count is short, even, and heard on a phone', () => {
  const d = all(SOUNDS.pip[0](SR)), share = (lo: number, hi: number) => { const a = filter('high', lo, 0.707, SR), b = filter('low', hi, 0.707, SR); let part = 0, whole = 0; for (const v of d) { const y = b(a(v)); part += y * y; whole += v * v; } return part / whole; }; assert.ok(d.length < 0.3 * SR && SOUNDS.pip.length === 1, 'always the same one');
  assert.ok(share(1300, 3800) > 0.4, `${share(1300, 3800)} where a phone is loudest`); assert.ok(share(20, 200) < 0.06, `${share(20, 200)} in the bass`); const at = (t: number) => rms(d, Math.round(t * SR), Math.round((t + 0.03) * SR)); assert.ok(at(0.13) > 0.8 * at(0.03) && at(0.2) < 0.2 * at(0.03), 'it holds its strength and stops');
});

test('drops on a roof fall one by one, left and right', () => {
  const [l, r] = all(drops(SR, 4)), both = l.map((v, i) => v + r[i]); let a = 0, b = 0, c = 0, top = 0; l.forEach((v, i) => { a += v * v; b += r[i] ** 2; c += v * r[i]; top = Math.max(top, Math.abs(both[i])); }); assert.ok(Math.abs(10 * Math.log10(a / b)) < 4 && c / Math.sqrt(a * b) < 0.9, 'on both sides, and not the same'); assert.ok(top / rms(both) > 9, `they stand out: ${top / rms(both)}`); assert.ok(Math.abs(l[0]) < 1e-3 && Math.abs(l.at(-1)!) < 1e-3);
});

test('every single sound starts and ends without a click', () => {
  for (const [name, list] of [...Object.entries(SOUNDS), ...Object.entries(BIRDS).map(([k, b]) => [k, [b.make]] as const)]) for (const make of list) { const d = all(make(SR)); let top = 0; for (const v of d) { assert.ok(Number.isFinite(v), name); top = Math.max(top, Math.abs(v)); } near(top, 1, 1e-3, `${name}, its highest point`); assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d.at(-1)!) < 0.02, `${name}: ${d[0]} … ${d.at(-1)}`); assert.ok(d.length < 4.5 * SR, name); }
});
