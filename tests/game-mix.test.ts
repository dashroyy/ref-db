// The mix of the game: every small sound has a voice, each voice lies where the loudness plan puts it (src/lib/game/loudness.ts), and a phone can play what matters. How it is measured is tested first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOLUMES, gainOf } from '../src/lib/game/acoustics.ts';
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
