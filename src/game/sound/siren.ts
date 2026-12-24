// The warning siren of the range, on a pole to the left of the stand. It is not a recording and not a row of samples: a rotor is
// turned here as the motor of a real one would turn it, and everything follows its speed, so that it can start in the middle of a count, be
// hurried, and run down by itself. The numbers of it are in src/lib/game/acoustics.ts.
import { LEAD, driven, chopped, rotorAt, throws, type SirenVoice } from '../../lib/game/acoustics.ts';
import { rng } from './make.ts';
import type { Desk } from './desk.ts';

const LEVEL = 0.05, CALM = 0.45, PAN = -0.35, ECHO = 0.42, RUSH = 0.35, SHAKE = 9, HUNT = 2.5, KICK = 0.2; // HUNT: a rotor never keeps its speed quite even. KICK: the speed that the motor gives it at once
/** It steps back for the crack of the ignition, and when that is over it is let up again: from when, s, and how far. */
const ROOM = [{ from: -0.42, to: 0.12, soon: 0.07 }, { from: 0.35, to: 0.7, soon: 0.6 }], REST = 0.1; // REST: a rotor that turns slower is not heard

export function makeSiren(desk: Desk, v: SirenVoice) {
  const { ctx, gain } = desk; let live: ReturnType<typeof start> | null = null;
  const waves = v.rotors.map(([, , rows], i) => { const { cos, sin } = chopped(rows, v.rough, rng(71 + i)); return ctx.createPeriodicWave(cos, sin, { disableNormalization: true }); }), curve = Float32Array.from({ length: 1025 }, (_, i) => throws(i / 512 - 1));
  const level = (calm: boolean) => LEVEL * v.loud * (calm ? CALM : 1);
  function start(at: number, t: number, calm: boolean) {
    const nodes: AudioNode[] = [], put = (g: number, to?: AudioNode) => { const n = gain(g, to); nodes.push(n); return n; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode, dB = 0) => { const b = desk.pass(type, f, q, to); b.gain.value = dB; nodes.push(b); return b; };
    const out = put(0), [side] = desk.side(PAN, [desk.near]); out.connect(side); if (side !== desk.near) nodes.push(side); out.connect(put(ECHO, desk.nearSend));
    // the horn passes nothing below its lowest pitch and favours two bands, and the air on the way takes the edge off
    const [low, one, two] = v.mouth, room = put(1, out), mouth = pass('highpass', low, 0.8, pass('peaking', one, 0.9, pass('peaking', two, 1, pass('lowpass', 3200, 0.6, room), 7), 7)), voice = put(0, mouth);
    // a row of ones, turned down to the speed of the rotor: pitch and loudness hang on it, and the inertia is worked out by the browser between two pictures
    const ones = ctx.createBufferSource(), b = ctx.createBuffer(1, 128, ctx.sampleRate), speed = put(rotorAt(v, t, calm ? 0 : KICK)), shaped = ctx.createWaveShaper(), full = Float32Array.from({ length: 128 }, () => 1); b.copyToChannel(full, 0); ones.buffer = b; ones.loop = true; ones.connect(speed); shaped.curve = curve; speed.connect(shaped); shaped.connect(voice.gain); nodes.push(shaped);
    const notes = v.rotors.map(([ratio, strength, rows], i) => { const o = ctx.createOscillator(); o.setPeriodicWave(waves[i]); o.frequency.value = 0; const turns = put((v.hz * ratio) / rows[0][0]); speed.connect(turns); turns.connect(o.frequency); o.connect(put(strength / Math.hypot(...v.rotors.map((r) => r[1])), voice)); return o; });
    // the air itself: it rushes through the ports, and it is never quite even
    const air = desk.get('hiss'), wind = air ? ctx.createBufferSource() : null; if (wind) { wind.buffer = air; wind.loop = true; wind.connect(pass('bandpass', two, 0.5, put(RUSH, voice))); const shake = put(SHAKE * v.rough), uneven = put(0, shake); shaped.connect(uneven.gain); wind.connect(pass('lowpass', 45, 0.6, uneven)); shake.connect(voice.gain); const hunt = put(HUNT); wind.connect(pass('lowpass', 1.5, 0.6, hunt)); hunt.connect(speed.gain); }
    const all: AudioScheduledSourceNode[] = [ones, ...notes, ...(wind ? [wind] : [])]; all.forEach((s, i) => { desk.free(s, ...(i ? [] : nodes)); s.start(at); }); out.gain.setTargetAtTime(level(calm), at, calm ? 0.4 : 0.03);
    return { out, room, speed, calm, on: -1, step: 0, stop(t: number) { for (const s of all) s.stop(t); } };
  }
  const stop = (soon = 0.03) => { if (!live) return; const l = live, now = ctx.currentTime; live = null; l.out.gain.setTargetAtTime(0, now, soon); l.stop(now + 9 * soon); };
  return {
    get on() { return !!live; }, stop,
    /** Once in each picture: `t` is the time of the count. It starts only before the firing, and stops by itself when the rotor is at rest. */
    turn(t: number, calm: boolean) {
      if (!live) { if (t < -LEAD || t >= ROOM[0].from) return; live = start(ctx.currentTime + 0.005, t, calm); }
      const now = ctx.currentTime, l = live, on = driven(v, t); if (on !== l.on) { l.on = on; l.speed.gain.setTargetAtTime(on, now + 0.005, on ? v.up : v.down); }
      if (calm !== l.calm) { l.calm = calm; l.out.gain.setTargetAtTime(level(calm), now, 0.1); }
      const next = ROOM[l.step]; if (next && t >= next.from) { l.step++; l.room.gain.setTargetAtTime(next.to, now, next.soon); } if (t > v.down * Math.log(1 / REST)) stop(0.2);
    },
  };
}
