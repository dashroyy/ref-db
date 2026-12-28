// The company on the side of a motor: its name and logo straight on the paint, on a plate, or on a band in its colour, with the motor's own name under them. And the same
// on a sign of the range. Where everything stands comes from src/lib/game/livery.ts, and the logo from logo.ts.

import * as THREE from 'three';
import { layoutOf, paintAt, type Room } from '../lib/game/livery.ts';
import { isNew, lockup } from '../lib/game/lockup.ts';
import { BLACK, FACES, LETTERS, PAPER, onTop, paintsOf, type Face, type Mark } from '../lib/game/mark.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { faceOf, fontOf, fontsFor as fontsOfWhole, fontsOf, paintAll, paintLogo, ready, spelt, widthOf } from './logo.ts';
import type { Materials } from './materials.ts';
import { onCase } from './views.ts';

export interface Maker { name: string; mark: Mark }
let maker: Maker | null = null, late: () => void = () => {};
/** Whose name and logo stand on the motors: the player's company, or null. It holds for each motor that is built or lettered after this. */
export const setMaker = (m: Maker | null) => { maker = m && m.name ? m : null; };
/** Whose name a motor carries. */
export const makerNow = (d: MotorDesign): Maker | null => others.get(d) ?? maker;
/** Motors that another company has made: they carry its name and logo, on whatever range they stand. */
const others = new WeakMap<MotorDesign, Maker>(); export const madeBy = (d: MotorDesign, m: Maker) => { others.set(d, m); return d; }, makerOf = (d: MotorDesign) => others.get(d);
/** What to do when a font has come late and a motor got its letters only then. */
export const whenLettered = (f: () => void) => { late = f; };

const PLATE = '#d6d5ce', STENCIL = FACES.stencil, measure = (F: Face) => (t: string) => widthOf(F, t);
/** What a company and a motor's own name come to in a field of `W` by `H`: how much of it they use, how large the letters are, and how it is painted with its corner at (0, 0) on this ground in this ink. A logo that stands beside its name in the old way is laid out by layoutOf, and every other one by lockup. */
interface Plan { w: number; h: number; size: number; write(g: CanvasRenderingContext2D): void }
function plan(who: Maker | null, own: string, W: number, H: number, or: 'plain' | 'stencil', ground: string, ink: string): Plan | null {
  const F = faceOf(who?.mark, or); if (who && isNew(who.mark)) { const q = lockup({ name: who.name, mark: who.mark, own, ground, or, wide: widthOf }, W, H); return q && { w: q.w, h: q.h, size: q.size, write: (g) => paintAll(g, q.all, F) }; }
  const q = layoutOf({ name: who ? spelt(who.name, who.mark) : '', own, logo: !!who, cap: F.cap, capOwn: STENCIL.cap, wide: measure(F), wideOwn: measure(STENCIL) }, W, H); if (!q) return null;
  return { w: q.w, h: q.h, size: Math.max(...q.rows.map((r) => r.size)), write(g) { if (q.logo && who) paintLogo(g, who.mark, q.logo.x, q.logo.y, q.logo.side, ground); g.fillStyle = ink; g.textAlign = q.centred ? 'center' : 'left'; g.textBaseline = 'alphabetic'; for (const r of q.rows) { g.font = fontOf(r.own ? STENCIL : F, r.size); g.fillText(r.text, r.x, r.y); } } };
}

// ---- the side of a motor ----

