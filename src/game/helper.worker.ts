// The design helper's search beside the page. The page ends it by ending the worker.
import { search, type Ask } from '../lib/game/helper.ts';
const out = self as unknown as { postMessage(m: unknown): void };
self.onmessage = (e: MessageEvent<Ask>) => { for (const s of search(e.data)) out.postMessage(s); out.postMessage(null); };
