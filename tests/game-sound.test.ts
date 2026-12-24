// The sound of the game on a clock that is moved by hand: what is started and what is stopped, not how it sounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VOLUMES } from '../src/lib/game/acoustics.ts';
import { LOOK_MOTOR, fire } from '../src/lib/game/motor.ts';
import { cue } from '../src/game/sound/cue.ts';
import { makeSound, type Moment } from '../src/game/sound.ts';

const param = () => ({ value: 0, setTargetAtTime() {}, setValueCurveAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
interface Played { buffer: { duration: number } | null; loop: boolean; from: number; to: number; onended: (() => void) | null }
/** Just enough of an audio context to play into: every source that is started, with its times. */
function clock() {
  const all: Played[] = [], node = (o: object = {}) => ({ connect() {}, disconnect() {}, ...o }), P = ['gain', 'frequency', 'Q', 'detune', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release', 'delayTime'], plain = () => node(Object.fromEntries(P.map((k) => [k, param()])));
  const source = () => { const s = { ...plain(), playbackRate: param(), buffer: null, loop: false, from: Infinity, to: Infinity, onended: null, setPeriodicWave() {}, start(t = 0) { this.from = Math.max(t, ctx.currentTime); all.push(this as unknown as Played); }, stop(t = 0) { this.to = Math.max(t, ctx.currentTime); } }; return s; };
  const ctx = { currentTime: 0, sampleRate: 8000, destination: node(), createBuffer: (n: number, length: number, sr: number) => ({ duration: length / sr, copyToChannel() {}, numberOfChannels: n }), createPeriodicWave: () => ({}), createBufferSource: source, createOscillator: source, ...Object.fromEntries(['Gain', 'WaveShaper', 'DynamicsCompressor', 'BiquadFilter', 'Convolver', 'Delay', 'StereoPanner'].map((k) => [`create${k}`, plain])) };
  const ends = (s: Played) => Math.min(s.to, s.loop || !s.buffer ? Infinity : s.from + s.buffer.duration);
  return { ctx: ctx as unknown as BaseAudioContext, all, to(t: number) { ctx.currentTime = t; for (const s of all) if (s.onended && ends(s) <= t) s.onended(); }, /** The sources that sound now, or wait for their time. */ playing: () => all.filter((s) => ends(s) > ctx.currentTime), get now() { return ctx.currentTime; } };
}
const page = { hidden: false, addEventListener() {} }; Object.assign(globalThis, { document: page, window: globalThis, addEventListener() {} });
const motor = fire(LOOK_MOTOR, { tempC: 20 }), burst = { ...motor, frames: motor.frames.filter((g) => g.t < 2), burst: { t: 2, p: 9, y: 0 }, burnTime: 2 };
/** A range with somebody on it, and pictures sixty times a second. */
function range(f = motor) {
  const c = clock(), sound = makeSound({ ...VOLUMES }); sound.use(c.ctx); sound.at(true); let t = -1e9, was = false;
  const run = (secs: number) => { for (let i = 0; i < secs * 60; i++) { c.to(c.now + 1 / 60); t += 1 / 60; const gone = !!f.burst && t >= f.burst.t, m: Moment = { t, speed: 1, dist: 7, dB: t < f.burnTime ? 146 : 0, hz: 400, pan: 0, wet: 50, modes: [], inside: false, hit: gone && !was, gone }; was = gone; sound.frame(m); } };
  return { c, sound, run, fire(from = -3) { t = from; was = false; sound.launch({ f, rise: 0.02, litres: 6, gamma: 1.2 }, t); }, away() { t = -1e9; }, single: () => c.playing().filter((s) => !s.loop && s.buffer) };
}

test('the jet stops when the motor is taken off the stand while it burns', () => {
  for (const how of ['still', 'only the time']) { const q = range(); q.run(1); const place = q.c.playing().length; q.fire(); q.run(5); assert.ok(q.c.playing().length > place + 6, 'it burns'); if (how === 'still') q.sound.still(); q.away(); q.run(1.5); assert.ok(q.c.playing().length <= place + 7 && q.single().length <= 1, `${how}: ${q.c.playing().length} sources, ${place} before`); const n = q.c.all.length; q.run(0.5); assert.ok(q.c.all.length - n < 9); }
});

test('what happens while the sound is off is not played later', () => {
  for (const f of [motor, burst]) {
    const q = range(f); q.sound.volumes = { ...VOLUMES, on: false }; const n = q.c.all.length; q.fire(); q.run(3 + f.burnTime + 3); cue('tab'); q.sound.lost(); q.sound.land('plate', 20, 5, 0, false); assert.equal(q.c.all.length, n, 'nothing starts'); // the clock of this context runs on. In a browser it stands still, and all of it would wait
    q.sound.volumes = { ...VOLUMES }; q.run(0.3); assert.ok(q.single().length <= 1, `${q.single().length} single sounds at once`);
  }
  const q = range(); q.fire(); q.run(4); q.sound.volumes = { ...VOLUMES, on: false }; q.run(1); q.sound.volumes = { ...VOLUMES }; q.run(0.2); assert.ok(q.c.playing().filter((s) => s.loop).length >= 6, 'a motor that still burns is heard again'); page.hidden = true; const n = q.c.all.length; q.run(1); assert.equal(q.c.all.length, n, 'a hidden page is silent'); page.hidden = false;
});

test('a firing leaves nothing behind, and only its own sounds are heard once', () => {
  const q = range(); q.run(0.5); q.fire(); q.run(3 + motor.burnTime + 30); const loops = q.c.playing().filter((s) => s.loop || !s.buffer).length; q.sound.at(false); q.run(2); assert.equal(q.c.playing().length, 0); assert.ok(loops < 20, `${loops}`); assert.equal(q.sound.alive, 0);
});
