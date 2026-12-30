// The room around the bench and the hall of machines: air that is moved through long ducts, soft and low, and in the hall the machine
// that works at the station which is looked at. Nothing in it comes round again, and it stays under everything else: whoever designs
// for an hour should not notice it before it stops.
import type { Desk, Roam } from './desk.ts';
import { THINGS } from './things.ts';

/** Where the player is, away from the range. */
export type Room = 'bench' | 'hall';
/**
 * The machines that are heard, by the name of their station. `hz`: the pitch of the spindle, or of the motor that drives it, and `tone` how strong that is. `cut`: the noise of the tool, where it lies, Hz,
 * and how sharp (Q). `deep`: the weight of the machine, a rumble below 160 Hz. `sway`: how the load comes and goes, times a second, for no cut is even. `rise`: it starts at half its pitch, and takes about three
 * times so long, s, to get up. `again`: a thing (things.ts) that is heard in it every so many s, and how much faster than by itself. A new machine is one row here.
 */
interface Voice { hz: number; tone: number; cut: [hz: number, q: number, strength: number]; deep: number; sway: number; rise?: number; again?: [thing: string, every: number, rate: number] }
export const MACHINES: Record<string, Voice> = {
  bar: { hz: 176, tone: 1, cut: [2300, 0.6, 1], deep: 0.8, sway: 1.46 }, // a lathe: gears that sing, and steel that peels
  flow: { hz: 98, tone: 1.2, cut: [720, 0.5, 1.5], deep: 1.5, sway: 1.18 }, // three rollers that press a tube thin: slow and heavy, and its oil pump
  wound: { hz: 262, tone: 0.55, cut: [1300, 0.5, 0.5], deep: 0.3, sway: 0.4 }, // a carriage that runs to and fro, and fibre that hisses through its eye
  weld: { hz: 100, tone: 0.5, cut: [3600, 0.5, 1.2], deep: 0.2, sway: 3.1 }, // an arc: a thin hiss with the hum of its transformer
  proof: { hz: 147, tone: 0.9, cut: [900, 0.5, 0.6], deep: 0.7, sway: 2.3 }, // a pump that pushes water
  lpbf: { hz: 139, tone: 0.3, cut: [850, 0.4, 0.9], deep: 0.35, sway: 0.5 }, // the fans of a chamber full of gas: the laser itself has no sound
  waam: { hz: 100, tone: 1.3, cut: [4300, 0.4, 1.0], deep: 0.4, sway: 5.5 }, // a thick arc on wire: it buzzes and spits
  ct: { hz: 120, tone: 0.9, cut: [600, 0.5, 0.3], deep: 0.5, sway: 0.3 }, // the low hum of a high voltage
  hip: { hz: 74, tone: 1.1, cut: [480, 0.5, 0.7], deep: 1.1, sway: 1.9 }, // a pump that holds the pressure
  // what goes on in the film of the making and has no machine of its own in the hall. The others follow below
  'film.boring': { hz: 128, tone: 1.2, cut: [560, 0.8, 1.6], deep: 1.2, sway: 1.1 }, // the lathe again, from inside the metal
  'film.furnace': { hz: 49, tone: 0.2, cut: [230, 0.4, 2.2], deep: 2.2, sway: 0.4 }, // burners behind a thick wall
  'film.press': { hz: 62, tone: 1.7, cut: [420, 0.5, 0.5], deep: 1.4, sway: 0.5, rise: 0.8 }, // gas that is pumped in, and held
};
Object.assign(MACHINES, { 'film.weld': MACHINES.weld, 'film.forming': MACHINES.flow, 'film.cutting': MACHINES.bar, 'film.winding': MACHINES.wound, 'film.arc': MACHINES.waam, 'film.printing': { ...MACHINES.lpbf, again: ['printer-coat', 0.56, 1.9] }, 'film.scan': { ...MACHINES.ct, again: ['ct-scan', 0.5, 0.9] } } satisfies Record<string, Voice>);
const LEVEL = { vent: 0.27, air: 0.016, fan: 0.0009, tone: 0.0030, cut: 0.020, deep: 0.14 }, SIZE: Record<Room, number> = { bench: 0.5, hall: 1 };

