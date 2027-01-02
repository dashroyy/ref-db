// Why a motor was lost, for the card beside the solid model. A case can burst while the tube in the picture is still far from yielding: what broke it is then an allowance on paper, a flaw, the heat, or a part that the model does not have. Pure.
import { makeOf, realShare } from '../lib/game/make.ts';
import { strengths, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import type { Lost } from '../lib/game/hotwall.ts';
import type { Built } from './soliddesk.ts';

/** `built`: a motor from the shop, null for one that counts as it is drawn. `flaw`: the depth of the flaw in the wall, mm. `hot`: how the case was lost to heat, if it was. */
export interface Loss { d: MotorDesign; f: Firing; built?: Built; flaw?: number; hot?: Lost | null }
const MOST = 0.01; // a difference below 1% explains nothing

/** One or two sentences, or '' where the picture itself shows why. `spent`: the whole tube was at its yield strength in the picture, which wound fibres never are. */
export function whyLost({ d, f, built, flaw = 0, hot }: Loss, spent: boolean): string {
  if (hot?.how === 'through') return `The heat broke this case at ${hot.t.toFixed(1)} s: ${hot.where === 'ends' ? 'at its ends' : 'behind the charge'} it was at ${hot.temp.toFixed(0)} °C, too weak for the pressure there. The colours run on as if it had held.`;
  if (!f.burst) return ''; if (f.weakest === 'front') return 'The front end gave way, not the tube. It is worked out by hand formulas, and this model has a dome in its place, so the picture cannot show it.'; if (f.weakest === 'closure') { const thread = d.joint === 'thread'; return `The ${thread ? 'thread' : d.joint === 'pins' ? 'pins' : 'bolts'} of the aft closure gave way, not the case. ${thread ? 'It is no body' : 'They are not bodies'} in this model, so the picture cannot show it.`; }
  if (spent) return ''; const { route } = makeOf(d), wound = route === 'wound', least = (s: { case: number; dome: number }) => Math.min(s.case, s.dome), own = realShare(d.caseMat ?? 'd6ac', route), gap = d.jointEff / own, sound = least(strengths(d, built)), allowed = !built && gap < 1 - MOST, part = route === 'weld' || route === 'waam' ? 'the seam' : wound ? 'the fibres' : 'the wall', counts = `counts ${part} for ${(100 * gap).toFixed(0)}%`;
  if (flaw > 0 && (sound > f.burst.p * (1 + MOST) || !allowed)) return `The flaw is not in this picture: it broke the case before ${wound ? 'sound fibres would have given way' : 'the tube yielded'}.${allowed ? ` This test also ${counts}${wound ? ' of their strength' : ''}.` : ''}`;
  if (allowed) { const more = least(strengths(d, { wall: 1, strength: 1 / gap })) / f.burst.p - 1; return `This test counts a case as lost at its design limit, which ${counts}${wound ? ' of their strength' : ''}. ${wound ? 'The fibres themselves' : 'The metal itself'} would hold about ${Math.round(100 * more)}% more.`; }
  return f.weakest === 'dome' ? 'A case counts as lost when the stress at the crown of its dome reaches the tensile strength. The tube would have held more.' : `A case counts as lost when the hoop stress in its tube reaches the tensile strength${wound ? ' of its fibres.' : '. This metal yields only close to that, and in a closed tube a little later still.'}`;
}
