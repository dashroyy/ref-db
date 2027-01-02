// The sound of the game on a clock that is moved by hand: what is started and what is stopped, not how it sounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOICES, LAST, LEAD, SIREN, SIRENS, VOLUMES, pushAt } from '../src/lib/game/acoustics.ts';
import { LOOK_MOTOR, fire } from '../src/lib/game/motor.ts';
import { readFileSync } from 'node:fs';
import { STAND_IN, WANTED, cue, type Cue } from '../src/game/sound/cue.ts';
import { CUES, makeSound, type Moment } from '../src/game/sound.ts';
import { makeReel } from '../src/game/sound/reel.ts';
import { THINGS } from '../src/game/sound/things.ts';

/** A knob of the sound: it remembers where it was last told to go. */
const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; }, setValueCurveAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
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

/** Someone at a station of the hall, at the bench or on the range, and a thing that moves there. `more(from)`: the sources that have been started since. */
function hall() {
  const c = clock(), sound = makeSound({ ...VOLUMES }); sound.use(c.ctx); let where: 'bench' | 'hall' = 'hall', at = 'weld'; const run = (secs: number, asks = '') => { for (let i = 0; i < secs * 60; i++) { c.to(c.now + 1 / 60); sound.room(where, '', at); if (asks) sound.thing(asks, 7, 0.2); } };
  run(1); return { c, sound, run, look(w: typeof where, k = at) { where = w; at = k; }, more: (n: number) => c.all.slice(n).filter((s) => c.playing().includes(s) && !(s.loop && s.buffer!.duration > 5)), /** Only the noise of the ducts is as long as that. */ get n() { return c.all.length; } };
}
test('each thing that moves is heard once when it asks, and what goes on for as long as it asks', () => {
  for (const place of ['hall', 'range']) { const h = hall(); if (place === 'range') { h.sound.at(true); h.c.to(h.c.now + 3); } for (const [name, q] of Object.entries(THINGS)) {
    const n = h.n; h.sound.thing(name, q.near, 0.3); h.sound.thing(name, q.near, 0.3); assert.equal(h.c.all.length, n + 1, `${name}: asked twice at once, heard once`); const it = h.c.all[n], there = () => h.c.playing().includes(it); assert.equal(it.loop, !!q.goes, name); h.c.to(h.c.now + 0.02 + q.near / 343); assert.ok(there(), name); h.c.to(h.c.now + 5); assert.ok(!there(), `${name} ends by itself`);
    if (q.goes && place === 'hall') { const m = h.n; h.run(10, name); assert.equal(h.more(m).length, 1, `${name}: one and the same for ten seconds`); h.run(1.6); assert.equal(h.more(m).length, 0, `${name}: it stops when nobody asks for it any more`); h.run(0.5, name); assert.equal(h.more(m).length, 1, 'and can come again'); h.run(1.6); }
  } }
  const far = hall(), n = far.n; far.sound.thing('ct-scan', 500, 0); assert.equal(far.n, n, 'what is too far away to be heard is not played');
});

test('what moves in the hall falls silent when its station, the hall or the page is left, or the sound goes off', () => {
  const ways: Record<string, (h: ReturnType<typeof hall>) => void> = { 'another station': (h) => h.look('hall', 'flow'), 'the bench': (h) => h.look('bench'), 'the range': (h) => h.sound.at(true), 'sound off': (h) => { h.sound.volumes = { ...VOLUMES, on: false }; }, 'page hidden': () => { page.hidden = true; } };
  for (const [way, go] of Object.entries(ways)) for (const name of ['press-gas', 'crane-run']) { const h = hall(), n = h.n; if (THINGS[name].goes) h.run(1, name); else h.sound.thing(name, 3, 0); h.run(0.2); assert.equal(h.more(n).length, 1, name); go(h); h.run(way === 'sound off' || way === 'page hidden' ? 5 : 1.4); assert.equal(h.more(n).filter((s) => !s.loop || s.buffer!.duration < 5).length, 0, `${name}, ${way}`); const m = h.n; if (way === 'sound off' || way === 'page hidden') { h.run(0.5, name); assert.equal(h.n, m, `${way}: nothing starts`); } page.hidden = false; }
});

