// Handles on the motor itself: drag one and the motor takes the new shape. Each handle moves one size of the design.
import * as THREE from 'three';
import { fieldsOf, getField } from '../lib/game/contract.ts';
import { chargeOf, grainOd, nozzlesOf, type MotorDesign } from '../lib/game/motor.ts';
import { bodiesOf } from '../lib/game/free.ts';
import { oneOf } from '../lib/game/nozzlepath.ts';
import { domeOf, nozzlePath, sizeOf } from './geometry.ts';
import { frontShape, hasSize, headEndOf, holeOf, sizedPort } from '../lib/game/front.ts';
import { caseWall } from '../lib/game/outline.ts';
import { h } from './panel.ts';
import { stepOf } from '../lib/game/span.ts';
import { frontRadii, isFree } from '../lib/grain.ts';
import { icon } from './icons.ts';

interface Grip { key: string; at: [number, number]; along: boolean; inner?: boolean; value(from: MotorDesign, moved: number): number } // at: x and radius, mm. moved: mm along the axis, or away from it. inner: it is seen only in the open motor
const sine = Math.SQRT1_2;
/** Where the handles sit, and what a movement of each of them means. */
export function gripsOf(d: MotorDesign): Grip[] {
  const L = d.grainLength / 2, k = sizeOf(d), { exitX, throatX } = nozzlePath(d), dome = domeOf(d), n = nozzlesOf(d), w = 1 / Math.sqrt(n), one = oneOf(d), off = n > 1 ? one.pitch * k : 0, rt = (d.throatD / 2) * w, re = (d.exitD / 2) * w, more: Grip[] = [], twice = (key: 'caseOd' | 'grainLength') => (f: MotorDesign, m: number) => f[key] + 2 * m;
  // the sizes that only some motors have. Those inside the motor can be reached when it is open
  if (d.rear) more.push({ key: 'rear.share', at: [L - 2 * L * d.rear.share, 0.36 * grainOd(d)], along: true, inner: true, value: (f, m) => (f.rear?.share ?? 0.25) - m / f.grainLength });
  if (d.grooves) { const g = chargeOf(d).pieces.flatMap((p) => p.lengths).filter((l) => l.groove).at(-1); if (g) more.push({ key: 'grooves.d', at: [(g.from + g.to) / 2 - L, d.grooves.d / 2], along: false, inner: true, value: (f, m) => (f.grooves?.d ?? 0) + 2 * m }); }
  if (d.contour) more.push({ key: 'contour', at: [exitX, off - re - 4 * k], along: true, value: (f, m) => { const v = (f.exitD - f.throatD) / 2 / Math.sqrt(nozzlesOf(f)); return (f.contour ?? 0.8) + m / Math.max(1, v / Math.tan((15 * Math.PI) / 180)); } });
  if (d.profile) more.push({ key: 'profile.len', at: [exitX, off - re - 4 * k], along: true, value: (f, m) => { const v = (f.exitD - f.throatD) / 2 / Math.sqrt(nozzlesOf(f)); return (f.profile?.len ?? 0.8) + m / Math.max(1, v / Math.tan((15 * Math.PI) / 180)); } });
  if (d.tubeL && one.tube) more.push({ key: 'tubeL', at: [((one.tube[0] + one.tube[1]) / 2) * k, -(one.bore + one.liner + 5) * k], along: true, value: (f, m) => (f.tubeL ?? 1) + m / f.caseOd });
  const p = d.port; if (p.kind === 'rod') more.push({ key: 'boreD', at: [0.14 * L, p.boreD / 2], along: false, inner: true, value: (f, m) => getField(f, 'boreD') + 2 * m }, { key: 'rodD', at: [-0.14 * L, p.rodD / 2], along: false, inner: true, value: (f, m) => getField(f, 'rodD') + 2 * m });
  // on the uppermost stick. The ring of sticks moves inward when they grow, so its outer side moves less than its radius
  if (p.kind === 'sticks') { const y = Math.max(...bodiesOf(d).map((q) => q.y)), n = p.sticks === 7 ? 6 : p.sticks, s = n > 1 ? Math.max(1 / Math.sin(Math.PI / n), p.sticks === 7 ? 2 : 0) : 1; more.push({ key: 'stickD', at: [0.14 * L, y + p.stickD / 2], along: false, inner: true, value: (f, m) => getField(f, 'stickD') + (4 * m) / (s + 1) }, { key: 'stickBore', at: [-0.14 * L, y + p.stickBore / 2], along: false, inner: true, value: (f, m) => getField(f, 'stickBore') + 2 * m }); }
  // the front end: how thick its plate is, how far the end ring stands out, what the lid is held by, and the hole for the igniter
  const q = frontShape(d); if (q) {
    const S = q.s, x = q.x * k, W = d.caseOd / 2 + S.out, r = 0.62 * S.a, face = S.flat ? x - S.t : Math.min(...q.lid!.filter((p) => Math.abs(p[1] * k - r) < 0.06 * S.a).map((p) => p[0])) * k, tall = S.side === 'inside' ? -1 : S.side === 'both' ? 2 : 1;
    more.push({ key: 'front.t', at: [face, r], along: true, value: (f, m) => getField(f, 'front.t') - m }); if (hasSize(d, 'rise')) more.push({ key: 'front.rise', at: [x + 1, S.side === 'inside' ? S.a : W], along: false, inner: S.side === 'inside', value: (f, m) => getField(f, 'front.rise') + tall * m });
    if (S.kind === 'ring') more.push({ key: 'front.h', at: [x - S.depth - S.h, S.a - 0.5 * Math.max(S.g, 0.03 * d.caseOd / 2)], along: true, inner: true, value: (f, m) => getField(f, 'front.h') - m }); if (S.kind === 'thread') more.push({ key: 'front.le', at: [x - S.seal - S.le, W], along: true, value: (f, m) => getField(f, 'front.le') - m });
  }
  if (sizedPort(d)) { const w = q ? null : caseWall(d), b = holeOf(d) / 2, H = w && headEndOf(d); more.push({ key: 'plug.hole', at: [q ? q.head * k : (w!.bx - H!.plug.long) * k, -b], along: false, value: (f, m) => holeOf(f) - 2 * m }); }
  return [
    { key: 'caseOd', at: [-0.3 * L, d.caseOd / 2], along: false, value: twice('caseOd') },
    { key: 'grainLength', at: [L, d.caseOd / 2], along: true, value: twice('grainLength') },
    ...(q ? [] : [{ key: 'dome', at: [dome.x - dome.depth * sine, (d.caseOd / 2) * sine], along: true, value: (f, m) => (f.dome ?? 0.5) - m / sine / (100 * sizeOf(f)) } as Grip]),
    { key: 'throatD', at: [throatX, off + rt], along: false, inner: true, value: (f, m) => f.throatD + (2 * m) / w },
    { key: 'exitD', at: [exitX, off + re + 4 * k], along: false, value: (f, m) => f.exitD + (2 * m) / w },
    // the cone runs from a fixed place to the exit: a longer one is a narrower one. This handle is on the lower rim, clear of the one above
    { key: 'coneDeg', at: [exitX, off - re - 4 * k], along: true, value: (f, m) => { const n = nozzlePath(f), [x1, r1] = n.path[n.path.length - 2]; return (Math.atan((w * (f.exitD / 2 - r1)) / Math.max(1, n.exitX - x1 + m)) * 180) / Math.PI; } },
    ...more,
  ];
}
/** The edge of the port above the axis, mm: there the pencil is. 0 for a charge without a port that a pencil could change. */
export const penAt = (d: MotorDesign) => (d.port.kind === 'end' || isFree(d.port) ? 0 : frontRadii(d.port, 0, [0])[0]);
const NAME: Record<string, string> = { caseOd: 'Case diameter', grainLength: 'Charge length', dome: 'Dome depth ÷ radius', throatD: 'Throat', exitD: 'Exit', coneDeg: 'Cone half-angle', 'rear.share': 'Share of the second port', 'grooves.d': 'Groove', contour: 'Length ÷ 15° cone', 'profile.len': 'Length ÷ 15° cone', tubeL: 'Blast tube ÷ case',
  'front.t': 'Thickness of the front', 'front.rise': 'End ring', 'front.h': 'Spring ring', 'front.le': 'Thread', 'plug.hole': 'Igniter hole', boreD: 'Bore around the rod', rodD: 'Rod', stickD: 'Stick', stickBore: 'Bore of a stick' };
