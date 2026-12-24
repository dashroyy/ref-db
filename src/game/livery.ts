// The company on the side of a motor: its name and logo straight on the paint, on a plate, or on a band in its colour, with the motor's own name under them. And the same
// on a sign of the range. Where everything stands comes from src/lib/game/livery.ts, and the logo from logo.ts.

import * as THREE from 'three';
import { layoutOf, paintAt, type Layout, type Room } from '../lib/game/livery.ts';
import { BLACK, FACES, LETTERS, PAPER, onTop, paintOf, type Mark } from '../lib/game/mark.ts';
import { faceOf, fontOf, fontsOf, paintLogo, ready, spelt } from './logo.ts';
import type { Materials } from './materials.ts';
import { onCase } from './views.ts';

export interface Maker { name: string; mark: Mark }
let maker: Maker | null = null, late: () => void = () => {};
/** Whose name and logo stand on the motors: the player's company, or null. It holds for each motor that is built or lettered after this. */
export const setMaker = (m: Maker | null) => { maker = m && m.name ? m : null; };
/** What to do when a font has come late and a motor got its letters only then. */
export const whenLettered = (f: () => void) => { late = f; };

const STENCIL = FACES.stencil; let pen: CanvasRenderingContext2D | null = null; // made when it is first needed: the tests load this file where there is no page
const measure = (font: string) => (t: string) => { pen ??= document.createElement('canvas').getContext('2d')!; pen.font = font; return pen.measureText(t).width / 100; };
/** The layout of a company and a motor's own name in a field of `W` by `H`. */
const plan = (who: Maker | null, own: string, W: number, H: number, or: 'plain' | 'stencil') => {
  const F = faceOf(who?.mark, or); return layoutOf({ name: who ? spelt(who.name, who.mark) : '', own, logo: !!who, cap: F.cap, capOwn: STENCIL.cap, wide: measure(fontOf(F, 100)), wideOwn: measure(fontOf(STENCIL, 100)) }, W, H);
};
/** Paint a layout with its corner at (0, 0). `ground`: the colour that it stands on. */
function write(g: CanvasRenderingContext2D, q: Layout, who: Maker | null, ground: string, ink: string, or: 'plain' | 'stencil') {
  if (q.logo && who) paintLogo(g, who.mark, q.logo.x, q.logo.y, q.logo.side, ground); g.fillStyle = ink; g.textAlign = q.centred ? 'center' : 'left'; g.textBaseline = 'alphabetic'; for (const r of q.rows) { g.font = fontOf(r.own ? STENCIL : faceOf(who?.mark, or), r.size); g.fillText(r.text, r.x, r.y); }
}

// ---- the side of a motor ----

