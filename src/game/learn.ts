// The list of lessons, and which of them are done. The lesson itself is a card in the design panel (panel.ts).
import { LESSONS } from '../lib/game/lessons.ts';
import { MINUTES, mapOf } from '../lib/game/schools.ts';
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
      // the nine decisions of the campaign, each with the lesson that teaches it and a tick where that is done: the lessons and the campaign did not know each other
      h('details', { className: 'about school-map', 'data-k': 'map' }, h('summary', {}, 'For the campaign: one lesson for each decision'), h('p', { className: 'hint' }, `Each contract of the campaign turns on one decision. The lesson beside it teaches that decision in about ${MINUTES} minutes, with nothing at stake.`),
        h('ol', { className: 'lessons map' }, ...mapOf(done).map((q) => h('li', {}, q.lesson ? h('button', { type: 'button', onclick: () => { win.close(); start(q.lesson!.key); } }, h('span', { className: 'ck' }, q.done ? '✓' : String(q.m.n)), h('span', {}, `${q.m.name}: ${q.what}`, h('small', {}, `Lesson ${q.n}, ${q.lesson.title}`))) : h('div', { className: 'none' }, h('span', { className: 'ck' }, String(q.m.n)), h('span', {}, `${q.m.name}: ${q.what}`, h('small', {}, 'No lesson of its own: the contract teaches it.'))))))),
      h('ol', { className: 'lessons' }, ...LESSONS.map((l, i) => h('li', {}, h('button', { type: 'button', className: l === next ? 'next' : '', onclick: () => { win.close(); start(l.key); } }, h('span', { className: 'ck' }, done.includes(l.key) ? '✓' : String(i + 1)), h('span', {}, l.title, h('small', {}, l.task)), l === next ? h('b', {}, i ? 'Next' : 'Start here') : ''))))];
  };
  const turn = (to: typeof page) => { page = to; paint(); win.top.querySelector<HTMLElement>("[aria-pressed='true']")?.focus({ preventScroll: true }); };
  const paint = () => { win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...([['lessons', 'Lessons'], ['files', 'Lost motors']] as const).map(([k, name]) => h('button', { type: 'button', textContent: name, 'aria-pressed': String(k === page), onclick: () => turn(k) })))); win.body.replaceChildren(...(page === 'lessons' ? lessons() : fileList((key) => { win.close(); file(key); }))); };
  return { open(to: typeof page = page) { page = to; paint(); win.open(); win.body.querySelector<HTMLElement>('.next')?.focus({ preventScroll: true }); } };
}
