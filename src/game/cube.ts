// The cube in the corner of the picture. It turns with the camera, so it tells how the motor lies, and each of its faces is a
// button that looks at the motor from that side.
import type { PerspectiveCamera } from 'three';
import { h } from './dom.ts';

const FACES: [name: string, say: string, from: [number, number, number], turn: string][] = [
  ['Front', 'From the front end', [-1, 0.0001, 0], 'rotateY(-90deg)'], ['Aft', 'From the nozzle end', [1, 0.0001, 0], 'rotateY(90deg)'], ['Top', 'From above', [0, 1, 0.02], 'rotateX(90deg)'], ['Left', 'From the left side', [0, 0.0001, 1], ''], ['Right', 'From the right side', [0, 0.0001, -1], 'rotateY(180deg)'],
];
export function makeCube(box: HTMLElement, go: (from: number[]) => void) {
  const body = h('div', {}, ...FACES.map(([name, say, from, turn]) => { const b = h('button', { type: 'button', title: say, 'aria-label': say, onclick: () => go(from) }, name); b.style.transform = `${turn} translateZ(var(--half))`; return b; })); box.append(body); let was = '';
  return {
    /** Turn it as the camera sees the motor. The y axis of a page runs down, that of the scene up. */
    turn(cam: PerspectiveCamera) {
      const e = cam.matrixWorldInverse.elements, m = [e[0], -e[1], e[2], 0, -e[4], e[5], -e[6], 0, e[8], -e[9], e[10], 0, 0, 0, 0, 1].map((v) => v.toFixed(3)).join(',');
      if (m !== was) { was = m; body.style.transform = `matrix3d(${m})`; }
    },
  };
}