const fieldOf = (d: MotorDesign, key: string) => fieldsOf(d, true).find((q) => q.key === key);

export function makeShape(box: HTMLElement, on: {
  design(): MotorDesign; can(key: string): boolean; inside(): boolean; hold(v: boolean): void;
  move(key: string, value: (from: MotorDesign) => number, first: boolean): void; drop(): void;
  screen(x: number, r: number): [number, number]; // px in the box, from mm on the motor
  draw(): void; canDraw(): boolean; bend(): void; canBend(): boolean; // the two boards: of the port, and of the nozzle
  seen(x: number, along: boolean): boolean; // false when the eye looks almost along the way of a handle, so that a drag would mean nothing, or when the other end of the motor hides it
}) {
  let busy: string | null = null; const els = new Map<string, HTMLButtonElement>();
  // this one moves nothing: it opens the board on which the port is drawn
  const pen = h('button', { type: 'button', className: 'grip pen', onclick: () => on.draw() }, h('i', {}, icon('draw')), h('span', {}, 'Draw the port')); pen.setAttribute('aria-label', 'Draw the port'); box.append(pen);
  const nib = h('button', { type: 'button', className: 'grip pen', onclick: () => on.bend() }, h('i', {}, icon('draw')), h('span', {}, 'Draw the nozzle')); nib.setAttribute('aria-label', 'Draw the nozzle'); box.append(nib);
  const text = (key: string) => { const f = fieldOf(on.design(), key), v = getField(on.design(), key); return `${NAME[key]} ${+v.toFixed(2)}${f?.unit === '°' ? '°' : f?.unit ? ` ${f.unit}` : ''}`; };
  const stepAt = (d: MotorDesign, key: string) => { const f = fieldOf(d, key); return f ? stepOf(f, d) : 1; };
  const make = (key: string) => {
    const b = h('button', { type: 'button', className: 'grip' }, h('i'), h('span')); b.dataset.key = key; els.set(key, b); box.append(b);
    let from: [number, number] = [0, 0], unit = new THREE.Vector2(), first = true;
    b.onpointerdown = (e) => {
      const g = gripsOf(on.design()).find((q) => q.key === key)!, [x, r] = g.at, a = on.screen(x, r), c = on.screen(x + (g.along ? 50 : 0), r + (g.along ? 0 : 50)); unit.set((c[0] - a[0]) / 50, (c[1] - a[1]) / 50); // px for one mm
      if (unit.length() < 0.05) return; busy = key; first = true; from = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); b.classList.add('on'); on.hold(true); e.preventDefault(); b.focus({ preventScroll: true });
    };
    b.onpointermove = (e) => { if (busy !== key) return; const moved = ((e.clientX - from[0]) * unit.x + (e.clientY - from[1]) * unit.y) / unit.lengthSq(), g = gripsOf(on.design()).find((q) => q.key === key)!; if (first && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 2) return; on.move(key, (d) => g.value(d, moved), first); first = false; };
    b.onpointerup = b.onpointercancel = () => { if (busy !== key) return; busy = null; b.classList.remove('on'); on.hold(false); if (!first) on.drop(); };
    b.onkeydown = (e) => { const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); on.move(key, (d) => getField(d, key) + s * stepAt(d, key) * (e.shiftKey ? 10 : 1), true); on.drop(); };
    return b;
  };
  return {
    get busy() { return busy; },
    /** Put the handles where the motor is now. One that is inside needs the motor to be open. A handle is made when a design first has its size. */
    place(W: number, H: number) {
      const e = on.design(), edge = penAt(e), show = edge > 0 && on.canDraw() && on.inside() && on.seen(0.1 * e.grainLength, false), [px, py] = on.screen(0.1 * e.grainLength, edge); pen.style.display = show && px > 0 && py > 0 && px < W && py < H ? '' : 'none'; pen.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; pen.classList.toggle('left', px > W * 0.5);
      { const { throatX, exitX } = nozzlePath(e), k = sizeOf(e), n = nozzlesOf(e), off = n > 1 ? oneOf(e).pitch * k : 0, x = (throatX + 2 * exitX) / 3, [nx, ny] = on.screen(x, off + ((e.throatD + 2 * e.exitD) / 6 / Math.sqrt(n)) * (on.inside() ? 0.75 : 1.1)); nib.style.display = on.canBend() && on.seen(x, false) && nx > 0 && ny > 0 && nx < W && ny < H ? '' : 'none'; nib.style.transform = `translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`; nib.classList.toggle('left', nx > W * 0.5); }
      const d = on.design(), all = gripsOf(d); for (const [k, b] of els) if (!all.some((g) => g.key === k)) b.style.display = 'none'; for (const g of all) {
        const b = els.get(g.key) ?? make(g.key), show = on.can(g.key) && (!g.inner || on.inside()) && on.seen(g.at[0], g.along), [x, y] = on.screen(...g.at); b.style.display = show && x > 0 && y > 0 && x < W && y < H ? '' : 'none'; b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.classList.toggle('left', x > W * 0.5);
        const t = text(g.key); if (b.lastChild!.textContent !== t) { b.lastChild!.textContent = t; b.setAttribute('aria-label', `${t}. Drag, or use the arrow keys.`); } const a = on.screen(g.at[0] + (g.along ? 40 : 0), g.at[1] + (g.along ? 0 : 40)), turn = `rotate(${Math.atan2(a[1] - y, a[0] - x).toFixed(3)}rad)`; (b.firstChild as HTMLElement).style.transform = turn;
      }
    },
  };
}
