// What a lesson leaves behind on the contract that it was opened from: its recipe in one line under the missed line that it is about (`showed` in lib/game/lessons.ts), and no second invitation
// to a lesson that is done. The row under a missed line is made in advise.ts; here it only gets its last line, and loses the sentence that sends to the lesson.
import { taughtOf } from '../lib/game/next.ts';
import { h } from './dom.ts';
import { doneLessons } from './learn.ts';
import { textLink } from './usualcard.ts';

/** `row`: the row under the missed line `line`. `again`: opens the lesson once more, for who asks. */
export function taught<T extends HTMLElement>(row: T, line: string, again: (key: string) => void): T {
  const l = taughtOf(line, doneLessons()); if (!l) return row; row.querySelector("[data-k='said-lesson']")?.remove();
  row.append(h('p', { className: 'hint taught', 'data-k': 'taught' }, h('b', {}, 'The lesson showed: '), l.showed!, ' ', textLink('See it again', () => again(l.key)))); return row;
}
/** The same in a sentence, for the moment of coming back. */
export const taughtSays = (key: string | undefined, lessons: { key: string; showed?: string }[]) => { const l = lessons.find((q) => q.key === key); return l?.showed && doneLessons().includes(l.key) ? ` The lesson showed: ${l.showed}` : ''; };
