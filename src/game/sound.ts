// The sound of the game, made in code from the numbers of the motor: the countdown, the firing, a burst, the place, the batch in its
// rack and the small sounds of the tools. What is heard is worked out in src/lib/game/acoustics.ts, the sounds are made in
// sound/make.ts, and here they are played at the right moment. It reaches the camera late, at the speed of sound.
//
//   makeSound()        launch(), frame(), land() and lost() for the range; at() says where the player is; volumes and calm are settings
//   room()             the quiet of the bench and of the hall of machines, once in each picture when the range is not there
//   thing()            a thing that moves in the range or in the hall makes its sound: one name, how far, and from which side. The voices are the rows of sound/things.ts
//   cue('tab')         a small sound of the page, from any file (sound/cue.ts)
import { AIR, CHOICES, FLIGHT, HOLDS, LEAD, SIREN, SIRENS, amp, flightMix, litAt, stingOf, windAloft, bang, blast, chuffing, endOf, flutter, hush, ignition, jetMix, lastGas, loudest, puffs, pushAt, sirenUnder, slowed, swell, type Choices, type Volumes } from '../lib/game/acoustics.ts';
import type { Mode } from '../lib/game/chamber.ts';
import type { Firing } from '../lib/game/motor.ts';
import type { Heard } from '../lib/game/panic.ts';
import { STAND_IN, cuesTo, type Cue, type CueHow, type Wanted } from './sound/cue.ts';
import { makeDesk, type Desk } from './sound/desk.ts';
import { makeHall, type Room } from './sound/hall.ts';
import { FRONT } from './sound/make.ts';
import { makeJet } from './sound/jet.ts';
import { makePlace } from './sound/place.ts';
import { makeShop } from './sound/shop.ts';
import { makeSiren } from './sound/siren.ts';
import { THINGS } from './sound/things.ts';
import { work } from './sound/work.ts';

/** One moment on the range: the time of the motor, how fast it runs, and what reaches the camera from the nozzle. `pan`: −1 left, 1 right. `hit`: it burst just now. `gone`: it has burst. */
export interface Moment { t: number; speed: number; dist: number; dB: number; hz: number; pan: number; wet: number; modes: Mode[]; inside: boolean; hit: boolean; gone: boolean }
/** What a firing needs beside its curve: how long the pressure takes to rise (s), the gas that a burst sets free (litres), how loud it will be in the wide view (LUFS), which the siren goes by, and how long the core of its jet is (m). */
/** One moment of the film of the fly-off: what one motor is like from where the camera is (as in `Moment`, with the length of its core), how many burn, the air up there against the air at the ground, the height of the leader, m, and whether the winner flies alone. */
export interface Aloft { dB: number; hz: number; core: number; dist: number; wet: number; burning: number; air: number; high: number; alone: boolean }
export interface Charge { f: Firing; rise: number; litres: number; gamma: number; loud: number; core: number }

/** How loud each small sound is, and how long the same one has to wait, ms. The motors of a batch have the volume of the range, the rest that of the tools. */
export const CUES: Record<Cue, [gain: number, wait: number, batch?: boolean]> = { tab: [0.34, 120], step: [0.26, 75], stop: [0.34, 160], pass: [0.38, 200], fail: [0.40, 200], lock: [0.42, 300], good: [0.13, 22, true], short: [0.17, 30, true], burned: [0.10, 45, true], burst: [0.26, 45, true], undelivered: [0.15, 40, true], accepted: [0.50, 400, true], returned: [0.43, 400, true], medal: [0.14, 400, true], award: [0.30, 500], egg: [0.24, 500], shared: [0.18, 500], liked: [0.20, 150], ready: [0.31, 500],
  'met-first': [0.33, 900], 'money-in': [0.165, 500], 'money-out': [0.195, 500], bought: [0.31, 400], sold: [0.28, 400], 'rank-up': [0.26, 600], goal: [0.34, 300], copied: [0.22, 200], answered: [0.34, 500] }; // the moments of play: a lesson's goal is as loud as the passed check that it took the place of, the first "every line is met" a little more, a copied link the least // the five newer ones lie between a tab and a check that passes, −39 to −34 LUFS at the volumes of a first visit: they tell, and do not call // the stamps carry a clack now, which takes 4 and 2 dB of their thump at the same peak: the gain gives that back. The medal was the softest of the three

