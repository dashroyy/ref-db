// The order on the desk and its first draft, kept for the next visit. An order is made again from its code, which takes from a third of a second to more than one, four times that on a phone, and nothing on the page answers before it is there.
// It is kept only for the build of the page that made it: `BUILD` is the name of the file that this code came in, and it changes with every change of the code. So what is read here is what this page would work out itself.
import type { Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { keepDraft, startFor } from '../lib/game/orders.ts';

const KEY = 'refdb-motor-order';
// @ts-ignore: `env` comes from Vite, whose types not every check loads. In development and in the tests there is no name to go by, and nothing is kept
const BUILD: string = import.meta.env?.PROD ? import.meta.url : '';
interface Kept { build: string; n: number; o: Order; d: MotorDesign }
/** The order of this code as an earlier visit made it, and the number of its draw. Null: it has to be made. */
export function keptOrder(code: string): { o: Order; n: number } | null {
  if (BUILD) try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null; if (s?.build === BUILD && s.o?.code === code && s.d) { keepDraft(s.o, s.d); return { o: s.o, n: s.n }; } } catch { /* it is made again */ }
  return null;
}
let soon = 0;
/** Keep this one, when the page has a moment. */
export function keepOrder(o: Order, n: number) {
  clearTimeout(soon); if (!BUILD || !o.level) return;
  soon = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ build: BUILD, n, o, d: startFor(o) } satisfies Kept)); } catch { /* private window, or no room */ } }, 1500);
}
