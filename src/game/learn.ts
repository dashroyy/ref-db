// The list of lessons, and which of them are done. The lesson itself is a card in the design panel (panel.ts).
import { LESSONS } from '../lib/game/lessons.ts';
import { h } from './dom.ts';
import { makeWindow } from './report.ts';

const KEY = 'refdb-motor-lessons';
export const doneLessons = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((k) => LESSONS.some((l) => l.key === k)) : []; } catch { return []; } };
export const lessonDone = (key: string) => { const all = doneLessons(); if (!all.includes(key)) try { localStorage.setItem(KEY, JSON.stringify([...all, key])); } catch { /* private window */ } };

export function makeLearn(start: (key: string) => void) {
  const win = makeWindow('learn', 'Learn at the bench');
  return { open() {
    const done = doneLessons(), next = LESSONS.find((l) => !done.includes(l.key));
    win.body.replaceChildren(h('p', {}, `Each lesson gives you a motor with a fault and a goal to reach. The goals are measured as you change it. Your own design is kept safe. To see what else can be built, close this and choose Start from.${done.length ? ` You have done ${done.length} of ${LESSONS.length}.` : ''}`),
      h('ol', { className: 'lessons' }, ...LESSONS.map((l, i) => h('li', {}, h('button', { type: 'button', className: l === next ? 'next' : '', onclick: () => { win.close(); start(l.key); } }, h('span', { className: 'ck' }, done.includes(l.key) ? '✓' : String(i + 1)), h('span', {}, l.title, h('small', {}, l.task)), l === next ? h('b', {}, i ? 'Next' : 'Start here') : '')))));
    win.open(); win.body.querySelector<HTMLElement>('.next')?.focus({ preventScroll: true });
  } };
}
