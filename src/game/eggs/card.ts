// The small card that opens over the picture when an egg is found: its name and one sentence, and for the rocket of DashLabs its lettering once more, large. It closes by itself after a while,
// by its button, or with Escape. Its style comes with it the first time, so that a page on which nothing is found carries none of it. Finding is kept by found.ts, which the achievements read.
import { EGGS } from '../../lib/game/eggs.ts';
import { eggsFound, foundEgg } from '../found.ts';
import { h } from '../dom.ts';
import { cue } from '../sound/cue.ts';
import { dashSvg } from './dashlogo.ts';

const STAY = 9000, CSS = `
#egg { position: absolute; z-index: 7; left: 50%; bottom: 4.6rem; width: min(35rem, calc(100% - 2.4rem)); transform: translateX(-50%); padding: 0.9rem 4.2rem 1rem 1.3rem; background: var(--panel); border: 1px solid #63666a; border-left: 3px solid #f08a1c; box-shadow: 0 0.6rem 2.4rem rgba(0, 0, 0, 0.5); color: var(--ink); font: var(--text)/1.35 var(--ui); text-align: left; }
#egg.in { animation: egg-in 0.26s ease-out; } @keyframes egg-in { from { opacity: 0; transform: translate(-50%, 0.8rem); } }
#egg .egg-k { margin: 0 0 0.15rem; padding: 0; color: var(--muted); font-size: var(--small); letter-spacing: 0.08em; text-transform: uppercase; } #egg .egg-k i { font-style: normal; color: #f3a04a; }
#egg b { display: block; font: 600 var(--big)/1.2 var(--title); letter-spacing: 0.02em; } #egg .egg-s { margin: 0.25rem 0 0; padding: 0; }
#egg .egg-art { margin: 0.1rem -2.9rem 0.8rem 0; padding: 0.7rem 3.2rem 0.5rem 0.9rem; background: #e7e5dd; border: 1px solid #8f8c84; } #egg.art button { color: #4a4640; } #egg.art button:hover { color: #000; border-color: #8f8c84; } #egg .egg-art svg { display: block; width: 100%; height: auto; }
#egg button { position: absolute; top: 0.4rem; right: 0.4rem; width: var(--key); height: var(--key); padding: 0; background: none; border: 1px solid transparent; color: var(--muted); font: 400 2rem/1 var(--ui); cursor: pointer; } #egg button:hover { color: var(--ink); border-color: var(--line2); }
.phone #egg { top: 1rem; bottom: auto; } #egg.art { width: min(40rem, calc(100% - 2.4rem)); }`;
let home: HTMLElement | null = null, calm = () => false, box: HTMLElement | null = null, timer = 0;
/** Where the card opens, and whether less movement was asked for. */
export function cardAt(stage: HTMLElement, less: () => boolean) { home = stage; calm = less; }
export function shut() { clearTimeout(timer); box?.remove(); box = null; }
/**
 * An egg is found: it is kept (the first time), and its card opens. Returns true the first time. Every place where an egg hides ends here, and nowhere else.
 */
export function tell(key: string): boolean {
  const e = EGGS.find((q) => q.key === key); if (!e) return false; const first = foundEgg(key), all = eggsFound().length; if (!home) return first;
  if (!document.getElementById('egg-style')) document.head.append(h('style', { id: 'egg-style', textContent: CSS }));
  shut(); const art = key === 'dashlabs' ? h('div', { className: 'egg-art' }) : null; if (art) art.innerHTML = dashSvg(); // the lettering is this code's own drawing: no text of a player is in it
  box = h('div', { id: 'egg', className: `${art ? 'art' : ''}${calm() ? '' : ' in'}`, role: 'status' }, ...(art ? [art] : []), h('p', { className: 'egg-k' }, h('i', {}, first ? 'Found' : 'Found before'), ` · ${all} of ${EGGS.length} surprises`), h('b', {}, e.name), h('p', { className: 'egg-s' }, e.say), h('button', { type: 'button', title: 'Close', 'aria-label': 'Close', onclick: shut }, '×'));
  box.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') shut(); }); box.addEventListener('pointerenter', () => clearTimeout(timer)); box.addEventListener('pointerleave', () => { timer = window.setTimeout(shut, STAY / 2); });
  home.append(box); cue('egg'); timer = window.setTimeout(shut, STAY); return first;
}
