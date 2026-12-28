// The mixing desk: an input with its own volume for the range, for the surroundings and for the tools of the page, the echo of the
// valley, and a limiter at the end that nothing gets past. It plays the single sounds and the noises that go on, and lets go of every
// node after use. While nobody can hear it, it plays nothing: a clock that stands still would keep all of it for later.
import { gainOf, type Volumes } from '../../lib/game/acoustics.ts';

export type Input = 'range' | 'place' | 'tools';
/** `to`: 'rack' has the volume of the range and 'room' that of the surroundings, and both are heard from the bench too. 'yard' is the place, for the things that move there: they can be ended without its birds. 'late' is the same, for the few that may be heard longer. */
export interface Play { at?: number; gain?: number; rate?: number; pan?: number; to?: Input | 'rack' | 'room' | 'yard' | 'late'; echo?: number; low?: number }
/** A noise that goes on. `turn` once per picture, `rate` for another pitch, `stop` to end it. */
export interface Roam { turn(now: number): void; rate(v: number, at: number, soon: number): void; stop(at: number): void }
const MIDDLE = 170; // below this pitch both loudspeakers play the same, Hz
const TOP = 0.8, SOFT = 0.62; // the highest sample that leaves the desk, and where the bend to it begins
const LAP = 0.22, UP = Float32Array.from({ length: 33 }, (_, i) => Math.sin((Math.PI / 64) * i)), DOWN = UP.slice().reverse(); // how two pieces of a noise are laid over each other, s

