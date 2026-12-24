// Makes the sounds beside the page, so that nothing waits for them.
import { work } from './work.ts';
const out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void };
self.onmessage = (e: MessageEvent<number>) => { for (const w of work(e.data)) if (w) out.postMessage(w, w.data.map((d) => d.buffer) as Transferable[]); };
