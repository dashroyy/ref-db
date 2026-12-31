// The desk that works out the solid model (src/lib/game/plastic.ts) for the pictures: a design, a pressure on the bench, or all moments of a firing. It hands back plain numbers, so it can stand in a background worker
// (solid.worker.ts) or, in a browser without one, on the page itself, and it answers in between: no slice of the work is long.
import { afterPressure, alongFiring, atPressure, field, firstYield, peak, solidModel, type Kind, type Region, type Show, type SolidModel, type SolidState } from '../lib/game/plastic.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';

export const SHOWS: readonly Show[] = ['use', 'vm', 'principal', 'hoop', 'along', 'plastic', 'temp', 'move'];
/** The mesh as the picture needs it. `unit`: metres for 1 of its lengths. `wound`: the case is a wound one, which cannot yield. */
export interface Body { el: ArrayLike<number>; x: ArrayLike<number>; r: ArrayLike<number>; size: number; region: ArrayLike<number>; regions: Region[]; left: string | null; assumed: string[]; wound: boolean }
/** The highest value of a quantity and where it is. T: °C there. */
export interface Top { value: number; at: number; place: string; side: string; region: string; kind: Kind; T: number }
/** A state in numbers for the picture: every quantity for each node of each element, and the highest of each. `metal`: the highest von Mises stress in a metal. `nozzle`: the part of the nozzle that is nearest to its limit. */
export interface Shot { when: SolidState['when']; t: number; p: number; asked: number; large: boolean; U: Float32Array; v: Record<Show, Float32Array>; top: Record<Show, Top | null>; metal: Top | null; nozzle: Top | null }
export interface Built { wall: number; strength: number }
export type First = ReturnType<typeof firstYield>;
/** `body`: the mesh of a motor alone. `bench`: the same with the pressure at which it first yields. `press`: that motor under a pressure, or after it (`off`). `curve`: the highest permanent strain at some pressures. `firing`: every moment of it. A new job of the first, second or last kind ends the one before. */
export type Job = { n: number } & ({ do: 'body' | 'bench'; d: MotorDesign; built?: Built } | { do: 'firing'; d: MotorDesign; built?: Built; f: Firing; outside?: number } | { do: 'press'; p: number; off: boolean; id: number } | { do: 'curve'; ps: number[] } | { do: 'stop' });
export type Answer = { n: number } & ({ say: 'body'; body: Body } | { say: 'first'; first: First } | { say: 'shot'; shot: Shot; id?: number } | { say: 'share'; share: number } | { say: 'point'; p: number; v: number; stopped: boolean } | { say: 'end' } | { say: 'none' });

const bodyOf = (m: SolidModel): Body => ({ el: Int32Array.from(m.mesh.el), x: Float64Array.from(m.mesh.x), r: Float64Array.from(m.mesh.r), size: m.size, region: Uint8Array.from(m.region), regions: m.regions, left: m.left, assumed: m.assumed, wound: m.regions.some((r) => r.part === 'case' && r.kind === 'fibre') });
export function shotOf(m: SolidModel, s: SolidState): Shot {
  const v = Object.fromEntries(SHOWS.map((q) => [q, Float32Array.from(field(m, s, q))])) as Shot['v'], top = (q: Show, only?: (r: Region) => boolean): Top | null => { const p = peak(m, s, q, only); return p && { value: p.value, at: p.at, place: p.place, side: p.side, region: p.region, kind: m.regions[m.region[p.at >> 3]].kind, T: v.temp[p.at] }; };
  return { when: s.when, t: s.t, p: s.p, asked: s.asked, large: s.large, U: Float32Array.from(s.U), v, top: Object.fromEntries(SHOWS.map((q) => [q, top(q)])) as Shot['top'], metal: top('vm', (r) => r.kind === 'metal'), nozzle: top('use', (r) => r.part === 'nozzle') };
}
/** What of an answer can be handed over without a copy. */
export const handed = (a: Answer): ArrayBuffer[] => (a.say === 'shot' ? [a.shot.U, ...Object.values(a.shot.v)].map((q) => q.buffer as ArrayBuffer) : []);

/** `budget`: ms of work before others get their turn. */
export function makeDesk(post: (a: Answer) => void, budget: number) {
  let now = 0, m: SolidModel | null = null, turn = 0; const pause = () => new Promise<void>((go) => setTimeout(go, budget < 20 ? 10 : 0));
  return async (j: Job): Promise<void> => {
    const { n } = j; try {
      if (j.do === 'stop') { now = n; m = null; return; }
      if (j.do === 'press') { if (m && n === now) post({ n, say: 'shot', id: j.id, shot: shotOf(m, j.off ? afterPressure(m, j.p) : atPressure(m, j.p)) }); return; }
      if (j.do === 'curve') { const mine = ++turn; for (const p of j.ps) { await pause(); if (n !== now || mine !== turn || !m) return; const s = atPressure(m, p), stopped = s.p < p * (1 - 1e-6); post({ n, say: 'point', p: s.p, v: peak(m, s, 'plastic')?.value ?? 0, stopped }); if (stopped) return; } return; }
      now = n; m = solidModel(j.d, j.built); if (!m) return post({ n, say: 'none' }); post({ n, say: 'body', body: bodyOf(m) }); await pause(); if (n !== now) return;
      if (j.do !== 'firing') { if (j.do === 'bench') post({ n, say: 'first', first: firstYield(m) }); return post({ n, say: 'end' }); }
      const of = m, work = alongFiring(of, j.f, j.outside === undefined ? {} : { outside: j.outside }); let since = performance.now();
      for (;;) { const r = work.next(); if (r.done) return post({ n, say: 'end' }); if (r.value.state) { post({ n, say: 'shot', shot: shotOf(of, r.value.state) }); post({ n, say: 'share', share: r.value.done / r.value.of }); } if (performance.now() - since > budget) { await pause(); if (n !== now) return; since = performance.now(); } }
    } catch (e) { console.warn('The solid model has no answer:', e); if (n === now) post({ n, say: 'none' }); }
  };
}
