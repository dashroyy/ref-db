// The coat of a test rocket in the film of the weekly fly-off: its skin (rocketskin.ts) as materials, with the finish that its company has chosen: gloss, matt, metallic paint, or bare copper, chrome or gold.
//
//   makeCoat(mark, name, { body, paint, fine })   body, nose, tail and fins; repaint() when a font has come late; lit(...) what metal mirrors; dispose(). `paint`: the code of the paint; without one it is made from the logo. `fine`: dots round the body
import * as THREE from 'three';
import type { Mark } from '../lib/game/mark.ts';
import { PLAIN_BODY, type Body } from '../lib/game/raceday.ts';
import { colourOf as colourOfPart, metalOf, readPaint, type Skin as Ink } from '../lib/game/rocketpaint.ts';
import { NOSES } from './rocketbody.ts';
import { COATS, METALS, plainFin, plainNose, shines, skinOf, type Look } from './rocketskin.ts';

export { BODY_LONG } from './rocketskin.ts';

const texture = (c: HTMLCanvasElement, data = false) => { const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export function makeCoat(m: Mark, name: string, more: { body?: Body; paint?: string; fine?: number } = {}) {
  const paint = readPaint(more.paint, m), look: Look = { mark: m, name, paint, nose: NOSES[(more.body ?? PLAIN_BODY).nose].long }, wide = more.fine ?? 1024, finish = COATS[paint.finish], metal = METALS[paint.finish], shiny = shines(paint);
  const make = () => new THREE.MeshPhysicalMaterial({ roughness: finish.rough, metalness: finish.metal, clearcoat: finish.clear, clearcoatRoughness: finish.clearRough }), body = make(), nose = make(), tail = make(), fins = make(), all = [body, nose, tail, fins]; let held: THREE.Texture[] = [];
  /** One colour for a whole part. */
  const flat = (q: THREE.MeshPhysicalMaterial, c: Ink) => { q.color.set(c.metal ? metal.film : c.hex); q.metalness = c.metal ? 1 : finish.metal; q.roughness = c.metal ? metal.rough : finish.rough; };
  const dress = () => {
    for (const t of held) t.dispose(); held = []; const s = skinOf(look, 'film', wide), mask = shiny ? skinOf(look, 'mask', wide >> 1) : null; // where nothing shines, one number holds for all of it
    const put = (q: THREE.MeshPhysicalMaterial, c: HTMLCanvasElement, d: HTMLCanvasElement | undefined) => { const t = texture(c); held.push(t); q.map = t; q.color.set(0xffffff); if (d) { const r = texture(d, true); held.push(r); q.roughnessMap = q.metalnessMap = r; q.roughness = q.metalness = 1; } q.needsUpdate = true; };
    put(body, s.body, mask?.body); flat(tail, s.tail); if (plainNose(paint)) flat(nose, colourOfPart(paint, 'nose')); else put(nose, s.nose, mask?.nose); if (plainFin(paint)) flat(fins, colourOfPart(paint, 'fins')); else put(fins, s.fin, mask?.fin);
  }; dress();
  return { body, nose, tail, fins, /** It mirrors: bare metal, or metallic paint. */ shiny, bare: !!metalOf(paint.finish), repaint: dress,
    /** What its metal mirrors, and how brightly. */ lit(env: THREE.Texture | null, k: number) { if (!shiny) return; for (const q of all) { if (q.envMap !== env) { q.envMap = env; q.needsUpdate = true; } q.envMapIntensity = k; } },
    dispose() { for (const t of held) t.dispose(); held = []; for (const q of all) q.dispose(); } };
}
