// The eggs of the range, put into its scene once, when the range is built (props/yard.ts). Each is in a file of its own; here they are told the hour, the quality and the clock of the firing, and
// say where a click may find them. From the siren until the range is open again nothing here can be found, and nothing here moves for a player who asked for less movement.
import * as THREE from 'three';
import { detail } from '../hall/kit.ts';
import { closedAt, type When } from '../../lib/game/props.ts';
import { makeBlobs } from '../props/moving.ts';
import { makeGnome } from './gnome.ts';
import { makeRocket } from './rocket.ts';
import { makeFireworks, makeStar, newYearsDay } from './sky.ts';

/** Something that a click can find: balls round it, [x, y, z, radius] in m, in the axes of its scene. */
export interface Spot { key: string; balls: readonly (readonly [number, number, number, number])[] }
const POST = [14.5, 7.2, -12.6] as const; // the head of the floodlight in the grass beyond the track (range.ts)
const SUN = [[0, 0], [-0.55, 0.71], [-0.34, -0.39]] as const; // how far the shade of a thing a metre high lies from it at night, at dusk and by day, as for the other things of the range (props/round.ts)
const NEAR = 3.2; // m: a camera that comes this near to the rocket has found it
const WAIT = [40, 110] as const; // s of a quiet night at the range between two falling stars: the least and the most

export function makeRangeEggs(scene: THREE.Scene, onPhone: boolean) {
  const root = new THREE.Group(); root.name = 'eggs'; scene.add(root);
  const rocket = makeRocket(POST, !onPhone), gnome = makeGnome(POST), shade = makeBlobs([rocket.shade]), small = makeBlobs([gnome.shade]), star = makeStar(), show = makeFireworks(); small.material = shade.material; root.add(rocket.root, gnome.root, shade, small, star.mesh, show.mesh);
  let busy = false, close = false, hour = 0, wet = false, due: string | null = null, fired = false, next = WAIT[0] + (WAIT[1] - WAIT[0]) * Math.random(), today = newYearsDay;
  const fixed: Spot[] = [{ key: 'dashlabs', balls: rocket.balls }, { key: 'gnome', balls: gnome.balls }], starry: Spot = { key: 'star', balls: star.balls };
  return {
    root,
    /** Night, dusk or day, and rain. */
    world(h: number, rain: boolean) { hour = h; wet = rain; const k = [1, 0.55, 0][h]; rocket.lamp(k); gnome.lamp(k); (shade.material as THREE.ShaderMaterial).uniforms.uK.value = rain ? 0.4 : [0.5, 0.5, 0.6][h]; const s = rain ? SUN[0] : SUN[h]; shade.position.set(0.8 * s[0], 0, 0.8 * s[1]); small.position.set(0.2 * s[0], 0, 0.2 * s[1]); /* the shade of a low thing lies close to it */ if (h || rain) star.stop(); },
    /** 0 Low to 3 Ultra: on Low and on a phone the smallest parts are left out. The things themselves stand at every quality. */
    quality(level: number, phone: boolean) { detail(rocket.root, level < 2 || phone ? 1 : 2); },
    /** The clock of the firing. `real`: s of the player since the last step; `calm`: less movement was asked for; `tall`: the height of the picture, px. */
    step(real: number, calm: boolean, w: When, tall = 540) {
      const was = busy; busy = closedAt(w); if (busy) { fired = true; star.stop(); } const dt = Math.min(real, 0.1);
      if (was && !busy && fired && w.fired) { fired = false; if (today() && hour < 2 && !wet && !calm) { show.go(); due = 'newyear'; } } // the range is open again after a firing
      if (show.on) show.step(dt, tall); if (star.on) star.step(dt); else if (!hour && !wet && !busy && !calm && (next -= dt) < 0) { next = WAIT[0] + (WAIT[1] - WAIT[0]) * Math.random(); star.go(); }
    },
    /** What a click can find just now. */
    spots: (): readonly Spot[] => (busy ? [] : star.on ? [...fixed, starry] : fixed),
    /** What has been found without a click: fireworks that have gone up, or the rocket when the camera at `p` has come close to it (once for each time that it comes). */
    found(p: THREE.Vector3): string | null { if (due) { const k = due; due = null; return k; } const d = p.distanceTo(rocket.mid); if (d > 1.6 * NEAR) close = false; if (busy || close || d > NEAR) return null; close = true; return 'dashlabs'; },
    /** For the tests and the pictures: a star now, and what day it is taken to be. */ star: () => star.go(), set today(f: () => boolean) { today = f; }, get now() { return { busy, star: star.on, show: show.on, hour }; },
  };
}
export type RangeEggs = ReturnType<typeof makeRangeEggs>;
