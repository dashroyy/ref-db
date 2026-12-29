// Small surprises hidden in the game (lib/game/eggs.ts has their names). This is the one place where they are registered: the page calls startEggs once, and the range asks for its own
// (range.ts) when it is built. None of them is built before its place is, none does anything in a picture in which it is not found, and none is known to the code that writes reports and files.
//   range     rocket.ts (the test rocket of DashLabs, with the lettering of dashlogo.ts)
//   card.ts   the card that opens when one is found, and the only way to found.ts
import * as THREE from 'three';
import { cardAt, tell } from './card.ts';
import type { RangeEggs, Spot } from './range.ts';

export interface EggPage {
  canvas: HTMLCanvasElement; stage: HTMLElement; cam: THREE.PerspectiveCamera;
  /** The eggs of the range while the picture is that of the range, or null. */ range(): RangeEggs | null;
  /** The picture is the usual one: not that of a sensor. */ plain(): boolean; /** Less movement was asked for. */ calm(): boolean;
}
const SLOP = 6, QUICK = 600; // a click: the pointer moved less than so many px, and was down for less than so many ms

export function startEggs(page: EggPage) {
  const { canvas, cam } = page, v = new THREE.Vector3(); cardAt(page.stage, page.calm);
  /** The egg under a point of the picture, px from its top left corner. `wide`: a finger, which is less exact than a mouse. */
  const under = (x: number, y: number, wide: boolean, spots: readonly Spot[]): string | null => {
    const W = canvas.clientWidth, H = canvas.clientHeight, k = H / (2 * Math.tan((cam.fov * Math.PI) / 360)); let best: string | null = null, least = Infinity;
    for (const s of spots) for (const [bx, by, bz, r] of s.balls) { v.set(bx, by, bz).applyMatrix4(cam.matrixWorldInverse); const far = -v.z; if (far < 0.3) continue; v.applyMatrix4(cam.projectionMatrix); const d = Math.hypot(((v.x + 1) / 2) * W - x, ((1 - v.y) / 2) * H - y), reach = Math.max((r * k) / far, wide ? 22 : 10); if (d <= reach && far < least) { least = far; best = s.key; } }
    return best;
  };
  let down: { x: number; y: number; t: number; id: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.button === 0 ? { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId } : null; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d || d.id !== e.pointerId || e.timeStamp - d.t > QUICK || Math.hypot(e.clientX - d.x, e.clientY - d.y) > SLOP || !page.plain()) return;
    const r = canvas.getBoundingClientRect(), spots = page.range()?.spots() ?? [], key = spots.length ? under(e.clientX - r.left, e.clientY - r.top, e.pointerType !== 'mouse', spots) : null; if (key) tell(key);
  });
  return {
    /** Once in each picture. */
    frame() { const r = page.range(); if (r && page.plain()) { const key = r.near(cam.position); if (key) tell(key); } },
    /** For the tests and the pictures. */ tell, under: (x: number, y: number, wide = false) => under(x, y, wide, page.range()?.spots() ?? []),
  };
}
export type Eggs = ReturnType<typeof startEggs>;