/** A place on a case of 200 mm, in mm: the middle and the length along the motor, the angle of its middle from the top, and the room round the case. `back`: read from the other side. */
export interface Field { x: number; wide: number; at: number; tall: number; back?: boolean }
export interface Side extends Pick<Room, 'r' | 'bare' | 'metal'> { M: Materials; U: number; arc: { from: number; to: number }; fields: Field[]; /** The company that made it, if it is not the player's. */ by?: Maker; put(m: THREE.Mesh): void; drop(m: THREE.Mesh): void }
type How = 'paint' | 'plate' | 'band';
/** How a company stands on a motor. Bare metal mirrors, so letters straight on it are lost where it is dark: there it gets a plate, unless the player has chosen something else. */
const howOn = (who: Maker | null, paint: string | null, metal: boolean): How => { const w = who?.mark.wear; return w === 'band' || w === 'paint' || w === 'plate' ? w : !paint && metal ? 'plate' : 'paint'; };
const fontsFor = (who: Maker | null, own: string) => [...fontsOf([STENCIL, ...(who ? [faceOf(who.mark, 'stencil'), faceOf(who.mark)] : [])], `${who ? spelt(who.name, who.mark) + who.mark.text : ''}${own}`), ...(who && isNew(who.mark) ? fontsOfWhole(who.name, who.mark, own) : [])];
interface Strip { map: THREE.CanvasTexture; w: number; h: number; worn: Worn; used: number; out?: true } // used: by how many fields of motors; out: no longer in the list, so the last one that uses it takes it away
/** The bench and the range share a picture, or a colour, but each has a material of its own for it: it takes the shadows of its scene and the heat of its motor. */
type Worn = Map<Materials, THREE.MeshStandardMaterial>;
const coat = (worn: Worn, M: Materials, map: THREE.Texture | null, color: THREE.ColorRepresentation, roughness: number, off: number) => { let m = worn.get(M); if (!m) worn.set(M, (m = onCase(M, new THREE.MeshStandardMaterial({ map, color, roughness, metalness: 0, transparent: !!map, depthWrite: !map, polygonOffset: true, polygonOffsetFactor: -off, polygonOffsetUnits: -off })))); return m; };
const bin = (s: Strip) => { s.map.dispose(); for (const m of s.worn.values()) m.dispose(); }, strips = new Map<string, Strip>(), keep = (key: string, make: () => Strip) => { const known = strips.get(key); if (known) { strips.delete(key); strips.set(key, known); return known; } if (strips.size > 9) { const [k, old] = strips.entries().next().value!; strips.delete(k); if (old.used) old.out = true; else bin(old); } const it = make(); strips.set(key, it); return it; };
function strip(who: Maker | null, own: string, how: How, ground: string, W: number, H: number): Strip | null {
  const plate = how === 'plate', edge = plate ? 0.17 * Math.min(H, 62) : 0, q = plan(who, own, W - 2.3 * edge, H - 2 * edge, 'stencil', plate ? PLATE : ground, plate ? BLACK : onTop(ground, LETTERS)); if (!q) return null;
  const { size } = q, mx = plate ? 1.15 * edge : 0.18 * size, my = plate ? edge : 0.24 * size, w = q.w + 2 * mx, h = q.h + 2 * my, key = JSON.stringify([who?.mark, who?.name, own, how, ground, q.w.toFixed(1), q.h.toFixed(1)]);
  return keep(key, () => {
    const k = Math.min(5.5, (matchMedia('(pointer: coarse)').matches ? 2048 : 4096) / w), c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); g.scale(k, k);
    if (plate) { const shine = g.createLinearGradient(0, 0, 0, h); for (const [t, c] of [[0, '#e2e1da'], [0.45, PLATE], [1, '#c6c6c0']] as const) shine.addColorStop(t, c); g.fillStyle = shine; g.beginPath(); g.roundRect(0.4, 0.4, w - 0.8, h - 0.8, 3); g.fill(); g.strokeStyle = 'rgba(27, 30, 32, 0.6)'; g.lineWidth = 0.6; g.stroke(); // a plate of light metal, held by four rivets
      const e = Math.min(4.6, 0.5 * edge); for (const x of [e, w - e]) for (const y of [e, h - e]) { g.fillStyle = 'rgba(27, 30, 32, 0.5)'; g.beginPath(); g.arc(x, y + 0.3, 1.75, 0, 7); g.fill(); g.fillStyle = '#a9aaa6'; g.beginPath(); g.arc(x, y, 1.45, 0, 7); g.fill(); g.fillStyle = 'rgba(255, 255, 255, 0.75)'; g.beginPath(); g.arc(x - 0.4, y - 0.5, 0.5, 0, 7); g.fill(); } }
    g.translate(mx, my); q.write(g); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { map, w, h, worn: new Map(), used: 0 };
  });
}
const bands = new Map<string, Worn>(), bandOf = (M: Materials, paint: string) => { let worn = bands.get(paint); if (!worn) bands.set(paint, (worn = new Map())); return coat(worn, M, null, paint, 0.48, 1); };
/** A patch on the case: `w` long, from the angle `a` to `b`, with its picture upright for somebody who stands on that side. */
function wrapped(x: number, w: number, r: number, a: number, b: number, U: number, back = false) {
  const g = new THREE.PlaneGeometry(1, 1, 1, Math.max(8, Math.ceil(((b - a) * 180) / Math.PI / 3))), p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, way = back ? -1 : 1;
  for (let i = 0; i < p.count; i++) { const th = (a + b) / 2 - way * p.getY(i) * (b - a), c = Math.cos(th), s = Math.sin(th); p.setXYZ(i, (x + way * p.getX(i) * w) * U, r * c * U, r * s * U); n.setXYZ(i, 0, c, s); } return g;
}
/** Letters for one motor. `letter`: what stands on it from now on: its own name (undefined if it has none, and '' for a motor that shows nothing at all, not even its maker) and its paint. */
export function lettering(o: Side) {
  let on: THREE.Mesh[] = [], held: Strip[] = [], job = 0; const clear = () => { for (const m of on) { o.drop(m); m.geometry.dispose(); } for (const s of held) if (!--s.used && s.out) bin(s); on = []; held = []; }, add = (m: THREE.Mesh, how: How) => { m.userData.coat = how; o.put(m); m.castShadow = false; on.push(m); };
  const letter = (own: string | undefined, paint: string | undefined) => {
    clear(); const mine = ++job; if (own === '') return; const by = o.by ?? maker, who = by?.mark.wear === 'none' ? null : by; if (!who && !own) return; const wait = ready(fontsFor(who, own ?? '')); if (wait) return void wait.then(() => { if (mine === job) { letter(own, paint); late(); } });
    const painted = paintAt(paint), how = howOn(who, painted, o.metal), ground = how === 'band' ? paintsOf(who!.mark)[0] : painted ?? o.bare; let band = 0;
    for (const f of o.fields) {
      const s = strip(who, own ?? '', how, ground, how === 'band' ? f.wide - Math.min(32, 0.15 * f.wide) : f.wide, f.tall); if (!s) continue; const half = Math.min(s.h / 2 / o.r, 1.2); s.used++; held.push(s); add(new THREE.Mesh(wrapped(f.x, s.w, o.r + 0.35, f.at - half, f.at + half, o.U, f.back), coat(s.worn, o.M, s.map, 0xffffff, 0.6, 2)), how); // a band is wider than its letters, and has a line at each end
      if (how === 'band' && s.w > band) band = s.w;
    }
    if (band) { // the colour runs round the whole case, with a line of the second colour at each end
      const x = o.fields[0].x, w = band + 14, [one, two] = paintsOf(who!.mark), ring = (at: number, long: number, m: THREE.Material) => add(new THREE.Mesh(wrapped(at, long, o.r + 0.18, o.arc.from, o.arc.to, o.U), m), how); ring(x, w, bandOf(o.M, one)); if (two !== undefined) for (const s of [-1, 1]) ring(x + s * (w / 2 + 6), 6, bandOf(o.M, two));
    }
  };
  return { letter, stop() { job++; clear(); } };
}

