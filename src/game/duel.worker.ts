// Judges the motors of a duel beside the page: a drawn charge can take seconds. A new question ends the one before it, because the page then starts another worker.
import type { MotorDesign } from '../lib/game/motor.ts';
import type { Order } from '../lib/game/contract.ts';
import { fits, judging, type Fit, type Judged } from '../lib/game/duel.ts';
/** `fit`: only whether the motor can stand for the contract. Otherwise it is worked out in full, and `share` tells how far that is. */
export interface Ask { o: Order; d: MotorDesign; fit: boolean }
export type Told = { fit: Fit } | { share: number } | { done: Judged };
const out = self as unknown as { postMessage(m: Told): void };
self.onmessage = (e: MessageEvent<Ask>) => { const { o, d, fit } = e.data; if (fit) return out.postMessage({ fit: fits(o, d) }); const g = judging(o, d); for (;;) { const s = g.next(); if (s.done) return out.postMessage({ done: s.value }); out.postMessage({ share: s.value }); } };
