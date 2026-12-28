// The sound of the jet while it burns: a soft roar and a torn one, laid over each other by how loud the jet is, the rumble under them,
// the shocks over them, the hiss of thin gas, and the tones of the waves in the chamber. The noise is made at three pitches, and the nearest is played at the pitch of the motor.
import { AIR, amp, type JetMix } from '../../lib/game/acoustics.ts';
import { JET_HZ, jetFor } from './make.ts';
import type { Desk, Roam } from './desk.ts';

/** What the jet does now. `gas`: the hiss without thrust, 0–1. `wobble`: a factor on the jet that shakes near the end of the burn. `tones`: the waves, with their pitch and strength. */
export interface JetNow { mix: JetMix; gas: number; wobble: number; pan: number; dist: number; slow: number; tones: { f: number; a: number }[] }
/**
 * The noise carries the measured spectrum of a rocket by itself (`jetNoise`), so what was laid over it to make it sound is small now: the rumble under it (`low`, which made a motor of 100 kN a boom: 38% of
 * its sound lay below 200 Hz, where the measured spectrum has 16%) and the two that add treble close up (`tear`, `hiss`).
 */
const LEVEL = { soft: 0.437, torn: 0.42, tear: 0.12, low: 0.2, hiss: 0.012, gas: 0.10, tone: 0.072, band: 1.35, echo: 0.36 }; // the jet leaves room above it: the ignition and a burst have to stand out
/**
 * A noise of the same strength is not equally loud at every pitch. With this the loudest three seconds of a firing are what `loudOf` in acoustics.ts expects, which the siren goes by: measured at
 * 0.9, 21, 101 and 913 kN in the wide view, within 0.3 LU, and 0.7 under it for the largest, which the limiter holds back. dB for a pitch in Hz.
 */
export const trimOf = (hz: number) => -1.5 * Math.exp(-(Math.log2(hz / 500) ** 2) / 3) + 1.4 * Math.exp(-(Math.log2(hz / 70) ** 2));

