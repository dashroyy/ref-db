// The sizes on the picture, as on a drawing: lines with arrow heads, and their numbers. They lie over the 3D picture, not in it, so
// that they are as sharp as the text at every picture quality, and an arrow head stays as large as it is however near the motor comes.
import type { SizeLine, V3 } from '../lib/game/view.ts';
import { h } from './dom.ts';
import { px } from './size.ts';

const NS = 'http://www.w3.org/2000/svg';
export function makeDims(box: HTMLElement) {
  const svg = document.createElementNS(NS, 'svg'), els = new Map<string, { lines: SVGPathElement; heads: SVGPathElement; text: HTMLElement; w: number; t: number }>(); svg.setAttribute('aria-hidden', 'true'); box.prepend(svg);
  const make = (key: string) => { const [lines, heads] = ['', 'heads'].map((c) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); svg.append(p); return p; }), text = h('span', { className: 'n' }); svg.after(text); const e = { lines, heads, text, w: 0, t: 0 }; els.set(key, e); return e; };
  return {
    /** The size of the interface has changed: measure the numbers again. */ fresh() { for (const e of els.values()) e.w = 0; },
    /** `at` gives the place of a point of the motor in the picture, px, or null behind the camera. A line is left out if it is too short to read, or mostly outside the picture. */
    place(list: SizeLine[], say: (key: 'length' | 'dia' | 'case') => string, at: (p: V3) => [number, number] | null, W: number, H: number) {
      const seen = new Set<string>();
      for (const { key, a, b, ext, text } of list) {
        const A = at(a), B = at(b), E = ext.map(([p, q]) => [at(p), at(q)]); if (!A || !B || E.some(([p, q]) => !p || !q)) continue; const len = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / len, dy = (B[1] - A[1]) / len; if (len < px(40)) continue;
        let t0 = 0, t1 = 1; for (const [p, d, m] of [[A[0], B[0] - A[0], W], [A[1], B[1] - A[1], H]] as const) { if (Math.abs(d) < 1e-6) { if (p < 0 || p > m) t1 = -1; continue; } t0 = Math.max(t0, Math.min(-p / d, (m - p) / d)); t1 = Math.min(t1, Math.max(-p / d, (m - p) / d)); } if (t1 - t0 < 0.6) continue; // the part inside the picture
        const e = els.get(key) ?? make(key), s = text ?? say(key as 'length'); seen.add(key); if (e.text.textContent !== s) { e.text.textContent = s; e.w = 0; } if (!e.w) { e.text.hidden = false; e.lines.style.display = e.heads.style.display = ''; /* or the number would come back without its line */ e.w = e.text.offsetWidth; e.t = e.text.offsetHeight; }
        // the number of the length stands in a gap of its line, and that of a diameter beyond the upper end of its line
        const w = e.w / 2, t = e.t / 2, inside = key === 'length' || key === 'rear' || key === 'tube', up = B[1] < A[1] - 1 || (Math.abs(B[1] - A[1]) <= 1 && B[0] > A[0]) ? 1 : -1, top = up > 0 ? B : A, m = (t0 + t1) / 2, away = Math.abs(dx) * w + Math.abs(dy) * t + px(4), hold = (v: number, half: number, max: number) => Math.min(max - half - px(6), Math.max(half + px(6), v));
        let x = hold(inside ? A[0] + m * len * dx : top[0] + up * dx * away, w, W), y = hold(inside ? A[1] + m * len * dy : top[1] + up * dy * away, t, H);
        const short = inside && len < e.w + px(34), [p0, p1] = E[0] as [number, number][], el = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1; if (short) { x = hold(x + ((p1[0] - p0[0]) / el) * (Math.abs(dy) * w + t + px(6)), w, W); y = hold(y + ((p1[1] - p0[1]) / el) * (Math.abs(dy) * w + t + px(6)), t, H); } // no room in the line: beyond it
        if (!inside && Math.hypot(x - top[0], y - top[1]) < away - px(3)) { const side = x < W / 2 ? 1 : -1; x = hold(top[0] + side * (w + px(8)), w, W); y = hold(top[1] + t + px(4), t, H); } // no room beyond the end: beside the line
        e.text.style.transform = `translate(${(x - w).toFixed(1)}px, ${(y - t).toFixed(1)}px)`;
        const n = (v: number) => v.toFixed(1), seg = (p: number[], q: number[]) => `M${n(p[0])} ${n(p[1])}L${n(q[0])} ${n(q[1])}`, half = Math.min(w / Math.max(1e-6, Math.abs(dx)), t / Math.max(1e-6, Math.abs(dy))) + px(5), c = (x - A[0]) * dx + (y - A[1]) * dy, on = (v: number) => [A[0] + v * dx, A[1] + v * dy];
        e.lines.setAttribute('d', `${E.map(([p, q]) => seg(p!, q!)).join('')}${inside && !short ? `${c - half > 0 ? seg(A, on(c - half)) : ''}${c + half < len ? seg(on(c + half), B) : ''}` : seg(A, B)}`);
        const L = px(10), k = px(1.6), head = ([X, Y]: number[], s_: number) => `M${n(X)} ${n(Y)}L${n(X + s_ * L * dx - k * dy)} ${n(Y + s_ * L * dy + k * dx)}L${n(X + s_ * L * dx + k * dy)} ${n(Y + s_ * L * dy - k * dx)}Z`; e.heads.setAttribute('d', head(A, 1) + head(B, -1));
      }
      for (const [k, e] of els) { const on = seen.has(k); if (e.text.hidden === on) { e.text.hidden = !on; e.lines.style.display = e.heads.style.display = on ? '' : 'none'; } }
    },
  };
}
