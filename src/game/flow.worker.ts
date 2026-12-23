// Runs the flow solver beside the page, so that the picture stays smooth.
import { makeRunner, type FlowJob } from '../lib/game/exhaust.ts';
const out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void };
const run = makeRunner((level) => out.postMessage({ level }, [level.jet.buffer, level.noz.buffer, level.x.buffer, level.r.buffer] as Transferable[]), (share, left) => out.postMessage({ share, left }), 60, 0);
self.onmessage = (e: MessageEvent<FlowJob[]>) => run(e.data);
