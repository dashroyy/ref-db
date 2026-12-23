// The mixing desk: an input with its own volume for the range, for the surroundings and for the tools of the page, the echo of the
// valley, and a limiter at the end that nothing gets past. It plays the single sounds, and lets go of every node after use.
import { gainOf, type Volumes } from '../../lib/game/acoustics.ts';

export type Input = 'range' | 'place' | 'tools';
export interface Play { at?: number; gain?: number; rate?: number; pan?: number; to?: Input | 'rack'; echo?: number; low?: number }
const TOP = 0.8, SOFT = 0.62; // the highest sample that leaves the desk, and where the bend to it begins

export function makeDesk(ctx: BaseAudioContext) {
  const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // the end of the chain. The compressor turns down what is too loud, with the few milliseconds of foresight that it has, and the curve holds the rest
  const master = gain(0, ctx.destination), bend = ctx.createWaveShaper(), N = 2048, curve = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const x = (2 * i) / N - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < SOFT ? a : SOFT + (TOP - SOFT) * Math.tanh((a - SOFT) / (TOP - SOFT))); } bend.curve = curve; bend.oversample = '4x'; bend.connect(master);
  const hold = ctx.createDynamicsCompressor(); hold.threshold.value = -4; hold.knee.value = 3; hold.ratio.value = 20; hold.attack.value = 0.001; hold.release.value = 0.14; const back = gain(0.77, bend); hold.connect(back); // a compressor adds gain of its own: this takes it off again
  const floor = ctx.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 24; floor.Q.value = 0.6; floor.connect(hold);
  // the echo of the valley, in four pieces one behind the other: the browser needs 25 ms to take in all of it at once, and the page would stand still
  const valley = gain(1), PIECE = 0.75, takeIn = (d: Float32Array<ArrayBuffer>[], from: number) => { const n = Math.min(d[0].length - from, Math.round(PIECE * ctx.sampleRate)), b = ctx.createBuffer(d.length, n, ctx.sampleRate), c = ctx.createConvolver(), late = ctx.createDelay(5); d.forEach((v, i) => b.copyToChannel(v.subarray(from, from + n), i)); c.normalize = false; c.buffer = b; late.delayTime.value = from / ctx.sampleRate; valley.connect(late); late.connect(c); c.connect(floor); return from + n; };
  const input = { range: gain(1, floor), place: gain(1, floor), tools: gain(1, floor) }, send = { range: gain(1, valley), place: gain(1, valley) }, near = gain(1, input.range), nearSend = gain(1, send.range), air = gain(1, input.place), airSend = gain(1, send.place); // `near` and `air` close when the camera leaves the range
  /** A filter that takes a new pitch once in 128 samples. For each sample would cost ten times as much, and nobody hears it. */
  const pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = type; for (const p of [b.frequency, b.Q, b.gain, b.detune]) if ('automationRate' in p) p.automationRate = 'k-rate'; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const store = new Map<string, AudioBuffer[]>(), turn = new Map<string, number>(), alive = new Set<AudioScheduledSourceNode>(); let most = 0;
  /** Free every node of a sound when its source has ended. */
  const free = (s: AudioScheduledSourceNode, ...nodes: AudioNode[]) => { alive.add(s); most = Math.max(most, alive.size); s.onended = () => { alive.delete(s); s.onended = null; s.disconnect(); for (const n of nodes) n.disconnect(); }; };
  const side = (pan: number, to: AudioNode[]): AudioNode[] => { if (!ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); for (const t of to) p.connect(t); return [p]; };
  return {
    ctx, gain, pass, free, side, get stock() { return store.size; }, near, nearSend, air, airSend, get alive() { return alive.size; }, get most() { return most; }, set most(v: number) { most = v; },
    /** Take in a sound that was made. `calmly`: a long one in several steps, so that no frame is late. */
    bring(name: string, data: Float32Array<ArrayBuffer>[], calmly = false) {
      if (name === 'valley') { let from = 0; const step = () => { from = takeIn(data, from); if (from < data[0].length) { if (calmly) setTimeout(step, 40); else step(); } }; return step(); }
      const b = ctx.createBuffer(data.length, data[0].length, ctx.sampleRate); data.forEach((d, i) => b.copyToChannel(d, i)); store.set(name, [...(store.get(name) ?? []), b]);
    },
    /** A sound by its name. If there are several versions they take turns, starting anywhere. */
    get(name: string): AudioBuffer | null { const l = store.get(name); if (!l) return null; const i = ((turn.get(name) ?? Math.floor(Math.random() * l.length)) + 1 + (l.length > 3 && Math.random() < 0.4 ? 1 : 0)) % l.length; turn.set(name, i); return l[i]; },
    /** Play a single sound. Returns how long it lasts, s, or 0 if it is not made yet. */
    play(name: string, { at = 0, gain: g = 1, rate = 1, pan = 0, to = 'range', echo = 0, low = 0 }: Play = {}): number {
      const b = this.get(name); if (!b || g < 1e-4 || alive.size > 90) return 0; const s = ctx.createBufferSource(), v = ctx.createGain(), used: AudioNode[] = [v]; s.buffer = b; s.playbackRate.value = rate; v.gain.value = g;
      if (low && low < 15000) { const f = pass('lowpass', low, 0.5, v); s.connect(f); used.push(f); } else s.connect(v);
      const out = to === 'range' ? near : to === 'place' ? air : to === 'rack' ? input.range : input.tools; if (Math.abs(pan) > 0.02) { const p = side(pan, [out]); if (p[0] !== out) used.push(p[0]); v.connect(p[0]); } else v.connect(out);
      if (echo && (to === 'range' || to === 'place')) { const e = gain(echo, to === 'range' ? nearSend : airSend); v.connect(e); used.push(e); } free(s, ...used); s.start(Math.max(ctx.currentTime, at)); return b.duration / rate;
    },
    volumes(v: Volumes, soon = 0.03) { const t = ctx.currentTime; master.gain.setTargetAtTime(v.on ? gainOf(v.all) : 0, t, soon); input.range.gain.setTargetAtTime(gainOf(v.range), t, soon); send.range.gain.setTargetAtTime(gainOf(v.range), t, soon); input.place.gain.setTargetAtTime(gainOf(v.place), t, soon); send.place.gain.setTargetAtTime(gainOf(v.place), t, soon); input.tools.gain.setTargetAtTime(gainOf(v.tools), t, soon); },
    /** Open or close the range: from the bench it is not heard. */
    open(v: boolean, soon = 0.06) { const t = ctx.currentTime; for (const g of [near, nearSend, air, airSend]) g.gain.setTargetAtTime(v ? 1 : 0, t, soon); },
    /** Let the surroundings go quiet, or come back, from a time on. */
    airTo(v: number, at: number, soon: number) { for (const g of [air, airSend]) g.gain.setTargetAtTime(v, at, soon); },
  };
}
export type Desk = ReturnType<typeof makeDesk>;
