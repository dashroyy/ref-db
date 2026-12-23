// The surroundings of the range: air that moves with the wind of the settings, leaves, a bird now and then by day, others at dusk,
// crickets, an owl and the hum of the floodlights at night. Birds go quiet when people get busy, and come back one by one.
import { BIRDS } from './make.ts';
import type { Desk } from './desk.ts';

const LEVEL = { air: 0.9, deep: 1.5, leaves: 0.30, crickets: 0.0065, hum: 0.0017, bird: 0.040 }, HOURS = ['night', 'dusk', 'day'] as const;

export function makePlace(desk: Desk) {
  const { ctx, gain } = desk; let live: ReturnType<typeof start> | null = null, hour = 2, wind = 1, gustAt = 0, birdAt = 0, quiet = 0, was = -1;
  function start(at: number) {
    const nodes: AudioNode[] = [], sources: AudioScheduledSourceNode[] = [], out = gain(0, desk.air); nodes.push(out);
    const loop = (name: string, into: AudioNode, where: number, rate = 1) => { const b = desk.get(name)!, s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(into); s.start(at, b.duration * ((where + Math.random() * 0.3) % 1)); sources.push(s); }, put = (v: number, to: AudioNode) => { const g = gain(v, to); nodes.push(g); return g; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = desk.pass(type, f, q, to); nodes.push(b); return b; }, side = (pan: number, to: AudioNode) => { const [p] = desk.side(pan, [to]); if (p !== to) nodes.push(p); return p; };
    const parts = [-0.75, 0.75].map((pan, i) => { const s = side(pan, out), air = put(0, s), deep = put(0, s), leaf = put(0, s), airF = pass('lowpass', 420, 0.5, air); loop('hiss', airF, 0.1 + 0.5 * i, 0.8); loop('hiss', pass('lowpass', 110, 0.6, pass('lowpass', 140, 0.6, deep)), 0.3 + 0.5 * i, 0.6); loop('leaves', leaf, 0.5 * i, i ? 0.93 : 1); return { air, airF, deep, leaf }; });
    const bugs = put(0, out), hum = put(0, out); loop('crickets', bugs, 0); for (const [f, a] of [[100, 1], [200, 0.7], [300, 0.45], [400, 0.3], [600, 0.2]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(put(a, hum)); o.start(at); sources.push(o); }
    for (const s of sources) desk.free(s); let left = sources.length; for (const s of sources) { const one = s.onended!; s.onended = (e) => { one.call(s, e); if (!--left) for (const n of nodes) n.disconnect(); }; }
    out.gain.setTargetAtTime(1, at, 0.5); return { out, parts, bugs, hum, sources };
  }
  const settle = (now: number) => { if (!live) return; for (const p of live.parts) { const g = Math.exp(0.55 * (Math.random() + Math.random() - 1) * Math.min(1.6, 0.6 + wind / 4)), v = 0.035 + 0.055 * wind ** 1.25 * g, soon = 0.5 + Math.random(); p.air.gain.setTargetAtTime(LEVEL.air * v * 0.55, now, soon); p.deep.gain.setTargetAtTime(LEVEL.deep * v * (0.3 + 0.08 * wind), now, soon); p.airF.frequency.setTargetAtTime(260 + 95 * wind * g, now, soon); p.leaf.gain.setTargetAtTime(LEVEL.leaves * (0.02 + 0.045 * Math.max(0, wind - 0.4) ** 1.2 * g), now, soon); } };
  return {
    get on() { return !!live; },
    world(h: number, w: number) { if (h === hour && w === wind) return; if (h !== hour) birdAt = 0; hour = h; wind = w; gustAt = 0; was = -1; },
    /** Nobody sings until then, s of the clock of the sound. */
    hush(until: number) { if (until < quiet + 1) return; const now = ctx.currentTime; if (now >= quiet) { was = -1; live?.bugs.gain.setTargetAtTime(0, now, 0.4); } quiet = until; birdAt = 0; },
    step() {
      const now = ctx.currentTime; if (!live) { if (!(desk.get('hiss') && desk.get('leaves') && desk.get('crickets'))) return; live = start(now); gustAt = 0; was = -1; }
      if (now >= gustAt) { gustAt = now + 0.9 + 1.8 * Math.random(); settle(now); }
      const still = now < quiet ? 1 : 0; if (was !== hour + 10 * still) { was = hour + 10 * still; live.hum.gain.setTargetAtTime(LEVEL.hum * [1, 0.6, 0][hour], now, 0.6); if (!still) live.bugs.gain.setTargetAtTime(LEVEL.crickets * [1, 0.45, 0][hour], now + (quiet ? 2 : 0), quiet ? 3 : 0.8); }
      if (!birdAt) birdAt = Math.max(now, quiet) + 1.2 + 5 * Math.random(); if (now >= birdAt && now >= quiet) {
        const all = Object.keys(BIRDS).filter((k) => BIRDS[k].hour === HOURS[hour]), k = all[Math.floor(Math.random() * all.length)], far = 0.35 + 0.65 * Math.random(), pan = 1.7 * Math.random() - 0.85; desk.play(k, { at: now + 0.02, gain: LEVEL.bird * BIRDS[k].loud * far, rate: 0.96 + 0.08 * Math.random(), pan, to: 'place', echo: 0.9 - 0.4 * far, low: 2500 + 9000 * far });
        birdAt = now + (hour ? 5 : 22) + (hour === 2 ? 12 : hour ? 13 : 45) * -Math.log(1 - 0.95 * Math.random());
      }
    },
    stop(soon = 0.12) { if (!live) return; const l = live, now = ctx.currentTime; live = null; l.out.gain.setTargetAtTime(0, now, soon); for (const s of l.sources) s.stop(now + 8 * soon); },
  };
}
