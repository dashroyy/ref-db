// Looks beside the page for changes that meet a line of the order (advice.ts). A new question ends the one before it.
import { look, type Found } from '../lib/game/advice.ts';
import type { Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
const out = self as unknown as { postMessage(m: { n: number; f: Found }): void }; let now = 0;
self.onmessage = (e: MessageEvent<{ n: number; d: MotorDesign; o: Order; key: string } | { n: number }>) => { const q = e.data, n = (now = q.n); if ('d' in q) void look(q.d, q.o, q.key, { slice: 40, rest: 0, tell: (f) => out.postMessage({ n, f }), wanted: () => now === n }); };
