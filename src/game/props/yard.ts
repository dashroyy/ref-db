// The range with the things that stand round its stand (round.ts). The page takes its range from here: that one line is all that ties them to it. They are told of the motor, the hour, the wind and
// the clock of the firing by standing in front of the range's own doors.
import { rangeSteps as bare } from '../range.ts';
import { phone } from '../size.ts';
import { overall } from '../../lib/game/outline.ts';
import { siteFor } from '../../lib/game/site.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import type { Spot } from '../../lib/game/props.ts';
import { levelOf, makeProps } from './round.ts';

/** The range, with these things on it. */
export function* rangeSteps(...a: Parameters<typeof bare>) {
  const y = yield* bare(...a); yield; const props = makeProps(y.scene), { setDesign, setWorld, quality, step, reset } = y;
  const of = (d: MotorDesign): Spot => ({ site: siteFor(d.caseOd, overall(d).length / 1000 + 0.034), exit: y.exit.x, R: d.caseOd / 2000 });
  y.setDesign = (d) => { setDesign(d); if (props.place(of(d))) y.touch(); };
  y.setWorld = (w) => { setWorld(w); props.world(w.hour, w.wind, !!w.rain); };
  y.quality = (q) => { quality(q); props.quality(levelOf(q), phone()); };
  y.reset = () => { reset(); props.again(); };
  y.step = (dt, t, f, Fref, calm, heat = null, real = dt) => { const hit = step(dt, t, f, Fref, calm, heat, real); props.step(Math.min(dt, real), calm, { t, fired: !!f, end: f ? (f.burst ? f.burst.t : f.burnTime) : 0, lost: !!f?.burst }, f, y.exit); return hit; };
  props.place(of(a[0])); return Object.assign(y, { /** The things round the stand (props/round.ts). */ props });
}