/** A piece of a case from the side with what stands on it, for the window in which a logo is made. It fills the canvas, `W` px wide. While a font is still on its way it leaves the picture as it was, and returns what to wait for. */
export function paintSide(c: HTMLCanvasElement, W: number, who: Maker | null, own: string, room: Room): Promise<void> | null {
  const wear = who?.mark.wear, on = wear === 'none' ? null : who, dpr = Math.min(3, devicePixelRatio || 1), k = Math.min(1.25, W / (Math.min(room.wide, 640) + 60)), H = 2 * room.r * k, g = c.getContext('2d')!, wait = ready(fontsFor(on, own)); if (wait && c.dataset.on) return wait; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.height = `${H}px`; g.scale(dpr, dpr);
  const how = howOn(on, room.paint, room.metal), base = room.paint ?? room.bare, ground = how === 'band' && on ? paintsOf(on.mark)[0] : base, s = !wait && (on || own) ? strip(on, own, how, ground, how === 'band' ? room.wide - Math.min(32, 0.15 * room.wide) : room.wide, room.tall) : null; g.fillStyle = base; g.fillRect(0, 0, W, H);
  if (s) {
    if (how === 'band' && on) { const w = (s.w + 14) * k; g.fillStyle = ground; g.fillRect((W - w) / 2, 0, w, H); const two = paintsOf(on.mark)[1]; if (two) { g.fillStyle = two; for (const x of [(W - w) / 2 - 9 * k, (W + w) / 2 + 3 * k]) g.fillRect(x, 0, 6 * k, H); } }
    const pic = s.map.image as HTMLCanvasElement, n = 40, half = s.h / 2 / room.r, y = (t: number) => H / 2 + room.r * k * Math.sin((2 * t - 1) * half); for (let i = 0; i < n; i++) g.drawImage(pic, 0, (i * pic.height) / n, pic.width, pic.height / n, (W - s.w * k) / 2, y(i / n), s.w * k, y((i + 1) / n) - y(i / n) + 0.4); // it goes round the case
  }
  const light = g.createLinearGradient(0, 0, 0, H), m = !room.paint && room.metal ? 1.5 : 1; for (const [t, v] of [[0, -0.5], [0.14, 0.02], [0.27, 0.3], [0.4, 0.06], [0.62, -0.14], [0.85, -0.42], [1, -0.72]] as const) light.addColorStop(t, v < 0 ? `rgba(8, 10, 12, ${Math.min(0.85, -v * m)})` : `rgba(255, 255, 255, ${Math.min(0.6, v * m)})`); g.fillStyle = light; g.fillRect(0, 0, W, H);
  if (!wait) c.dataset.on = '1'; return wait;
}

