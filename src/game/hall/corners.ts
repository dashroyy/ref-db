// The four machines for building a case up instead of cutting it down, each a station like the others: they are registered here, and scene.ts takes them from here.
import * as THREE from 'three';
import type { CornerKey, StationKey } from '../../lib/game/hallplan.ts';
import { pressStation } from './press.ts';
import { printerStation } from './printer.ts';
import { scanStation } from './scanner.ts';
import type { Shop, Station } from './station.ts';
import { wireStation } from './wirearc.ts';

export const CORNERS: Record<CornerKey, (q: Shop) => Station> = { lpbf: printerStation, waam: wireStation, ct: scanStation, hip: pressStation };

/** The machine at the end of the row beside each corner. */
export const BESIDE: Record<CornerKey, StationKey> = { waam: 'weld', lpbf: 'wound', hip: 'bench', ct: 'proof' };
const boxes = new WeakMap<Station, THREE.Box3>(), boxOf = (s: Station) => { let b = boxes.get(s); if (!b) { b = new THREE.Box3(); s.group.updateMatrixWorld(true); s.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) b!.expandByObject(m); }); boxes.set(s, b); } return b; };
/** A machine grows with the case, and for some long cases the one beside a corner reaches into it. Two machines never stand in each other: then only that one of the two is there that is looked at, and the one of the row when it is neither. */
export function apart(made: ReadonlyMap<StationKey, Station>, now: StationKey) {
  for (const [key, beside] of Object.entries(BESIDE) as [CornerKey, StationKey][]) { const a = made.get(key), b = made.get(beside); if (!a || !b) { if (a) a.group.visible = true; if (b) b.group.visible = true; continue; } const hit = boxOf(a).intersectsBox(boxOf(b)); a.group.visible = !hit || now === key; b.group.visible = !hit || now !== key; }
}
