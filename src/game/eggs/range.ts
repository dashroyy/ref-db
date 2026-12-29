// The eggs of the range, put into its scene once, when the range is built (props/yard.ts). Each is in a file of its own; here they are told the hour, the quality and the clock of the firing, and
// say where a click may find them. From the siren until the range is open again nothing here can be found, and nothing here moves for a player who asked for less movement.
import * as THREE from 'three';
import { detail } from '../hall/kit.ts';
import { closedAt, type When } from '../../lib/game/props.ts';
import { makeBlobs } from '../props/moving.ts';
import { makeRocket } from './rocket.ts';

/** Something that a click can find: balls round it, [x, y, z, radius] in m, in the axes of its scene. */
export interface Spot { key: string; balls: readonly (readonly [number, number, number, number])[] }
const POST = [14.5, 7.2, -12.6] as const; // the head of the floodlight in the grass beyond the track (range.ts)
const SUN = [[0, 0], [-0.55, 0.71], [-0.34, -0.39]] as const; // how far the shade of a thing a metre high lies from it at night, at dusk and by day, as for the other things of the range (props/round.ts)
const NEAR = 3.2; // m: a camera that comes this near to the rocket has found it

export function makeRangeEggs(scene: THREE.Scene, onPhone: boolean) {
  const root = new THREE.Group(); root.name = 'eggs'; scene.add(root);
  const rocket = makeRocket(POST, !onPhone), shade = makeBlobs([rocket.shade]); root.add(rocket.root, shade);
  let busy = false, close = false; const spots: Spot[] = [{ key: 'dashlabs', balls: rocket.balls }];
  return {
    root,
    /** Night, dusk or day, and rain. */
    world(hour: number, rain: boolean) { rocket.lamp([1, 0.55, 0][hour]); (shade.material as THREE.ShaderMaterial).uniforms.uK.value = rain ? 0.4 : [0.5, 0.5, 0.6][hour]; const s = rain ? SUN[0] : SUN[hour]; shade.position.set(0.8 * s[0], 0, 0.8 * s[1]); },
    /** 0 Low to 3 Ultra: on Low and on a phone the smallest parts are left out. The things themselves stand at every quality. */
    quality(level: number, phone: boolean) { detail(rocket.root, level < 2 || phone ? 1 : 2); },
    /** The clock of the firing. `real`: s of the player since the last step. */
    step(_real: number, _calm: boolean, w: When) { busy = closedAt(w); },
    /** What a click can find just now. */
    spots: (): readonly Spot[] => (busy ? [] : spots),
    /** The camera stands at `p`: the egg that it has come close to, once for each time that it comes. */
    near(p: THREE.Vector3): string | null { const d = p.distanceTo(rocket.mid); if (d > 1.6 * NEAR) close = false; if (busy || close || d > NEAR) return null; close = true; return 'dashlabs'; },
  };
}
export type RangeEggs = ReturnType<typeof makeRangeEggs>;
