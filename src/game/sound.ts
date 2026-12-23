// The sound of the firing, made in code. It reaches the camera late, at the speed of sound.
export function makeSound() {
  let ctx: AudioContext | null = null, out: GainNode, low: GainNode, mid: GainNode, crack: GainNode, lowF: BiquadFilterNode, midF: BiquadFilterNode;
  const start = () => {
    if (ctx) { void ctx.resume(); return; }
    ctx = new AudioContext();
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0), pop = ctx.createBuffer(1, len, ctx.sampleRate), c = pop.getChannelData(0);
    let b = 0, e = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.2; if (Math.random() < 0.0009) e = 0.4 + Math.random() * 0.6; e *= 0.994; c[i] = w * e; }
    out = ctx.createGain(); out.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor(); out.connect(comp).connect(ctx.destination);
    const chain = (b: AudioBuffer, type: BiquadFilterType, f: number) => { const s = ctx!.createBufferSource(), q = ctx!.createBiquadFilter(), g = ctx!.createGain(); s.buffer = b; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = 0; s.connect(q).connect(g).connect(out); s.start(); return { g, q }; };
    ({ g: low, q: lowF } = chain(buf, 'lowpass', 140)); ({ g: mid, q: midF } = chain(buf, 'bandpass', 520)); ({ g: crack } = chain(pop, 'highpass', 900));
  };
  return {
    start,
    /** level 0–1 while the motor lights and dies; dB and the loudest pitch at the camera; distance in m; `slow` below 1 when time is slowed. A speaker cannot play 140 dB, so 60 dB of real difference is squeezed into 30. */
    set(level: number, dB: number, hz: number, dist: number, slow: number) {
      if (!ctx) return;
      const at = ctx.currentTime + dist / 343, loud = 10 ** (Math.min(12, dB - 142) / 40), k = Math.sqrt(level) * loud * (slow < 1 ? 0.45 : 1), f = Math.min(1400, Math.max(60, hz)) * (slow < 1 ? 0.5 : 1), sharp = Math.min(1.6, Math.max(0, (dB - 122) / 20)); // the crackle is only there when it is very loud
      lowF.frequency.setTargetAtTime(0.36 * f, at, 0.05); midF.frequency.setTargetAtTime(1.3 * f, at, 0.05);
      low.gain.setTargetAtTime(1.1 * k, at, 0.05); mid.gain.setTargetAtTime(1.5 * k * (slow < 1 ? 0.2 : 1), at, 0.05); crack.gain.setTargetAtTime(0.3 * level * loud * sharp * (slow < 1 ? 0 : 1), at, 0.05);
    },
    boom(dist: number) {
      if (!ctx) return;
      const at = ctx.currentTime + dist / 343, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(24, at + 0.7);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(1.4, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
      o.connect(g).connect(out); o.start(at); o.stop(at + 1.7);
      const s = ctx.createBufferSource(), n = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = n.getChannelData(0), h = ctx.createGain();
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.12));
      s.buffer = n; h.gain.value = 0.9; s.connect(h).connect(out); s.start(at);
    },
    /** two low falling notes, for a lost motor or contract */
    fall() {
      if (!ctx) return;
      for (const [f, when] of [[110, 0], [82, 0.32]]) { const at = ctx.currentTime + when, o = ctx.createOscillator(), q = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 0.5, at + 2.2); q.type = 'lowpass'; q.frequency.value = 320; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.35, at + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, at + 2.2); o.connect(q).connect(g).connect(out); o.start(at); o.stop(at + 2.3); }
    },
    mute(on: boolean) { if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.03); },
  };
}
