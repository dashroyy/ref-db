// Works out the stress and the permanent strain through a firing beside the page, so that the picture of the firing stays smooth.
import { alongFiring, solidModel } from '../lib/game/plastic.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
export interface SolidJob { n: number; d: MotorDesign; built?: { wall: number; strength: number }; f: Firing }
const out = self as unknown as { postMessage(m: unknown, t?: Transferable[]): void }; let now = 0;
self.onmessage = async (e: MessageEvent<SolidJob>) => {
  const { n, d, built, f } = e.data; now = n; if (!f) return; // a job without a firing only stops the last one
  try {
    const m = solidModel(d, built); if (!m) return out.postMessage({ n, none: true }); const work = alongFiring(m, f); let since = performance.now();
    for (;;) { const r = work.next(); if (r.done) return out.postMessage({ n, end: true }); if (r.value.state) out.postMessage({ n, state: r.value.state, share: r.value.done / r.value.of }); else if (performance.now() - since > 40) out.postMessage({ n, share: r.value.done / r.value.of }); if (performance.now() - since > 40) { await new Promise((go) => setTimeout(go)); since = performance.now(); if (now !== n) return; } }
  } catch (err) { out.postMessage({ n, none: true, why: String(err) }); }
};
