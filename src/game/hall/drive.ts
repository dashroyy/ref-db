// Every machine of the hall can be told how far its step is, and says where the workpiece sits and where the tool meets it. The hall puts this round each station as it is built, so that a station
// file only says what is its own: when its step is over (`done`), where its workpiece is (`seat`) and where its tool is (`tool`). For the stations that say nothing of it the table below knows.
//   s.work(0.4)        the machine stands as it does at 40% of its step, and stays so until it is told again; the arc, the chips and what turns go on by the clock
//   s.work(null)       it runs by itself again, round after round; so it does when another station is looked at
//   s.anchors.work     an empty object in the middle of the workpiece, its axis along x; it goes along with the workpiece, and userData has { L, R }, m
//   s.anchors.tool     an empty object where the tool meets the workpiece
//   s.anchors.dock     an empty object in front of the machine, at the edge of the aisle, where the crane sets a case down or picks it up; its axis along x
//   s.swap(o)          shows `o` where the workpiece sits, in place of the simple one that the four new machines have; null: the simple one is back
import * as THREE from 'three';
import { HALL, type StationKey } from '../../lib/game/hallplan.ts';
import type { V3 } from './kit.ts';
import type { Seat, Station } from './station.ts';

export interface Size { R: number; L: number; Y: number; s: number }
export interface Driven extends Station {
  /** s into the round at which the step is over. After it the machine goes back to where it began. */ done: number;
  /** How far the step is, 0–1, or null: it runs by itself. */ work(part: number | null): void; readonly part: number | null;
  anchors: { work: THREE.Object3D; tool: THREE.Object3D; dock: THREE.Object3D }; swap(o: THREE.Object3D | null): void;
}
/** How many seconds at the end of a round a machine only goes back. */
const BACK: Partial<Record<StationKey, number>> = { weld: 2.4, flow: 2.2, bar: 2.2, wound: 2.4, pt: 1.2, rt: 2, ut: 2, proof: 1 };
/** The close look of a station follows its tool already. This is the way from there to the very place where the tool meets the case. */
const TOOL: Partial<Record<StationKey, (p: V3, q: Size) => V3>> = { flow: (p, q) => [p[0] - 0.08 * q.s, q.Y + q.R, 0], bar: (p, q) => [p[0] - 0.006 * q.s, q.Y, q.R], wound: (p, q) => [2.5 * p[0], q.Y + q.R, 0], rt: (p, q) => [p[0], q.Y, q.R], pt: (_p, q) => [0, q.Y + q.R, 0] };

/** The place of a workpiece in a machine: its middle at `at` in `into`, its axis along x, or upright. `own`: what the machine shows there by itself. It stays where it is and moves into the place. */
export function seatOf(into: THREE.Object3D, at: V3, L: number, R: number, own: readonly THREE.Object3D[], upright = true): Seat {
  const place = new THREE.Object3D(); place.name = 'work'; place.position.set(...at); if (upright) place.rotation.z = Math.PI / 2; place.userData = { L, R }; into.add(place); into.updateMatrixWorld(true); for (const o of own) place.attach(o); return { place, own };
}

/** In front of a machine, in its own axes, m: at the edge of the aisle, which begins as far in front of the machines as their row stands back from it. */
export const dockOf = (key: StationKey, R: number): V3 => [0, Math.max(0.9, 0.5 + R), key === 'store' || key === 'gate' ? 1.9 : HALL.aisle[0] - HALL.back - 0.1];

export function driven(s: Station, q: Size): Driven {
  const work = s.seat?.place ?? new THREE.Object3D(), tool = new THREE.Object3D(), dock = new THREE.Object3D(), run = s.step.bind(s), hide = s.hide.bind(s), paint = s.paint, done = s.done ?? s.time - (BACK[s.key] ?? 0); let part: number | null = null, other: THREE.Object3D | null = null;
  if (!s.seat) { work.name = 'work'; work.position.set(0, q.Y, 0); work.userData = { L: q.L, R: q.R }; s.group.add(work); } tool.name = 'tool'; dock.name = 'dock'; s.group.add(tool, dock);
  dock.position.set(...dockOf(s.key, q.R));
  const point = () => { const p = s.tool?.() ?? s.close?.at() ?? [0, q.Y, 0], f = s.tool ? undefined : TOOL[s.key]; tool.position.set(...(f ? f(p, q) : p)); };
  const at = (t: number) => (part === null ? t : part * done), out = Object.assign(s, {
    done, anchors: { work, tool, dock }, work(p: number | null) { part = p === null ? null : Math.min(1, Math.max(0, p)); }, step(t: number, clock: number) { run(at(t), clock); point(); }, paint: paint && ((c: CanvasRenderingContext2D, w: number, h: number, t: number) => paint(c, w, h, at(t))),
    /** Another station is looked at: this one runs by itself again, with what is its own. */ hide() { hide(); part = null; out.swap(null); },
    swap(o: THREE.Object3D | null) { if (other === o) return; other?.removeFromParent(); other = o; for (const w of s.seat?.own ?? []) w.visible = !o; if (o) work.add(o); },
  });
  Object.defineProperty(out, 'part', { get: () => part }); return out as unknown as Driven;
}
