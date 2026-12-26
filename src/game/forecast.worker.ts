// Works out beside the page what the lines of an order would read with a change (lib/game/forecast.ts): the check itself, with its own full burn-back, and with it the plan of the batch (`t`), for the risk.
// The page asks one question at a time.
import { forecastOf, type Forecast } from '../lib/game/forecast.ts';
import type { Order } from '../lib/game/contract.ts';
import type { Terms } from '../lib/game/making.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
const out = self as unknown as { postMessage(m: { n: number; f: Forecast | null }): void };
self.onmessage = (e: MessageEvent<{ n: number; d: MotorDesign; o: Order; t?: Terms }>) => { const { n, d, o, t } = e.data; let f: Forecast | null = null; try { f = forecastOf(d, o, undefined, t); } catch { /* a motor that cannot be worked out has no forecast */ } out.postMessage({ n, f }); };