/** A place on a case of 200 mm, in mm: the middle and the length along the motor, the angle of its middle from the top, and the room round the case. `back`: read from the other side. */
export interface Field { x: number; wide: number; at: number; tall: number; back?: boolean }
export interface Side extends Pick<Room, 'r' | 'bare' | 'metal'> { M: Materials; U: number; arc: { from: number; to: number }; fields: Field[]; put(m: THREE.Mesh): void; drop(m: THREE.Mesh): void }
type How = 'paint' | 'plate' | 'band';
/** How a company stands on a motor. Bare metal mirrors, so letters straight on it are lost where it is dark: there it gets a plate, unless the player has chosen something else. */
const howOn = (who: Maker | null, paint: string | null, metal: boolean): How => { const w = who?.mark.wear; return w === 'band' || w === 'paint' || w === 'plate' ? w : !paint && metal ? 'plate' : 'paint'; };
const fontsFor = (who: Maker | null, own: string) => fontsOf([STENCIL, ...(who ? [faceOf(who.mark, 'stencil'), faceOf(who.mark)] : [])], `${who ? spelt(who.name, who.mark) + who.mark.text : ''}${own}`);
interface Strip { key: string; map: THREE.CanvasTexture; w: number; h: number }
/** The ten things that were asked for last. An older one goes, and if it is still in use it is simply made again on the card. */
const store = <T>(drop: (it: T) => void) => { const all = new Map<string, T>(); return (key: string, make: () => T) => { let it = all.get(key); if (it) all.delete(key); else { if (all.size > 9) { const [k, old] = all.entries().next().value!; drop(old); all.delete(k); } it = make(); } all.set(key, it); return it; }; };
const keep = store<Strip>((s) => s.map.dispose()), coats = new WeakMap<Materials, ReturnType<typeof store<THREE.MeshStandardMaterial>>>();
/** A picture, or a colour, as a coat on the case of one scene. The bench and the range share the pictures, but each has its own materials: they take the shadows of their scene and the heat of its motor. */
const coat = (M: Materials, key: string, map: THREE.Texture | null, color: THREE.ColorRepresentation, roughness: number, off: number) => { let all = coats.get(M); if (!all) coats.set(M, (all = store((m) => m.dispose()))); return all(key, () => onCase(M, new THREE.MeshStandardMaterial({ map, color, roughness, metalness: 0, transparent: !!map, depthWrite: !map, polygonOffset: true, polygonOffsetFactor: -off, polygonOffsetUnits: -off }))); };
function strip(who: Maker | null, own: string, how: How, ground: string, W: number, H: number): Strip | null {
  const plate = how === 'plate', edge = plate ? 0.17 * Math.min(H, 62) : 0, q = plan(who, own, W - 2.3 * edge, H - 2 * edge, 'stencil'); if (!q) return null;
  const size = Math.max(...q.rows.map((r) => r.size)), mx = plate ? 1.15 * edge : 0.18 * size, my = plate ? edge : 0.24 * size, w = q.w + 2 * mx, h = q.h + 2 * my, key = JSON.stringify([who?.mark, who?.name, own, how, ground, q.w.toFixed(1), q.h.toFixed(1)]);
  return keep(key, () => {
    const k = Math.min(5.5, (matchMedia('(pointer: coarse)').matches ? 2048 : 4096) / w), c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); g.scale(k, k);
    if (plate) { g.fillStyle = PAPER; g.beginPath(); g.roundRect(0.4, 0.4, w - 0.8, h - 0.8, 3); g.fill(); g.strokeStyle = 'rgba(27, 30, 32, 0.75)'; g.lineWidth = 0.7; g.beginPath(); g.roundRect(2.6, 2.6, w - 5.2, h - 5.2, 1.6); g.stroke(); }
    g.translate(mx, my); write(g, q, who, plate ? PAPER : ground, plate ? BLACK : onTop(ground, LETTERS), 'stencil'); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { key, map, w, h };
  });
}
/** A patch on the case: `w` long, from the angle `a` to `b`, with its picture upright for somebody who stands on that side. */
function wrapped(x: number, w: number, r: number, a: number, b: number, U: number, back = false) {
  const g = new THREE.PlaneGeometry(1, 1, 1, Math.max(8, Math.ceil(((b - a) * 180) / Math.PI / 3))), p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, way = back ? -1 : 1;
  for (let i = 0; i < p.count; i++) { const th = (a + b) / 2 - way * p.getY(i) * (b - a), c = Math.cos(th), s = Math.sin(th); p.setXYZ(i, (x + way * p.getX(i) * w) * U, r * c * U, r * s * U); n.setXYZ(i, 0, c, s); } return g;
}
/** Letters for one motor. `letter`: what stands on it from now on: its own name (undefined if it has none, and '' for a motor that shows nothing at all, not even its maker) and its paint. */
export function lettering(o: Side) {
  let on: THREE.Mesh[] = [], job = 0; const clear = () => { for (const m of on) { o.drop(m); m.geometry.dispose(); } on = []; };
  const letter = (own: string | undefined, paint: string | undefined) => {
    clear(); const mine = ++job; if (own === '') return; const who = maker?.mark.wear === 'none' ? null : maker; if (!who && !own) return; const wait = ready(fontsFor(who, own ?? '')); if (wait) return void wait.then(() => { if (mine === job) { letter(own, paint); late(); } });
    const painted = paintAt(paint), how = howOn(who, painted, o.metal), ground = how === 'band' ? paintOf(who!.mark.hue) : painted ?? o.bare; let band = 0;
    for (const f of o.fields) {
      const s = strip(who, own ?? '', how, ground, f.wide, f.tall); if (!s) continue; const half = Math.min(s.h / 2 / o.r, 1.2), m = new THREE.Mesh(wrapped(f.x, s.w, o.r + 0.35, f.at - half, f.at + half, o.U, f.back), coat(o.M, s.key, s.map, 0xffffff, 0.6, 2)); o.put(m); m.castShadow = false; m.userData.coat = how; on.push(m);
      if (how === 'band' && s.w > band) band = s.w;
    }
    if (band) { // the colour runs round the whole case, with a line of the second colour at each end
      const x = o.fields[0].x, w = band + 14, two = who!.mark.two, bandOf = (hue: number) => coat(o.M, `${hue}`, null, paintOf(hue), 0.48, 1), add = (at: number, long: number, m: THREE.Material) => { const e = new THREE.Mesh(wrapped(at, long, o.r + 0.18, o.arc.from, o.arc.to, o.U), m); o.put(e); e.castShadow = false; e.userData.coat = how; on.push(e); }; add(x, w, bandOf(who!.mark.hue)); if (two !== undefined) for (const s of [-1, 1]) add(x + s * (w / 2 + 6), 6, bandOf(two));
    }
  };
  return { letter, stop() { job++; clear(); } };
}

