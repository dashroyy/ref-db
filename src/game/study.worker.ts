// Fires, checks and plans the motors of a design study beside the page (src/lib/game/study.ts). The page hands out a few at a time, so it can stop at any moment.
import { answer, type Job } from '../lib/game/study.ts';
const out = self as unknown as { postMessage(m: unknown): void };
self.onmessage = (e: MessageEvent<Job>) => out.postMessage(answer(e.data));