export function makeDesk(ctx: BaseAudioContext, heard: () => boolean = () => true) {
  const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  // the end of the chain. The compressor turns down what is too loud, with the few milliseconds of foresight that it has, and the curve holds the rest
  const master = gain(0, ctx.destination), bend = ctx.createWaveShaper(), N = 2048, curve = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const x = (2 * i) / N - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < SOFT ? a : SOFT + (TOP - SOFT) * Math.tanh((a - SOFT) / (TOP - SOFT))); } bend.curve = curve; bend.oversample = '4x'; bend.connect(master);
  const hold = ctx.createDynamicsCompressor(); hold.threshold.value = -4; hold.knee.value = 3; hold.ratio.value = 20; hold.attack.value = 0.001; hold.release.value = 0.14; const back = gain(0.77, bend); hold.connect(back); // a compressor adds gain of its own: this takes it off again
  const floor = ctx.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 24; floor.Q.value = 0.6;
  // the bass in the middle: what the two sides have in common passes as it is, and only their difference loses its bass. A large motor was a rumble that pulled at one ear and then at the other in headphones
  const middle = gain(1, hold), apart = gain(1), less = gain(-1, apart), high = ctx.createBiquadFilter(); middle.channelCount = 1; middle.channelCountMode = 'explicit'; middle.channelInterpretation = 'speakers'; high.type = 'highpass'; high.frequency.value = MIDDLE; high.Q.value = -3; floor.connect(middle); middle.connect(less); floor.connect(apart); apart.connect(high); high.connect(hold);
  // the echo of the valley, in pieces one behind the other: the browser needs 25 ms to take in all of it at once, and the page would stand still
  const valley = gain(1), PIECE = 0.35, takeIn = (d: Float32Array<ArrayBuffer>[], from: number) => { const n = Math.min(d[0].length - from, Math.round(PIECE * ctx.sampleRate)), b = ctx.createBuffer(d.length, n, ctx.sampleRate), c = ctx.createConvolver(), late = ctx.createDelay(5); d.forEach((v, i) => b.copyToChannel(v.subarray(from, from + n), i)); c.normalize = false; c.buffer = b; late.delayTime.value = from / ctx.sampleRate; valley.connect(late); late.connect(c); c.connect(floor); return from + n; };
  const input = { range: gain(1, floor), place: gain(1, floor), tools: gain(1, floor) }, send = { range: gain(1, valley), place: gain(1, valley) }, near = gain(1, input.range), nearSend = gain(1, send.range), air = gain(1, input.place), airSend = gain(1, send.place), room = gain(1, input.place); // `near` and `air` close when the camera leaves the range, and `room` is what is heard at the bench and in the hall
  /** A filter that takes a new pitch once in 128 samples. For each sample would cost ten times as much, and nobody hears it. */
  const pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = type; for (const p of [b.frequency, b.Q, b.gain, b.detune]) if ('automationRate' in p) p.automationRate = 'k-rate'; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
  const store = new Map<string, AudioBuffer[]>(), turn = new Map<string, number>(), alive = new Set<AudioScheduledSourceNode>(), single = new Map<AudioScheduledSourceNode, { v: GainNode; to: string }>(), going = new Map<string, { s: AudioBufferSourceNode; v: GainNode; p?: StereoPannerNode; next: number }>(); let most = 0;
  /** Free every node of a sound when its source has ended. */
  const free = (s: AudioScheduledSourceNode, ...nodes: AudioNode[]) => { alive.add(s); most = Math.max(most, alive.size); s.onended = () => { alive.delete(s); single.delete(s); s.onended = null; s.disconnect(); for (const n of nodes) n.disconnect(); }; };
  const side = (pan: number, to: AudioNode[]): AudioNode[] => { if (!ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); for (const t of to) p.connect(t); return [p]; };
  return {
    ctx, gain, pass, free, side, get stock() { return store.size; }, near, nearSend, air, airSend, room, get alive() { return alive.size; }, get most() { return most; }, set most(v: number) { most = v; },
    /** Take in a sound that was made. `calmly`: a long one in several steps, so that no frame is late. */
    bring(name: string, data: Float32Array<ArrayBuffer>[], calmly = false) {
      if (name === 'valley') { let from = 0; const step = () => { from = takeIn(data, from); if (from < data[0].length) { if (calmly) setTimeout(step, 40); else step(); } }; return step(); }
      const b = ctx.createBuffer(data.length, data[0].length, ctx.sampleRate); data.forEach((d, i) => b.copyToChannel(d, i)); store.set(name, [...(store.get(name) ?? []), b]);
    },
    /** A sound by its name. If there are several versions they take turns, starting anywhere. */
    get(name: string): AudioBuffer | null { const l = store.get(name); if (!l) return null; const i = ((turn.get(name) ?? Math.floor(Math.random() * l.length)) + 1 + (l.length > 3 && Math.random() < 0.4 ? 1 : 0)) % l.length; turn.set(name, i); return l[i]; },
    /**
     * A noise that goes on for as long as it is wanted and never comes round again: every few seconds another piece of the same row,
     * from a place picked by chance, is laid over the end of the last one. A row that simply runs in a circle is heard as one.
     */
    roam(name: string, into: AudioNode[], at: number, rate = 1): Roam {
      const b = this.get(name)!, long = () => Math.min(3, (0.5 * b.duration) / rate) * (0.7 + 0.6 * Math.random());
      const lay = (from: number, first: boolean) => { const s = ctx.createBufferSource(), v = gain(first ? 1 : 0); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(v); for (const n of into) v.connect(n); if (!first) v.gain.setValueCurveAtTime(UP, from, LAP); free(s, v); s.start(from, b.duration * Math.random()); return { s, v }; };
      let on = lay(at, true), gone: typeof on | null = null, next = at + long();
      return {
        turn(now) { if (now < next - 0.12) return; const from = Math.max(next, now + 0.01); gone = on; on = lay(from, false); gone.v.gain.setValueCurveAtTime(DOWN, from, LAP); gone.s.stop(from + LAP); next = from + LAP + long(); },
        rate(v, t, soon) { if (Math.abs(v - rate) <= 0.004 * rate) return; rate = v; for (const p of [gone, on]) p?.s.playbackRate.setTargetAtTime(v, t, soon); },
        stop(t) { for (const p of [gone, on]) p?.s.stop(t); },
      };
    },
    /** A note that somebody else plays counts as a single sound of the range. */
    once(s: AudioScheduledSourceNode, v: GainNode) { single.set(s, { v, to: 'range' }); },
    /** End the single sounds that still play, or wait for their turn, and what is kept going: those that go to `what`, or all of them. */
    cut(soon = 0.02, ...what: string[]) { const now = ctx.currentTime; for (const [s, { v, to }] of [...single]) if (!what.length || what.includes(to)) { v.gain.cancelScheduledValues(now); v.gain.setTargetAtTime(0, now, soon); s.stop(now + 7 * soon); single.delete(s); } },
    /** Keep a voice going that was made without a seam: call it in each picture, with where it is now. `keep` s after the last call it dies away by itself. */
    keep(name: string, { gain: g = 1, rate = 1, pan = 0, to = 'range', low = 0 }: Play, keep = 0.5) {
      if (!heard()) return; const now = ctx.currentTime; let q = going.get(name); if (q && !single.has(q.s)) q = undefined; if (q && now < q.next) return;
      if (!q) { const b = this.get(name); if (!b || g < 1e-4 || alive.size > 90) return; const s = ctx.createBufferSource(), v = gain(0), out = to === 'range' ? near : to === 'room' ? room : air, [p] = side(pan, [out]), f = low && low < 15000 ? pass('lowpass', low, 0.5, v) : null; s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(f ?? v); v.connect(p); free(s, v, ...(f ? [f] : []), ...(p === out ? [] : [p])); single.set(s, { v, to: 'going' }); s.start(now, b.duration * Math.random()); going.set(name, q = { s, v, p: p === out ? undefined : p as StereoPannerNode, next: 0 }); }
      q.next = now + 0.1; q.v.gain.cancelScheduledValues(now); q.v.gain.setTargetAtTime(g, now, 0.09); q.v.gain.setTargetAtTime(0, now + keep, 0.1); q.p?.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.09); q.s.stop(now + keep + 0.8); // the last word on when it stops counts
    },
    /** Play a single sound. Returns how long it lasts, s, or 0 if it is not made yet or nobody would hear it. */
    play(name: string, { at = 0, gain: g = 1, rate = 1, pan = 0, to = 'range', echo = 0, low = 0 }: Play = {}): number {
      const b = heard() ? this.get(name) : null; if (!b || g < 1e-4 || alive.size > 90) return 0; const s = ctx.createBufferSource(), v = ctx.createGain(), used: AudioNode[] = [v]; s.buffer = b; s.playbackRate.value = rate; v.gain.value = g;
      if (low && low < 15000) { const f = pass('lowpass', low, 0.5, v); s.connect(f); used.push(f); } else s.connect(v);
      const out = to === 'range' ? near : to === 'place' || to === 'yard' || to === 'late' ? air : to === 'room' ? room : to === 'rack' ? input.range : input.tools; if (Math.abs(pan) > 0.02) { const p = side(pan, [out]); if (p[0] !== out) used.push(p[0]); v.connect(p[0]); } else v.connect(out);
      if (echo && (to === 'range' || to === 'place' || to === 'yard' || to === 'late')) { const e = gain(echo, to === 'range' ? nearSend : airSend); v.connect(e); used.push(e); } free(s, ...used); single.set(s, { v, to }); s.start(Math.max(ctx.currentTime, at)); return b.duration / rate;
    },
    volumes(v: Volumes, soon = 0.03) { const t = ctx.currentTime; master.gain.setTargetAtTime(v.on ? gainOf(v.all) : 0, t, soon); input.range.gain.setTargetAtTime(gainOf(v.range), t, soon); send.range.gain.setTargetAtTime(gainOf(v.range), t, soon); input.place.gain.setTargetAtTime(gainOf(v.place), t, soon); send.place.gain.setTargetAtTime(gainOf(v.place), t, soon); input.tools.gain.setTargetAtTime(gainOf(v.tools), t, soon); },
    /** Open or close the range: from the bench it is not heard. */
    open(v: boolean, soon = 0.06) { const t = ctx.currentTime; for (const g of [near, nearSend, air, airSend]) g.gain.setTargetAtTime(v ? 1 : 0, t, soon); },
    /** Let the surroundings go quiet, or come back, from a time on. */
    airTo(v: number, at: number, soon: number) { for (const g of [air, airSend]) g.gain.setTargetAtTime(v, at, soon); },
  };
}
export type Desk = ReturnType<typeof makeDesk>;
