// The mix of the game: every small sound has a voice, each voice lies where the loudness plan puts it (src/lib/game/loudness.ts), and a phone can play what matters. How it is measured is tested first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT, VOLUMES, flightMix, gainOf, jetMix, litAt, loudOf, stingOf, windAloft } from '../src/lib/game/acoustics.ts';
import { PLAN, TOP, loudest } from '../src/lib/game/loudness.ts';
import { CUES, TUNES } from '../src/game/sound.ts';
import type { Cue } from '../src/game/sound/cue.ts';
import { BIRDS, SOUNDS, filter, type Made } from '../src/game/sound/make.ts';
import { LEVEL } from '../src/game/sound/place.ts';

const SR = 48000, all = <T,>(g: Made<T>): T => { let q = g.next(); while (!q.done) q = g.next(); return q.value; }, sine = (hz: number, secs = 1) => Float32Array.from({ length: SR * secs }, (_, i) => Math.sin((2 * Math.PI * hz * i) / SR));
const within = (v: number, [lo, hi]: readonly [number, number], what: string) => assert.ok(v >= lo && v <= hi, `${what}: ${v.toFixed(1)} LUFS, and the plan says ${lo} to ${hi}`);
/** What a phone leaves of a sound, dB: its loudspeaker plays next to nothing below 450 Hz. */
const phone = (d: Float32Array) => { const a = filter('high', 450, 0.707, SR), b = filter('high', 450, 0.707, SR); let part = 0, whole = 0; for (const v of d) { const y = b(a(v)); part += y * y; whole += v * v; } return 10 * Math.log10(part / whole); };
/** At the volumes of a first visit: the motors of a batch and the stamps have the volume of the range, the rest that of the tools. */
const played = (k: Cue) => CUES[k][0] * gainOf(CUES[k][2] ? VOLUMES.range : VOLUMES.tools) * gainOf(VOLUMES.all), kind = (k: Cue) => (k === 'accepted' || k === 'returned' || k === 'medal' ? 'stamp' : CUES[k][2] ? 'rack' : 'tool');
const NEWER: Cue[] = ['award', 'egg', 'shared', 'liked', 'ready'];

test('the measure is the one of ITU-R BS.1770: a full tone of 997 Hz on both sides is 0 LUFS, bass counts for less and treble for more', () => {
  const mid = loudest(sine(997), SR); assert.ok(Math.abs(mid) < 0.15, `${mid}`); assert.ok(Math.abs(loudest(sine(997), SR, 0.1) + 20) < 0.15, 'a tenth of it is 20 lower');
  const low = loudest(sine(60), SR), high = loudest(sine(4000), SR); assert.ok(low < mid - 1.5 && low > mid - 5, `60 Hz: ${low}`); assert.ok(high > mid + 2.5 && high < mid + 4.2, `4 kHz: ${high}`);
  assert.ok(Math.abs(loudest(sine(997, 0.1), SR) - (mid - 6.02)) < 0.3, 'a tone that lasts a quarter of the window is 6 lower');
});

test('every small sound of the page has a voice, and each lies where the plan puts it', () => {
  for (const k of Object.keys(CUES) as Cue[]) { const list = SOUNDS[k]; assert.ok(list?.length, `${k} has no voice`); for (const [i, make] of list.entries()) { const L = loudest(all(make(SR)), SR, played(k)); within(L, PLAN[kind(k)], `${k} ${i}`); assert.ok(L < TOP, k); assert.ok(CUES[k][1] >= 20, `${k} may not come again at once`); } }
  for (const k of ['pip', 'crack', 'thump', 'front', 'rolling', 'ripped', 'lost', 'lostgrave', 'drip']) assert.ok(SOUNDS[k]?.length, k);
});

