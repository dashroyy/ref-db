// The egg 'gnome': a garden gnome at the near end of the grass beyond the track, with ear defenders over his hat, who looks at the stand. He is 0.47 m high: the cameras at the side and far
// off have him small behind the jet, never in front of the motor. Built as the other things of the range are; he does not move.
import * as THREE from 'three';
import { makeBag, type Stuff, type V3 } from '../hall/kit.ts';
import { eggPaint } from './paint.ts';

export const GNOME = { x: 6.4, z: -10.6 } as const;
const RED = 0xa9261a, BLUE = 0x2e5f8c, SKIN = 0xd6a07a, WHITE = 0xe6e4dc, DARK = 0x1c1d1f, YELLOW = 0xd6a312;
export function makeGnome(lampAt: V3) {
  const b = makeBag(0.003), paint = eggPaint({ tinted: true, lampAt, glow: 0.06 }), ball = (r: number): [number, number][] => [[-r, 0], [-0.87 * r, 0.5 * r], [-0.5 * r, 0.87 * r], [0, r], [0.5 * r, 0.87 * r], [0.87 * r, 0.5 * r], [r, 0]];
  for (const e of [-1, 1]) { b.box('body', DARK, [0.07, 0.045, 0.11], [e * 0.045, 0.0225, 0.03], { r: 0.6, c: 0.015 }); b.rod('body', BLUE, [e * 0.088, 0.2, 0.005], [e * 0.105, 0.115, 0.04], 0.021, { r: 0.7, seg: 8 }); b.bar('body', SKIN, 0.022, 0.03, [e * 0.106, 0.105, 0.045], 'y', { r: 0.7, seg: 8 }); }
  b.turned('body', BLUE, [[0.03, 0.098], [0.07, 0.116], [0.15, 0.104], [0.215, 0.07], [0.235, 0.04]], [0, 0, 0], 'y', { r: 0.7, seg: 14 }); b.bar('body', DARK, 0.112, 0.022, [0, 0.118, 0], 'y', { r: 0.5, seg: 14 }); b.box('body', YELLOW, [0.035, 0.028, 0.01], [0, 0.118, 0.112], { r: 0.4, c: 0.003 });
  b.turned('body', SKIN, ball(0.064), [0, 0.268, 0], 'y', { r: 0.7, seg: 14 }); b.turned('body', SKIN, ball(0.017), [0, 0.262, 0.066], 'y', { r: 0.7, seg: 8 });
  b.turned('body', WHITE, [[0.13, 0.012], [0.17, 0.05], [0.225, 0.066], [0.25, 0.06]], [0, 0, 0.03], 'y', { r: 0.9, seg: 12 }); // the beard, a little in front of him
  b.turned('body', RED, [[0.285, 0.07], [0.305, 0.066], [0.39, 0.034], [0.47, 0.004]], [0, 0, 0], 'y', { r: 0.8, seg: 14 });
  for (const e of [-1, 1]) { b.bar('body', YELLOW, 0.036, 0.034, [e * 0.078, 0.266, 0], 'x', { r: 0.45, seg: 12, c: 0.008 }); b.bar('body', DARK, 0.03, 0.008, [e * 0.058, 0.266, 0], 'x', { r: 0.8, seg: 12 }); }
  b.pipe('body', DARK, [[-0.08, 0.29, 0], [-0.068, 0.345, 0], [0, 0.378, 0], [0.068, 0.345, 0], [0.08, 0.29, 0]], 0.008, { sides: 6, per: 5, r: 0.5 });
  const root = b.done({ body: paint.m } as unknown as Record<Stuff, THREE.Material>, false); root.name = 'egg-gnome'; root.position.set(GNOME.x, 0, GNOME.z); root.rotation.y = Math.atan2(-GNOME.x, -GNOME.z); // his face is on +z: he looks at the stand
  root.traverse((o) => { o.castShadow = o.receiveShadow = false; o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  return { root, balls: [[GNOME.x, 0.24, GNOME.z, 0.27]] as [number, number, number, number][], lamp: paint.lamp, shade: [GNOME.x, GNOME.z, 0.2, 0.2, 0, 0.5] as const };
}
