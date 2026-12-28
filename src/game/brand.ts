// The logos of the customers on the page: small beside a name, whole at the head of a letter, and painted on a canvas for a crate or a sheet. What is drawn stands in src/lib/game/brands.ts.
//
//   badge(key, size)                      the sign of a customer, `size` px at 100%. It has the colours of the paper on a `.sheet`, and those of the panels everywhere else
//   letterhead(key, size)                 the whole logo, as high as `size` px beside the others. For a reader of the page it is the name
//   paintBrand(g, key, what, box, tones)  as large as it can be in the middle of a box on a canvas

import { BRANDS, brandOf, type Look, type Tones } from '../lib/game/brands.ts';
import { CUSTOMERS, type CustomerKey } from '../lib/game/orders.ts';
import { svg } from './dom.ts';
import { drawnAs, paintAll } from './logo.ts';

const known = (key: string): CustomerKey => (Object.hasOwn(BRANDS, key) ? (key as CustomerKey) : 'halden');
/** The two colours are variables, and the ground says which of the four they are (index.astro). */
function drawing(key: string, what: Look, high: number, a: Record<string, string>) {
  const k = known(key), { w, h, all } = brandOf(k, what, ['var(--b1)', 'var(--b2)']), { paper: p, panel: q } = BRANDS[k];
  return svg('svg', { viewBox: `0 0 ${w} ${h}`, style: `width: ${+((high * w) / h / 10).toFixed(3)}rem; height: ${high / 10}rem; --p1: ${p[0]}; --p2: ${p[1]}; --q1: ${q[0]}; --q2: ${q[1]}`, ...a }, drawnAs(all));
}
export const badge = (key: string, size = 36) => drawing(key, 'sign', size, { class: 'badge', 'aria-hidden': 'true' });
export const letterhead = (key: string, size = 34) => { const k = known(key); return drawing(k, 'whole', size * (BRANDS[k].whole.tall ?? 1), { class: 'badge whole', role: 'img', 'aria-label': CUSTOMERS[k].name }); };

export function paintBrand(g: CanvasRenderingContext2D, key: string, what: Look, [x, y, W, H]: [x: number, y: number, w: number, h: number], tones: Tones) {
  const { w, h, all } = brandOf(known(key), what, tones), k = Math.min(W / w, H / h); g.save(); g.translate(x + (W - k * w) / 2, y + (H - k * h) / 2); g.scale(k, k); paintAll(g, all); g.restore();
}
