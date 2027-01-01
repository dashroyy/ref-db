// Every slider of the page under a finger (lib/game/finger.ts). The browser sets a slider where the finger comes down, also when that is the start of a swipe over the page. So what it says is held back until the finger
// has gone sideways, and its value is put back until then. A mouse, a pen and the keyboard are as they were.
import { wantOf } from '../lib/game/finger.ts';

export function startSlides() {
  let held: { e: HTMLInputElement; v: string; x: number; y: number; id: number; want: ReturnType<typeof wantOf>; up: number } | null = null;
  const sliderOf = (t: EventTarget | null) => { const e = t as HTMLInputElement | null; return e?.matches?.("input[type='range']") ? e : null; };
  /** A finger that is gone: the browser sends what a mouse would have done a moment later, and that is no wish either. */
  const over = (stamp: number) => !held || (held.up > 0 && stamp - held.up > 700);
  addEventListener('pointerdown', (ev) => { const e = sliderOf(ev.target); held = e && ev.pointerType === 'touch' && !e.disabled ? { e, v: e.value, x: ev.clientX, y: ev.clientY, id: ev.pointerId, want: null, up: 0 } : null; }, { capture: true, passive: true });
  addEventListener('pointermove', (ev) => { if (held && ev.pointerId === held.id && !held.up && !held.want) held.want = wantOf(ev.clientX - held.x, ev.clientY - held.y); }, { capture: true, passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (ev) => { if (!held || (ev as PointerEvent).pointerId !== held.id) return; held.up = ev.timeStamp; if (held.want !== 'slide' && held.e.value !== held.v) held.e.value = held.v; }, { capture: true, passive: true });
  for (const k of ['input', 'change']) addEventListener(k, (ev) => { if (!ev.isTrusted || over(ev.timeStamp) || ev.target !== held!.e || held!.want === 'slide') return; held!.e.value = held!.v; ev.stopImmediatePropagation(); }, true);
}