// Three may be heard for a second longer: the cork, the knocking and the whoop are the ends of jokes that the panic plays at the doors, and a joke without its end is none.
test('the last two seconds of the count belong to the siren and the horn: no thing is heard in them but three ends of a joke, these not in the last one, and none is left over when the count is cut short', () => {
  const set = () => { const q = range(); q.run(1); return { ...q, ask(name: string) { const n = q.c.all.length; q.sound.thing(name, 14, 0); const s = q.c.all[n] as Played | undefined; return s && (() => q.c.playing().includes(s)); } }; };
  { const q = set(); q.fire(); q.run(0.05); const on = q.ask('gate-down')!; assert.ok(on && on(), 'the barrier hums as the siren starts'); q.run(LEAD - 2.05); assert.ok(!on()); const late = ['panic.pop', 'panic.knock', 'panic.whoop']; for (const name of Object.keys(THINGS)) assert.equal(!!q.ask(name), late.includes(name), name); q.run(0.6); const knock = q.ask('panic.knock')!; assert.ok(knock()); q.run(0.4); assert.ok(!knock(), 'it is faded out one second before'); for (const name of Object.keys(THINGS)) assert.ok(!q.ask(name), name); q.run(1.2); assert.ok(q.ask('birds'), 'and after the ignition they are there again'); }
  { const q = set(); q.fire(); q.run(LEAD - 2.6); const n = q.c.all.length; q.sound.feet('panic.papers', 14, 0); q.sound.feet('panic.pop', 14, 0); const mine = q.c.all.slice(n); assert.equal(mine.length, 2); q.run(0.6); assert.ok(mine.every((s) => !q.c.playing().includes(s)), 'a moment of the panic that lasts longer is over two seconds before the ignition'); q.sound.calm = true; q.fire(); q.run(1); const m = q.c.all.length; q.sound.feet('panic.zip', 14, 0); assert.equal(q.c.all.length, m); }
  { const q = set(); q.fire(); q.run(LEAD - 0.02); assert.ok(q.ask('birds'), 'the picture is a step ahead of the sound, and what goes up with the bang is heard'); }
  { const q = set(); q.fire(); q.run(1); const on = q.ask('flag-up')!; assert.ok(on()); q.to(-LAST); q.run(0.45); assert.ok(!on(), 'the count jumps to its last second'); assert.ok(!q.ask('gate-shut')); }
  for (const how of ['still', 'bench', 'again']) for (const name of ['flag-up', 'panic.knock']) { const q = set(); q.fire(); q.run(0.2); const on = q.ask(name)!; if (how === 'bench') q.sound.at(false); else if (how === 'still') { q.sound.still(0.12); q.away(); } else q.fire(); q.run(0.7); assert.ok(!on(), how); }
});

