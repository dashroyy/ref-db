// The voices of the things that move on the range and in the hall, measured as rows of samples. A new row in THINGS is tested here without a word more.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILM_CUES } from '../src/lib/game/filmcues.ts';
import { PANIC_CUES } from '../src/lib/game/panic.ts';
import { CUES } from '../src/game/props/cue.ts';
import { MACHINES } from '../src/game/sound/hall.ts';
import { SOUNDS, filter, type Made } from '../src/game/sound/make.ts';
import { THINGS, VOICES } from '../src/game/sound/things.ts';
import { work } from '../src/game/sound/work.ts';

const SR = 24000, all = <T,>(g: Made<T>): T => { let q = g.next(); while (!q.done) q = g.next(); return q.value; }, made = VOICES.map(([name, make]) => ({ name, d: all(make(SR)) })), of = (name: string) => made.filter((m) => m.name === (THINGS[name].like ?? name)).map((m) => m.d).concat((SOUNDS[THINGS[name].like ?? ''] ?? []).map((f) => all(f(SR))));
const rms = (d: Float32Array, a: number, b: number) => { let s = 0; for (let i = a; i < b; i++) s += d[(i + d.length) % d.length] ** 2; return Math.sqrt(s / (b - a)); };
/** The loudest `secs` of a sound as the ear weighs it (near enough to BS.1770: a shelf of 4 dB above 1.7 kHz, and less below 60 Hz), dB. */
const loudest = (d: Float32Array, secs: number) => { const low = filter('high', 38, 0.5, SR), high = filter('high', 1700, 0.7, SR), w = d.map((v) => { const x = low(v); return x + 0.58 * high(x); }), n = Math.min(d.length, Math.round(secs * SR)); let s = 0, top = 0; for (let i = 0; i < w.length; i++) { s += w[i] ** 2; if (i >= n) s -= w[i - n] ** 2; top = Math.max(top, s); } return 10 * Math.log10(top / Math.round(secs * SR)) - 0.7; };

test('every cue has a voice, and every voice a cue', () => {
  const film = Object.keys(FILM_CUES).map((k) => `film.${k}`), lasting = Object.keys(MACHINES).filter((k) => k.startsWith('film.')); assert.deepEqual(Object.keys(THINGS).sort(), [...Object.keys(CUES), ...Object.keys(PANIC_CUES).map((k) => `panic.${k}`), ...film.filter((k) => !lasting.includes(k))].sort()); for (const k of lasting) assert.ok(film.includes(k), k);
  for (const [k, m] of Object.entries(MACHINES)) if (m.again) assert.ok(m.again[0] in THINGS && m.again[1] > 0.3, k); for (const [name, q] of Object.entries(THINGS)) { assert.ok(!!q.of !== !!q.like, `${name} is made of layers, or is the sound of another name`); assert.ok(of(name).length > 0, `${name} is made`); if (q.like) assert.ok(!THINGS[q.like]?.like || q.like === name, name); }
  const wares = new Set<string>(); for (const w of work(8000)) if (w) wares.add(w.name); for (const [name, q] of Object.entries(THINGS)) assert.ok(wares.has(q.like ?? name), `${name} is made with the others`);
});

test('a voice starts and ends without a click, and one that goes on has no seam', () => {
  for (const { name, d } of made) { let top = 0, step = 0; for (let i = 0; i < d.length; i++) { assert.ok(Number.isFinite(d[i]), name); top = Math.max(top, Math.abs(d[i])); if (i) step = Math.max(step, Math.abs(d[i] - d[i - 1])); } assert.ok(Math.abs(top - 1) < 1e-3, `${name}: ${top}`); assert.ok(d.length <= 4.5 * SR, name);
    if (!THINGS[name].goes) { assert.ok(Math.abs(d[0]) < 0.02 && Math.abs(d.at(-1)!) < 0.02, `${name}: ${d[0]} … ${d.at(-1)}`); continue; }
    assert.ok(Math.abs(d[0] - d.at(-1)!) <= step, `${name}: a step of ${Math.abs(d[0] - d.at(-1)!)} where it begins again, ${step} elsewhere`); const w = Math.round(0.1 * SR), whole = rms(d, 0, d.length); for (const at of [-w, 0, w]) { const k = 20 * Math.log10(rms(d, at, at + w) / whole); assert.ok(Math.abs(k) < 3, `${name}: ${k.toFixed(1)} dB at its seam`); } }
});

test('they are small beside the siren, the count and the motor, and yet to be heard', () => {
  for (const [name, q] of Object.entries(THINGS)) for (const d of of(name)) { const at = 20 * Math.log10(q.loud), long = loudest(d, 0.4) + at, short = loudest(d, 0.1) + at; assert.ok(long < -34 && short < -32, `${name}: ${long.toFixed(1)} and ${short.toFixed(1)} LUFS`); assert.ok(short > -55, `${name}: ${short.toFixed(1)} LUFS`); assert.ok(q.near >= 1 && (q.vary?.[0] ?? 0) < 0.3, name); }
});
