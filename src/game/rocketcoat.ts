// The coat of the test rockets of the weekly fly-off: what is painted on the body, and the colours of the nose, the tail and the fins. One painter for both pictures: the film puts it on its rockets as materials (flyoffscene.ts), and the drawing on the card lays the
// same skin round a flat one (rocketbody.ts). The shapes are not here: they are in rocketbody.ts.
//
//   skinOf(mark, name)      the skin of a rocket, without 3D: the body unrolled on a canvas, its top at the top, and the colours of the rest. The front of the rocket is the middle of the canvas, its back the left and the right edge
//   makeCoat(mark, name)    the same as materials for the film: body, nose, tail, fins; repaint() when a font has come late; dispose()
import * as THREE from 'three';
import { BLACK, contrast, paintsOf, type Mark } from '../lib/game/mark.ts';
import type { Body } from '../lib/game/raceday.ts';
import { paintName } from './livery.ts';
import { paintLogo } from './logo.ts';

/** The body of the rocket, in radii: how long it is. Its canvas is as wide as the way round it, so a circle on it is a circle on the rocket. */
export const BODY_LONG = 8.5, SKIN = { w: 768, h: Math.round((768 * BODY_LONG) / (2 * Math.PI)) };
/** Where things stand on the body, as shares of its length from the top. `logo`: its top. `name`: from and to. The logo is as wide as `across` of the way round, and the name runs up the body, `tall` of the way round high: as large as one side can show. */
export const PLACES = { top: 0.05, logo: 0.1, across: 0.37, name: [0.375, 0.79] as [number, number], tall: 0.27, roll: [0.815, 0.885] as [number, number], foot: 0.935, line: 0.018 };
const GROUND = '#e6e5df';
/** The two colours of a company on a rocket that is painted white: one for the nose, the tail and the fins, the other for the lines. A colour that would be lost on white gives way to a dark or a light grey. */
export function colours(m: Mark): { one: string; two: string } { const [A, second] = paintsOf(m), one = contrast(A, GROUND) >= 1.35 ? A : '#2b2f33'; return { one, two: second && contrast(second, GROUND) >= 1.25 && contrast(second, one) >= 1.3 ? second : contrast(one, BLACK) >= 3 ? '#23272a' : '#c9cdd0' }; }

export interface Skin { body: HTMLCanvasElement; nose: string; tail: string; fins: string }
/** White, the two ends in the first colour of the company, a line in the second, the roll pattern that test rockets wear, and on both sides the logo and the name, which runs up the body in the stencil of the motors. */
export function skinOf(m: Mark, name: string): Skin {
  const { one, two } = colours(m), { w: W, h: H } = SKIN, P = PLACES, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, band = (from: number, to: number, fill: string) => { g.fillStyle = fill; g.fillRect(0, from * H, W, (to - from) * H); };
  band(0, 1, GROUND); band(0, P.top, one); band(P.foot, 1, one); band(P.top, P.top + P.line, two); band(P.foot - P.line, P.foot, two);
  g.fillStyle = '#1f2326'; for (const i of [0, 2]) g.fillRect(((i + 0.5) * W) / 4, P.roll[0] * H, W / 4, (P.roll[1] - P.roll[0]) * H); // two black quarters round the body: a film shows how it rolls
  g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 2; for (const y of [0.355, 0.8]) { g.beginPath(); g.moveTo(0, y * H); g.lineTo(W, y * H); g.stroke(); } // the joints of its sections
  const side = P.across * W, long = Math.round((P.name[1] - P.name[0]) * H), tall = Math.round(P.tall * W), n = document.createElement('canvas'); n.width = 2 * long; n.height = 2 * tall; paintName(n.getContext('2d')!, { name, mark: { ...m, lay: 'word' } }, 2 * long, 2 * tall, GROUND, '#1b1e20');
  for (const x of [0, 0.5 * W, W]) { paintLogo(g, m, x - side / 2, P.logo * H, side, GROUND); g.save(); g.translate(x, 0.5 * (P.name[0] + P.name[1]) * H); g.rotate(-Math.PI / 2); g.drawImage(n, -long / 2, -tall / 2, long, tall); g.restore(); } // front, and back, which is half on the one edge and half on the other
  return { body: c, nose: one, tail: one, fins: one };
}

/** The materials of a rocket. `_more`: its shape, for a paint that needs to know it. */
export function makeCoat(m: Mark, name: string, _more: { body?: Body } = {}) {
  let skin = skinOf(m, name); const gloss = { roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.22 }, mapOf = (s: Skin) => { const t = new THREE.CanvasTexture(s.body); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const body = new THREE.MeshPhysicalMaterial({ map: mapOf(skin), ...gloss }), nose = new THREE.MeshPhysicalMaterial({ color: skin.nose, ...gloss }), tail = new THREE.MeshPhysicalMaterial({ color: skin.tail, ...gloss }), fins = new THREE.MeshPhysicalMaterial({ color: skin.fins, ...gloss });
  return { body, nose, tail, fins, repaint() { skin = skinOf(m, name); body.map?.dispose(); body.map = mapOf(skin); body.needsUpdate = true; }, dispose() { body.map?.dispose(); for (const q of [body, nose, tail, fins]) q.dispose(); } };
}
