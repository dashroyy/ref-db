// The key ring of the company's logo, in the window that gives the motor as a 3D model (printbox.ts): a picture that turns, a few choices, the check whether it prints, and two files.
// It is fetched when that part of the window is opened. The solids are made in src/lib/game/keyring.ts from a map of the logo's colours; that map is painted here on a canvas, with the
// same layers as the logo on paper and on the motor, so the key ring is the logo as it is.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LUGS, OUTLINES, RING, SIZES, adviceOf, fewer, fileOf, howTo, keyRing, ringMf, ringStl, type Art, type KeyRing, type LugKey, type OutlineKey } from '../lib/game/keyring.ts';
import { fieldOf, lockup } from '../lib/game/lockup.ts';
import { PANEL, PAPER, type Layer, type Mark } from '../lib/game/mark.ts';
import { firm } from './company.ts';
import { h, svg } from './dom.ts';
import { tally } from './found.ts';
import { faceOf, fontsFor, paintAll, ready, widthOf } from './logo.ts';
import { saveBlob } from './savefile.ts';
import { cue } from './sound/cue.ts';

// ---- the logo as a map of its colours ----

let pen: CanvasRenderingContext2D | null = null;
/** Any colour of a layer as #rrggbb. */
const hexOf = (c: string) => { pen ??= document.createElement('canvas').getContext('2d')!; pen.fillStyle = '#000000'; pen.fillStyle = c; return pen.fillStyle; };
/** The colours that layers are painted in, in the order in which they are first used. What is cut out has none. */
const inksOf = (all: Layer[], out: string[] = []): string[] => { for (const l of all) if (l.all) inksOf(l.all, out); else for (const c of [l.fill, l.line]) if (c && c !== 'none' && !out.includes(hexOf(c))) out.push(hexOf(c)); return out; };
const dyed = (all: Layer[], to: (c: string) => string): Layer[] => all.map((l) => ({ ...l, ...(l.all ? { all: dyed(l.all, to) } : {}), ...(l.fill && l.fill !== 'none' ? { fill: to(l.fill) } : {}), ...(l.line ? { line: to(l.line) } : {}) }));
/** The logo with its name as a map of labels, `long` squares on its longer side. It is painted three colours at a time, one in pure red, one in green and one in blue, and the others in black: so on a soft edge
 *  the colour that covers most of a square has it, and no third colour comes of two that are mixed. What is painted later lies on top, as everywhere. */
export async function artOf(name: string, m: Mark, ground: string, long: number): Promise<Art | null> {
  await ready(fontsFor(name, m)); const q = lockup({ name, mark: m, ground, or: 'plain', wide: widthOf }, ...fieldOf(m)); if (!q) return null;
  const inks = inksOf(q.all), k = long / Math.max(q.w, q.h), pad = Math.ceil(0.05 * long), W = Math.ceil(q.w * k) + 2 * pad, H = Math.ceil(q.h * k) + 2 * pad, c = document.createElement('canvas'), px = new Uint8Array(W * H), most = new Uint8Array(W * H); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true })!;
  for (let from = 0; from < inks.length; from += 3) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(k, 0, 0, k, pad, pad); paintAll(g, dyed(q.all, (col) => ['#ff0000', '#00ff00', '#0000ff'][inks.indexOf(hexOf(col)) - from] ?? '#000000'), faceOf(m)); const d = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < W * H; i++) if (d[4 * i + 3] > 127) for (let ch = 0; ch < 3; ch++) if (d[4 * i + ch] > most[i]) { most[i] = d[4 * i + ch]; px[i] = from + ch + 1; }
  }
  return fewer({ w: W, h: H, px, colours: inks }, 4);
}

// ---- the picture ----

