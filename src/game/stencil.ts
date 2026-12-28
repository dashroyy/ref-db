// For whom the motors on the bench are: the logo of the customer stencilled on the crates at the gate of the hall, with the maker's beside it, and on the sheet of paper beside the stand. Both are small pictures that
// all scenes share, painted again when there is another order or another company.
//
//   setAddress(customer, maker)   whom they are for, or null where there is no order, and who makes them
//   crateMark(what, w)            a piece of the picture for the crates, `w` metres wide, looking along +z; its material is crateMap()
//   sheetMap()                    the sheet beside the stand

import * as THREE from 'three';
import { tonesOn } from '../lib/game/brands.ts';
import type { CustomerKey } from '../lib/game/orders.ts';
import { PAPER } from '../lib/game/mark.ts';
import { paintBrand } from './brand.ts';
import { boardReady, paintName, type Maker } from './livery.ts';

const CELLS = { whole: [0, 0, 1024, 384], sign: [0, 384, 640, 640], maker: [640, 384, 384, 192] } as const, INK = '#2a241c', WOOD = '#b08c5a', S = 1024;
let to: string | null = null, by: Maker | null = null, key = '', crates: THREE.CanvasTexture | null = null, sheet: THREE.CanvasTexture | null = null; const told = new Set<() => void>();
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, penOf = (t: THREE.CanvasTexture) => (t.image as HTMLCanvasElement).getContext('2d')!;
function paint() {
  if (crates) { const g = penOf(crates); g.clearRect(0, 0, S, S); if (to) for (const what of ['whole', 'sign'] as const) { const [x, y, w, h] = CELLS[what]; paintBrand(g, to, what, [x + 24, y + 24, w - 48, h - 48], INK); } if (by) { const [x, y, w, h] = CELLS.maker; g.save(); g.translate(x + 12, y + 12); paintName(g, by, w - 24, h - 24, WOOD, INK); g.restore(); } crates.needsUpdate = true; }
  if (sheet) { const g = penOf(sheet), W = 512, H = 640; g.fillStyle = PAPER; g.fillRect(0, 0, W, H); if (to) { paintBrand(g, to, 'whole', [48, 56, 416, 150], tonesOn(to as CustomerKey, PAPER)); g.fillStyle = '#6b6f72'; g.fillRect(48, 250, 416, 5); for (let i = 0; i < 7; i++) { g.fillRect(48, 300 + 42 * i, [210, 250, 180, 230, 260, 200, 170][i], 11); g.fillRect(464 - [90, 70, 100, 80, 90, 60, 100][i], 300 + 42 * i, [90, 70, 100, 80, 90, 60, 100][i], 11); } } sheet.needsUpdate = true; } // the lines of an order, seen from some metres away
  for (const f of told) f();
}
export function setAddress(customer: string | null, maker: Maker | null) {
  const next = JSON.stringify([customer, maker?.name, maker?.mark]); if (next === key) return; key = next; to = customer; by = maker?.name ? maker : null; paint(); const wait = by && boardReady(by); if (wait) void wait.then(() => { if (key === next) paint(); });
}
/** `f` is called when something else stands on them. */
export const onAddress = (f: () => void) => { told.add(f); }, addressed = () => !!to;
export const crateMap = () => { if (!crates) { crates = canvas(S, S); paint(); } return crates; }, sheetMap = () => { if (!sheet) { sheet = canvas(512, 640); paint(); } return sheet; };
export function crateMark(what: keyof typeof CELLS, w: number) { const [x, y, a, b] = CELLS[what], g = new THREE.PlaneGeometry(w, (w * b) / a), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, (x + uv.getX(i) * a) / S, 1 - (y + (1 - uv.getY(i)) * b) / S); return g; }
