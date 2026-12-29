// Small surprises hidden in the game (lib/game/eggs.ts has their names). This is the one place where they are registered: the page calls startEggs once, and the range asks for its own
// (range.ts) when it is built. None of them is built before its place is, none does anything in a picture in which it is not found, and none is known to the code that writes reports and files.
// Every egg ends in `tell` of card.ts, which opens its card and is the only way to found.ts.
import * as THREE from 'three';
import type { Hall } from '../hall/scene.ts';
import { cardAt, tell } from './card.ts';
import { makeHallEggs } from './hall.ts';
import { startPageEggs } from './page.ts';
import type { RangeEggs, Spot } from './range.ts';

/** Where each egg hides: the file in this folder that builds it or listens for it. */
export const HIDES: Record<string, string> = { dashlabs: 'rocket.ts', gnome: 'gnome.ts', star: 'sky.ts', newyear: 'sky.ts', cat: 'hall.ts', duck: 'hall.ts', cheat: 'page.ts', cube: 'page.ts', word: 'page.ts' };

export interface EggPage {
  canvas: HTMLCanvasElement; stage: HTMLElement; cam: THREE.PerspectiveCamera;
  /** The eggs of the range while the picture is that of the range, or null. */ range(): RangeEggs | null;
  /** The workshop while the picture is that of the workshop, or null. */ hall(): Hall | null;
  /** The picture is the usual one: not that of a sensor. */ plain(): boolean; /** Less movement was asked for. */ calm(): boolean;
}
const SLOP = 6, QUICK = 600; // a click: the pointer moved less than so many px, and was down for less than so many ms

export function startEggs(page: EggPage) {
  const { canvas, cam } = page, v = new THREE.Vector3(), shop = makeHallEggs(); cardAt(page.stage, page.calm); startPageEggs(tell);
  const spots = (): readonly Spot[] => { const h = page.hall(); return h ? shop.spots(h) : page.range()?.spots() ?? []; };
  /** The egg under a point of the picture, px from its top left corner. `wide`: a finger, which is less exact than a mouse. */
  const under = (x: number, y: number, wide = false): string | null => {
    const W = canvas.clientWidth, H = canvas.clientHeight, k = H / (2 * Math.tan((cam.fov * Math.PI) / 360)); let best: string | null = null, least = Infinity;
    for (const s of spots()) for (const [bx, by, bz, r] of s.balls) { v.set(bx, by, bz).applyMatrix4(cam.matrixWorldInverse); const far = -v.z; if (far < 0.3) continue; v.applyMatrix4(cam.projectionMatrix); const d = Math.hypot(((v.x + 1) / 2) * W - x, ((1 - v.y) / 2) * H - y), reach = Math.max((r * k) / far, wide ? 22 : 10); if (d <= reach && far < least) { least = far; best = s.key; } }
    return best;
  };
  let down: { x: number; y: number; t: number; id: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.button === 0 ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d || d.id !== e.pointerId || e.timeStamp - d.t > QUICK || Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP || !page.plain()) return;
    const r = canvas.getBoundingClientRect(), key = under(e.clientX - r.left, e.clientY - r.top, e.pointerType !== 'mouse'); if (key) tell(key);
  });
  return {
    /** Once in each picture; `real`: s since the last one. */
    frame(real: number) { const h = page.hall(); if (h) return shop.frame(h, real, page.calm()); const r = page.range(); if (r && page.plain()) { const key = r.found(cam.position); if (key) tell(key); } },
    /** For the tests and the pictures. */ tell, under, shop, /** Where the middle of an egg is in the picture, px, or null. */ where(key: string): [number, number] | null { const s = spots().find((q) => q.key === key); if (!s) return null; const [x, y, z] = s.balls[Math.floor(s.balls.length / 2)]; v.set(x, y, z).project(cam); return [((v.x + 1) / 2) * canvas.clientWidth, ((1 - v.y) / 2) * canvas.clientHeight]; },
  };
}
export type Eggs = ReturnType<typeof startEggs>;
