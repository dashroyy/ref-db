// The sound of the game on a clock that is moved by hand: what is started and what is stopped, not how it sounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAST, LEAD, SIREN, SIRENS, VOLUMES } from '../src/lib/game/acoustics.ts';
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
  return { c, sound, run, fire(from = -LEAD) { t = from; was = false; sound.launch({ f, rise: 0.02, litres: 6, gamma: 1.2, loud: -21, core: 2.2 }, t); }, away() { t = -1e9; }, to(v: number) { t = v; }, single: () => c.playing().filter((s) => !s.loop && s.buffer) };
}

test('the jet stops when the motor is taken off the stand while it burns', () => {
  for (const how of ['still', 'only the time']) { const q = range(); q.run(1); const place = q.c.playing().length; q.fire(); q.run(LEAD + 2); assert.ok(q.c.playing().length > place + 6, 'it burns'); if (how === 'still') q.sound.still(); q.away(); q.run(1.5); assert.ok(q.c.playing().length <= place + 7 && q.single().length <= 1, `${how}: ${q.c.playing().length} sources, ${place} before`); const n = q.c.all.length; q.run(0.5); assert.ok(q.c.all.length - n < 9); }
});

test('what happens while the sound is off is not played later', () => {
  for (const f of [motor, burst]) {
    const q = range(f); q.sound.volumes = { ...VOLUMES, on: false }; const n = q.c.all.length; q.fire(); q.run(LEAD + f.burnTime + 3); cue('tab'); q.sound.lost(); q.sound.land('plate', 20, 5, 0, false); assert.equal(q.c.all.length, n, 'nothing starts'); // the clock of this context runs on. In a browser it stands still, and all of it would wait
    q.sound.volumes = { ...VOLUMES }; q.run(0.3); assert.ok(q.single().length <= 1, `${q.single().length} single sounds at once`);
  }
  const q = range(); q.fire(); q.run(LEAD + 1); q.sound.volumes = { ...VOLUMES, on: false }; q.run(1); q.sound.volumes = { ...VOLUMES }; q.run(0.2); assert.ok(q.c.playing().filter((s) => s.loop).length >= 6, 'a motor that still burns is heard again'); page.hidden = true; const n = q.c.all.length; q.run(1); assert.equal(q.c.all.length, n, 'a hidden page is silent'); page.hidden = false;
});

test('a firing leaves nothing behind, and only its own sounds are heard once', () => {
  const q = range(); q.run(0.5); q.fire(); q.run(LEAD + motor.burnTime + 30); const loops = q.c.playing().filter((s) => s.loop || !s.buffer).length; q.sound.at(false); q.run(2); assert.equal(q.c.playing().length, 0); assert.ok(loops < 20, `${loops}`); assert.equal(q.sound.alive, 0);
});

/** The siren turns a row of ones that is far shorter than any sound: that is how it is told from the noises of the place, which overlap as they go. */
test('the siren wails through the count, can be cut short, and is silent when nobody is there', () => {
  const set = () => { const q = range(); q.run(1); return { ...q, wails: () => q.c.playing().filter((s) => s.loop && s.buffer && s.buffer.duration < 0.02).length, notes: () => q.c.playing().filter((s) => !s.buffer).length }; };
  { const q = set(), n = q.notes(); q.fire(); q.run(0.2); assert.equal(q.wails(), 1, 'it starts with the count'); assert.equal(q.notes(), n + SIRENS[SIREN].rotors.length); for (let i = 0; i < 28; i++) { q.run((LEAD - 0.4) / 28); assert.equal(q.single().length, 0, 'nothing beeps into it'); } assert.equal(q.wails(), 1); q.run(1); assert.equal(q.wails(), 1, 'it runs down under the jet'); q.run(12); assert.equal(q.wails(), 0, 'and is let go'); }
  { const q = set(); q.fire(); q.run(1); const it = q.c.playing().find((s) => s.loop && s.buffer!.duration < 0.02); q.to(-LAST); q.run(LAST - 0.1); assert.equal(q.wails(), 1); assert.ok(q.c.playing().includes(it!), 'the last second at once: the same siren goes on'); assert.equal(q.single().length, 0); q.run(0.15); assert.ok(q.single().length >= 1, 'and it fires'); }
  { const q = set(); q.fire(-LEAD - 0.4); q.run(0.3); assert.equal(q.wails(), 0, 'the bolt of the call comes first'); q.run(0.3); assert.equal(q.wails(), 1); }
  for (const leave of ['bench', 'still', 'only the time']) { const q = set(); q.fire(); q.run(2); if (leave === 'bench') q.sound.at(false); else { if (leave === 'still') q.sound.still(0.12); q.away(); } q.run(1.6); assert.equal(q.wails(), 0, leave); q.run(LEAD); assert.equal(q.wails(), 0, leave); }
  { const q = set(); q.fire(0); q.run(1); assert.equal(q.wails(), 0, 'a replay has no siren'); }
  { const q = set(); q.sound.volumes = { ...VOLUMES, on: false }; q.fire(); q.run(2); assert.equal(q.wails(), 0, 'off'); q.sound.volumes = { ...VOLUMES }; q.run(0.2); assert.equal(q.wails(), 1, 'switched on in the middle of the count, it is heard from there'); }
  { const q = set(); q.sound.volumes = { ...VOLUMES, on: false }; q.fire(); q.run(LEAD + 1); q.sound.volumes = { ...VOLUMES }; q.run(0.2); assert.equal(q.wails(), 0, 'and after the ignition it is not'); }
});

test('the hiss of a pack that flies off is short, and none with the sound off, from the bench, or for somebody who asked for less movement', () => {
  const q = range(); q.run(0.5); const n = q.c.all.length; q.sound.feet('jet', 20, 0.3); assert.equal(q.c.all.length, n + 1, 'one sound'); const hiss = q.c.all[n], there = () => q.c.playing().includes(hiss); q.run(1); assert.ok(there(), 'it is heard'); q.run(3); assert.ok(!there(), 'and it ends'); /* the birds of the place sing when they like, so it looks at this one alone */ const all = q.c.all.length, loops = () => q.c.all.slice(all).filter((s) => !s.loop).length;
  q.sound.volumes = { ...VOLUMES, on: false }; q.sound.feet('jet', 20, 0.3); q.sound.volumes = { ...VOLUMES }; q.sound.at(false); q.sound.feet('jet', 20, 0.3); q.sound.at(true); q.sound.calm = true; q.sound.feet('jet', 20, 0.3); assert.equal(loops(), 0); q.sound.calm = false; q.sound.feet('jet', 20, 0.3); assert.equal(loops(), 1);
});
