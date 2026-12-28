// Every sound there is, in the order in which they are needed. No page and no Web Audio in here: the worker and the page share it.
import { echoes } from '../../lib/game/acoustics.ts';
import { BIRDS, JETS, JET_HZ, SOUNDS, TORN, crickets, drops, hiss, jetNoise, leaves, valley, type Made } from './make.ts';
import { VOICES } from './things.ts';

export interface Ware { name: string; data: Float32Array<ArrayBuffer>[] }
type Job = [name: string, make: (sr: number) => Made<Float32Array | Float32Array[]>];
const JOBS: Job[] = [
  ...['tab', 'step', 'stop', 'pass', 'fail', 'lock', 'tick'].flatMap((k) => SOUNDS[k].map((m): Job => [k, m])), ['hiss', (sr) => hiss(sr, 5.3, 3)], ['torn', (sr) => jetNoise(sr, 6.1, TORN, 2)], ['soft', (sr) => jetNoise(sr, 7.3, 0, 1)],
  ['valley', (sr) => valley(sr, echoes([0.7, 0], [1.5, 6]))], ...Object.entries(SOUNDS).filter(([k]) => !['tab', 'step', 'stop', 'pass', 'fail', 'lock', 'tick'].includes(k)).flatMap(([k, l]) => l.map((m): Job => [k, m])),
  ...JETS.filter((hz) => hz !== JET_HZ).flatMap((hz, i): Job[] => [[`torn${hz}`, (sr) => jetNoise(sr, 6.1, TORN, 12 + i, hz)], [`soft${hz}`, (sr) => jetNoise(sr, 7.3, 0, 21 + i, hz)]]),
  ['leaves', (sr) => leaves(sr, 7.1, 4)], ['crickets', (sr) => crickets(sr, 6.7)], ['drops', (sr) => drops(sr, 6.9)], ...Object.entries(BIRDS).map(([k, b]): Job => [k, b.make]), ...VOICES,
];
/** All of it, one small step after the other. */
export function* work(sr: number): Generator<Ware | undefined, void> { for (const [name, make] of JOBS) { const g = make(sr); let q = g.next(); while (!q.done) { yield; q = g.next(); } const v = q.value; yield { name, data: (Array.isArray(v) ? v : [v]) as Float32Array<ArrayBuffer>[] }; } }
export const COUNT = JOBS.length;
