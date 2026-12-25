// The pages that have problems to solve, in the order of the route, and where their problems are. A page loads only its own file.
import type { Problem } from './core.ts';

export interface ProblemPage { key: string; page: string; topic: string }
export const PROBLEM_PAGES: ProblemPage[] = [
  { key: 'fatigue', page: 'fundamentals/fatigue', topic: 'Fatigue' },
  { key: 'selection', page: 'materials/selection', topic: 'Choice of material' },
  { key: 'nozzle', page: 'motor/nozzle', topic: 'Nozzle flow' },
  { key: 'pv', page: 'motor/case-sizing', topic: 'Stress and pressure vessels' },
  { key: 'thermal', page: 'motor/transient-thermal', topic: 'Heat' },
  { key: 'bolts', page: 'joints/bolted-joints', topic: 'Bolted joints' },
  { key: 'lbb', page: 'verify/leak-before-break', topic: 'Fracture' },
  { key: 'reliability', page: 'verify/reliability', topic: 'Reliability' },
  { key: 'fits', page: 'drawing/fits-and-limits', topic: 'Fits' },
  { key: 'stack', page: 'drawing/tolerance-stack', topic: 'Tolerances' },
];
/** The file of each page. `data`: what the page hands over (the alloys of the material library). */
export const LOAD: Record<string, () => Promise<{ problems: (data?: any) => Problem[] }>> = {
  fatigue: () => import('./fatigue.ts'), selection: () => import('./selection.ts'), nozzle: () => import('./nozzle.ts'), pv: () => import('./pv.ts'), thermal: () => import('./thermal.ts'),
  bolts: () => import('./bolts.ts'), lbb: () => import('./lbb.ts'), reliability: () => import('./reliability.ts'), fits: () => import('./fits.ts'), stack: () => import('./stack.ts'),
};
/** The place of a problem on its page, for a link. */
export const anchor = (id: string) => `problem-${id}`;