test('what a player earns, finds, gives and gets is told quietly: between a tab and a check that passes, short, and heard on a phone', () => {
  const of = (k: Cue) => SOUNDS[k].map((make) => loudest(all(make(SR)), SR, played(k))), tab = Math.min(...of('tab')), pass = Math.max(...of('pass'));
  for (const k of NEWER) { for (const L of of(k)) assert.ok(L > tab - 3.5 && L < pass + 1.5, `${k}: ${L.toFixed(1)}, a tab ${tab.toFixed(1)}, a pass ${pass.toFixed(1)}`); for (const make of SOUNDS[k]) { const d = all(make(SR)); assert.ok(d.length / SR <= 0.4, `${k} is short`); assert.ok(phone(d) > -6, `${k} on a phone: ${phone(d).toFixed(1)} dB`); } assert.ok(SOUNDS[k].length >= 2, `${k}: two in a row are not the same`); assert.ok(!CUES[k][2], k); }
  assert.ok(Math.max(...of('award')) > Math.max(...of('liked')) + 2, 'an achievement is more than a like');
  for (const k of ['short', 'undelivered'] as const) for (const make of SOUNDS[k]) assert.ok(phone(all(make(SR))) > -11, `${k} on a phone: ${phone(all(make(SR))).toFixed(1)} dB`); // they were a thud alone, 13 dB down
});

test('the birds are as loud as each other, a drop after rain is under them, and the two tunes over a lost motor are alike', () => {
  const place = gainOf(VOLUMES.place) * gainOf(VOLUMES.all), birds = Object.entries(BIRDS).map(([k, b]) => [k, loudest(all(b.make(SR)), SR, LEVEL.bird * b.loud * place)] as const); for (const [k, L] of birds) within(L, PLAN.bird, k);
  const least = Math.min(...birds.map((b) => b[1])); for (const [i, make] of SOUNDS.drip.entries()) { const L = loudest(all(make(SR)), SR, LEVEL.drip * place); within(L, PLAN.drip, `drip ${i}`); assert.ok(L < least - 3, `drip ${i}`); }
  const tunes = (['comic', 'grave'] as const).map((k) => loudest(all(SOUNDS[TUNES[k][0]][0](SR)), SR, TUNES[k][1] * gainOf(VOLUMES.range))); for (const L of tunes) within(L, PLAN.tune, 'tune'); assert.ok(Math.abs(tunes[0] - tunes[1]) < 1.5, `${tunes}`);
  assert.ok(phone(all(SOUNDS.lostgrave[0](SR))) > -9, 'the serious tune is heard on a phone too');
});

test('the moments of play have voices of their own: short, heard on a phone, a lesson\'s goal as loud as the passed check it stood in for, the first "every line is met" a little more, a copied link the least', () => {
  const MOMENTS: Cue[] = ['met-first', 'money-in', 'money-out', 'bought', 'sold', 'rank-up', 'goal', 'copied', 'answered'], of = (k: Cue) => SOUNDS[k].map((make) => loudest(all(make(SR)), SR, played(k))), mean = (k: Cue) => of(k).reduce((a, b) => a + b, 0) / of(k).length, pass = mean('pass');
  for (const k of MOMENTS) { assert.ok(SOUNDS[k]?.length >= 2, `${k}: two in a row are not the same`); assert.ok(!CUES[k][2], `${k} has the volume of the tools`); for (const make of SOUNDS[k]) { const d = all(make(SR)); assert.ok(d.length / SR <= (k === 'met-first' ? 0.9 : 0.45), `${k} is short`); assert.ok(phone(d) > -6.5, `${k} on a phone: ${phone(d).toFixed(1)} dB`); } assert.ok(mean(k) < pass + 2.5, `${k} is no fanfare: ${mean(k).toFixed(1)}`); }
  assert.ok(Math.abs(mean('goal') - pass) < 1.2, `a goal ${mean('goal').toFixed(1)}, a passed check ${pass.toFixed(1)}`); assert.ok(mean('met-first') > pass + 0.3 && mean('met-first') < pass + 2.5, `the first "met" ${mean('met-first').toFixed(1)}`);
  for (const k of MOMENTS) if (k !== 'copied') assert.ok(mean(k) > mean('copied') + 1.5, `${k} is more than a copied link`); assert.ok(mean('money-in') > mean('money-out'), 'money that comes in is the brighter of the two'); assert.ok(mean('bought') > mean('sold'));
});

