// The small motor of a phone. There the sizes stand far under the picture, so somebody who changes one would not see what it does. While the picture is out of sight, a flat drawing of the motor stays at the top, with
// three numbers and how they have changed. Dashed: the motor before the change. A press on it goes back to the large picture.
//
//   makeMini(stage, rows, hooks)   set(d, settled, facts): the motor has changed. part(p): the part whose sizes are open. look(): is it wanted, and where
import type { MotorDesign } from '../lib/game/motor.ts';
import { overall, solidsOf, type PartKey, type Pt } from '../lib/game/outline.ts';
import { h } from './dom.ts';
import { pens } from './scene.ts';
import { phone } from './size.ts';

/** A number with its name, and the change as text, or ''. */
export interface Fact { name: string; value: string; by: string; /** In amber: it costs more than the customer pays. */ warn?: boolean }
const HIGH = 54; // of the drawing, in CSS pixels
/** How many pixels a millimetre gets. It stays while a size is moved, so that a longer motor looks longer, until the motor no longer fits or has become small. */
export const scaleOf = (d: MotorDesign, w: number, was: number) => { const o = overall(d), most = Math.min((w - 28) / o.length, (HIGH - 8) / o.dia); return was > 0 && was <= most && was > 0.72 * most ? was : most; };

export function makeMini(stage: HTMLElement, rows: HTMLElement, hooks: { wanted(): boolean; up(): void }) {
  const canvas = h('canvas', { 'aria-hidden': 'true' }), dl = h('span', { className: 'mini-f' }), box = h('button', { type: 'button', id: 'mini', hidden: true, title: 'Back to the large picture', onclick: () => hooks.up() }, canvas, dl);
  let d: MotorDesign | null = null, last: MotorDesign | null = null, before: MotorDesign | null = null, facts: Fact[] = [], lit: PartKey | null = null, k = 0, moving = false, due = 0; document.querySelector('main')!.append(box);
  const line = (g: CanvasRenderingContext2D, m: MotorDesign, w: number) => { const o = overall(m), X = (x: number) => w / 2 + (x - (o.head + o.exitX) / 2) * k; g.save(); g.setLineDash([3, 3]); g.strokeStyle = '#83bcec'; g.lineWidth = 1; for (const s of solidsOf(m)) if ((s.n ?? 1) === 1 && s.part !== 'insulation') for (const side of [1, -1]) { g.beginPath(); s.outline.forEach(([x, r]: Pt, i) => (i ? g.lineTo(X(x), HIGH / 2 - side * r * k) : g.moveTo(X(x), HIGH / 2 - side * r * k))); g.closePath(); g.stroke(); } g.restore(); };
  const draw = () => {
    due = 0; if (box.hidden || !d) return; const w = canvas.clientWidth || innerWidth, r = Math.min(3, devicePixelRatio || 1), g = canvas.getContext('2d')!; canvas.width = Math.round(w * r); canvas.height = Math.round(HIGH * r); g.setTransform(r, 0, 0, r, 0, 0); k = scaleOf(d, w, k);
    if (before) { g.globalAlpha = 0.75; line(g, before, w); g.globalAlpha = 1; } pens(g, 0, 1).motor(d, { x: w / 2, y: HIGH / 2, k, burn: null, lit: lit ? [lit] : undefined, hush: 0.6 });
    dl.replaceChildren(...facts.map((f) => h('span', {}, h('small', {}, f.name), h('b', { className: f.warn ? 'warn' : '' }, f.value), h('i', {}, f.by))));
  };
  const soon = () => { if (!due && !box.hidden) due = requestAnimationFrame(draw); };
  /** Wanted: on a phone that stands upright, at the bench, with the sizes in sight and the picture out of it. */
  const look = () => {
    const on = phone() && !document.documentElement.classList.contains('low') && hooks.wanted() && (() => { const s = stage.getBoundingClientRect(), q = rows.getBoundingClientRect(); return s.bottom < 0.3 * s.height && q.top < 0.75 * innerHeight && q.bottom > 160; })();
    if (on) { const strip = document.getElementById('path'); box.style.top = `${strip && !strip.hidden ? Math.max(0, strip.getBoundingClientRect().bottom) : 0}px`; } if (box.hidden === !on) return; box.hidden = !on; if (on) draw();
  };
  addEventListener('scroll', look, { passive: true }); addEventListener('resize', () => { k = 0; look(); soon(); });
  return {
    look,
    set(m: MotorDesign, settled: boolean, f: Fact[]) { if (m !== d && JSON.stringify(m) !== JSON.stringify(d)) { if (!moving) before = last; moving = true; d = m; } if (settled) { last = d; moving = false; } facts = f; look(); soon(); },
    /** Another motor has come, and it is no change of the one before. */
    fresh() { before = last = null; k = 0; },
    part(p: PartKey | null) { if (p === lit) return; lit = p; soon(); },
  };
}
