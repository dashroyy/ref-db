// The names of the parts beside an exploded motor, each with a line to its part, in a row above and a row below it.
import { freeParts, spread, type Rect } from '../lib/game/view.ts';
import { h } from './panel.ts';

export interface Named { key: string; name: string; over: [number, number]; under: [number, number] } // px: where the line of the name meets the part, from above and from below

export function makeNames(box: HTMLElement, pick: (key: string) => void) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), els = new Map<string, { b: HTMLButtonElement; line: SVGPolylineElement; w: number; on: boolean }>(); let tall = 28; svg.setAttribute('aria-hidden', 'true'); box.append(svg);
  const make = (key: string) => { const b = h('button', { type: 'button', onclick: () => pick(key) }), line = document.createElementNS(NS, 'polyline'); box.append(b); svg.append(line); const e = { b, line, w: 0, on: false }; els.set(key, e); return e; };
  return {
    /** The size of the interface has changed: measure the names again. */ fresh() { for (const e of els.values()) e.w = 0; tall = 0; },
    /** `list` runs along the motor. The rows keep clear of the cards that lie over the picture. */
    place(list: Named[], W: number, H: number, cards: readonly Rect[], chosen: string | null) {
      for (const [k, e] of els) { const on = list.some((q) => q.key === k); if (e.on !== on) { e.on = on; e.b.hidden = !on; e.line.style.display = on ? '' : 'none'; } }
      if (!list.length) return;
      // every second name goes below the motor, so that the two rows share them
      const rows: [Named[], Named[]] = [[], []]; list.forEach((q, i) => rows[i % 2].push(q));
      rows.forEach((row, under) => {
        if (!row.length) return; for (const q of row) { const e = els.get(q.key) ?? make(q.key); if (!e.on) { e.on = true; e.b.hidden = false; e.line.style.display = ''; } if (e.b.textContent !== q.name) { e.b.textContent = q.name; e.w = e.b.offsetWidth; tall = e.b.offsetHeight; } if (!e.w) e.w = e.b.offsetWidth; tall ||= e.b.offsetHeight; const p = String(q.key === chosen); if (e.b.getAttribute('aria-pressed') !== p) { e.b.setAttribute('aria-pressed', p); e.line.setAttribute('class', q.key === chosen ? 'on' : ''); } }
        const ends = row.map((q) => (under ? q.under : q.over)), edge = under ? Math.max(...ends.map((p) => p[1])) + 26 : Math.min(...ends.map((p) => p[1])) - 26 - tall, free = freeParts(W, H, cards).reduce((a, b) => (Math.min(W - a.l - a.r, 900) * (H - a.t - a.b) >= Math.min(W - b.l - b.r, 900) * (H - b.t - b.b) ? a : b));
        const y = Math.min(H - tall - 8 - (under ? free.b : 0), Math.max(8 + free.t, edge)), xs = spread(row.map((q, i) => ({ at: ends[i][0], w: els.get(q.key)!.w })), 8, W - 8);
        row.forEach((q, i) => { const e = els.get(q.key)!, x = xs[i], m = Math.min(x + e.w - 10, Math.max(x + 10, ends[i][0])), from = under ? y : y + tall; e.b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.line.setAttribute('points', `${m.toFixed(1)},${from.toFixed(1)} ${ends[i][0].toFixed(1)},${ends[i][1].toFixed(1)}`); });
      });
    },
  };
}