/** The last two seconds of the count belong to the horn and the siren: no thing that moves is heard in them, s, and what still sounds is faded out just before. The picture is one step ahead of the sound: what starts with the ignition asks for its sound just before it. LATE: the same for a row that is `late`, which is over one second before. */
const HUSH = 2.15, LATE = 1.125, EVE = 0.12;
/** The wind and the rain stay back under the count and the firing (sound/place.ts, `UNDER`), and until so long after the last gas, s. `WIND`: the gain of the wind of the film of the fly-off at its full height. `TUNES`: the two tunes over a lost motor (`Choices.lost`) and their gain, which makes one as loud as the other. */
const DUCKED = 1.2, WIND = 0.15; export const TUNES = { comic: ['lost', 0.17], grave: ['lostgrave', 0.2] } as const;
/** The horn of the range, s before the ignition: three times the same, and the motor is the fourth. `loud` is its gain when the siren has its full voice. It stands on the pole of the siren. */
const PIPS = { at: [-3, -2, -1], loud: 0.15, pan: -0.3, echo: 0.3 };
/** What an iPhone is told: with 'playback' the game is heard although the switch at its side says silent, as a video is, and the player's own music stops; with 'ambient' their music plays on and the switch is obeyed (`Choices.phone`). 'auto' gives the phone back to what played before. Only Safari knows it. */
const session = (on: boolean, as: Choices['phone'] = CHOICES.phone) => { try { const s = (globalThis.navigator as (Navigator & { audioSession?: { type: string } }) | undefined)?.audioSession, to = on ? as : 'auto'; if (s && s.type !== to) s.type = to; } catch { /* a browser that has it and will not have it changed */ } };

