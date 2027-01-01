// The strip for a player who comes back: what is new since the last visit, in two short lines, and one button. It lies quietly under the toolbar, never as a window in the way, until it is used or closed.
// First comes what the weekly table has to say (the place of last week, or who has passed the company since), else the new contract of the day. It is the only strip while it stands: what the strip of path.ts
// and the news of the game (news.ts) have to say waits until it is gone. At the first visit there is nothing to say, and on the same day only that somebody has passed.
import { dayOf, type Career } from '../lib/game/career.ts';
import { onReturn, todayStep, type Step } from '../lib/game/next.ts';
import { h } from './dom.ts';

const KEY = 'refdb-motor-visit', DAY = /^\d{4}-\d\d-\d\d$/;
/** `day`: the day of the newest visit. `last`: the one before it. `shut`: the line of `day` has been used or closed. `say`: what the table had to say on `day`. It is asked once, so it is kept until the strip is closed, over a reload too. */
interface Visit { day: string; last: string; shut: boolean; say?: string }
const read = (): Visit | null => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Visit> | null; return v && DAY.test(String(v.day)) ? { day: v.day!, last: DAY.test(String(v.last)) ? v.last! : '', shut: v.shut === true, ...(typeof v.say === 'string' && v.say ? { say: v.say.slice(0, 300) } : {}) } : null; } catch { return null; } };
const keep = (v: Visit) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a private window: the line comes again with the next page */ } };

export interface SinceHooks { career(): Career; /** The order on the bench. */ code(): string; /** What the weekly table has to say, or ''. */ table(): Promise<string>; follow(s: Step): void; /** The strip came or went, so the picture has another size. */ moved(): void }
export function makeSince(box: HTMLElement, hooks: SinceHooks) {
  let at: Visit | null = null; const hide = () => { if (!box.hidden) { box.hidden = true; document.body.dataset.back = ''; hooks.moved(); } }, shut = () => { if (at) keep((at = { ...at, shut: true })); hide(); };
  const draw = () => {
    const c = hooks.career(), v = at!, s = v.shut ? null : v.say ? { ...todayStep(v.day), text: v.say } : v.last ? onReturn({ last: v.last, day: v.day, career: c, code: hooks.code() }) : null; if (!s) return hide();
    box.replaceChildren(h('span', {}, ...s.text.split('\n').flatMap((t, i) => (i ? [' ', h('span', {}, t)] : [h('b', {}, t)]))), h('button', { type: 'button', textContent: s.button, onclick: () => { shut(); hooks.follow(s); } }), h('button', { type: 'button', className: 'quiet', textContent: '×', title: 'Close this line', 'aria-label': 'Close this line', onclick: () => { const next = box.parentElement?.nextElementSibling?.querySelector<HTMLElement>('button:not(:disabled)'); shut(); next?.focus({ preventScroll: true }); } })); box.hidden = false; if (c.done.length) document.body.dataset.back = 'yes'; /* for who has delivered once. A newcomer needs the strip that says what to do next, and it stays */ hooks.moved();
  };
  /** The visit of today. A page that stays open over midnight asks again when the player looks at it. */
  const look = () => {
    const day = dayOf(), was = at ?? read(), before = hooks.career().done.map((r) => r.when.slice(0, 10)).sort().pop() ?? ''; // careers from before this line: the last delivery stands for the last visit
    if (at?.day === day) return; at = was?.day === day ? was : { day, last: was?.day ?? before, shut: false }; keep(at); draw();
    void hooks.table().then((say) => { if (say && at?.day === day) { at = { ...at, shut: false, say }; keep(at); draw(); } }, () => {}); // the answer comes a moment later, and takes the place of the other words
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && at) look(); }); return { look, shut };
}
