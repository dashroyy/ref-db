// Works out beside the page what the lines of an order would read with a change (lib/game/forecast.ts): the check itself, with its own full burn-back. The page asks one question at a time.
import { forecastOf, type Fore } from '../lib/game/forecast.ts';
import type { Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
const out = self as unknown as { postMessage(m: { n: number; checks: Fore[] | null }): void };
self.onmessage = (e: MessageEvent<{ n: number; d: MotorDesign; o: Order }>) => { const { n, d, o } = e.data; let checks: Fore[] | null = null; try { checks = forecastOf(d, o); } catch { /* a motor that cannot be worked out has no forecast */ } out.postMessage({ n, checks }); };