test('the film of the making: what goes on ends with its scene, its end or a pause, a jump ends what it leaves, and the next scene does not', () => {
  const f = { running: true, paused: false, over: false, i: 0, t: 0, shots: [{ name: 'Drawings' }, { name: 'Forming' }] }, r = makeReel(() => f), seat = () => r.seat('weld'); assert.equal(r.asks('pen'), 'film.pen'); const s = seat(); f.t = 0.1; assert.equal(seat(), s); assert.equal(r.machine('weld'), '', 'the machine of the hall is not heard in it');
  f.i = 1; f.t = 0.2; assert.equal(r.asks('forming'), '', 'it goes on'); assert.equal(r.machine(''), 'film.forming'); assert.equal(seat(), s, 'a scene that follows cuts nothing off'); f.paused = true; assert.equal(r.machine('weld'), ''); assert.notEqual(seat(), s); f.paused = false; assert.equal(r.machine(''), 'film.forming'); assert.equal(seat(), s); assert.equal(r.asks('forming-off'), 'film.forming-off'); assert.equal(r.machine(''), '');
  r.asks('scan'); f.t = 9; assert.notEqual(seat(), s, 'a jump'); const u = seat(); f.t = 3; assert.notEqual(seat(), u, 'and back'); f.i = 0; assert.equal(r.machine(''), '', 'it does not follow into another scene'); f.running = false; f.over = true; assert.equal(r.asks('done'), 'film.done'); f.over = false; assert.equal(seat(), 'weld'); assert.equal(r.machine('weld'), 'weld');
  Object.assign(f, { running: true, shots: [{ name: '' }] }); assert.equal(r.asks('scene'), '', 'one scene alone, for a station that is opened, has the machine of the station'); assert.equal(r.machine('bar'), 'bar'); assert.equal(seat(), 'weld');
  // every machine of the film can be heard, one after the other, and leaves nothing behind
  const c = clock(), sound = makeSound({ ...VOLUMES }); sound.use(c.ctx); const run = (secs: number, m: string) => { for (let i = 0; i < secs * 60; i++) { c.to(c.now + 1 / 60); sound.room('hall', m, 'film 0'); } }; run(1, ''); const n = c.playing().length; for (const m of ['weld', 'forming', 'cutting', 'boring', 'winding', 'printing', 'arc', 'furnace', 'press', 'scan']) { const all = c.all.length; run(3, `film.${m}`); assert.equal(c.all.slice(all).filter((s) => !s.loop).length >= 5, m === 'printing' || m === 'scan', m); } run(2, ''); assert.ok(c.playing().length <= n + 3, `${c.playing().length}`);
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

test('each small sound of the page is played once when it is asked for, and none of them after "off", on a hidden page, or before there is anything to play it', () => {
  const names = Object.keys(CUES) as Cue[]; assert.ok(names.length >= 19); for (const k of ['award', 'egg', 'shared', 'liked', 'ready'] as const) assert.ok(names.includes(k), k);
  for (const k of names) { const c = clock(), sound = makeSound({ ...VOLUMES }); cue(k); assert.equal(c.all.length, 0, 'nothing to play it yet'); sound.use(c.ctx); const n = c.all.length; cue(k); assert.equal(c.all.length, n + 1, `${k} is heard`); assert.ok(!c.all[n].loop && c.all[n].buffer, k); cue(k); assert.equal(c.all.length, n + 1, `${k}: not twice at once`); c.to(c.now + 4); assert.ok(!c.playing().includes(c.all[n]), `${k} ends by itself`);
    sound.volumes = { ...VOLUMES, on: false }; cue(k); assert.equal(c.all.length, n + 1, `${k} after "off"`); sound.volumes = { ...VOLUMES }; page.hidden = true; cue(k); page.hidden = false; assert.equal(c.all.length, n + 1, `${k} on a hidden page`); sound.volumes = { ...VOLUMES, all: 0, tools: 0 }; c.to(c.now + 1); cue(k); assert.ok(c.all.length <= n + 2, k); }
});

test('wind and rain step back for the count and the firing and come back after it, also when the firing is broken off', () => {
  { const q = range(); q.run(1); assert.equal(q.sound.under, false); q.fire(); q.run(0.2); assert.equal(q.sound.under, true, 'from the start of the count'); q.run(LEAD + motor.burnTime - 0.5); assert.equal(q.sound.under, true, 'through the burn'); q.run(12); assert.equal(q.sound.under, false, 'and back when the last gas has gone'); }
  for (const how of ['still', 'bench', 'off the stand']) { const q = range(); q.run(1); q.fire(); q.run(2); assert.equal(q.sound.under, true); if (how === 'bench') q.sound.at(false); else if (how === 'still') q.sound.still(0.12); q.away(); q.run(0.1); assert.equal(q.sound.under, false, how); }
  { const q = range(burst); q.run(1); q.fire(); q.run(LEAD + 1.9); assert.equal(q.sound.under, true); q.run(0.3); assert.equal(q.sound.under, false, 'a burst has a silence of its own'); }
});

test('after rain the roof drips for as long as the ground is wet: fewer and fewer, none in the rain, and none after "off"', () => {
  const q = range(), since = (n: number) => q.c.all.slice(n).filter((s) => !s.loop && s.buffer && s.buffer.duration < 0.2).length; q.sound.world(0, 1, false); q.run(8); const dry = q.c.all.length; q.run(20); assert.equal(since(dry), 0, 'a dry night has none');
  q.sound.world(0, 1, true); const rain = q.c.all.length; q.run(30); assert.equal(since(rain), 0, 'while it rains the rain is heard, not single drops'); q.sound.world(0, 1, false); const stop = q.c.all.length; q.run(10); const first = since(stop); assert.ok(first >= 8 && first <= 40, `${first} in the first ten seconds`);
  q.run(110); const later = q.c.all.length; q.run(10); assert.ok(since(later) >= 1 && since(later) < first, `${since(later)} two minutes on, ${first} at first`); q.run(240); const end = q.c.all.length; q.run(30); assert.equal(since(end), 0, 'and when the ground is dry, none');
  q.sound.world(0, 1, true); q.run(30); q.sound.world(0, 1, false); q.sound.volumes = { ...VOLUMES, on: false }; const off = q.c.all.length; q.run(10); assert.equal(q.c.all.length, off, 'nothing starts after "off"'); q.sound.volumes = { ...VOLUMES }; q.sound.at(false); const bench = q.c.all.length; q.run(10); assert.equal(since(bench), 0, 'and none is heard from the bench');
});

test('three things can be had in two ways, and the first of each is what players hear: the siren, the tune over a lost motor, the session of a phone', () => {
  assert.deepEqual(CHOICES, { siren: 'runs', lost: 'comic', phone: 'playback' }); assert.deepEqual(makeSound({ ...VOLUMES }).choices, CHOICES);
  const wails = (q: ReturnType<typeof range>) => q.c.playing().filter((s) => s.loop && s.buffer && s.buffer.duration < 0.02).length;
  for (const way of ['runs', 'drops'] as const) { const q = range(); q.sound.choose({ siren: way }); q.run(1); q.fire(); q.run(LEAD - 0.5); assert.equal(wails(q), 1, 'both wail through the count'); q.run(1.5); assert.equal(wails(q), 1, 'and through the ignition'); q.run(3); assert.equal(wails(q), way === 'runs' ? 1 : 0, `${way}: four seconds into the burn`); q.run(12); assert.equal(wails(q), 0); }
  const tune = (way: 'comic' | 'grave') => { const q = range(); q.sound.choose({ lost: way }); q.run(1); const n = q.c.all.length; q.sound.lost(); assert.equal(q.c.all.length, n + 1); return q.c.all[n].buffer!.duration; }; assert.ok(tune('grave') > tune('comic') + 0.2, 'another tune');
  { const q = range(); q.sound.choose({ lost: 'grave' }); q.sound.volumes = { ...VOLUMES, on: false }; const n = q.c.all.length; q.sound.lost(); assert.equal(q.c.all.length, n, 'and it too is silent after "off"'); }
  const s = { type: 'auto' }, nav = globalThis.navigator as unknown as Record<string, unknown>, W = globalThis as unknown as Record<string, unknown>, later = globalThis.setTimeout, queue: (() => void)[] = []; Object.defineProperty(nav, 'audioSession', { value: s, configurable: true });
  const c = clock(), ctx = Object.assign(c.ctx as unknown as Record<string, unknown>, { state: 'running', resume: () => Promise.resolve(), suspend: () => Promise.resolve() }); W.AudioContext = function () { return ctx; }; W.setTimeout = (f: () => void) => queue.push(f);
  try { const on = makeSound({ ...VOLUMES }, { ...CHOICES, phone: 'ambient' }); on.wake(); assert.equal(s.type, 'ambient', 'their music plays on'); queue.length = 0; on.volumes = { ...VOLUMES, on: false }; for (let i = 0; i < 3; i++) for (const f of queue.splice(0)) f(); assert.equal(s.type, 'auto'); on.volumes = { ...VOLUMES }; assert.equal(s.type, 'ambient'); } finally { W.setTimeout = later; delete W.AudioContext; delete nav.audioSession; }
});

test('a moment may ask for a sound that has no voice yet: its name is kept, and it is silent', () => {
  // the names the page uses where the moment happens. One that gets a voice moves from WANTED into CUES, and nothing else has to change. The nine of the gameplay round have theirs since 30 December 2026: none waits
  const moments = ['answered', 'bought', 'copied', 'goal', 'met-first', 'money-in', 'money-out', 'rank-up', 'sold'] as const; assert.deepEqual([...WANTED], []); for (const k of moments) assert.ok(CUES[k], `${k} has its row`); for (const k of WANTED) assert.ok(!(k in CUES) || CUES[k as unknown as Cue], k);
  const page = readFileSync(new URL('../src/game/sound.ts', import.meta.url), 'utf8'); assert.match(page, /const k = \(name in CUES \? name : STAND_IN\[name as Wanted\]\) as Cue \| undefined; if \(!desk \|\| !heard\(\) \|\| !k\) return;/, 'a name that is not voiced plays nothing and throws nothing'); assert.deepEqual(STAND_IN, {}, 'the two that took the place of a passed check have a voice of their own, as loud as it was (game-mix.test.ts)'); for (const v of Object.values(STAND_IN)) assert.ok(v! in CUES); assert.doesNotThrow(() => { for (const k of moments) cue(k); cue('a name that nobody knows' as Cue); });
  // each name is asked for where its moment happens
  const at = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'), asked: [string, RegExp][] = [['panel.ts', /cue\(moment\)/], ['panel.ts', /cue\('goal'\)/], ['panel.ts', /cue\('copied'\)/], ['duel.ts', /cue\('copied'\)/], ['rack.ts', /'money-in' : 'money-out'/], ['rack.ts', /cue\('answered'/], ['rack.ts', /cue\('rank-up'/], ['shopfloor.ts', /'bought' : 'sold'/], ['helper.ts', /cue\('ready'\)/], ['studyrun.ts', /cue\('ready'\)/]];
  for (const [f, re] of asked) assert.match(at(f), re, `${f} ${re}`);
});

test('the film of the fly-off: a horn, every rocket lights at its own moment, jets and wind while it runs, a thud for a failure, a knock for the podium; nothing after "off", and from the bench the knock alone', () => {
  const at = { dB: 128, hz: 400, core: 2.2, dist: 40, wet: 50, burning: 8, air: 1, high: 20, alone: false }, set = () => { const q = range(); q.run(1); const run = (secs: number, m: Partial<typeof at> = {}) => { for (let i = 0; i < secs * 60; i++) { q.c.to(q.c.now + 1 / 60); q.sound.film.frame({ ...at, ...m }); } }; return { ...q, run, loops: () => q.c.playing().filter((s) => s.loop || !s.buffer).length, since: (n: number) => q.c.all.slice(n).filter((s) => !s.loop && s.buffer) }; };
  { const q = set(), place = q.loops(), n = q.c.all.length; q.sound.film.count(); assert.equal(q.since(n).length, 1, 'the horn'); assert.ok(q.since(n)[0].buffer!.duration < 0.3); const m = q.c.all.length; q.sound.film.lift(8); const lit = q.since(m); assert.equal(lit.length, 16, 'a crack and a thump for each of eight');
    const when = [...new Set(lit.map((s) => s.from.toFixed(4)))].map(Number).sort((a, b) => a - b); assert.ok(when.length >= 8, `${when.length} moments`); assert.ok(when[when.length - 1] - when[0] > 0.1 && when[when.length - 1] - when[0] < 0.45, 'close together, and not as one');
    q.run(2); const flying = q.loops(); assert.ok(flying >= place + 5, `${flying} noises with the jets and the wind, ${place} of the place`); q.run(10, { high: 900, air: 0.9 }); assert.ok(q.loops() <= flying + 3, 'it does not pile up'); q.run(3.5, { burning: 0, high: 1500, alone: true }); const coasting = q.loops(); assert.ok(coasting < flying && coasting > place, `the jets are gone and the wind is left: ${coasting}`);
    const f = q.c.all.length; q.sound.film.fail(0.4); q.sound.film.drop(-0.4); assert.equal(q.since(f).length, 2, 'a thud for a failure, a breath for one that falls away'); const r = q.c.all.length; q.sound.film.gust(0.3); q.sound.film.pass(0); assert.equal(q.since(r).length, 2, 'on race day a puff for a gust and a knock for an overtaking'); q.sound.film.stop(); q.c.to(q.c.now + 4); assert.ok(q.loops() <= place, 'and when it stops, what is left is the place'); }
  { const q = set(); q.sound.volumes = { ...VOLUMES, on: false }; const n = q.c.all.length; q.sound.film.count(); q.sound.film.lift(8); q.run(2); q.sound.film.fail(0); q.sound.film.drop(0); q.sound.film.sting(1); assert.equal(q.c.all.length, n, 'nothing starts after "off"'); q.sound.volumes = { ...VOLUMES }; q.run(0.5); assert.ok(q.c.all.length > n, 'switched on again, a film that still runs is heard'); }
  { const q = set(); q.sound.calm = true; const n = q.c.all.length; q.sound.film.fail(0); q.sound.film.drop(0); q.sound.film.gust(0); q.sound.film.pass(0); assert.equal(q.since(n).length, 0, 'no thud for somebody who asked for less'); }
  { const q = set(); q.sound.at(false); q.c.to(q.c.now + 3); const n = q.c.all.length; q.sound.film.count(); q.sound.film.lift(8); q.run(1); q.sound.film.fail(0); q.sound.film.drop(0); assert.equal(q.c.all.length, n, 'from the bench none of the film is heard'); const long = [1, 2, 3, 7, 0].map((place) => { q.c.to(q.c.now + 1); const m = q.c.all.length; q.sound.film.sting(place); assert.equal(q.since(m).length, 1, `a knock for place ${place}`); return q.c.all[m].buffer!.duration; }); assert.ok(long[0] > long[1] && long[1] === long[2] && long[2] > long[3] && long[3] === long[4], `${long}`); }
  // the scene asks for each where it happens, a seek is silent, and with less movement the page gives the knock alone
  const scene = readFileSync(new URL('../src/game/flyoffscene.ts', import.meta.url), 'utf8'), page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8');
  for (const re of [/o\.sound\?\.count\?\.\(\)/, /o\.sound\.start\(n\)/, /o\.sound\?\.sting\?\.\(rows\.find\(\(r\) => r\.own\)\?\.place \?\? 0\)/, /if \(!seeking && since < 0\.3\) o\.sound\?\.pop\(/, /o\.sound\?\.drop\?\.\(/, /if \(!seeking && u < 0\.3\) o\.sound\?\.gust\?\.\(/, /o\.sound\?\.pass\?\.\(/, /&& !seeking && tau < TOTAL\) \{ if \(!heard\)/, /dt > 0 && s > 0 && !seeking/]) assert.match(scene, re); assert.match(page, /if \(less\) return \{ start\(\) \{\}, frame\(\) \{\}, pop\(\) \{\}, stop\(\) \{\}, sting: \(place\) => sound\.film\.sting\(place\) \};/);
});
