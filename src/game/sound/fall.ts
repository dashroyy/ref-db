// Follows the drawn pieces of a burst, and tells when one of them comes down: which kind, how fast, and where.
import type * as THREE from 'three';

type Kind = 'plate' | 'piece' | 'tail';
interface Flying { o: THREE.Object3D; y: number; v: number; kind: Kind; left: number }
const APRON = { x0: -16, x1: 30, z0: -5.4, z1: 12 }; // the concrete, m. Beyond it is gravel and grass

export function makeFall(land: (kind: Kind, speed: number, at: THREE.Vector3, turf: boolean) => void) {
  let all: Flying[] = [];
  return {
    /** The pieces that a burst has just made. The nozzle end is a group, a lump of the charge says so itself, and the rest is steel. */
    take(objects: THREE.Object3D[]) { all = objects.filter((o) => o.type === 'Group' || o.userData.chunk || o.userData.hot).map((o) => ({ o, y: o.position.y, v: 0, kind: (o.userData.falls as Kind | undefined) ?? (o.type === 'Group' ? 'tail' : o.userData.chunk ? 'piece' : 'plate'), left: 5 })); },
    clear() { all = []; },
    /** After each step of the motor's time, s. */
    step(dt: number) {
      if (!all.length || dt <= 0) return; const down: [Flying, number][] = [];
      for (const p of all) { const y = p.o.position.y, v = (y - p.y) / dt; if (p.v < -0.8 && v > 0.5 * p.v && y < 0.6) { down.push([p, -p.v]); p.left--; } p.v = v; p.y = y; }
      down.sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([p, v]) => { const q = p.o.position; land(p.kind, v, q, q.x < APRON.x0 || q.x > APRON.x1 || q.z < APRON.z0 || q.z > APRON.z1); }); if (down.length) all = all.filter((p) => p.left > 0); // no more than four at once
    },
  };
}
