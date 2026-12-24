// Where the name and the logo of a company stand on the side of a motor or on a sign: the logo first, then the name in one row or two, and the motor's own name under it in
// small. Pure: the page says how wide a text is, and paints what comes out (src/game/livery.ts).

import { metalOf, type MotorDesign } from './motor.ts';
import { caseWall, sizeOf } from './outline.ts';
import { PAINTS } from './stock.ts';

/** `cap`: the height of a capital in letters of size 1, and the two functions say how wide a text is in them: for the company, and for the motor's own name. */
export interface Words { name: string; own: string; logo: boolean; cap: number; capOwn: number; wide(text: string): number; wideOwn(text: string): number }
/** A row of letters: `x` is its left end, or its middle if the layout is centred, and `y` is the foot of its letters. */
export interface Row { text: string; own: boolean; x: number; y: number; size: number }
export interface Layout { w: number; h: number; logo: { x: number; y: number; side: number } | null; rows: Row[]; centred: boolean }

const LEAD = 1.06, SMALL = 0.52, UNDER = 0.42; // from row to row, the motor's own name against the other, and the room between them, all for letters of size 1
/** The name in one row, and in two at each of its gaps. */
const splits = (name: string): string[][] => { const w = name.split(' '); return name ? [[name], ...w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')])] : [[]]; };
/** The layout with the largest letters in a field of `W` by `H`. Null if there is nothing to write. A field with room to spare is not filled: `w` and `h` say how much is used. */
export function layoutOf(q: Words, W: number, H: number): Layout | null {
  if ((!q.name && !q.own) || !(W > 0) || !(H > 0)) return null; let best: Layout | null = null, most = 0;
  for (const rows of splits(q.name)) for (const over of q.logo ? [false, true] : [false]) for (const part of q.logo ? (over ? [0.6, 0.5, 0.4] : [1, 0.8, 0.62]) : [0]) {
    const side = part * H, gap = !q.logo ? 0 : over ? 0.08 * H : 0.26 * side, roomW = over || !q.logo ? W : W - side - gap, roomH = over ? H - side - gap : 0.94 * H, n = rows.length; if (roomW <= 0) continue;
    const across = Math.max(0, ...rows.map(q.wide)), wo = q.own ? q.wideOwn(q.own) : 0, tall = n ? q.cap + (n - 1) * LEAD + (q.own ? UNDER + q.capOwn * SMALL : 0) : q.capOwn;
    const s = Math.min(roomH / tall, n ? roomW / across : roomW / wo, (0.64 * H) / (n ? q.cap : q.capOwn)), small = n ? Math.min(SMALL * s, q.own ? roomW / wo : Infinity) : s, score = s * (q.logo ? part ** 0.3 : 1) * (over ? 0.8 : 1) * (n > 1 ? 0.9 : 1); if (!(score > most)) continue;
    const text = Math.max(across * (n ? s : 0), wo * small), block = n ? (q.cap + (n - 1) * LEAD) * s + (q.own ? UNDER * s + q.capOwn * small : 0) : q.capOwn * s, w = over ? Math.max(side, text) : side + gap + text, h = over ? side + gap + block : Math.max(side, block), x = over ? w / 2 : side + gap; let y = (over ? side + gap : (h - block) / 2) + (n ? q.cap : 0) * s; const out: Row[] = [];
    rows.forEach((t, i) => { if (i) y += LEAD * s; out.push({ text: t, own: false, x, y, size: s }); }); if (q.own) { y += (n ? UNDER * s : 0) + q.capOwn * small; out.push({ text: q.own, own: true, x, y, size: small }); }
    most = score; best = { w, h, logo: q.logo ? { x: over ? (w - side) / 2 : 0, y: over ? 0 : (h - side) / 2, side } : null, rows: out, centred: over };
  }
  return best;
}

// ---- the side of a motor ----

/** How many clamps of the stand hold a motor whose charge is 2·`L` long, in metres. They stand from −0.7 L to 0.7 L, evenly. */
export const clampsOn = (L: number) => (0.7 * L < 0.105 ? 1 : Math.max(2, Math.ceil((1.4 * L) / 1.25) + 1));
/** The one clamp of a motor that is too short for two: its middle, from that of the charge, and half its width, in metres. It stands towards the front, so that a name has room beside it. `R`: the radius of the case. */
export const loneClamp = (L: number, R: number) => { const slim = 0.016 + 0.05 * R, half = Math.max(slim, Math.min(1.5 * slim, 0.4 * L)); return { x: -Math.min(0.45 * L, 0.85 * L - half), half }; };
/** Where a name can stand on the case, in mm as if it were 200 mm wide: the middle and the length, clear of the clamps, and the height round the case. `r`: its outside; `bare`: its colour without paint; `metal`: it mirrors; `paint`: the colour of its paint, or null. */
export interface Room { x: number; wide: number; tall: number; r: number; bare: string; metal: boolean; paint: string | null }
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** The colour of a paint by its key. Null for bare metal, and for a key that is none. */
export const paintAt = (key: string | undefined) => (key && key !== 'bare' && Object.hasOwn(PAINTS, key) ? hex(PAINTS[key].color) : null);
/** `stand`: the motor lies on the stand of the range. Only a very short one has its name in another place there, because its one clamp would cover it. */
export function roomOn(real: MotorDesign, stand = false): Room {
  const { L, Ro } = caseWall(real), size = sizeOf(real), R = Ro * size, n = clampsOn((L * size) / 1000), step = n > 1 ? (1.4 * L) / (n - 1) : 0, free = step - (60 + R / 10) / size, m = metalOf(real);
  const less = n > 1 ? Math.max(0, Math.min(0.24 * free, (44 + R / 5) / size, free - 90)) : 0, wide = n > 1 ? free - less : 1.7 * L; // a clamp stands well proud of the case, and seen from down the range it hides what is close beside it. So most of the room that is left free is at the nozzle end
  if (n === 1 && stand) { const c = loneClamp((L * size) / 1000, R / 1000), from = ((c.x + c.half) * 1000 + 8) / size, to = 0.85 * L; return { ...roomOn(real), x: (from + to) / 2, wide: to - from, tall: 96 }; }
  return { x: (n > 2 && n % 2 ? -step / 2 : 0) - 0.35 * less, wide, tall: wide < 240 ? 96 : 62, r: Ro, bare: hex(m.color), metal: m.look !== 'wound', paint: paintAt(real.paint) }; // three clamps have one in the middle, so the name stands beside it
}
