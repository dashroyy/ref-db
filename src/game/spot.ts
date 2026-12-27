// The spot meter of the infrared camera: the temperature that the picture holds under the pointer, motor, flame and ground alike. The picture is still °C before its colours are
// laid on, so one point of it is read back from the graphics card, without waiting for it, a few times a second and only while the pointer is over the picture.
import * as THREE from 'three';
import { h } from './dom.ts';
import { px } from './size.ts';

/** A reading as a camera prints it: no finer than it can be read. */
export const spotText = (T: number) => { const k = T >= 1000 ? 50 : T >= 200 ? 10 : 1, v = k * Math.round(T / k); return `${v === 0 ? '0' : v.toLocaleString('en-GB')} °C`.replace('-', '−'); };

export function makeSpot(stage: HTMLElement, renderer: THREE.WebGLRenderer) {
  const text = h('span', { className: 'n' }), el = h('div', { id: 'spot', hidden: true }, h('i'), text), got = new Uint16Array(4); el.setAttribute('aria-hidden', 'true'); stage.append(el); let busy = false, last = 0, on = false;
  return {
    /** `at`: the place under the pointer, px from the top left corner of the picture, or null; `of`: the picture in °C. */
    show(at: readonly [number, number] | null, of: THREE.WebGLRenderTarget | null, W: number, H: number) {
      on = !!at && !!of && at[0] >= 0 && at[1] >= 0 && at[0] < W && at[1] < H; if (!on) { el.hidden = true; return; }
      const [x, y] = at!; el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`; el.classList.toggle('left', x > W - px(90)); el.classList.toggle('up', y > H - px(50)); const now = performance.now(); if (busy || now - last < 120) return; busy = true; last = now;
      const X = Math.min(of!.width - 1, Math.floor((x / W) * of!.width)), Y = Math.min(of!.height - 1, Math.floor((1 - y / H) * of!.height));
      renderer.readRenderTargetPixelsAsync(of!, X, Y, 1, 1, got).then(() => { busy = false; const T = THREE.DataUtils.fromHalfFloat(got[0]); if (!on || !Number.isFinite(T)) return; const s = spotText(T); if (text.textContent !== s) text.textContent = s; el.hidden = false; }, () => { busy = false; });
    },
  };
}