test('the film of the fly-off stays under a firing: its jets together never pass their top, they thin with every motor that goes out and with the air, and the podium gets a knock by the place', () => {
  const one = (dB: number, dist = 30) => jetMix({ dB, hz: 400, core: 2.2, dist, share: 1, slow: 1, humidity: 50, inside: false }), L = (m: ReturnType<typeof jetMix>) => loudOf(m);
  for (const dB of [118, 130, 140, 150]) for (const n of [8, 5, 1]) { const m = flightMix(one(dB), n, 1); assert.ok(L(m) <= FLIGHT.top + 0.01, `${n} motors of ${dB} dB: ${L(m).toFixed(1)} LUFS`); } assert.ok(FLIGHT.top <= -17 && FLIGHT.top < TOP - 5, 'under a firing of a metre, far under a burst');
  const quiet = one(112, 300); assert.ok(L(flightMix(quiet, 8, 1)) < FLIGHT.top - 3, 'far off, they are not at the top'); for (const [a, b] of [[8, 5], [5, 2], [2, 1], [1, 0.3]]) assert.ok(L(flightMix(quiet, a, 1)) > L(flightMix(quiet, b, 1)) + 1, `${a} motors are more than ${b}`);
  assert.ok(Math.abs(L(flightMix(quiet, 8, 1)) - L(flightMix(quiet, 2, 1)) - 6.02) < 0.1, 'four times the motors, twice as strong'); assert.ok(L(flightMix(quiet, 4, 0.25)) < L(flightMix(quiet, 4, 1)) - 5, 'thin air carries less'); const none = flightMix(quiet, 0, 1); assert.equal(none.soft + none.torn + none.low + none.hiss + none.tear, 0);
  for (const n of [1, 3, 8]) { const lo = Array.from({ length: n }, (_, i) => litAt(i, n, 0)), hi = Array.from({ length: n }, (_, i) => litAt(i, n, 1)); assert.ok(Math.max(...hi) <= FLIGHT.within + 1e-9 && lo[0] === 0); for (let i = 1; i < n; i++) assert.ok(lo[i] - hi[i - 1] > 0.008, `${n} rockets: two of them never light as one click`); }
  assert.equal(windAloft(0, false), 0); assert.ok(windAloft(300, false) > windAloft(100, false) && windAloft(5000, false) === 1); assert.ok(windAloft(5000, true) < 0.6, 'held quiet while the winner flies alone');
  const knock = (place: number) => { const [voice, gain] = stingOf(place); return { voice, d: all(SOUNDS[voice][0](SR)), L: loudest(all(SOUNDS[voice][0](SR)), SR, gain * gainOf(VOLUMES.range)) }; }, [first, second, third, fifth, out] = [1, 2, 3, 5, 0].map(knock);
  for (const k of [first, second, fifth]) { within(k.L, PLAN.sting, k.voice); assert.ok(k.d.length / SR <= 0.55, 'short'); assert.ok(phone(k.d) > -5, `${k.voice} on a phone`); let tail = 0; for (let i = Math.round(0.9 * k.d.length); i < k.d.length; i++) tail = Math.max(tail, Math.abs(k.d[i])); assert.ok(tail < 0.02, `${k.voice} is dry: it does not ring on`); }
  assert.equal(second.voice, third.voice); assert.equal(fifth.voice, out.voice); assert.ok(first.L > second.L + 0.8 && first.L < second.L + 4, `first ${first.L.toFixed(1)}, second ${second.L.toFixed(1)}`); assert.ok(second.L > fifth.L + 0.8, `second ${second.L.toFixed(1)}, another place ${fifth.L.toFixed(1)}`);
  for (const make of SOUNDS.flydrop) { const d = all(make(SR)); within(loudest(d, SR, FLIGHT.drop * gainOf(VOLUMES.range)), PLAN.breath, 'a rocket that falls away'); assert.ok(phone(d) > -3 && d.length / SR < 0.8); }
  for (const make of SOUNDS.flygust) { const d = all(make(SR)), L = loudest(d, SR, 1.15 * FLIGHT.gust * gainOf(VOLUMES.range)); within(L, PLAN.breath, 'a gust on race day'); assert.ok(phone(d) > -6.5 && d.length / SR < 0.8, `a gust on a phone: ${phone(d).toFixed(1)}`); }
  for (const make of SOUNDS.flypass) { const d = all(make(SR)), L = loudest(d, SR, FLIGHT.pass * gainOf(VOLUMES.range)); within(L, PLAN.nudge, 'an overtaking'); assert.ok(L < fifth.L - 3, 'far under the podium'); assert.ok(phone(d) > -5 && d.length / SR <= 0.25, 'a light knock'); }
  for (const make of SOUNDS.flyfail) { const d = all(make(SR)); within(loudest(d, SR, FLIGHT.fail * gainOf(VOLUMES.range)), PLAN.thud, 'a motor that fails'); assert.ok(phone(d) > -6.5 && d.length / SR < 1.4); }
});
