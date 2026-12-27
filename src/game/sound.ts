// The sound of the game, made in code from the numbers of the motor: the countdown, the firing, a burst, the place, the batch in its
// rack and the small sounds of the tools. What is heard is worked out in src/lib/game/acoustics.ts, the sounds are made in
// sound/make.ts, and here they are played at the right moment. It reaches the camera late, at the speed of sound.
//
//   makeSound()        launch(), frame(), land() and lost() for the range; at() says where the player is; volumes and calm are settings
//   cue('tab')         a small sound of the page, from any file (sound/cue.ts)
import { AIR, HOLDS, LEAD, SIREN, SIRENS, amp, bang, blast, chuffing, endOf, flutter, hush, ignition, jetMix, lastGas, loudest, puffs, pushAt, sirenUnder, slowed, swell, ticks, type Volumes } from '../lib/game/acoustics.ts';
import type { Mode } from '../lib/game/chamber.ts';
import type { Firing } from '../lib/game/motor.ts';
import { cuesTo, type Cue, type CueHow } from './sound/cue.ts';
import { makeDesk, type Desk } from './sound/desk.ts';
import { FRONT } from './sound/make.ts';
import { makeJet } from './sound/jet.ts';
import { makePlace } from './sound/place.ts';
import { makeShop } from './sound/shop.ts';
import { makeSiren } from './sound/siren.ts';
import { work } from './sound/work.ts';

/** One moment on the range: the time of the motor, how fast it runs, and what reaches the camera from the nozzle. `pan`: −1 left, 1 right. `hit`: it burst just now. `gone`: it has burst. */
export interface Moment { t: number; speed: number; dist: number; dB: number; hz: number; pan: number; wet: number; modes: Mode[]; inside: boolean; hit: boolean; gone: boolean }
/** What a firing needs beside its curve: how long the pressure takes to rise (s), the gas that a burst sets free (litres), how loud it will be in the wide view (LUFS), which the siren goes by, and how long the core of its jet is (m). */
export interface Charge { f: Firing; rise: number; litres: number; gamma: number; loud: number; core: number }

/** How loud each small sound is, and how long the same one has to wait, ms. The motors of a batch have the volume of the range, the rest that of the tools. */
const CUES: Record<Cue, [gain: number, wait: number, batch?: boolean]> = { tab: [0.34, 120], step: [0.26, 75], stop: [0.34, 160], pass: [0.38, 200], fail: [0.40, 200], lock: [0.42, 300], good: [0.13, 22, true], short: [0.17, 30, true], burned: [0.10, 45, true], burst: [0.26, 45, true], undelivered: [0.15, 40, true], accepted: [0.50, 400, true], returned: [0.43, 400, true], medal: [0.14, 400, true] }; // the stamps carry a clack now, which takes 4 and 2 dB of their thump at the same peak: the gain gives that back. The medal was the softest of the three

