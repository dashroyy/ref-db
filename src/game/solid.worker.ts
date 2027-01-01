// Works out the stress and the permanent strain beside the page, so that the picture stays smooth.
import { handed, makeDesk, type Job } from './soliddesk.ts';
const out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void }, desk = makeDesk((a) => out.postMessage(a, handed(a)), 40);
self.onmessage = (e: MessageEvent<Job>) => void desk(e.data);