/** GAME: the ring in the picture, mm: its radius, its wire, and how far it is turned out of the plate's plane so that it shows as a ring. It is never in a file. */
const HOOP = { r: 12, wire: 0.9, turn: 0.52 }, WAYS: Record<LugKey, [number, number]> = { top: [0, 1], left: [-1, 0], corner: [-Math.SQRT1_2, Math.SQRT1_2] };
/** The key ring in three dimensions, on its ring. It turns by drag and by touch, and sways a little until somebody takes it. Null where the browser has no 3D. */
function makeView(box: HTMLElement) {
  const canvas = h('canvas', { 'aria-hidden': 'true' }); let renderer: THREE.WebGLRenderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return null; } box.prepend(canvas);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 2000), ctl = new OrbitControls(cam, canvas), model = new THREE.Group(), sun = new THREE.DirectionalLight(0xffffff, 1.9), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const room = new THREE.PMREMGenerator(renderer); scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; room.dispose(); scene.environmentIntensity = 0.5; sun.position.set(-0.8, 1, 0.75); scene.add(model, sun); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  ctl.enablePan = false; ctl.enableDamping = true; ctl.dampingFactor = 0.1; ctl.rotateSpeed = 0.9; let run = 0, dirty = true, sway = !still, reach = 60, t0 = 0;
  canvas.addEventListener('pointerdown', () => { sway = false; }); canvas.addEventListener('wheel', () => { sway = false; }, { passive: true });
  /** The camera so far away that all of it is in the picture, however narrow that is. */
  const fit = () => { const w = box.clientWidth, hh = box.clientHeight; if (!w || !hh) return; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); const half = Math.min(cam.fov / 2, (Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) * 180) / Math.PI), far = (0.9 * reach) / Math.sin((half * Math.PI) / 180), at = cam.position.clone().sub(ctl.target).setLength(far); cam.position.copy(ctl.target).add(at); ctl.minDistance = 0.35 * far; ctl.maxDistance = 2.2 * far; dirty = true; };
  const tick = (now: number) => { run = requestAnimationFrame(tick); if (sway) { t0 ||= now; model.rotation.y = 0.3 * Math.sin((now - t0) / 1500); } if (ctl.update() || sway || dirty) { renderer.render(scene, cam); dirty = false; } };
  new ResizeObserver(fit).observe(box); cam.position.set(0.14, 0.3, 1).setLength(200);
  return {
    /** A new key ring: its solids in their colours, the edges of its steps, and the ring through its hole, on the side where the lug is. */
    show(k: KeyRing, lug: LugKey) {
      model.traverse((e) => { const q = e as THREE.Mesh; q.geometry?.dispose(); (q.material as THREE.Material | undefined)?.dispose(); }); model.clear(); const [dx, dy] = WAYS[lug], mid = new THREE.Vector3(k.size[0] / 2, k.size[1] / 2, 0), part = new THREE.Group(); part.position.copy(mid).negate(); model.add(part);
      for (const b of k.bodies) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.v, 3)); g.setIndex(b.t); part.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: b.colour, roughness: 0.6, metalness: 0, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))); }
      const edges = new THREE.BufferGeometry(); edges.setAttribute('position', new THREE.Float32BufferAttribute(k.lines, 3)); part.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x0c0d0e, transparent: true, opacity: 0.3 })));
      // the wire lies against the edge of the hole on the side to which the ring pulls, and goes through the plate at a slant
      const d = new THREE.Vector3(dx, dy, 0), across = new THREE.Vector3(-dy, dx, 0), along = across.multiplyScalar(Math.sin(HOOP.turn)).add(new THREE.Vector3(0, 0, Math.cos(HOOP.turn))), at = new THREE.Vector3(k.hole.x, k.hole.y, RING.thick / 2).addScaledVector(d, k.hole.d / 2 - HOOP.wire + HOOP.r);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(HOOP.r, HOOP.wire, 14, 72), new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.25, metalness: 1 })); hoop.matrixAutoUpdate = false; hoop.matrix.makeBasis(d, along, d.clone().cross(along)).setPosition(at); part.add(hoop);
      const c = at.clone().sub(mid), x0 = Math.min(-mid.x, c.x - HOOP.r), x1 = Math.max(mid.x, c.x + HOOP.r), y0 = Math.min(-mid.y, c.y - HOOP.r), y1 = Math.max(mid.y, c.y + HOOP.r); const way = cam.position.clone().sub(ctl.target); ctl.target.set((x0 + x1) / 2, (y0 + y1) / 2, 1.5); cam.position.copy(ctl.target).add(way); reach = Math.hypot(x1 - x0, y1 - y0) / 2 + 1; fit(); // the plate and the ring together fill the picture
    },
    start() { if (!run) { fit(); run = requestAnimationFrame(tick); } }, stop() { cancelAnimationFrame(run); run = 0; },
  };
}

// ---- the choices ----

