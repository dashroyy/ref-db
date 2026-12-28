// The sound of the game on a clock that is moved by hand: what is started and what is stopped, not how it sounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAST, LEAD, SIREN, SIRENS, VOLUMES, pushAt } from '../src/lib/game/acoustics.ts';
import { LOOK_MOTOR, fire } from '../src/lib/game/motor.ts';
import { cue } from '../src/game/sound/cue.ts';
import { makeSound, type Moment } from '../src/game/sound.ts';

/** A knob of the sound: it remembers where it was last told to go. */
const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; }, setValueCurveAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
interface Played { buffer: { duration: number } | null; loop: boolean; playbackRate: { value: number }; from: number; to: number; onended: (() => void) | null }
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
function range(f = motor, hz: (t: number) => number = () => 400) {
  const c = clock(), sound = makeSound({ ...VOLUMES }); sound.use(c.ctx); sound.at(true); let t = -1e9, was = false;
  const run = (secs: number) => { for (let i = 0; i < secs * 60; i++) { c.to(c.now + 1 / 60); t += 1 / 60; const gone = !!f.burst && t >= f.burst.t, m: Moment = { t, speed: 1, dist: 7, dB: t < f.burnTime ? 146 : 0, hz: hz(t), pan: 0, wet: 50, modes: [], inside: false, hit: gone && !was, gone }; was = gone; sound.frame(m); } };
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
  { const q = set(), n = q.notes(); q.fire(); q.run(0.2); assert.equal(q.wails(), 1, 'it starts with the count'); assert.equal(q.notes(), n + SIRENS[SIREN].rotors.length); q.run(LEAD - 0.4); assert.equal(q.wails(), 1); q.run(1); assert.equal(q.wails(), 1, 'it runs down under the jet'); q.run(12); assert.equal(q.wails(), 0, 'and is let go'); }
  { const q = set(); q.fire(); q.run(1); const it = q.c.playing().find((s) => s.loop && s.buffer!.duration < 0.02); q.to(-LAST); q.run(LAST - 0.1); assert.equal(q.wails(), 1); assert.ok(q.c.playing().includes(it!), 'the last second at once: the same siren goes on'); q.run(0.15); assert.ok(q.single().length >= 1, 'and it fires'); }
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

test('the horn counts the last three seconds, three times the same, and nothing else beeps into the siren', () => {
  const count = (q: ReturnType<typeof range>, n: number, zero: number) => q.c.all.slice(n).filter((s) => !s.loop && s.buffer && s.from < zero - 1e-6).map((s) => ({ at: s.from - zero, s }));
  { const q = range(); q.run(1); const n = q.c.all.length; q.fire(); const zero = q.c.now + LEAD; q.run(LEAD - 0.1); const l = count(q, n, zero); assert.deepEqual(l.map((p) => Math.round(p.at)), [-3, -2, -1]); for (const p of l) { assert.ok(p.at - Math.round(p.at) >= -1e-6 && p.at - Math.round(p.at) < 0.04, `on the second: ${p.at}`); assert.equal(p.s.buffer, l[0].s.buffer, 'the same horn'); assert.ok(p.s.buffer!.duration < 0.3, 'short'); } }
  { const q = range(); q.run(1); const n = q.c.all.length; q.fire(); q.run(1); q.to(-LAST); const zero = q.c.now + LAST; q.run(LAST - 0.1); assert.deepEqual(count(q, n, zero).map((p) => Math.round(p.at)), [-1], 'a count that is cut short does not catch up with the others'); }
  { const q = range(); q.run(1); q.sound.volumes = { ...VOLUMES, on: false }; const n = q.c.all.length; q.fire(); q.run(LEAD - 1.5); q.sound.volumes = { ...VOLUMES }; q.run(1.3); assert.equal(q.c.all.slice(n).filter((s) => !s.loop && s.buffer).length, 1, 'with the sound off nothing is kept for later'); }
  { const q = range(); q.run(1); q.fire(0); q.run(0.5); assert.ok(q.c.all.every((s) => s.loop || !s.buffer || Math.abs(s.buffer.duration - 0.24) > 0.002), 'a replay has no count'); }
});

test('a jet that dies away gets softer, not lower', () => {
  const pitch = (t: number) => { const p = pushAt(motor, Math.max(0, t)).share; return p > 0.3 ? 400 : 400 * p / 0.3; }, q = range(motor, pitch); q.run(1); q.fire(); q.run(LEAD + 1); const noises = q.c.playing().filter((s) => s.loop && s.buffer!.duration > 5.5 && s.playbackRate.value > 1.2 && s.playbackRate.value < 1.5), on = noises.map((s) => s.playbackRate.value); assert.ok(on.length >= 4, `${on}`); // the soft and the torn noise of each side are made at 300 Hz
  assert.ok(pitch(motor.burnTime - 0.05) < 60, 'the model goes down to nothing'); q.run(motor.burnTime - 1.05); const end = q.c.playing().filter((s) => s.loop && s.buffer!.duration > 5.5).map((s) => s.playbackRate.value); assert.ok(on.every((v) => end.some((w) => Math.abs(w / v - 1) < 0.02)), `${on} and at the end ${end}`);
});

test('the rain falls on both sides, and only while it rains', () => {
  const q = range(), loops = () => q.c.playing().filter((s) => s.loop).length; q.run(1); const dry = loops(); q.sound.world(0, 2, true); q.run(5); const wet = loops(); assert.ok(wet >= dry + 5, `${dry} noises dry, ${wet} wet`); q.sound.world(0, 2, false); q.run(8); assert.ok(loops() <= dry + 3 && loops() < wet, `${loops()}`); q.sound.world(0, 2, true); q.run(1); q.sound.at(false); q.run(3); assert.equal(q.c.playing().length, 0, 'and none of it is heard at the bench');
});

test('the bench and the hall have a quiet of their own, with a machine while it works', () => {
  const c = clock(), sound = makeSound({ ...VOLUMES }); sound.use(c.ctx); const run = (secs: number, where: 'bench' | 'hall', machine = '') => { for (let i = 0; i < secs * 60; i++) { c.to(c.now + 1 / 60); sound.room(where, machine); } };
  run(1, 'bench'); const n = c.playing().length; assert.ok(n > 4 && n < 12, `${n}`); run(30, 'hall', 'bar'); assert.ok(c.playing().length <= n + 3, 'it does not pile up'); run(2, 'hall', 'a machine that nobody has voiced'); assert.ok(c.playing().length <= n + 3);
  sound.volumes = { ...VOLUMES, on: false }; const all = c.all.length; run(1, 'hall', 'bar'); assert.equal(c.all.length, all, 'nothing starts with the sound off'); sound.volumes = { ...VOLUMES }; run(1, 'hall'); sound.at(true); c.to(c.now + 3); assert.equal(c.playing().length, 0, 'the range takes over'); run(1, 'hall', 'bar'); assert.equal(c.playing().length, 0, 'and the hall is not heard there');
  sound.thing('a thing that nobody has voiced', 5, 0); assert.equal(c.playing().length, 0);
});

test('an iPhone is told that this is a sound to be heard, and is given back when it is off; other browsers do not mind', () => {
  const s = { type: 'auto' }, nav = globalThis.navigator as unknown as Record<string, unknown>, W = globalThis as unknown as Record<string, unknown>, later = globalThis.setTimeout, queue: (() => void)[] = []; Object.defineProperty(nav, 'audioSession', { value: s, configurable: true });
  const c = clock(), ctx = Object.assign(c.ctx as unknown as Record<string, unknown>, { state: 'running', resume: () => Promise.resolve(), suspend: () => Promise.resolve() }); W.AudioContext = function () { return ctx; }; W.setTimeout = (f: () => void) => queue.push(f); // everything that waits is let go by hand
  try {
    const off = makeSound({ ...VOLUMES, on: false }); off.wake(); assert.equal(s.type, 'auto', 'with the sound off the phone is left alone');
    const on = makeSound({ ...VOLUMES }); on.wake(); assert.equal(on.state, 'running'); assert.equal(s.type, 'playback'); queue.length = 0; on.volumes = { ...VOLUMES, on: false }; for (let i = 0; i < 3; i++) for (const f of queue.splice(0)) f(); assert.equal(s.type, 'auto'); on.volumes = { ...VOLUMES }; assert.equal(s.type, 'playback');
    Object.defineProperty(nav, 'audioSession', { get() { throw new Error('no'); }, configurable: true }); makeSound({ ...VOLUMES }).wake(); delete nav.audioSession; makeSound({ ...VOLUMES }).wake();
  } finally { W.setTimeout = later; delete W.AudioContext; delete nav.audioSession; }
});
