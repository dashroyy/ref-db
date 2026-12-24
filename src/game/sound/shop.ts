// Where the sounds are made: beside the page in a worker, or else on the page itself, a few milliseconds at a time.
import { COUNT, work, type Ware } from './work.ts';

/** Make everything for a sample rate. `got` is called for each sound. `slice`: ms at a time on the page. */
export function makeShop(sr: number, got: (w: Ware) => void, slice = 2.5) {
  let over = false; const here = () => { const g = work(sr), step = () => { if (over) return; const end = performance.now() + slice; do { const q = g.next(); if (q.done) return; if (q.value) { got(q.value); break; } } while (performance.now() < end); setTimeout(step, 8); }; step(); };
  try { const w = new Worker(new URL('./shop.worker.ts', import.meta.url), { type: 'module' }); let n = 0; w.onmessage = (e: MessageEvent<Ware>) => { if (!over) got(e.data); if (++n >= COUNT) w.terminate(); }; w.onerror = () => { w.terminate(); if (!n) here(); }; w.postMessage(sr); } catch { here(); }
  return () => { over = true; };
}