/** Small drawings for the choices: a line of ink each, in a box of 40 by 28. */
const PICS: Record<string, string> = {
  follow: 'M7 12q0-5 5-5h6q4 0 5 4h7q4 0 4 4v3q0 4-4 4H12q-5 0-5-5zM12 12h5v6h-5zM21 15h8M21 18h6', round: 'M9 14a11 11 0 1 0 22 0a11 11 0 1 0-22 0zM14 12h5v5h-5zM22 13h5M22 16h4', tag: 'M10 5h20q4 0 4 4v10q0 4-4 4H10q-4 0-4-4V9q0-4 4-4zM11 11h5v6h-5zM20 12h9M20 16h7',
  top: 'M8 11h24v12H8zM17 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0z', left: 'M12 8h22v14H12zM6 15a3 3 0 1 0 6 0a3 3 0 1 0-6 0z', corner: 'M12 10h22v13H12zM7 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0z',
  raised: 'M4 23h32v-7h-7v-4h-5v4h-4v-7h-6v7H4z', level: 'M4 22h32v-9H4zM10 13v3h6v-3M20 13v3h9v-3',
};
const glyph = (k: string) => svg('svg', { viewBox: '0 0 40 28', class: 'kr-i', 'aria-hidden': 'true' }, svg('path', { d: PICS[k] }));
/** What was chosen stays for as long as the page is open. `dark`: a dark plate, for which the logo is painted as on a dark ground. */
const wish = { size: 50, outline: 'follow' as OutlineKey, lug: 'top' as LugKey, flush: false, thicken: false, dark: false };

