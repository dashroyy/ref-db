// Makes orders beside the page: one takes from a quarter of a second to more than one, because each needs a motor of its own.
import { drawOrder } from '../lib/game/desk.ts';
import { startFor, type Level } from '../lib/game/orders.ts';
import type { Order } from '../lib/game/contract.ts';
const out = self as unknown as { postMessage(m: unknown): void };
// The first draft of each order follows when no other order is asked for, so that it is there when the player takes the contract
const left: Order[] = []; let soon: ReturnType<typeof setTimeout>;
const rest = () => { const o = left.shift(); if (!o) return; out.postMessage({ code: o.code, d: startFor(o) }); soon = setTimeout(rest, 0); };
self.onmessage = (e: MessageEvent<{ level: Level; seed: number }>) => { clearTimeout(soon); const made = drawOrder(e.data.level, e.data.seed); out.postMessage(made); left.push(made.o); soon = setTimeout(rest, 0); };