export function makeHall(desk: Desk) {
  const { ctx, gain } = desk; let live: ReturnType<typeof start> | null = null, wave: PeriodicWave | null = null, was: Room | '' = '', runs = '', next = 0, due = 0, breath = 0, tired = 0, begun = false;
  function start(at: number) {
    const nodes: AudioNode[] = [], notes: OscillatorNode[] = [], noises: Roam[] = [], out = gain(0, desk.room); nodes.push(out);
    const put = (v: number, to: AudioNode) => { const g = gain(v, to); nodes.push(g); return g; }, pass = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => { const b = desk.pass(type, f, q, to); nodes.push(b); return b; }, note = (f: number, to: AudioNode) => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(to); o.start(at); notes.push(o); return o; };
    // the ducts: two rows of the same even noise, one for each side, dark, with a little air above them that a phone can play too
    const vents = [-1, 1].map((s) => { const [p] = desk.side(0.7 * s, [out]); if (p !== out) nodes.push(p); const vent = put(LEVEL.vent, p), air = put(LEVEL.air, p); noises.push(desk.roam('hiss', [pass('lowpass', 130 + 25 * s, -3, pass('lowpass', 210, -3, vent)), pass('highpass', 260, -3, pass('lowpass', 1100, -3, air))], at, 0.8 + 0.05 * s)); return vent; });
    const fan = put(LEVEL.fan, out); note(97.3, fan); note(98.1, fan); note(194.9, put(0.4, fan)); // two fans that do not run quite alike: a slow beat, a little over one second long
    const work = put(0, out), dull = pass('lowpass', 2600, -3, work), tone = put(0, dull), cut = put(0, work), deep = put(0, work), cutF = pass('bandpass', 2000, 0, cut); wave ??= ctx.createPeriodicWave(new Float32Array(9), Float32Array.from([0, 1, 0.5, 0.42, 0.12, 0.2, 0.08, 0.05, 0.03]));
    const spin = [0, 1].map(() => { const o = note(100, tone); o.setPeriodicWave(wave!); return o; }); noises.push(desk.roam('hiss', [cutF, pass('lowpass', 120, -3, pass('lowpass', 160, -3, deep))], at, 0.93));
    notes.forEach((s, i) => desk.free(s, ...(i ? [] : nodes)));
    return { out, vents, work, tone, cut, cutF, deep, spin, stop(t: number) { for (const s of [...notes, ...noises]) s.stop(t); }, turn(t: number) { for (const q of noises) q.turn(t); } };
  }
  const stop = (soon = 0.12) => { if (!live) return; const l = live, now = ctx.currentTime; live = null; was = runs = ''; l.out.gain.setTargetAtTime(0, now, soon); l.stop(now + 8 * soon); };
  return {
    get on() { return !!live; }, stop,
    /** Once in each picture. `machine`: the station whose machine works just now, or nothing. */
    step(room: Room, machine = '') {
      const now = ctx.currentTime; if (!live) { if (!desk.get('hiss')) return; live = start(now); was = ''; next = breath = 0; } const l = live; l.turn(now);
      if (room !== was) { l.out.gain.setTargetAtTime(SIZE[room], now, was ? 0.5 : begun ? 0.3 : 1.2); was = room; begun = true; } // the very first time it comes up slowly; after the range it is there at once, or there is a hole between the two
      if (now >= breath) { breath = now + 2 + 3 * Math.random(); for (const v of l.vents) v.gain.setTargetAtTime(LEVEL.vent * Math.exp(0.24 * (Math.random() + Math.random() - 1)), now, 1.6); } // the draught in a duct is never quite even
      const v = room === 'hall' ? MACHINES[machine] : undefined, name = v ? machine : '';
      if (name !== runs) { runs = name; next = 0; due = now + 0.15; tired = now + 40; l.work.gain.setTargetAtTime(v ? 1 : 0, now, v ? 0.45 : 0.35); if (v) { l.spin.forEach((o, i) => { const f = v.hz * (1 + 0.0035 * i); if (v.rise) o.frequency.setTargetAtTime(0.5 * f, now, 0.02); o.frequency.setTargetAtTime(f, v.rise ? now + 0.12 : now, v.rise ?? 0.35); }); l.cutF.frequency.setTargetAtTime(v.cut[0], now, 0.1); l.cutF.Q.setTargetAtTime(v.cut[1], now, 0.1); l.tone.gain.setTargetAtTime(LEVEL.tone * v.tone, now, 0.3); l.deep.gain.setTargetAtTime(LEVEL.deep * v.deep, now, 0.3); } } // the spindle winds up, and falls silent as it runs down
      if (v?.again && now >= due) { const [thing, every, rate] = v.again; due = now + every; desk.play(thing, { gain: THINGS[thing].loud * (0.8 + 0.2 * Math.random()), rate: rate * (0.97 + 0.06 * Math.random()), to: 'room' }); }
      if (v && now >= tired) { tired = Infinity; l.work.gain.setTargetAtTime(0.5, now, 12); } // a machine that nobody has touched for a while is heard from further away
      if (v && now >= next) { next = now + (0.35 + 0.3 * Math.random()) / v.sway; l.cut.gain.setTargetAtTime(LEVEL.cut * v.cut[2] * (0.6 + 0.8 * Math.random()), now, 0.12 / v.sway); l.spin[1].frequency.setTargetAtTime(v.hz * (1 + 0.0035 * (0.4 + 1.2 * Math.random())), now, 0.6); } // the second spindle wanders a little: a beat that came every 2.9 s on the dot was heard as a loop
    },
  };
}
