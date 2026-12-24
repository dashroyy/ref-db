// Makes orders beside the page: one takes from a quarter of a second to more than one, because each needs a motor of its own.
import { drawOrder } from '../lib/game/desk.ts';
import type { Level } from '../lib/game/orders.ts';
const out = self as unknown as { postMessage(m: unknown): void };
self.onmessage = (e: MessageEvent<{ level: Level; seed: number }>) => out.postMessage(drawOrder(e.data.level, e.data.seed));