export function makeJet(desk: Desk) {
  const { ctx, gain } = desk; let live: ReturnType<typeof start> | null = null, wave: PeriodicWave | null = null;
  function start(at: number, peak: number, own: number) {
    let made = jetFor(own); if (!desk.get(`soft${made}`) || !desk.get(`torn${made}`)) made = JET_HZ; const kind = made === JET_HZ ? '' : made, rate = peak / made; // `own`: the pitch at full speed. A jet keeps its noise in slow time. The other two are made last: until then there is the one in the middle
    const nodes: AudioNode[] = [], notes: OscillatorNode[] = [], noises: Roam[] = [], out = gain(0), echo = gain(0, desk.nearSend); out.connect(desk.near); out.connect(echo); nodes.push(out, echo);
    const noise = (name: string, into: AudioNode[], r = 1) => { const q = desk.roam(name, into, at, r); noises.push(q); return q; };
    const put = (v: number, to: AudioNode) => { const g = gain(v, to); nodes.push(g); return g; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = desk.pass(type, f, q, to); nodes.push(b); return b; };
    const sides = [-1, 1].map((s) => { // two noises that know nothing of each other, one for each side: that is what makes it wide. Half a tone apart, so that they never run side by side either
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) { pan.connect(out); nodes.push(pan); } const bright = pass('lowpass', 9000, 0.5, pan ?? out), mild = pass('lowpass', 16000, 0.5, bright), soft = put(0, mild), torn = put(0, bright), tear = put(0, bright), high = pass('highpass', 1700, 0.6, tear), off = 1 + 0.03 * s;
      return { s, off, pan, bright, mild, soft, torn, tear, a: noise(`soft${kind}`, [soft], rate * off), b: noise(`torn${kind}`, [torn, high], rate * off) };
    });
    const low = put(0, out), lowF = pass('lowpass', 120, 0.8, pass('lowpass', 160, 0.7, low)), hiss = put(0, sides[0].bright), hiss2 = put(0, sides[1].bright), hissF = pass('highpass', 2600, 0.6, hiss), hissG = pass('highpass', 2600, 0.6, hiss2), gas = put(0, out), gasF = pass('bandpass', 3000, 0.5, gas), bands = [0, 1].map(() => { const g = put(0, out); return { g, F: pass('bandpass', 500, 14, g) }; }); noise('hiss', [lowF, hissF, gasF, bands[0].F]); noise('hiss', [hissG, bands[1].F]);
    wave ??= ctx.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, 0.52, 0.30, 0.17, 0.11, 0.06, 0.04, 0.02])); // a loud wave in a tube has steep fronts, so it has overtones
    const tones = [0, 1].map((i) => { const g = put(0, out), dull = pass('lowpass', 7000, 0.6, g), o = [0, 1].map((k) => { const v = put(k ? 0.62 : 1, dull), w = ctx.createOscillator(); w.setPeriodicWave(wave!); w.connect(v); w.start(at); notes.push(w); return w; }); return { g, dull, o, band: bands[i].g, F: bands[i].F }; });
    notes.forEach((s, i) => desk.free(s, ...(i ? [] : nodes))); // the notes sound for as long as the jet does, so what all of it goes through is let go with the first of them
    out.gain.setTargetAtTime(1, at, 0.004); return { made, out, echo, sides, low, lowF, hiss: [hiss, hiss2], gas, gasF, tones, wander: [Math.random() * 9, Math.random() * 9], was: at, stop(t: number) { for (const s of [...notes, ...noises]) s.stop(t); }, turn(t: number) { for (const q of noises) q.turn(t); } };
  }
  const sent = new Map<AudioParam, number>(), to = (p: AudioParam, v: number, at: number, soon: number, exact = 0.004) => { const was = sent.get(p); if (was !== undefined && Math.abs(v - was) <= exact * Math.max(1e-3, Math.abs(was))) return; sent.set(p, v); p.setTargetAtTime(v, at, soon); }; // only what has changed
  return {
    get on() { return !!live; }, get ready() { return !!(desk.get('soft') && desk.get('torn') && desk.get('hiss')); },
    /** Bring the jet to what it does now. It arrives late, by the distance. `soon`: how fast it follows, s. */
    set(n: JetNow, soon = 0.04) {
      const now = ctx.currentTime, at = now + n.dist / AIR, { mix: m, wobble: w } = n; if (!live) { if (!this.ready) return; live = start(now, m.peak, m.peak / n.slow); } const L = live, rate = m.peak / L.made, real = Math.min(0.1, now - L.was); L.was = now; L.turn(now);
      const shocks = Math.min(1, (m.torn * m.torn) / Math.max(1e-9, 0.96 * (m.soft * m.soft + m.torn * m.torn))), softTo = Math.min(16000, m.peak * (4 + 60 * (1 - shocks) ** 2)), trim = amp(trimOf(Math.max(20, m.peak))); // where the jet tears, the treble is that of its shocks: the even noise beside them ends sooner, or it would drown them
      for (const s of L.sides) { to(s.soft.gain, LEVEL.soft * m.soft * w * trim, at, soon); to(s.mild.frequency, softTo, at, 0.08); to(s.torn.gain, LEVEL.torn * m.torn * w * trim, at, soon); to(s.tear.gain, LEVEL.tear * m.tear * w * trim, at, soon); s.a.rate(rate * s.off, at, 0.06); s.b.rate(rate * s.off, at, 0.06); to(s.bright.frequency, m.bright, at, 0.06); if (s.pan) to(s.pan.pan, Math.max(-1, Math.min(1, 0.55 * n.pan + s.s * m.wide * 0.8)), now, 0.05); }
      to(L.low.gain, LEVEL.low * m.low * w, at, soon * 1.4); to(L.lowF.frequency, m.lowTo, at, 0.08); for (const h of L.hiss) to(h.gain, LEVEL.hiss * m.hiss * w, at, soon); to(L.gas.gain, LEVEL.gas * n.gas, at, 0.05); to(L.gasF.frequency, (900 + 3400 * n.gas) * n.slow, at, 0.08); to(L.echo.gain, LEVEL.echo * m.echo, at, 0.1);
      const loud = Math.hypot(m.soft, m.torn) * w; L.tones.forEach((q, i) => { const v = n.tones[i], a = v ? v.a * loud * Math.min(1, (900 / v.f) ** 0.4) : 0, f = (v?.f ?? 500) * n.slow; L.wander[i] += real; const s = L.wander[i], beat = (1.6 + 4.2 * (v?.a ?? 0)) * n.slow, drift = 1 + 0.0025 * Math.sin(s * 1.9) + 0.0018 * Math.sin(s * 5.3 + i); to(q.g.gain, LEVEL.tone * a, at, 0.05); to(q.band.gain, LEVEL.band * a * 0.5 * Math.sqrt(400 / Math.max(200, f)), at, 0.05); to(q.o[0].frequency, f * drift, at, 0.03); to(q.o[1].frequency, f * drift + beat, at, 0.03); to(q.F.frequency, f, at, 0.05); to(q.dull.frequency, Math.min(12000, 2200 + 5 * f), at, 0.08); });
    },
    /** End it. `soon`: s to fade. */
    stop(at = ctx.currentTime, soon = 0.03) { if (!live) return; const l = live; live = null; sent.clear(); l.out.gain.setTargetAtTime(0, at, soon); l.stop(at + 9 * soon); },
  };
}
