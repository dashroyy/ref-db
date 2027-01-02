// The desk that works out the solid model (src/lib/game/plastic.ts) for the pictures: a design, a pressure on the bench, or all moments of a firing. It hands back plain numbers, so it can stand in a background worker
// (solid.worker.ts) or, in a browser without one, on the page itself, and it answers in between: no slice of the work is long.
import { afterPressure, alongFiring, atPressure, bare, field, firstYield, peak, solidModel, strengthGone, LARGE, type Behind, type Kind, type Region, type Show, type SolidModel, type SolidState } from '../lib/game/plastic.ts';
import { NOZZLE_SOLID } from '../lib/game/solidstuff.ts';
import { cutOf, plainPlace } from '../lib/game/frontcut.ts';
import { closureOf, metalOf, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { metalWord } from '../lib/game/stock.ts';
import type { Heat } from '../lib/game/heat.ts';

export const SHOWS: readonly Show[] = ['use', 'vm', 'principal', 'hoop', 'along', 'plastic', 'temp', 'move'];
/** The mesh as the picture needs it. `unit`: metres for 1 of its lengths. `wound`: the case is a wound one, which cannot yield. */
export interface Body { el: ArrayLike<number>; x: ArrayLike<number>; r: ArrayLike<number>; size: number; region: ArrayLike<number>; regions: Region[]; left: string | null; assumed: string[]; wound: boolean; rule: SolidModel['rule']; /** Above this the closure has no strength left, °C, and its metal in a word. */ gone: number; metal: string; /** Above this the resin of a wound case has no strength left, °C. */ bears: number; /** Nothing insulates the closure from its cone. */ bare: boolean; /** The strength of the throat insert is not well known, so its share is rough. */ rough: boolean; /** Parts that get no share of their strength, by their numbers in `regions`, and why in a few words. */ mute: { regions: number[]; why: string } | null; /** The elements of its dome, 1 for each, and where the rest begins (frontcut.ts), for a motor that has another front end. They are not drawn. */ cut: { skip: Uint8Array; x: number } | null }
/** The highest value of a quantity and where it is. T: °C there. */
export interface Top { value: number; at: number; place: string; side: string; region: string; kind: Kind; T: number; /** It has yielded, and the number of its strain is not told (UNTOLD). */ over?: boolean }
/**
 * Behind a cone that insulates nothing the thin end of the closure yields in the heat, and how far changes with the mesh: 0.7% with the usual elements and 2.1% with elements half as large, in the burn already. So there the picture only says where the closure has yielded. This strain stands for it, that of the yield strength. SURE: what counts as yielded, as on the scale.
 */
export const UNTOLD = 0.002, SURE = 1e-4;
/** A state in numbers for the picture: every quantity for each node of each element, and the highest of each. `metal`: the highest von Mises stress in a metal. `shell`, `nozzle`: the place in the case with its closure, and in the nozzle, that uses most of its strength. */
export interface Shot { when: SolidState['when']; t: number; p: number; asked: number; large: boolean; U: Float32Array; v: Record<Show, Float32Array>; top: Record<Show, Top | null>; metal: Top | null; shell: Top | null; nozzle: Top | null; /** The hottest place of the closure. */ shut: Top | null; /** The highest plastic strain in the case with its closure. */ kept: Top | null; /** The share of the tube that has reached its yield strength, 0 to 1. A narrow ring that bends is a small share. */ tube: number; /** The share of it that has begun to stretch for good, by 0.01% or more. */ begun: number }
export interface Built { wall: number; strength: number }
export type First = ReturnType<typeof firstYield>;
/** `body`: the mesh of a motor alone. `bench`: the same with the pressure at which it first yields. `press`: that motor under a pressure, or after it (`off`). `curve`: the highest permanent strain at some pressures. `firing`: every moment of it. A new job of the first, second or last kind ends the one before. */
export type Job = { n: number } & ({ do: 'body' | 'bench'; d: MotorDesign; built?: Built } | { do: 'firing'; d: MotorDesign; built?: Built; f: Firing; outside?: number; /** Of this firing, if the page has it. It cannot go to a worker. */ heat?: Heat | null } | { do: 'press'; p: number; off: boolean; id: number } | { do: 'curve'; ps: number[] } | { do: 'stop' });
export type Answer = { n: number } & ({ say: 'body'; body: Body } | { say: 'first'; first: First } | { say: 'shot'; shot: Shot; id?: number } | { say: 'share'; share: number } | { say: 'behind'; behind: Behind } | { say: 'point'; p: number; v: number; stopped: boolean } | { say: 'tube'; p: number } | { say: 'end' } | { say: 'none' });

/**
 * The elements of the nozzle that touch a corner where two of its parts meet. The stress there grows with every finer mesh, so it is a number of the mesh: such a place keeps its colour, but no highest value is taken from it. A corner of a part is a node that one of its elements has alone, or that three of them share.
 */
const cornered = new WeakMap<SolidModel, Uint8Array>();
export function cornersOf(m: SolidModel): Uint8Array {
  const was = cornered.get(m); if (was) return was; const { el, x, r } = m.mesh, n = el.length / 8, out = new Uint8Array(n), at = new Map<string, Map<number, number>>(), key = (v: number) => `${x[v].toFixed(2)} ${r[v].toFixed(2)}`, inside = (e: number) => m.regions[m.region[e]].part === 'nozzle';
  for (let e = 0; e < n; e++) if (inside(e)) for (let k = 0; k < 4; k++) { const s = key(el[8 * e + k]), q = at.get(s) ?? new Map<number, number>(); at.set(s, q); q.set(m.region[e], (q.get(m.region[e]) ?? 0) + 1); }
  for (let e = 0; e < n; e++) if (inside(e)) for (let k = 0; k < 4; k++) { const q = at.get(key(el[8 * e + k]))!; if (q.size > 1 && [...q.values()].some((c) => c % 2)) out[e] = 1; } cornered.set(m, out); return out;
}
/** The elements that the picture leaves out, 1 for each of the whole model, or null. */
const skipOf = (m: SolidModel): Uint8Array | null => { const c = cutOf(m.c); if (!c) return null; const out = new Uint8Array(m.mesh.el.length / 8); out.set(c.skip); return out; };
/** A stack of loose washers is one block in the model, so the stress in it is not that of the real part. */
const muteOf = (m: SolidModel): Body['mute'] => { const of = (ok: (r: Region) => boolean) => m.regions.flatMap((r, i) => (ok(r) ? [i] : [])), stack = NOZZLE_SOLID[m.d.insert ?? 'graphite']?.stack; if (m.left) return null; return stack ? { regions: of((r) => r.name === 'throat insert'), why: 'a stack of washers: not judged' } : null; };
const firstOf = (m: SolidModel): First => { const c = cutOf(m.c), f = firstYield(m, 20, c?.skip); return f && c ? { ...f, place: plainPlace(f.place) } : f; };
const bodyOf = (m: SolidModel): Body => ({ el: Int32Array.from(m.mesh.el), x: Float64Array.from(m.mesh.x), r: Float64Array.from(m.mesh.r), size: m.size, region: Uint8Array.from(m.region), regions: m.regions, left: m.left, assumed: m.assumed, wound: m.regions.some((r) => r.part === 'case' && r.kind === 'fibre'), rule: m.rule, gone: strengthGone(m.d), metal: metalWord(closureOf(m.d)), bears: metalOf(m.d).maxT, bare: !m.left && bare(m.d), rough: !m.left && !!NOZZLE_SOLID[m.d.insert ?? 'graphite']?.rough, mute: muteOf(m), cut: ((skip) => skip && { skip, x: cutOf(m.c)!.x })(skipOf(m)) });
/** How much of the case tube has reached its yield strength. */
function tubeOf(m: SolidModel, use: ArrayLike<number>, from = 0.995): number { const g = m.regions.findIndex((r) => r.name === 'case tube' && r.kind === 'metal'); let n = 0, all = 0; for (let i = 0; i < use.length; i++) if (m.region[i >> 3] === g) { all++; if (use[i] >= from) n++; } return all ? n / all : 0; }
export function shotOf(m: SolidModel, s: SolidState): Shot {
  const v = Object.fromEntries(SHOWS.map((q) => [q, Float32Array.from(field(m, s, q))])) as Shot['v'], mute = muteOf(m)?.regions ?? []; for (let i = 0; mute.length && i < v.use.length; i++) if (mute.includes(m.region[i >> 3])) v.use[i] = NaN; const gone = skipOf(m), corners = gone ? cornersOf(m).map((v, i) => v | gone[i]) : cornersOf(m), judged = (r: Region) => !mute.includes(m.regions.indexOf(r)), top = (q: Show, only?: (r: Region) => boolean): Top | null => { const p = peak(m, s, q, only, q === 'temp' || q === 'move' ? gone ?? undefined : corners); return p && { value: p.value, at: p.at, place: gone ? plainPlace(p.place) : p.place, side: p.side, region: p.region, kind: m.regions[m.region[p.at >> 3]].kind, T: v.temp[p.at] }; };
  let kept = top('plastic', (r) => r.part !== 'nozzle'), most = top('plastic'), large = s.large; const shut = (r: Region) => r.part === 'closure'; if (!m.left && s.when !== 'bench' && bare(m.d)) {
    const own = top('plastic', shut); for (let i = 0; i < v.plastic.length; i++) if (v.plastic[i] >= SURE && shut(m.regions[m.region[i >> 3]])) v.plastic[i] = UNTOLD; if (own && own.value >= SURE) kept = most = { ...own, value: UNTOLD, over: true }; large = s.large && (top('plastic', (r) => r.part === 'case')?.value ?? 0) > LARGE;
  }
  const tube = tubeOf(m, v.use), begun = tubeOf(m, v.plastic, 1e-4); if (gone) for (const a of Object.values(v)) for (let i = 0; i < a.length; i++) if (gone[i >> 3]) a[i] = NaN;
  return { when: s.when, t: s.t, p: s.p, asked: s.asked, large, U: Float32Array.from(s.U), v, top: Object.fromEntries(SHOWS.map((q) => [q, q === 'plastic' ? most : top(q, q === 'use' ? judged : undefined)])) as Shot['top'], metal: top('vm', (r) => r.kind === 'metal'), shell: top('use', (r) => r.part !== 'nozzle'), nozzle: top('use', (r) => r.part === 'nozzle' && judged(r)), shut: top('temp', shut), kept, tube, begun };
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
      if (j.do === 'curve') { const mine = ++turn, whole = (s: SolidState) => tubeOf(m!, field(m!, s, 'use')) > 0.5; let under = 0, over = 0; for (const p of j.ps) { await pause(); if (n !== now || mine !== turn || !m) return; const s = atPressure(m, p), stopped = s.p < p * (1 - 1e-6); post({ n, say: 'point', p: s.p, v: peak(m, s, 'plastic', undefined, skipOf(m) ?? undefined)?.value ?? 0, stopped }); if (!over) { if (whole(s)) over = s.p; else under = s.p; } if (stopped) break; }
        for (let i = 0; over && i < 6; i++) { await pause(); if (n !== now || mine !== turn || !m) return; const p = (under + over) / 2; if (whole(atPressure(m, p))) over = p; else under = p; } if (over) post({ n, say: 'tube', p: over }); return; }
      now = n; m = solidModel(j.d, j.built); if (!m) return post({ n, say: 'none' }); post({ n, say: 'body', body: bodyOf(m) }); await pause(); if (n !== now) return;
      if (j.do !== 'firing') { if (j.do === 'bench') post({ n, say: 'first', first: firstOf(m) }); return post({ n, say: 'end' }); }
      const of = m, work = alongFiring(of, j.f, { ...(j.outside === undefined ? {} : { outside: j.outside }), ...(j.heat ? { heat: j.heat } : {}), behind: (q) => post({ n, say: 'behind', behind: q }) }); let since = performance.now();
      for (;;) { const r = work.next(); if (r.done) return post({ n, say: 'end' }); if (r.value.state) { post({ n, say: 'shot', shot: shotOf(of, r.value.state) }); post({ n, say: 'share', share: r.value.done / r.value.of }); } if (performance.now() - since > budget) { await pause(); if (n !== now) return; since = performance.now(); } }
    } catch (e) { console.warn('The solid model has no answer:', e); if (n === now) post({ n, say: 'none' }); }
  };
}
