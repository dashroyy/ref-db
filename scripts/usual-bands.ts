// Prints the lines of BANDS in src/lib/game/usualbands.ts anew. To run when the design helper, the materials or the prices have changed:
//   node --no-warnings scripts/usual-bands.ts [case diameter, mm]    (about five minutes for all of them; one diameter at a time can run side by side)
import { search, type Answer } from '../src/lib/game/helper.ts';
import { liningOd } from '../src/lib/game/motor.ts';
import { action } from '../src/lib/game/results.ts';
import { factsOf } from '../src/lib/game/swap.ts';

const ODS = process.argv[2] ? [Number(process.argv[2])] : [40, 80, 160, 320, 640, 1000], STEPS = [2, 5, 12, 40], FEWEST = 4;
/** The value that the share p of a list lies under, between two of them in proportion. */
const at = (list: number[], p: number) => { const v = [...list].sort((a, b) => a - b), x = p * (v.length - 1), i = Math.floor(x); return v[i] + (v[Math.min(i + 1, v.length - 1)] - v[i]) * (x - i); };
for (const od of ODS) for (const step of STEPS) {
  const found = new Map<string, { share: number; isp: number; load: number; level: number }>();
  for (const slender of [3, 7]) {
    // the impulse of a charge `slender` diameters long that fills 75% of the case, at 225 s
    const impulse = (0.75 * Math.PI * 0.25 * (0.93 * od) ** 2 * slender * od * 1770e-9 * 225 * 9.81) / 1000;
    let last: Answer[] = [];
    for (const s of search({ od, impulse, time: (step * od) / 200, longest: null, cold: -40, hot: 60, factor: 1.5, want: 'cheap' }, 5)) last = s.answers;
    for (const a of last) {
      if (a.draft.misses.length) continue;
      const d = a.draft.d, f = factsOf(d), share = (100 * f.prop) / f.mass, isp = (f.impulse * 1e3) / f.prop / 9.80665;
      found.set(`${share} ${isp}`, { share, isp, load: (100 * f.bb.propVolume) / ((Math.PI / 4) * liningOd(d) ** 2 * d.grainLength), level: f.peak / action(f.f).p });
    }
  }
  const all = [...found.values()], band = (k: 'share' | 'isp' | 'load' | 'level', places: number) => `${k}: [${[0.1, 0.9].map((p) => Number(at(all.map((x) => x[k]), p).toFixed(places))).join(', ')}]`;
  if (all.length < FEWEST) console.error(`${od} mm, step ${step}: only ${all.length} motors, left out`);
  else if ((['share', 'isp', 'load', 'level'] as const).some((k) => at(all.map((x) => x[k]), 0.9) - at(all.map((x) => x[k]), 0.1) < 0.01)) console.error(`${od} mm, step ${step}: ${all.length} motors, but all alike, left out`); // four times the same end burner is no range
  else console.log(`  { od: ${od}, step: ${step}, ${band('share', 1)}, ${band('isp', 0)}, ${band('load', 0)}, ${band('level', 2)} },`);
}