// ---- a sign on the range ----

/** Paint the board of a company, `W` by `H` px: its logo and its name on a light ground with a line round it. */
export function paintBoard(c: HTMLCanvasElement, who: Maker) {
  const g = c.getContext('2d')!, W = c.width, H = c.height, m = 0.043 * H; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.strokeStyle = '#24282b'; g.lineWidth = 0.02 * H; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
  const q = plan(who, '', W - 0.36 * H, (who.mark.lay && who.mark.lay !== 'word' ? 0.76 : 0.66) * H, 'plain', PAPER, BLACK); if (!q) return; g.translate((W - q.w) / 2, (H - q.h) / 2); q.write(g); g.setTransform(1, 0, 0, 1, 0, 0);
}
/** The logo and the name of a company in a field of `W` by `H` at the corner of a canvas: as large as they can be, in the middle. */
export function paintName(g: CanvasRenderingContext2D, who: Maker, W: number, H: number, ground: string, ink: string) { const q = plan(who, '', W, H, 'stencil', ground, ink); if (!q) return; g.save(); g.translate((W - q.w) / 2, (H - q.h) / 2); q.write(g); g.restore(); }
/** What such a board needs before it is painted, or null if all of it is there. */
export const boardReady = (who: Maker) => ready(fontsFor(who, ''));