export function makeSound(volumes: Volumes) {
  let desk: Desk | null = null, jet!: ReturnType<typeof makeJet>, place!: ReturnType<typeof makePlace>, siren!: ReturnType<typeof makeSiren>, real: AudioContext | null = null, calm = false, here = false, vol = volumes, stopShop = () => {}, bed = 0;
  let c: Charge | null = null, t = -1e9, lit = false, dark = false, chuffAt = 0, waves: number[] = [0, 0], loud = -99, pitch = 300, was = 0, hour = 2, wind = 1, wet = false; const lastCue = new Map<Cue, number>(); // `loud` and `pitch`: the most that this firing has reached, dB at 1 m and Hz
  /** With the sound off, the page hidden, or an audio device that the browser holds back, nothing is played: it would wait, and come all at once later. */
  const rests = () => document.hidden || !vol.on, heard = () => (!real || real.state === 'running') && !rests();
  const equip = (ctx: BaseAudioContext, voice = SIREN) => { desk = makeDesk(ctx, heard); jet = makeJet(desk); place = makePlace(desk); siren = makeSiren(desk, SIRENS[voice]); desk.open(here, 0.001); desk.volumes(vol, 0.02); };
  /** The first action of the player starts it, and so does each later one if the browser has put it to rest. The first one takes about 20 ms, which is the browser opening the audio device: that cannot be cut into steps, and it happens once. */
  const wake = () => {
    if (!vol.on || document.hidden) return; if (real) { if (real.state !== 'running' && real.state !== 'closed') void real.resume().catch(() => {}); return; } if (desk) return;
    try { const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!A) return; try { real = new A({ sampleRate: 48000 }); } catch { real = new A(); } equip(real); stopShop = makeShop(real.sampleRate, (w) => desk!.bring(w.name, w.data, true)); } catch { real = null; desk = null; } // no sound on this computer: the game goes on without it
  };
  /** With the page hidden or the sound off it fades and all that plays is ended. Once the last echo has died away unheard, the audio rests and costs nothing. */
  const doze = () => { if (!real || !desk) return; clearTimeout(bed); if (rests()) { desk.volumes({ ...vol, on: false }, 0.01); bed = window.setTimeout(() => { jet.stop(undefined, 0.005); siren.stop(0.005); place.stop(0.005); desk!.cut(true, 0.005); bed = window.setTimeout(() => void real!.suspend().catch(() => {}), 3300); }, 80); } else { void real.resume().catch(() => {}); desk.volumes(vol, 0.05); } };
  for (const e of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(e, wake, { capture: true, passive: true }); document.addEventListener('visibilitychange', doze);

  cuesTo((k, how: CueHow) => {
    if (!desk || !heard()) return; const [loudness, wait, batch] = CUES[k], now = desk.ctx.currentTime, many = how.many ?? 1, since = now - (lastCue.get(k) ?? -9); if (since < wait / 1000) return; lastCue.set(k, now); const g = loudness * (k === 'step' ? Math.min(1, 0.55 + since) : 1); // steps that follow each other fast are softer: one is felt, a row of them only runs
    desk.play(k, { at: now + (how.wait ?? 0) + (many > 1 ? 0.012 * Math.random() : 0), gain: g * Math.min(1, Math.sqrt(16 / Math.max(1, many))) * amp(2 * Math.random() - 1), rate: 0.97 + 0.06 * Math.random(), pan: how.pan ?? 0, to: batch ? 'rack' : 'tools' });
  });

  const still = (soon = 0.05) => { if (desk) { jet.stop(undefined, soon); siren.stop(soon); desk.cut(false, soon / 2); } c = null; t = -1e9; lit = false; dark = false; waves = [0, 0]; loud = -99; };
  return {
    /** For the checks: play into another context, with every sound made at once, and with another siren if one is named. */
    use(ctx: BaseAudioContext, voice?: keyof typeof SIRENS) { stopShop(); real = null; equip(ctx, voice); for (const w of work(ctx.sampleRate)) if (w) desk!.bring(w.name, w.data); },
    get alive() { return desk?.alive ?? 0; }, get most() { return desk?.most ?? 0; }, get stock() { return desk?.stock ?? 0; }, get state() { return real?.state ?? (desk ? 'test' : 'none'); }, get now() { return desk?.ctx.currentTime ?? 0; },
    wake, still,
    set calm(v: boolean) { calm = v; }, get volumes() { return vol; }, set volumes(v: Volumes) { const was = vol.on; vol = v; if (v.on) wake(); desk?.volumes(vol); if (was !== v.on) doze(); },
    /** Where the player is: only on the range is the range heard. */
    at(range: boolean) { if (range === here) return; here = range; if (!range) still(0.03); if (!desk) return; desk.open(range); if (!range) place.stop(); },
    world(h: number, w: number, rain = false) { hour = h; wind = w; wet = rain; },
    /** A firing begins, or its replay, at the time `from` of the motor (below 0: with the countdown). */
    launch(charge: Charge, from: number) { still(0.03); c = charge; t = from - 1e-6; lit = from > 0.02; chuffAt = 0; if (desk) place.hush(desk.ctx.currentTime + LEAD + 9); },
    frame(m: Moment) {
      if (!desk || !here) return; if (c && m.t < -1e8) still(); // the motor was taken off the stand
      const deaf = !heard(), end = c && endOf(c.f), far = 20 * Math.log10(Math.max(1, m.dist)); if (end && m.t >= 0 && m.t < end.gone && m.dB + far > loud) { loud = m.dB + far; pitch = m.hz; }
      if (deaf) { if (c) { t = m.t; lit ||= t >= 0; dark ||= m.hit || m.gone; } return; } // what nobody hears is over when the sound comes back. A siren that would still wail is heard from there on
      const { ctx } = desk, now = ctx.currentTime, real = Math.min(0.1, Math.max(0, now - was)), at = now + m.dist / AIR, slow = slowed(m.speed), near = Math.min(1, 3 / Math.max(1, m.dist)); was = now; place.world(hour, wind, wet); place.step(); if (!c || !end) return; const { f, rise } = c, before = t, dt = Math.min(1, Math.max(0, m.t - before)); t = m.t;
      siren.turn(t, calm, sirenUnder(c.loud)); if (t < 0) return;
      if (!lit) { lit = true; const i = ignition(rise, calm), g = amp(jetLoud(m)); if (!(f.burst && f.burst.t < 0.02)) { desk.play('crack', { at, gain: 0.62 * g * i.crack, rate: slow, pan: 0.5 * m.pan, echo: 0.55 }); desk.play('thump', { at: at + 0.35 * rise / m.speed, gain: 0.62 * g * i.thump * Math.min(1, (330 / m.hz) ** 0.5), rate: (i.hz / 100) * slow, pan: 0.3 * m.pan, echo: 0.35 }); } }
      if (m.hit) { burst(m, at); return; }
      if (m.gone) return;
      // the jet. The pressure of the curve starts at once, so its rise is laid over it here
      const { p, share } = pushAt(f, t), since = t - f.burnTime, over = t - end.gone, up = 1 - Math.exp((-2.2 * t) / rise), q = flutter(p), falls = t > 0.4 && p < HOLDS * 2 && (since > 0 || p < end.drop);
      const mix = jetMix({ dB: over < 0 ? m.dB : loud - far, hz: over < 0 ? m.hz : pitch, core: c.core, dist: m.dist, share: over < 0 ? share * up : 0, slow: m.speed, humidity: m.wet, inside: m.inside }), last = t > end.fades || p < HOLDS ? jetLoud({ ...m, dB: loud - far, hz: pitch }) : 0, breath = 1 + 0.07 * Math.sin(now * 5.3) * Math.sin(now * 3.1 + 1), wobble = breath * (falls ? 1 - q.depth * (0.5 + 0.5 * Math.sin(now * 6.28 * q.rate * slow + 2.2 * Math.sin(now * 7.7))) * (0.6 + 0.4 * Math.random()) : 1);
      const two = loudest(m.modes), on = share > 0.02 && since < 0; waves = [0, 1].map((i) => (on && two[i] ? swell(waves[i], two[i].rate, dt) : waves[i] * Math.exp(-dt * 9)));
      // what is heard after the thrust is as loud as this motor was, not as the noise of a jet that is no longer there
      if (over < 7 && !dark) jet.set({ mix, gas: lastGas(f, t) * near ** 0.5 * amp(0.5 * last), wobble, pan: m.pan, dist: m.dist, slow, tones: two.map((w, i) => ({ f: w.f, a: waves[i] })) }, t < 2.5 * rise ? 0.010 : falls ? 0.018 : 0.045); else if (jet.on) { dark = true; jet.stop(at, 0.2); }
      const puff = puffs(over), size = chuffing(c.core); if (falls && p < HOLDS && puff.g && t >= chuffAt) { if (chuffAt) desk.play('chuff', { at, gain: 0.26 * puff.g * size.g * amp(last) * (0.6 + 0.6 * Math.random()), rate: (0.8 + 0.35 * Math.random()) * size.rate * slow, pan: 0.5 * m.pan, echo: 0.4 }); chuffAt = t + size.rare * (puff.wait[0] + (puff.wait[1] - puff.wait[0]) * Math.random()); }
      if (since < 8) place.hush(now + hush(false)); if (since > 0 && !f.burst) { if (Math.random() < Math.min(ticks(since) * dt, 6 * real)) desk.play('tick', { at, gain: 0.07 * near * (0.25 + 0.75 * Math.random() ** 2), rate: 0.8 + 0.5 * Math.random(), pan: 0.6 * m.pan - 0.35 * Math.random(), echo: 0.05 }); }
    },
    /** A piece of the motor comes down: how fast (m/s of the motor's time), how far from the camera, and on what. */
    land(kind: 'plate' | 'piece' | 'tail', speed: number, dist: number, pan: number, turf: boolean) { if (!desk || !here) return; const g = Math.min(1, speed / 16) ** 0.8 * Math.min(1, 7 / Math.max(3, dist)) ** 0.8, k = { plate: 0.20, piece: 0.16, tail: 0.34 }[kind]; if (g * k < 0.006) return; desk.play(turf ? 'turf' : kind, { at: desk.ctx.currentTime + dist / AIR, gain: k * g, rate: 0.86 + 0.3 * Math.random(), pan, echo: 0.32, low: 16000 / (1 + dist / 25) }); },
    /** Somebody runs, or the last of them shuts the door, or one flies off with a hiss: quiet, under the siren. */
    feet(kind: 'step' | 'door' | 'jet', dist: number, pan: number) { if (!desk || !here || calm) return;
      if (kind === 'jet') { const d = desk, b = heard() ? d.get('hiss') : null; if (!b) return; const at = d.ctx.currentTime + dist / AIR, s = d.ctx.createBufferSource(), out = d.side(pan, [d.near])[0], v = d.gain(0, out), f = d.pass('bandpass', 1700, 0.5, v); s.buffer = b; s.connect(f); d.free(s, v, f, ...(out === d.near ? [] : [out])); d.once(s, v); v.gain.setTargetAtTime(0.4 * Math.min(1, 7 / Math.max(3, dist)), at, 0.06); v.gain.setTargetAtTime(0, at + 0.6, 0.75); s.start(at); s.stop(at + 3.6); return; }
      const g = Math.min(1, 6 / Math.max(3, dist)) * (kind === 'door' ? 0.16 : 0.055); if (g < 0.008) return; desk.play(kind === 'door' ? 'piece' : 'turf', { at: desk.ctx.currentTime + dist / AIR, gain: g, rate: kind === 'door' ? 0.62 : 1.7 + 0.3 * Math.random(), pan, echo: kind === 'door' ? 0.3 : 0.08, low: 9000 / (1 + dist / 25) }); },
    /** The motor is lost, and the title says so. */
    lost() { if (desk && here) desk.play('lost', { gain: 0.17, echo: 0.12 }); },
  };
  function jetLoud(m: Moment) { const x = jetMix({ dB: m.dB, hz: m.hz, core: c!.core, dist: m.dist, share: 1, slow: 1, humidity: m.wet, inside: false }); return 20 * Math.log10(Math.hypot(x.soft, x.torn)); }
  /** The wave of the burst first, then the gas that rolls out, steel that tears, and after it nothing: even the breeze holds back for a moment. */
  function burst(m: Moment, at: number) {
    const d = desk!, b = blast(c!.f.burst!.p, c!.litres, m.dist, c!.gamma), { k: loud, long } = bang(b, m.dist), k = (calm ? 0.2 : 1) * loud, slow = Math.max(0.7, slowed(m.speed)), pan = 0.35 * m.pan; jet.stop(at, 0.006); dark = true;
    d.play('front', { at, gain: 1.5 * k, rate: Math.min(1.6, Math.max(0.45, FRONT / b.plus)) * slow, pan, echo: 0.75 }); d.play('rolling', { at: at + 0.008, gain: 2.1 * k, rate: slow / long, pan, echo: 0.42 }); d.play('ripped', { at: at + 0.012, gain: 0.55 * k, rate: slow / Math.sqrt(long), pan, echo: 0.35, low: 9000 });
    d.airTo(0.0001, at, 0.08); d.airTo(1, at + 4.5, 2.6); place.hush(d.ctx.currentTime + hush(true));
    if (!calm) { const o = d.ctx.createOscillator(), g = d.gain(0, d.near); o.frequency.value = 4150; o.connect(g); d.free(o, g); d.once(o, g); g.gain.setTargetAtTime(0.0045, at + 0.9, 0.35); g.gain.setTargetAtTime(0, at + 2.2, 0.8); o.start(at + 0.5); o.stop(at + 7); }
  }
}
export type Sound = ReturnType<typeof makeSound>;
