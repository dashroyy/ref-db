// The coat of a test rocket in the film of the weekly fly-off: its skin (rocketskin.ts) as materials, with the finish that its company has chosen: gloss, matt, metallic paint, or bare copper, chrome or gold.
//
//   makeCoat(mark, name, { body, paint, fine })   body, nose, tail and fins; repaint() when a font has come late; lit(...) what metal mirrors; dispose(). `paint`: the code of the paint; without one it is made from the logo. `fine`: dots round the body
//   makeShine(day)   what metal mirrors on the pad, by night and by day
import * as THREE from 'three';
import type { Mark } from '../lib/game/mark.ts';
import { PLAIN_BODY, type Body } from '../lib/game/raceday.ts';
import { colourOf as colourOfPart, metalOf, readPaint, type Skin as Ink } from '../lib/game/rocketpaint.ts';
import { NOSES } from './rocketbody.ts';
import { COATS, METALS, plainFin, plainNose, shines, skinOf, type Look } from './rocketskin.ts';

export { BODY_LONG } from './rocketskin.ts';

const texture = (c: HTMLCanvasElement, data = false) => { const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** GAME: what bare metal mirrors on the pad at night: a dark wood and a dark sky, the apron in the light of the lamps, and the lamps themselves as tall soft boxes at both sides, because what stands upright mirrors only what is beside it. A picture all round, which the renderer makes soft for what is rough.
 *  Without it gold is black at night: the surroundings of the range have only a sky in them. By day they have more, but all of it is brown wood and grey apron, and chrome looks like card: so there it gets a pale sky down to a low line of trees, with one bright gap on each side. */
export function makeShine(day: boolean): THREE.Texture {
  const W = 256, H = 128, d = new Uint16Array(4 * W * H), LAMPS: [side: number, wide: number, low: number, high: number, r: number, g: number, b: number][] = day ? [[-48, 13, -30, 75, 1.9, 2, 2.15], [62, 9, -30, 80, 2.7, 2.5, 2.1], [-105, 9, -10, 60, 0.9, 1, 1.15], [128, 14, -10, 60, 0.9, 1, 1.15]] : [[-50, 8, -35, 62, 4.4, 4.7, 5.1], [-104, 5, -20, 40, 1.5, 1.7, 2.1], [34, 4, -30, 30, 0.7, 0.72, 0.78], [72, 7, -30, 48, 3.9, 3.3, 2.5], [138, 6, -20, 40, 2.4, 2.6, 3], [-150, 6, -20, 40, 2, 2.2, 2.6]], soft = (v: number, a: number, b: number, e: number) => Math.max(0, Math.min(1, (v - a) / e)) * Math.max(0, Math.min(1, (b - v) / e));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const turn = ((i + 0.5) / W - 0.5) * 2 * Math.PI, up = ((j + 0.5) / H - 0.5) * 180, side = (Math.atan2(Math.cos(turn), Math.sin(turn)) * 180) / Math.PI, line = Math.exp(-Math.abs(up) / 7), low = up < 0 ? 0.2 * Math.min(1, -up / 9) * (1 - 0.4 * Math.min(1, -up / 90)) : 0, wood = soft(up, -4, 15, 4), sky = Math.min(1, Math.max(0, up / 90)), c = day ? (up < 0 ? [0.27, 0.26, 0.235] : [0.82 - 0.56 * sky, 0.9 - 0.5 * sky, 1 - 0.3 * sky]).map((v, n) => v + (([0.1, 0.13, 0.08][n] - v) * wood)) : [0.014 + 0.05 * line + low, 0.018 + 0.056 * line + 1.02 * low, 0.03 + 0.07 * line + 1.06 * low]; // side: 0 is where the camera stands, + to its right as it looks back
    for (const [s, w, lo, hi, ...l] of LAMPS) { let off = Math.abs(side - s); off = Math.min(off, 360 - off); const k = Math.exp(-((off / w) ** 4)) * soft(up, lo, hi, 12); for (let n = 0; n < 3; n++) c[n] += k * l[n]; }
    d.set([c[0], c[1], c[2], 1].map((v) => THREE.DataUtils.toHalfFloat(v)), 4 * (j * W + i)); // half floats: not every phone can smooth whole ones
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
}
export function makeCoat(m: Mark, name: string, more: { body?: Body; paint?: string; fine?: number } = {}) {
  const paint = readPaint(more.paint, m), look: Look = { mark: m, name, paint, nose: NOSES[(more.body ?? PLAIN_BODY).nose].long }, wide = more.fine ?? 1024, finish = COATS[paint.finish], metal = METALS[paint.finish], shiny = shines(paint);
  const make = () => new THREE.MeshPhysicalMaterial({ roughness: finish.rough, metalness: finish.metal, clearcoat: finish.clear, clearcoatRoughness: finish.clearRough }), body = make(), nose = make(), tail = make(), fins = make(), all = [body, nose, tail, fins]; let held: THREE.Texture[] = [];
  /** One colour for a whole part. */
  const flat = (q: THREE.MeshPhysicalMaterial, c: Ink) => { q.color.set(c.metal ? metal.film : c.hex); q.metalness = c.metal ? 1 : finish.metal; q.roughness = c.metal ? metal.rough : finish.rough; };
  const dress = () => {
    for (const t of held) t.dispose(); held = []; const s = skinOf(look, 'film', wide), mask = shiny ? skinOf(look, 'mask', wide >> 1) : null; // where nothing shines, one number holds for all of it
    const put = (q: THREE.MeshPhysicalMaterial, c: HTMLCanvasElement, d: HTMLCanvasElement | undefined) => { const t = texture(c); held.push(t); q.map = t; q.color.set(0xffffff); if (d) { const r = texture(d, true); held.push(r); q.roughnessMap = q.metalnessMap = r; q.roughness = q.metalness = 1; } q.needsUpdate = true; };
    put(body, s.body, mask?.body); flat(tail, s.tail); if (plainNose(paint)) flat(nose, colourOfPart(paint, 'nose')); else put(nose, s.nose, mask?.nose); if (plainFin(paint)) flat(fins, colourOfPart(paint, 'fins')); else put(fins, s.fin, mask?.fin); if (shiny) fins.roughness *= 1.7; // a fin is flat: as bright as the body it would mirror one lamp as a whole, and turn white
  }; dress();
  return { body, nose, tail, fins, /** It mirrors: bare metal, or metallic paint. */ shiny, bare: !!metalOf(paint.finish), repaint: dress,
    /** What its metal mirrors, and how brightly. */ lit(env: THREE.Texture | null, k: number) { if (!shiny) return; for (const q of all) { if (q.envMap !== env) { q.envMap = env; q.needsUpdate = true; } q.envMapIntensity = q === fins ? 0.45 * k : k; /* a flat fin that mirrors a lamp does so all over, and would be white */ } },
    dispose() { for (const t of held) t.dispose(); held = []; for (const q of all) q.dispose(); } };
}