/** The part of the window with the key ring. `shown`: it is on the page; `hidden`: it is gone, and nothing is drawn any more. */
export function makeKeyRing(): { box: HTMLElement; shown(): void; hidden(): void } {
  let job = 0, art: Art | null = null, of = '', ring: KeyRing | null = null, on = false; const sync: (() => void)[] = [];
  const pic = h('div', { className: 'kr-pic', role: 'img', 'aria-label': 'The key ring' }), view = makeView(pic), size = h('small', {}), turn = h('small', { className: 'far' }, 'Drag to turn it'), check = h('p', { className: 'kr-check', role: 'status' }), went = h('p', { className: 'hint', role: 'status' }), how = h('ul', { className: 'kr-how' }), mode = h('p', { className: 'hint' });
  pic.append(...(view ? [size, turn] : [h('p', { className: 'hint' }, 'This browser shows no 3D picture. The files are made all the same.'), size]));
  const row = <T,>(label: string, all: { v: T; name: string; pic?: string }[], is: (v: T) => boolean, take: (v: T) => void) => { const keys = all.map((q) => h('button', { type: 'button', onclick: () => { take(q.v); paint(); } }, ...(q.pic ? [glyph(q.pic)] : []), h('span', {}, q.name))); sync.push(() => keys.forEach((b, i) => b.setAttribute('aria-pressed', String(is(all[i].v))))); return h('div', { className: 'kr-row' }, h('span', { className: 'cap' }, label), h('div', { className: 'seg', role: 'group', 'aria-label': label }, ...keys)); };
  const thick = h('button', { type: 'button', textContent: 'Thicken thin lines', onclick: () => { wish.thicken = !wish.thicken; paint(); } }), keys = (['3MF', 'STL'] as const).map((k) => h('button', { type: 'button', className: k === '3MF' ? 'main' : '', textContent: `Download ${k}`, onclick: () => void give(k) }));
  const none = h('div', { className: 'kr-none' }, h('p', {}, 'Your company has no name yet. Give it a name and a logo, and its key ring is made here.'), h('button', { type: 'button', className: 'main', textContent: 'Name and logo', onclick: () => firm().edit(() => paint()) }));
  const set = h('div', { className: 'kr-set' },
    row('Size', SIZES.map((v) => ({ v, name: `${v} mm` })), (v) => wish.size === v, (v) => { wish.size = v; }),
    row('Outline', (Object.keys(OUTLINES) as OutlineKey[]).map((v) => ({ v, name: OUTLINES[v].name, pic: v })), (v) => wish.outline === v, (v) => { wish.outline = v; }),
    row('Hole', (Object.keys(LUGS) as LugKey[]).map((v) => ({ v, name: LUGS[v].name, pic: v })), (v) => wish.lug === v, (v) => { wish.lug = v; }),
    row('Logo', [{ v: false, name: 'Raised', pic: 'raised' }, { v: true, name: 'Level', pic: 'level' }], (v) => wish.flush === v, (v) => { wish.flush = v; }), mode,
    row('Plate', [{ v: false, name: 'Light' }, { v: true, name: 'Dark' }], (v) => wish.dark === v, (v) => { wish.dark = v; }),
    h('div', { className: 'kr-can' }, check, thick), h('div', { className: 'kr-go' }, ...keys, went), h('h3', {}, 'How to print it'), how);
  const box = h('div', { className: 'kr' }, h('p', {}, 'The logo of your company as a key ring: a plate of ', String(RING.thick), ' mm with a hole for the ring, in millimetres, to print at home.'), h('div', { className: 'kr-view' }, pic), set, none);
  const busy = (v: boolean) => { for (const b of [...keys, thick]) b.disabled = v || !ring; };
  /** The key ring as it is chosen now. The words come first: a large logo takes a moment. */
  const paint = () => {
    const mine = ++job, co = firm().company; for (const f of sync) f(); thick.setAttribute('aria-pressed', String(wish.thicken)); mode.textContent = wish.flush ? 'The colours lie in the plate, level with it: for a printer that changes colours by itself.' : 'Each colour stands a step higher than the last: one nozzle prints it, in one colour or with a change of colour.';
    set.hidden = pic.parentElement!.hidden = !co?.name; none.hidden = !!co?.name; went.textContent = ''; if (!co?.name) { ring = null; view?.stop(); return; } check.className = 'kr-check'; check.textContent = 'Working it out …'; busy(true);
    setTimeout(async () => {
      if (mine !== job || !box.isConnected) return; const ground = wish.dark ? PANEL : PAPER, key = JSON.stringify([co.name, co.mark, ground, wish.size]); let made: KeyRing | null = null;
      try { if (key !== of) { art = await artOf(co.name, co.mark as Mark, ground, Math.min(1100, 17 * wish.size)); of = key; } if (mine !== job) return; made = art && keyRing(art, { size: wish.size, outline: wish.outline, lug: wish.lug, flush: wish.flush, thicken: wish.thicken, plate: ground }); } catch { made = null; }
      if (mine !== job) return; ring = made; busy(false); if (!made) { check.className = 'kr-check warn'; check.textContent = 'This logo could not be made into a key ring.'; how.replaceChildren(); size.textContent = ''; return; }
      const o = { ...wish, plate: ground }, a = adviceOf(made, o), [x, y, z] = made.size; check.className = `kr-check${a.ok ? '' : ' warn'}`; check.textContent = made.sound ? a.say : `${a.say} One of the solids is not quite closed: a slicer mends that by itself.`; thick.hidden = !a.offer && !wish.thicken;
      size.textContent = `${Math.round(x)} × ${Math.round(y)} × ${z.toFixed(1)} mm`; pic.setAttribute('aria-label', `The key ring of ${co.name} on its ring, ${size.textContent}`); how.replaceChildren(...howTo(made).map((t) => h('li', {}, t))); keys[1].title = made.one ? 'One solid, for any printer' : 'A file for each colour, in one zip'; if (on) { view?.show(made, wish.lug); view?.start(); }
    }, 40);
  };
  const give = async (kind: '3MF' | 'STL') => {
    const k = ring, co = firm().company; if (!k || !co) return; const title = `${co.name} key ring`; went.textContent = 'Making the file …'; busy(true); await new Promise((r) => setTimeout(r, 30)); let file = '';
    try { if (kind === '3MF') { file = fileOf(co.name, wish.size, '.3mf'); saveBlob(file, new Blob([(await ringMf(k, title)) as BlobPart], { type: 'model/3mf' })); } else { const s = await ringStl(k, title); file = fileOf(co.name, wish.size, s.zipped ? '-stl.zip' : '.stl'); saveBlob(file, new Blob([s.bytes as BlobPart], { type: s.zipped ? 'application/zip' : 'model/stl' })); } tally('keyring'); cue('ready'); went.textContent = `Saved as ${file}.`; } catch { went.textContent = 'The file could not be made. Try again.'; } busy(false);
  };
  firm().on(() => { if (on) paint(); }); // a new name or a new logo: a new key ring
  return { box, shown() { on = true; paint(); }, hidden() { on = false; job++; view?.stop(); } };
}
