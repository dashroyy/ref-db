// Handles on the motor itself: drag one and the motor takes the new shape. Each handle moves one size of the design.
import * as THREE from 'three';
import { FIELDS, getField } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { domeOf, nozzlePath, sizeOf } from './geometry.ts';
import { h } from './panel.ts';

interface Grip { key: string; at: [number, number]; along: boolean; value(from: MotorDesign, moved: number): number } // at: x and radius, mm. moved: mm along the axis, or away from it
const sine = Math.SQRT1_2;
/** Where the handles sit, and what a movement of each of them means. */
export function gripsOf(d: MotorDesign): Grip[] {
  const L = d.grainLength / 2, k = sizeOf(d), { exitX, throatX } = nozzlePath(d), dome = domeOf(d), twice = (key: 'caseOd' | 'throatD' | 'exitD' | 'grainLength') => (f: MotorDesign, m: number) => f[key] + 2 * m;
  return [
    { key: 'caseOd', at: [-0.3 * L, d.caseOd / 2], along: false, value: twice('caseOd') },
    { key: 'grainLength', at: [L, d.caseOd / 2], along: true, value: twice('grainLength') },
    { key: 'dome', at: [dome.x - dome.depth * sine, (d.caseOd / 2) * sine], along: true, value: (f, m) => (f.dome ?? 0.5) - m / sine / (100 * sizeOf(f)) },
    { key: 'throatD', at: [throatX, d.throatD / 2], along: false, value: twice('throatD') },
    { key: 'exitD', at: [exitX, d.exitD / 2 + 4 * k], along: false, value: twice('exitD') },
    // the cone runs from a fixed place to the exit: a longer one is a narrower one. This handle is on the lower rim, clear of the one above
    { key: 'coneDeg', at: [exitX, -d.exitD / 2 - 4 * k], along: true, value: (f, m) => { const n = nozzlePath(f), [x1, r1] = n.path[n.path.length - 2]; return (Math.atan((f.exitD / 2 - r1) / Math.max(1, n.exitX - x1 + m)) * 180) / Math.PI; } },
  ];
}
const NAME: Record<string, string> = { caseOd: 'Case diameter', grainLength: 'Charge length', dome: 'Dome depth ÷ radius', throatD: 'Throat', exitD: 'Exit', coneDeg: 'Cone half-angle' };

export function makeShape(box: HTMLElement, on: {
  design(): MotorDesign; can(key: string): boolean; inside(): boolean; hold(v: boolean): void;
  move(key: string, value: (from: MotorDesign) => number, first: boolean): void; drop(): void;
  screen(x: number, r: number): [number, number]; // px in the box, from mm on the motor
  seen(x: number, along: boolean): boolean; // false when the eye looks almost along the way of a handle, so that a drag would mean nothing, or when the other end of the motor hides it
}) {
  let busy: string | null = null; const els = new Map<string, HTMLButtonElement>();
  const text = (key: string) => { const f = FIELDS.find((q) => q.key === key)!, v = getField(on.design(), key); return `${NAME[key]} ${v}${f.unit === '°' ? '°' : f.unit ? ` ${f.unit}` : ''}`; };
  for (const { key } of gripsOf(on.design())) {
    const b = h('button', { type: 'button', className: 'grip' }, h('i'), h('span')), f = FIELDS.find((q) => q.key === key)!; b.dataset.key = key; els.set(key, b); box.append(b);
    let from: [number, number] = [0, 0], unit = new THREE.Vector2(), first = true;
    b.onpointerdown = (e) => {
      const g = gripsOf(on.design()).find((q) => q.key === key)!, [x, r] = g.at, a = on.screen(x, r), c = on.screen(x + (g.along ? 50 : 0), r + (g.along ? 0 : 50)); unit.set((c[0] - a[0]) / 50, (c[1] - a[1]) / 50); // px for one mm
      if (unit.length() < 0.05) return; busy = key; first = true; from = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); b.classList.add('on'); on.hold(true); e.preventDefault(); b.focus({ preventScroll: true });
    };
    b.onpointermove = (e) => { if (busy !== key) return; const moved = ((e.clientX - from[0]) * unit.x + (e.clientY - from[1]) * unit.y) / unit.lengthSq(), g = gripsOf(on.design()).find((q) => q.key === key)!; if (first && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 2) return; on.move(key, (d) => g.value(d, moved), first); first = false; };
    b.onpointerup = b.onpointercancel = () => { if (busy !== key) return; busy = null; b.classList.remove('on'); on.hold(false); if (!first) on.drop(); };
    b.onkeydown = (e) => { const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!s) return; e.preventDefault(); e.stopPropagation(); on.move(key, (d) => getField(d, key) + s * f.step * (e.shiftKey ? 10 : 1), true); on.drop(); };
  }
  return {
    get busy() { return busy; },
    /** Put the handles where the motor is now. The one for the throat needs the motor to be open. */
    place(W: number, H: number) {
      const d = on.design(); for (const g of gripsOf(d)) {
        const b = els.get(g.key)!, show = on.can(g.key) && (g.key !== 'throatD' || on.inside()) && on.seen(g.at[0], g.along), [x, y] = on.screen(...g.at); b.style.display = show && x > 0 && y > 0 && x < W && y < H ? '' : 'none'; b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.classList.toggle('left', x > W * 0.5);
        const t = text(g.key); if (b.lastChild!.textContent !== t) { b.lastChild!.textContent = t; b.setAttribute('aria-label', `${t}. Drag, or use the arrow keys.`); } const a = on.screen(g.at[0] + (g.along ? 40 : 0), g.at[1] + (g.along ? 0 : 40)), turn = `rotate(${Math.atan2(a[1] - y, a[0] - x).toFixed(3)}rad)`; (b.firstChild as HTMLElement).style.transform = turn;
      }
    },
  };
}
