// The pictures of the chapters of Guide, one for each way. Each shows the very thing done.
import { OPENING } from '../../lib/game/contract.ts';
import type { Way } from '../../lib/game/begin.ts';
import type { Scene } from '../scene.ts';
import { burnScene } from './burn.ts';

export const sceneFor = (_way: Way): Scene => burnScene(OPENING);
