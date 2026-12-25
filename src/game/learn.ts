// The list of lessons, and which of them are done. The lesson itself is a card in the design panel (panel.ts).
import { LESSONS } from '../lib/game/lessons.ts';
import { h } from './dom.ts';
import { fileList } from './failcard.ts';
import { makeWindow } from './report.ts';

const KEY = 'refdb-motor-lessons';
export const doneLessons = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((k) => LESSONS.some((l) => l.key === k)) : []; } catch { return []; } };
export const lessonDone = (key: string) => { const all = doneLessons(); if (!all.includes(key)) try { localStorage.setItem(KEY, JSON.stringify([...all, key])); } catch { /* private window */ } };

/** `file`: opens the file of a lost motor. The window has two pages: the lessons, and those files. */
export function makeLearn(start: (key: string) => void, file: (key: string) => void) {
  const win = makeWindow('learn', 'Learn at the bench'); let page: 'lessons' | 'files' = 'lessons';
  const lessons = (): Node[] => {
    const done = doneLessons(), next = LESSONS.find((l) => !done.includes(l.key));
    return [h('p', {}, `Each lesson gives you a motor with a fault and a goal to reach. The goals are measured as you change it. Your own design is kept safe. To see what else can be built, close this and choose Start from.${done.length ? ` You have done ${done.length} of ${LESSONS.length}.` : ''}`),
      h('ol', { className: 'lessons' }, ...LESSONS.map((l, i) => h('li', {}, h('button', { type: 'button', className: l === next ? 'next' : '', onclick: () => { win.close(); start(l.key); } }, h('span', { className: 'ck' }, done.includes(l.key) ? '✓' : String(i + 1)), h('span', {}, l.title, h('small', {}, l.task)), l === next ? h('b', {}, i ? 'Next' : 'Start here') : ''))))];
  };
  const turn = (to: typeof page) => { page = to; paint(); win.top.querySelector<HTMLElement>("[aria-pressed='true']")?.focus({ preventScroll: true }); };
  const paint = () => { win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...([['lessons', 'Lessons'], ['files', 'Lost motors']] as const).map(([k, name]) => h('button', { type: 'button', textContent: name, 'aria-pressed': String(k === page), onclick: () => turn(k) })))); win.body.replaceChildren(...(page === 'lessons' ? lessons() : fileList((key) => { win.close(); file(key); }))); };
  return { open(to: typeof page = page) { page = to; paint(); win.open(); win.body.querySelector<HTMLElement>('.next')?.focus({ preventScroll: true }); } };
}
