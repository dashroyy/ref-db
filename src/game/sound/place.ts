// The surroundings of the range: air that moves with the wind of the settings, leaves, a bird now and then by day, others at dusk,
// crickets, an owl and the hum of the floodlights at night. Birds go quiet when people get busy, and come back one by one. Rain falls
// around whoever stands there: a dull wash from far off, the patter on the concrete left and right of them, and on the sheets of the roof over the stand.
// When it stops, the roof and the trees drip for as long as the ground is wet (the same rule as the picture: `wetter`). All of it steps back under a count and a firing, and comes back.
import { wetter } from '../../lib/game/bounce.ts';
import { BIRDS } from './make.ts';
import type { Desk, Roam } from './desk.ts';

export const LEVEL = { air: 0.9, deep: 1.5, leaves: 0.30, crickets: 0.0065, hum: 0.0017, bird: 0.040, rain: 0.105, roof: 0.050, ground: 0.030, drops: 0.09, drip: 0.022 }, HOURS = ['night', 'dusk', 'day'] as const;
/** The far rain is a wash without an edge: above this pitch it loses so many dB, for the treble of rain is the drops that land near by. An even hiss up to 6 kHz was heard as one. */
const FAR = { hz: 1500, dB: -11 };
/** Under a count and a firing the wind and the rain step back to this, and how soon they go and come back, s. The siren and the jet are heard for themselves, and the place is there again when it is over. */
export const UNDER = { to: 0.4, down: 0.5, back: 1.8 };
/** Drips after rain: the fewest s between two when all is wet, and below how much wet none falls any more. */
const DRIP = { gap: 0.16, least: 0.035 };