export function makeSound(volumes: Volumes, choices: Choices = { ...CHOICES }) {
  let desk: Desk | null = null, jet!: ReturnType<typeof makeJet>, place!: ReturnType<typeof makePlace>, siren!: ReturnType<typeof makeSiren>, hall!: ReturnType<typeof makeHall>, real: AudioContext | null = null, calm = false, here = false, vol = volumes, stopShop = () => {}, bed = 0;
  let c: Charge | null = null, t = -1e9, lit = false, dark = false, chuffAt = 0, waves: number[] = [0, 0], loud = -99, pitch = 300, held = 0, hour = 2, wind = 1, wet = false; let seat = ''; const lastCue = new Map<string, number>(); // `loud` and `pitch`: the most that this firing has reached, dB at 1 m and Hz. `held`: the pitch that is played
  /** With the sound off, the page hidden, or an audio device that the browser holds back, nothing is played: it would wait, and come all at once later. */
  const rests = () => document.hidden || !vol.on, heard = () => (!real || real.state === 'running') && !rests();
  const equip = (ctx: BaseAudioContext, voice = SIREN) => { desk = makeDesk(ctx, heard); jet = makeJet(desk); place = makePlace(desk); siren = makeSiren(desk, SIRENS[voice]); hall = makeHall(desk); desk.open(here, 0.001); desk.volumes(vol, 0.02); };
  /** The first action of the player starts it, and so does each later one if the browser has put it to rest. The first one takes about 20 ms, which is the browser opening the audio device: that cannot be cut into steps, and it happens once. */
  const wake = () => {
    if (!vol.on || document.hidden) return; session(true, choices.phone); if (real) { if (real.state !== 'running' && real.state !== 'closed') void real.resume().catch(() => {}); return; } if (desk) return;
    try { const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!A) return; try { real = new A({ sampleRate: 48000 }); } catch { real = new A(); } equip(real); stopShop = makeShop(real.sampleRate, (w) => desk!.bring(w.name, w.data, true)); } catch { real = null; desk = null; } // no sound on this computer: the game goes on without it
  };
  /** With the page hidden or the sound off it fades and all that plays is ended. Once the last echo has died away unheard, the audio rests and costs nothing. */
  const doze = () => { if (!real || !desk) return; clearTimeout(bed); if (rests()) { desk.volumes({ ...vol, on: false }, 0.01); bed = window.setTimeout(() => { jet.stop(undefined, 0.005); siren.stop(0.005); place.stop(0.005); hall.stop(0.005); desk!.cut(0.005); bed = window.setTimeout(() => { void real!.suspend().catch(() => {}); session(false); }, 3300); }, 80); } else { session(true, choices.phone); void real.resume().catch(() => {}); desk.volumes(vol, 0.05); } };
  for (const e of ['pointerdown', 'pointerup', 'keydown', 'click']) addEventListener(e, wake, { capture: true, passive: true }); document.addEventListener('visibilitychange', doze);

  cuesTo((name, how: CueHow) => {
    const k = (name in CUES ? name : STAND_IN[name as Wanted]) as Cue | undefined; if (!desk || !heard() || !k) return; /* a name without a voice yet (Wanted of sound/cue.ts) is silent, or sounds as what it took the place of */ const [loudness, wait, batch] = CUES[k], now = desk.ctx.currentTime, many = how.many ?? 1, since = now - (lastCue.get(k) ?? -9); if (since < wait / 1000) return; lastCue.set(k, now); const g = loudness * (k === 'step' ? Math.min(1, 0.55 + since) : 1); // steps that follow each other fast are softer: one is felt, a row of them only runs
    desk.play(k, { at: now + (how.wait ?? 0) + (many > 1 ? 0.012 * Math.random() : 0), gain: g * Math.min(1, Math.sqrt(16 / Math.max(1, many))) * amp(2 * Math.random() - 1), rate: 0.97 + 0.06 * Math.random(), pan: how.pan ?? 0, to: batch ? 'rack' : 'tools' });
  });

  let aloft: { g: GainNode; stop(at: number): void; turn(now: number): void } | null = null; // the wind of the film
  const toGround = (soon: number) => { if (!desk) return; const now = desk.ctx.currentTime; if (aloft) { const a = aloft; aloft = null; a.g.gain.setTargetAtTime(0, now, soon); a.stop(now + 8 * soon); desk.airTo(1, now, Math.max(0.3, 2 * soon)); } };
  const still = (soon = 0.05) => { if (desk) { jet.stop(undefined, soon); siren.stop(soon); place.duck(false); toGround(soon); desk.cut(soon / 2, 'range', 'yard', 'late', 'going'); } c = null; t = -1e9; lit = false; dark = false; waves = [0, 0]; loud = -99; held = 0; };
  return {
    /** For the checks: play into another context, with every sound made at once, and with another siren if one is named. */
    use(ctx: BaseAudioContext, voice?: keyof typeof SIRENS) { stopShop(); real = null; equip(ctx, voice); for (const w of work(ctx.sampleRate)) if (w) desk!.bring(w.name, w.data); },
    /** Are the wind and the rain held back for a firing just now? */ get under() { return !!desk && place.low; },
    get alive() { return desk?.alive ?? 0; }, get most() { return desk?.most ?? 0; }, get stock() { return desk?.stock ?? 0; }, get state() { return real?.state ?? (desk ? 'test' : 'none'); }, get now() { return desk?.ctx.currentTime ?? 0; },
    wake, still,
    /** One of the three choices is made otherwise (lib/game/acoustics.ts, `Choices`): for the checks, and for a setting if one of them becomes one. */
    choose(c: Partial<Choices>) { Object.assign(choices, c); }, get choices(): Choices { return { ...choices }; },
    set calm(v: boolean) { calm = v; }, get volumes() { return vol; }, set volumes(v: Volumes) { const was = vol.on; vol = v; if (v.on) wake(); desk?.volumes(vol); if (was !== v.on) doze(); },
    /** Where the player is: only on the range is the range heard. */
    at(range: boolean) { if (range === here) return; here = range; if (!range) still(0.03); if (!desk) return; desk.open(range, range ? 0.06 : 0.2); if (!range) place.stop(0.2); else { hall.stop(0.25); desk.cut(0.06, 'room', 'going'); seat = ''; } }, // the place goes a little slower than the firing is cut, so that it is still there while the bench comes up
    /** Once in each picture away from the range: at the bench or in the hall, which machine works there now, and which station is looked at: with another one, what was heard of the last one ends. */
    room(where: Room, machine = '', station = '') { if (!desk || here) return; const s = `${where} ${station}`; if (s !== seat) { seat = s; desk.cut(0.06, 'room', ...(where === 'bench' ? ['going'] : [])); } if (heard()) hall.step(where, machine); },
    /** Something that moves in the range or in the hall is heard, by its name: `dist` m from the camera, `pan` −1 left, 1 right. What goes on is asked for in each picture. A name without a row in `THINGS` is silent. */
    thing(name: string, dist: number, pan: number) {
      const q = Object.hasOwn(THINGS, name) ? THINGS[name] : null; if (!q || !desk || (here && c && t > -(q.late ? LATE : HUSH) && t < -EVE)) return; const { loud: top, near, echo = 0, vary: [pitch, soft] = [0.03, 1.5], goes, wait = 0.05, like } = q, now = desk.ctx.currentTime, g = top * Math.min(1, near / Math.max(0.3, dist)); if (g < 0.0012) return;
      const how = { gain: g, pan: 0.8 * pan /* no real place is heard with one ear alone */, to: here ? (q.late ? 'late' : 'yard') : 'room', low: here ? 16000 / (1 + dist / 25) : 0 } as const; if (goes) return desk.keep(name, how); if (now - (lastCue.get(name) ?? -9) < wait) return; lastCue.set(name, now);
      desk.play(like ?? name, { ...how, at: now + dist / AIR, gain: g * amp(-soft * Math.random()), rate: 1 + pitch * (2 * Math.random() - 1), echo });
    },
    world(h: number, w: number, rain = false) { hour = h; wind = w; wet = rain; },
    /** A firing begins, or its replay, at the time `from` of the motor (below 0: with the countdown). */
    launch(charge: Charge, from: number) { still(0.03); c = charge; t = from - 1e-6; lit = from > 0.02; chuffAt = 0; if (desk) place.hush(desk.ctx.currentTime + LEAD + 9); },
    frame(m: Moment) {
      if (!desk || !here) return; if (c && m.t < -1e8) still(); // the motor was taken off the stand
      const deaf = !heard(), end = c && endOf(c.f), far = 20 * Math.log10(Math.max(1, m.dist)); if (end && m.t >= 0 && m.t < end.gone && m.dB + far > loud) { loud = m.dB + far; pitch = m.hz; }
      if (deaf) { if (c) { t = m.t; lit ||= t >= 0; dark ||= m.hit || m.gone; } return; } // what nobody hears is over when the sound comes back. A siren that would still wail is heard from there on
      const { ctx } = desk, now = ctx.currentTime, at = now + m.dist / AIR, slow = slowed(m.speed), near = Math.min(1, 3 / Math.max(1, m.dist)); place.world(hour, wind, wet); place.step(); if (!c || !end) return; const { f, rise } = c, before = t, dt = Math.min(1, Math.max(0, m.t - before)); t = m.t; if (before < -HUSH && t >= -HUSH) desk.cut(0.015, 'yard', 'going'); if (before < -LATE && t >= -LATE) desk.cut(0.015, 'late');
      place.duck(!dark && t > -LEAD - 0.2 && t < end.gone + DUCKED); siren.turn(t, calm, sirenUnder(c.loud), choices.siren === 'drops'); for (const p of PIPS.at) if (before < p && t >= p && t < p + 0.3) desk.play('pip', { gain: PIPS.loud * amp(sirenUnder(c.loud)) * (calm ? 0.45 : 1), pan: PIPS.pan, echo: PIPS.echo }); if (t < 0) return; // a count that is cut short jumps over the first two
      if (!lit) { lit = true; const i = ignition(rise, calm), g = amp(jetLoud(m)); if (!(f.burst && f.burst.t < 0.02)) { desk.play('crack', { at, gain: 0.62 * g * i.crack, rate: slow, pan: 0.5 * m.pan, echo: 0.55 }); desk.play('thump', { at: at + 0.35 * rise / m.speed, gain: 0.62 * g * i.thump * Math.min(1, (330 / m.hz) ** 0.5), rate: (i.hz / 100) * slow, pan: 0.3 * m.pan, echo: 0.35 }); } }
      if (m.hit) { burst(m, at); return; }
      if (m.gone) return;
      // the jet. The pressure of the curve starts at once, so its rise is laid over it here
      const { p, share } = pushAt(f, t), since = t - f.burnTime, over = t - end.gone, up = 1 - Math.exp((-2.2 * t) / rise), q = flutter(p), falls = t > 0.4 && p < HOLDS * 2 && (since > 0 || p < end.drop);
      // the pitch of the model is the speed of the jet over its width, and it falls to nothing with the thrust. That rule holds for a jet of 1,800 to 2,600 m/s (SP-8072, fig. 5): in the last of the burn the nozzle is far too wide for the
      // gas, and a jet that only grows softer went down like a toy. So from where the pressure falls away the pitch may rise, but it does not fall
      const away = t > 0.4 && (since > 0 || p < end.drop); held = away ? Math.max(held, m.hz) : m.hz;
      const mix = jetMix({ dB: over < 0 ? m.dB : loud - far, hz: held, core: c.core, dist: m.dist, share: over < 0 ? share * up : 0, slow: m.speed, humidity: m.wet, inside: m.inside }), last = t > end.fades || p < HOLDS ? jetLoud({ ...m, dB: loud - far, hz: pitch }) : 0, breath = 1 + 0.07 * Math.sin(now * 5.3) * Math.sin(now * 3.1 + 1), wobble = breath * (falls ? 1 - q.depth * (0.5 + 0.5 * Math.sin(now * 6.28 * q.rate * slow + 2.2 * Math.sin(now * 7.7))) * (0.6 + 0.4 * Math.random()) : 1);
      const two = loudest(m.modes), on = share > 0.02 && since < 0; waves = [0, 1].map((i) => (on && two[i] ? swell(waves[i], two[i].rate, dt) : waves[i] * Math.exp(-dt * 9)));
      // what is heard after the thrust is as loud as this motor was, not as the noise of a jet that is no longer there
      if (over < 7 && !dark) jet.set({ mix, gas: lastGas(f, t) * near ** 0.5 * amp(0.5 * last), wobble, pan: m.pan, dist: m.dist, slow, tones: two.map((w, i) => ({ f: w.f, a: waves[i] })) }, t < 2.5 * rise ? 0.010 : falls ? 0.018 : 0.045); else if (jet.on) { dark = true; jet.stop(at, 0.2); }
      const puff = puffs(over), size = chuffing(c.core); if (falls && p < HOLDS && puff.g && t >= chuffAt) { if (chuffAt) desk.play('chuff', { at, gain: 0.26 * puff.g * size.g * amp(last) * (0.6 + 0.6 * Math.random()), rate: (0.8 + 0.35 * Math.random()) * size.rate * slow, pan: 0.5 * m.pan, echo: 0.4 }); chuffAt = t + size.rare * (puff.wait[0] + (puff.wait[1] - puff.wait[0]) * Math.random()); }
      if (since < 8) place.hush(now + hush(false));
    },
    /** A piece of the motor comes down: how fast (m/s of the motor's time), how far from the camera, and on what. */
    land(kind: 'plate' | 'piece' | 'tail', speed: number, dist: number, pan: number, turf: boolean) { if (!desk || !here) return; const g = Math.min(1, speed / 16) ** 0.8 * Math.min(1, 7 / Math.max(3, dist)) ** 0.8, k = { plate: 0.20, piece: 0.16, tail: 0.34 }[kind]; if (g * k < 0.006) return; desk.play(turf ? 'turf' : kind, { at: desk.ctx.currentTime + dist / AIR, gain: k * g, rate: 0.86 + 0.3 * Math.random(), pan, echo: 0.32, low: 16000 / (1 + dist / 25) }); },
    /** Somebody runs, or the last of them shuts the door, or one flies off with a hiss, or it is a moment of the panic (lib/game/panic.ts): quiet, under the siren. */
    feet(kind: Heard, dist: number, pan: number) { if (!desk || !here || calm) return; if (kind !== 'step' && kind !== 'door' && kind !== 'jet') return this.thing(kind, dist, pan);
      if (kind === 'jet') { const d = desk, b = heard() ? d.get('hiss') : null; if (!b) return; const at = d.ctx.currentTime + dist / AIR, s = d.ctx.createBufferSource(), out = d.side(pan, [d.near])[0], v = d.gain(0, out), f = d.pass('bandpass', 1700, 0.5, v); s.buffer = b; s.connect(f); d.free(s, v, f, ...(out === d.near ? [] : [out])); d.once(s, v); v.gain.setTargetAtTime(0.4 * Math.min(1, 7 / Math.max(3, dist)), at, 0.06); v.gain.setTargetAtTime(0, at + 0.6, 0.75); s.start(at); s.stop(at + 3.6); return; }
      const g = Math.min(1, 6 / Math.max(3, dist)) * (kind === 'door' ? 0.16 : 0.055); if (g < 0.008) return; desk.play(kind === 'door' ? 'piece' : 'turf', { at: desk.ctx.currentTime + dist / AIR, gain: g, rate: kind === 'door' ? 0.62 : 1.7 + 0.3 * Math.random(), pan, echo: kind === 'door' ? 0.3 : 0.08, low: 9000 / (1 + dist / 25) }); },
    /**
     * The film of the weekly fly-off (flyoffscene.ts), with the voices of the range: the horn one second before, every rocket's ignition at its own moment, their jets as one noise that thins as they burn out, drop off and
     * reach thin air, the wind of the climb in place of the range below, a breath of air as each rocket falls away, a soft thud for a motor that fails, and a dry knock on wood when the podium stands. It goes by the numbers in `FLIGHT` (acoustics.ts),
     * stays under a firing, and has the volume of the range. `sting` alone is heard from anywhere, for the chart that stands in for the film has it too.
     */
    film: {
      count() { if (desk && here) desk.play('pip', { gain: 0.8 * PIPS.loud, echo: PIPS.echo }); },
      lift(n: number) { if (!desk || !here || !heard()) return; const now = desk.ctx.currentTime, k = (calm ? 0.45 : 1) / Math.sqrt(Math.max(1, n)); for (let i = 0; i < n; i++) { const at = now + 0.02 + litAt(i, n, Math.random()), pan = n > 1 ? 0.8 * ((2 * ((i * 5) % n)) / (n - 1) - 1) : 0; desk.play('crack', { at, gain: 0.5 * k * (0.7 + 0.6 * Math.random()), rate: 0.88 + 0.26 * Math.random(), pan, echo: 0.5 }); desk.play('thump', { at: at + 0.015, gain: 0.42 * k, rate: 0.85 + 0.4 * Math.random(), pan: 0.5 * pan, echo: 0.3 }); } },
      frame(m: Aloft) {
        if (!desk || !here) return; if (!heard()) return toGround(0.05); const d = desk, now = d.ctx.currentTime; place.world(hour, wind, wet); place.step(); d.airTo(Math.max(0, 1 - m.high / FLIGHT.ground), now, 0.4);
        if (m.burning > 0.01) jet.set({ mix: flightMix(jetMix({ dB: m.dB, hz: m.hz, core: m.core, dist: m.dist, share: 1, slow: 1, humidity: m.wet, inside: false }), m.burning, m.air), gas: 0, wobble: 1 + 0.06 * Math.sin(now * 5.3) * Math.sin(now * 3.1 + 1), pan: 0, dist: 20, slow: 1, tones: [] }, 0.14); else if (jet.on) jet.stop(now, 0.25);
        if (!aloft && d.get('hiss')) { const g = d.gain(0, d.near), noises = [-1, 1].map((s) => { const [p] = d.side(0.7 * s, [g]), f = d.pass('bandpass', s < 0 ? 330 : 420, 0.45, p), q = d.roam('hiss', [f], now, 0.7 + 0.06 * s); return { q, nodes: [f, ...(p === g ? [] : [p])] }; }); aloft = { g, turn(t) { for (const n of noises) n.q.turn(t); }, stop(t) { for (const n of noises) n.q.stop(t); setTimeout(() => { g.disconnect(); for (const n of noises) for (const x of n.nodes) x.disconnect(); }, 1000 * Math.max(0, t - d.ctx.currentTime) + 500); } }; }
        if (aloft) { aloft.turn(now); aloft.g.gain.setTargetAtTime(WIND * windAloft(m.high, m.alone) * (0.85 + 0.3 * Math.sin(now * 0.9) * Math.sin(now * 0.37 + 2)), now, m.alone ? 0.7 : 0.3); }
      },
      fail(pan: number) { if (desk && here && !calm) desk.play('flyfail', { at: desk.ctx.currentTime + 0.04, gain: FLIGHT.fail, pan: 0.6 * pan, echo: 0.25 }); },
      drop(pan: number) { if (desk && here && !calm) desk.play('flydrop', { at: desk.ctx.currentTime + 0.03, gain: FLIGHT.drop * (0.8 + 0.4 * Math.random()), rate: 0.9 + 0.25 * Math.random(), pan: 0.7 * pan }); },
      /** Race day: a gust goes by, and one of the first passes another. */
      gust(pan: number) { if (desk && here && !calm) desk.play('flygust', { at: desk.ctx.currentTime + 0.02, gain: FLIGHT.gust * (0.85 + 0.3 * Math.random()), rate: 0.92 + 0.2 * Math.random(), pan: 0.7 * pan }); },
      pass(pan: number) { if (desk && here && !calm) desk.play('flypass', { gain: FLIGHT.pass, pan: 0.5 * pan, echo: 0.1 }); },
      sting(place: number) { if (!desk) return; const [voice, gain] = stingOf(place); desk.play(voice, { gain, to: 'rack' }); },
      stop() { if (!desk) return; jet.stop(undefined, 0.3); toGround(0.3); },
    },
    /** The motor is lost, and the title says so. */
    lost() { if (desk && here) desk.play(TUNES[choices.lost][0], { gain: TUNES[choices.lost][1], echo: 0.12 }); },
  };
  function jetLoud(m: Moment) { const x = jetMix({ dB: m.dB, hz: m.hz, core: c!.core, dist: m.dist, share: 1, slow: 1, humidity: m.wet, inside: false }); return 20 * Math.log10(Math.hypot(x.soft, x.torn)); }
  /** The wave of the burst first, then the gas that rolls out, steel that tears, and after it nothing: even the breeze holds back for a moment. */
  function burst(m: Moment, at: number) {
    const d = desk!, b = blast(c!.f.burst!.p, c!.litres, m.dist, c!.gamma), { k: loud, long } = bang(b, m.dist), k = (calm ? 0.2 : 1) * loud, slow = Math.max(0.7, slowed(m.speed)), pan = 0.35 * m.pan; jet.stop(at, 0.006); dark = true;
    d.play('front', { at, gain: 1.5 * k, rate: Math.min(1.6, Math.max(0.45, FRONT / b.plus)) * slow, pan, echo: 0.75 }); d.play('rolling', { at: at + 0.008, gain: 2.1 * k, rate: slow / long, pan, echo: 0.42 }); d.play('ripped', { at: at + 0.012, gain: 0.55 * k, rate: slow / Math.sqrt(long), pan, echo: 0.35, low: 9000 });
    if (c!.f.weakest === 'front') d.play('tail', { at: at + 0.045 / slow, gain: 0.5 * k, rate: 0.82 * slow, pan, echo: 0.3, low: 9000 }); // the lid strikes the plate of the load cell
    d.airTo(0.0001, at, 0.08); d.airTo(1, at + 4.5, 2.6); place.hush(d.ctx.currentTime + hush(true));
    if (!calm) { const o = d.ctx.createOscillator(), g = d.gain(0, d.near); o.frequency.value = 4150; o.connect(g); d.free(o, g); d.once(o, g); g.gain.setTargetAtTime(0.0045, at + 0.9, 0.35); g.gain.setTargetAtTime(0, at + 2.2, 0.8); o.start(at + 0.5); o.stop(at + 7); }
  }
}
export type Sound = ReturnType<typeof makeSound>;
