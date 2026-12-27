// The four machines for building a case up instead of cutting it down, each a station like the others: they are registered here, and scene.ts takes them from here.
import * as THREE from 'three';
import type { CornerKey, StationKey } from '../../lib/game/hallplan.ts';
import { pressStation } from './press.ts';
import { printerStation } from './printer.ts';
import { scanStation } from './scanner.ts';
import type { Shop, Station } from './station.ts';
import { wireStation } from './wirearc.ts';

export const CORNERS: Record<CornerKey, (q: Shop) => Station> = { lpbf: printerStation, waam: wireStation, ct: scanStation, hip: pressStation };

/** What stands beside each corner: the machine at the end of the row, and what is at that end of the hall. */
export const BESIDE: Record<CornerKey, readonly [StationKey, StationKey]> = { waam: ['weld', 'store'], lpbf: ['wound', 'gate'], hip: ['bench', 'store'], ct: ['proof', 'gate'] };
const boxes = new WeakMap<Station, THREE.Box3>(), boxOf = (s: Station) => { let b = boxes.get(s); if (!b) { b = new THREE.Box3(); s.group.updateMatrixWorld(true); s.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) b!.expandByObject(m); }); boxes.set(s, b); } return b; };
/** A machine grows with the case, and for some long cases what stands beside a corner reaches into it. Two things never stand in each other: then the machine of the corner is there only while it is looked at, and in that time the other one is not. */
export function apart(made: ReadonlyMap<StationKey, Station>, now: StationKey) {
  for (const s of made.values()) s.group.visible = true;
  for (const [key, beside] of Object.entries(BESIDE) as [CornerKey, readonly StationKey[]][]) { const a = made.get(key); if (a) for (const k of beside) { const b = made.get(k); if (b && boxOf(a).intersectsBox(boxOf(b))) (now === key ? b : a).group.visible = false; } }
}