export function makePlace(desk: Desk) {
  const { ctx, gain } = desk; let live: ReturnType<typeof start> | null = null, shower: ReturnType<typeof pour> | null = null, squallAt = 0, hour = 2, wind = 1, wet = false, gustAt = 0, birdAt = 0, quiet = 0, was = -1, damp = 0, seen = -1, dripAt = 0, low = false;
  const bed = gain(1, desk.air); // the wind and the rain go through here, so that they can step back without the birds and the things of the yard
  function start(at: number) {
    const nodes: AudioNode[] = [], hums: OscillatorNode[] = [], noises: Roam[] = [], out = gain(0, bed); nodes.push(out);
    const noise = (name: string, into: AudioNode, rate = 1) => { noises.push(desk.roam(name, [into], at, rate)); }, put = (v: number, to: AudioNode) => { const g = gain(v, to); nodes.push(g); return g; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = desk.pass(type, f, q, to); nodes.push(b); return b; }, side = (pan: number, to: AudioNode) => { const [p] = desk.side(pan, [to]); if (p !== to) nodes.push(p); return p; };
    const parts = [-0.75, 0.75].map((pan, i) => { const s = side(pan, out), air = put(0, s), deep = put(0, s), leaf = put(0, s), airF = pass('lowpass', 420, 0.5, air); noise('hiss', airF, 0.8); noise('hiss', pass('lowpass', 110, 0.6, pass('lowpass', 140, 0.6, deep)), 0.6); noise('leaves', leaf, i ? 0.93 : 1); return { air, airF, deep, leaf }; });
    const bugs = put(0, out), hum = put(0, out); noise('crickets', bugs); for (const [f, a] of [[100, 1], [200, 0.7], [300, 0.45], [400, 0.3], [600, 0.2]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(put(a, hum)); o.start(at); hums.push(o); }
    hums.forEach((s, i) => desk.free(s, ...(i ? [] : nodes)));
    out.gain.setTargetAtTime(1, at, 0.25); return { out, parts, bugs, hum, fresh: true, stop(t: number) { for (const s of [...hums, ...noises]) s.stop(t); }, turn(t: number) { for (const q of noises) q.turn(t); } };
  }
  /** The rain has nodes of its own, and only while it rains. For each side, and a little unlike: the wash of the rain far off, the patter on the concrete near by, and the patter on the roof; and single drops on its sheets. */
  function pour(at: number) {
    const nodes: AudioNode[] = [], noises: Roam[] = [], out = gain(0, bed), put = (v: number, to: AudioNode) => { const g = gain(v, to); nodes.push(g); return g; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode, dB = 0) => { const b = desk.pass(type, f, q, to); b.gain.value = dB; nodes.push(b); return b; };
    const sides = [-1, 1].map((s) => { const [p] = desk.side(0.8 * s, [out]); if (p !== out) nodes.push(p); const rush = put(0, p), far = pass('lowpass', 6500, 0.4, pass('highshelf', FAR.hz, 0, rush, FAR.dB)), roof = put(0, p), ground = put(0, p);
      noises.push(desk.roam('hiss', [pass('highpass', s < 0 ? 330 : 420, 0.4, far)], at, 1.15 + 0.07 * s), desk.roam('leaves', [pass('bandpass', s < 0 ? 2250 : 3000, 0.5, roof)], at, 1.45 - 0.12 * s), desk.roam('leaves', [pass('highpass', s < 0 ? 3000 : 3500, 0.5, ground)], at, 1.7 + 0.15 * s)); return { rush, far, roof, ground }; });
    const drops = desk.get('drops') ? put(0, out) : null; if (drops) noises.push(desk.roam('drops', [drops], at)); out.gain.setTargetAtTime(1, at, 0.3); drops?.gain.setTargetAtTime(LEVEL.drops, at, 0.8);
    const all = [out, ...nodes]; return { out, sides, fresh: true, turn(t: number) { for (const q of noises) q.turn(t); }, stop(t: number) { for (const q of noises) q.stop(t); setTimeout(() => { for (const n of all) n.disconnect(); }, 1000 * Math.max(0, t - ctx.currentTime) + 500); } };
  }
  const dry = (soon: number) => { if (!shower) return; const s = shower, now = ctx.currentTime; shower = null; s.out.gain.setTargetAtTime(0, now, soon); s.stop(now + 8 * soon); };
  /** Gusts of rain: it comes down harder and brighter for a second or two, on one side and then on the other, and more so in wind. */
  const squall = (now: number) => { const both = Math.random() + Math.random() - 1; const first = !!shower?.fresh; if (shower) shower.fresh = false; for (const s of shower?.sides ?? []) { const g = Math.exp((0.26 + 0.05 * Math.min(8, wind)) * (both + 0.7 * (Math.random() + Math.random() - 1))), soon = first ? 0.12 : 0.35 + 0.5 * Math.random(); s.rush.gain.setTargetAtTime(LEVEL.rain * g, now, soon); s.far.frequency.setTargetAtTime(6200 * g ** 0.7, now, soon); s.roof.gain.setTargetAtTime(LEVEL.roof * g ** 0.8, now, soon); s.ground.gain.setTargetAtTime(LEVEL.ground * g ** 1.2, now, soon); } }; // whoever comes to the range in the rain hears it at once, not a second later
  const settle = (now: number) => { if (!live) return; const first = live.fresh; live.fresh = false; for (const p of live.parts) { const g = Math.exp(0.55 * (Math.random() + Math.random() - 1) * Math.min(1.6, 0.6 + wind / 4)), v = 0.035 + 0.055 * wind ** 0.95 * g, soon = first ? 0.12 : 0.5 + Math.random(); p.air.gain.setTargetAtTime(LEVEL.air * v * 0.55, now, soon); p.deep.gain.setTargetAtTime(LEVEL.deep * v * (0.33 + 0.05 * wind), now, soon); p.airF.frequency.setTargetAtTime(260 + 95 * wind * g, now, soon); p.leaf.gain.setTargetAtTime(LEVEL.leaves * (0.02 + 0.045 * Math.max(0, wind - 0.4) * g ** 1.5), now, soon); } }; // every gust is made here, by chance, and none is in the noise itself. A strong wind stays 6 LU and more under the smallest motor
  /** One drop from the edge of the roof or from a branch, somewhere round the listener: into a puddle, or flat on the concrete. */
  const drip = (now: number) => { const far = Math.random(); desk.play('drip', { at: now + 0.02, gain: LEVEL.drip * (0.35 + 0.65 * Math.random() ** 2) * (1 - 0.6 * far), rate: 0.85 + 0.4 * Math.random(), pan: 1.6 * Math.random() - 0.8, to: 'place', echo: 0.05 + 0.25 * far, low: 14000 - 9000 * far }); };
  return {
    get on() { return !!live; }, /** How wet the place is to the ear, 0 to 1. */ get damp() { return damp; }, get low() { return low; },
    /** The wind and the rain step back under a count and a firing, and come back after it. */
    duck(on: boolean) { if (on === low) return; low = on; bed.gain.setTargetAtTime(on ? UNDER.to : 1, ctx.currentTime, on ? UNDER.down : UNDER.back); },
    world(h: number, w: number, rain = false) { if (h === hour && w === wind && rain === wet) return; if (h !== hour || rain !== wet) birdAt = 0; hour = h; wind = w; wet = rain; gustAt = 0; was = -1; },
    /** Nobody sings until then, s of the clock of the sound. */
    hush(until: number) { if (until < quiet + 1) return; const now = ctx.currentTime; if (now >= quiet) { was = -1; live?.bugs.gain.setTargetAtTime(0, now, 0.4); } quiet = until; birdAt = 0; },
    step() {
      const now = ctx.currentTime; if (!live) { if (!(desk.get('hiss') && desk.get('leaves') && desk.get('crickets'))) return; live = start(now); gustAt = 0; was = -1; }
      live.turn(now); if (now >= gustAt) { gustAt = now + 0.9 + 1.8 * Math.random(); settle(now); }
      if (seen >= 0) damp = wetter(damp, wet, Math.min(900, Math.max(0, now - seen))); seen = now; if (wet || damp < DRIP.least) dripAt = 0; else if (!dripAt) dripAt = now + 0.4 * Math.random(); else if (now >= dripAt) { drip(now); dripAt = now + (DRIP.gap + 0.5 * Math.random()) / damp ** 2; } // the wetter, the more of them: two or three a second at first, one in half a minute at the end
      const still = now < quiet ? 1 : 0; if (was !== hour + 10 * still) { was = hour + 10 * still; live.hum.gain.setTargetAtTime(LEVEL.hum * [1, 0.6, 0][hour], now, 0.6); if (!still) live.bugs.gain.setTargetAtTime((wet ? 0 : LEVEL.crickets) * [1, 0.45, 0][hour], now + (quiet ? 2 : 0), quiet ? 3 : 0.8); }
      if (wet) { if (!shower) { shower = pour(now); squallAt = 0; } shower.turn(now); if (now >= squallAt) { squallAt = now + 0.7 + 1.5 * Math.random(); squall(now); } return; } dry(0.6); // in the rain no bird sings
      if (!birdAt) birdAt = Math.max(now, quiet) + 1.2 + 5 * Math.random(); if (now >= birdAt && now >= quiet) {
        const all = Object.keys(BIRDS).filter((k) => BIRDS[k].hour === HOURS[hour]), k = all[Math.floor(Math.random() * all.length)], far = 0.35 + 0.65 * Math.random(), pan = 1.7 * Math.random() - 0.85; desk.play(k, { at: now + 0.02, gain: LEVEL.bird * BIRDS[k].loud * far, rate: 0.96 + 0.08 * Math.random(), pan, to: 'place', echo: 0.9 - 0.4 * far, low: 2500 + 9000 * far });
        birdAt = now + (hour ? 5 : 22) + (hour === 2 ? 12 : hour ? 13 : 45) * -Math.log(1 - 0.95 * Math.random());
      }
    },
    stop(soon = 0.12) { dry(soon); if (!live) return; const l = live, now = ctx.currentTime; live = null; l.out.gain.setTargetAtTime(0, now, soon); l.stop(now + 8 * soon); },
  };
}
