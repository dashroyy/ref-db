// The small moving pictures of the words: which scene belongs to which word, and the frame in which it plays. The words have them in their box (words.ts), an opened line of the order has its own (panel.ts), and so have
// the score and the call (scored.ts, callhelp.ts). The scenes are in scenes/line*.ts and scenes/size*.ts.
//
//   figureBox(key, now)   an empty frame for a panel. It outlives an update of the panel (data-own, see morph in dom.ts) and is filled by fillFigures(root) when it can be seen
//   playIn(box, key, now) a player in a box: shut() ends it
//
// A picture plays three rounds and then rests at its still. Pause stops it, and every other one of this visit too, until Play is pressed.
import type { FigureKey, Now } from '../lib/game/figureof.ts';
import { h } from './dom.ts';
import { makePlayer, type Scene } from './scene.ts';
import { actionTime, boost, burning, impulse, sustain, thrust } from './scenes/linecurves.ts';
import { ash, length, nozzle, port, tail } from './scenes/lineflow.ts';
import { batch, call, score } from './scenes/linescore.ts';
import { burst, heat, ring, skin, wear } from './scenes/linewalls.ts';
import { arms, boreD, d, points, rodD, shape, slotD, slots, stickD, sticks, tipD } from './scenes/sizeholes.ts';
import { caseMat, caseOd, exitD, front, grainLength, insulation, nozzles, propellant, throatD, wall } from './scenes/sizeparts.ts';

const SCENES: Record<FigureKey, (now?: never) => Scene> = { impulse, area: burning, burst, heat, ring, nozzle, port, length, ash, burnMin: actionTime('burnMin'), burnMax: actionTime('burnMax'), wear, skin, boost, sustain, tail, thrust,
  propellant, shape, points, tipD, d, slots, slotD, rodD, boreD, sticks, stickD, arms, grainLength, caseOd, caseMat, front, wall, insulation, throatD, exitD, nozzles, score, call, batch };
export const hasFigure = (key: string | undefined): key is FigureKey => !!key && Object.hasOwn(SCENES, key);
export const sceneOf = (key: FigureKey, now?: unknown): Scene => SCENES[key](now as never);

/** Until the first picture has been opened in this browser, one line on the card says how. */
const KEY = 'refdb-motor-films'; let met = (() => { try { return !!localStorage.getItem(KEY); } catch { return false; } })(); const seeing = new Set<() => void>();
export const films = { get met() { return met; }, onMet(f: () => void) { seeing.add(f); }, meet() { if (met) return; met = true; try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } for (const f of seeing) f(); } };

const ROUNDS = 3; let quiet = false; // quiet: the player has stopped a picture, so the others stay still too
/** `focus`: can the button of it be reached with the keyboard? In the box of a word it cannot, because that box never takes the focus. */
export function playIn(box: HTMLElement, key: FigureKey, now: unknown, focus = true) {
  let scene = sceneOf(key, now), round = 0, last = 0, still = quiet; const b = h('button', { type: 'button', className: 'fig-stop', tabIndex: focus ? 0 : -1 }); // drawn by the styles: two bars, or a triangle
  const say = () => { b.dataset.on = String(!still); const s = still ? 'Play the picture' : 'Stop the picture'; b.setAttribute('aria-label', s); b.title = s; };
  const player = makePlayer(box, scene, { on: (t) => { if (t < last - 0.5 && ++round >= ROUNDS && !still) queueMicrotask(rest); last = t; } }), rest = () => { still = true; player.stop(); player.seek(scene.still); say(); }; // not from inside its own step
  b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); if (still) { quiet = still = false; round = 0; player.seek(0); player.play(); say(); } else { quiet = true; still = true; player.stop(); say(); } }; say(); box.append(b); if (still) rest();
  return { /** Other numbers for the same picture: it goes on where it is. */ tell(v: unknown) { const t = player.t; scene = sceneOf(key, v); player.set(scene); player.seek(t); }, shut() { player.shut(); b.remove(); } };
}

type Playing = { of: string; now: string; p: ReturnType<typeof playIn> }; const playing = new Map<HTMLElement, Playing>();
export const figureBox = (key: string, now?: unknown): Node[] => (hasFigure(key) ? [h('div', { className: 'fig', 'data-k': `fig-${key}`, 'data-own': '', 'data-fig': key, 'data-now': now === undefined ? '' : JSON.stringify(now) })] : []);
const parse = (s: string | undefined) => (s ? (JSON.parse(s) as Now) : undefined);
/** Can the frame be seen? The contents of a folded line have a size too (the browser only skips them), so that has to be asked for by itself. */
export const inSight = (e: Pick<Element, 'closest' | 'getClientRects'>) => !e.closest('details:not([open])') && e.getClientRects().length > 0;
/** Gives every frame in `root` that is in sight its picture, brings the numbers of the others up to date, and ends those whose frame has gone or lies in a line that is folded. */
export function fillFigures(root: ParentNode) {
  for (const [e, q] of playing) if (!e.isConnected || e.closest('details:not([open])')) { q.p.shut(); playing.delete(e); }
  for (const e of root.querySelectorAll<HTMLElement>('.fig[data-fig]')) { const of = e.dataset.fig!, now = e.dataset.now ?? '', q = playing.get(e); if (q && q.of === of) { if (q.now !== now) { q.now = now; q.p.tell(parse(now)); } continue; } if (!inSight(e)) continue; q?.p.shut(); playing.set(e, { of, now, p: playIn(e, of as FigureKey, parse(now)) }); }
}