/** A piece of a case from the side with what stands on it, for the window in which a logo is made. It fills the canvas, `W` px wide. While a font is still on its way it leaves the picture as it was, and returns what to wait for. */
export function paintSide(c: HTMLCanvasElement, W: number, who: Maker | null, own: string, room: Room): Promise<void> | null {
  const wear = who?.mark.wear, on = wear === 'none' ? null : who, dpr = Math.min(3, devicePixelRatio || 1), k = Math.min(0.62, W / (Math.min(room.wide, 640) + 60)), H = 2 * room.r * k, g = c.getContext('2d')!, wait = ready(fontsFor(on, own)); if (wait && c.dataset.on) return wait; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.height = `${H}px`; g.scale(dpr, dpr);
  const how = howOn(on, room.paint, room.metal), base = room.paint ?? room.bare, ground = how === 'band' && on ? paintOf(on.mark.hue) : base, s = !wait && (on || own) ? strip(on, own, how, ground, room.wide, room.tall) : null; g.fillStyle = base; g.fillRect(0, 0, W, H);
  if (s) {
    if (how === 'band' && on) { const w = (s.w + 14) * k; g.fillStyle = ground; g.fillRect((W - w) / 2, 0, w, H); if (on.mark.two !== undefined) { g.fillStyle = paintOf(on.mark.two); for (const x of [(W - w) / 2 - 9 * k, (W + w) / 2 + 3 * k]) g.fillRect(x, 0, 6 * k, H); } }
    const pic = s.map.image as HTMLCanvasElement, n = 40, half = s.h / 2 / room.r, y = (t: number) => H / 2 + room.r * k * Math.sin((2 * t - 1) * half); for (let i = 0; i < n; i++) g.drawImage(pic, 0, (i * pic.height) / n, pic.width, pic.height / n, (W - s.w * k) / 2, y(i / n), s.w * k, y((i + 1) / n) - y(i / n) + 0.4); // it goes round the case
  }
  const light = g.createLinearGradient(0, 0, 0, H), m = !room.paint && room.metal ? 1.5 : 1; for (const [t, v] of [[0, -0.5], [0.14, 0.02], [0.27, 0.3], [0.4, 0.06], [0.62, -0.14], [0.85, -0.42], [1, -0.72]] as const) light.addColorStop(t, v < 0 ? `rgba(8, 10, 12, ${Math.min(0.85, -v * m)})` : `rgba(255, 255, 255, ${Math.min(0.6, v * m)})`); g.fillStyle = light; g.fillRect(0, 0, W, H);
  if (!wait) c.dataset.on = '1'; return wait;
}

// ---- a sign on the range ----

/** Paint the board of a company, `W` by `H` px: its logo and its name on a light ground with a line round it. */
export function paintBoard(c: HTMLCanvasElement, who: Maker) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, m = 0.043 * H; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.strokeStyle = '#24282b'; g.lineWidth = 0.02 * H; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
  const q = plan(who, '', W - 0.36 * H, 0.66 * H, 'plain'); if (!q) return; g.translate((W - q.w) / 2, (H - q.h) / 2); write(g, q, who, PAPER, BLACK, 'plain'); g.setTransform(1, 0, 0, 1, 0, 0);
}
/** What such a board needs before it is painted, or null if all of it is there. */
export const boardReady = (who: Maker) => ready(fontsOf([faceOf(who.mark)], spelt(who.name, who.mark) + who.mark.text));
