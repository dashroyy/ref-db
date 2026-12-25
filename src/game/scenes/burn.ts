// "A motor in ten seconds": the motor of the bench cut open, its charge burning from the inside out, and the thrust curve that this draws.
import { INK, during, ease, firingOf, type Scene } from '../scene.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';

export const burnScene = (d: MotorDesign): Scene => ({
  key: 'burn', seconds: 13, still: 6.2, alt: 'A rocket motor cut open. Its charge burns from the hole in the middle outwards, the gas leaves through the nozzle, and a curve of the thrust is drawn as it burns.',
  draw(p) {
    const { t } = p, f = firingOf(d), T = f.frames[f.frames.length - 1].t, u = ease(t, 2.2, 2.3) ? Math.min(1, Math.max(0, (t - 2.2) / 8.8)) : 0, lit = t > 2.2, Fm = Math.max(...f.frames.map((q) => q.F));
    p.sheet(); const m = p.motor(d, { x: 268, y: 122, k: 0.36, burn: lit ? u : null }); p.jet(m.exit - 2, 122, m.exitR * 0.92, m.b ? Math.min(1, m.b.F / Fm) : 0, 200);
    p.note('Charge', m.X(-0.25 * d.grainLength), m.Y(0.4 * d.caseOd), 120, 34, { show: during(t, 0.3, 6) }); p.note('Nozzle', m.exit - 34, 122 - 20, 470, 50, { show: during(t, 0.7, 2.6) }); p.note('It burns from the hole outwards', m.X(0), m.Y(-(0.2 * d.caseOd)), 150, 206, { show: during(t, 3, 7), tone: INK.hot });
    p.plot({ x: 60, y: 248, w: 520, h: 84 }, f.frames.map((q) => [q.t, q.F / 1000]), { x: T, y: (1.12 * Fm) / 1000, to: lit ? u : 0, name: 'Thrust', tone: INK.c2 });
    p.at(during(t, 7.2, 12.8), () => p.text('More burning surface, more thrust', 580, 240, { size: 14, tone: INK.muted, align: 'right' }));
  },
});
