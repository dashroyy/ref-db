// The line for a player who comes back on a later day: what is new since the last visit, and one button. It lies as a quiet strip under the toolbar, never as a
// window in the way, until it is used or closed. On the same day it says nothing, and at the first visit there is nothing to say. What is new in the game itself stands over it (news.ts).
import { dayOf, type Career } from '../lib/game/career.ts';
import { onReturn, type Step } from '../lib/game/next.ts';
import { h } from './dom.ts';

const KEY = 'refdb-motor-visit', DAY = /^\d{4}-\d\d-\d\d$/;
/** `day`: the day of the newest visit. `last`: the one before it. `shut`: the line of `day` has been used or closed. */
interface Visit { day: string; last: string; shut: boolean }
const read = (): Visit | null => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Visit> | null; return v && DAY.test(String(v.day)) ? { day: v.day!, last: DAY.test(String(v.last)) ? v.last! : '', shut: v.shut === true } : null; } catch { return null; } };
const keep = (v: Visit) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a private window: the line comes again with the next page */ } };

export interface SinceHooks { career(): Career; /** The order on the bench. */ code(): string; follow(s: Step): void; /** The strip came or went, so the picture has another size. */ moved(): void }
export function makeSince(box: HTMLElement, hooks: SinceHooks) {
  let at: Visit | null = null; const hide = () => { if (!box.hidden) { box.hidden = true; document.body.dataset.back = ''; hooks.moved(); } }, shut = () => { if (at) keep((at = { ...at, shut: true })); hide(); };
  /** The visit of today. A page that stays open over midnight asks again when the player looks at it. */
  const look = () => {
    const day = dayOf(), was = at ?? read(), c = hooks.career(), before = c.done.map((r) => r.when.slice(0, 10)).sort().pop() ?? ''; // careers from before this line: the last delivery stands for the last visit
    if (at?.day === day) return; at = was?.day === day ? was : { day, last: was?.day ?? before, shut: false }; keep(at); const s = at.shut || !at.last ? null : onReturn({ last: at.last, day, career: c, code: hooks.code() }); if (!s) return hide();
    box.replaceChildren(h('span', {}, s.text), h('button', { type: 'button', textContent: s.button, onclick: () => { shut(); hooks.follow(s); } }), h('button', { type: 'button', className: 'quiet', textContent: '×', title: 'Close this line', 'aria-label': 'Close this line', onclick: () => { const next = box.parentElement?.nextElementSibling?.querySelector<HTMLElement>('button:not(:disabled)'); shut(); next?.focus({ preventScroll: true }); } })); box.hidden = false; if (c.done.length) document.body.dataset.back = 'yes'; /* who has delivered once and comes back on another day reads this line also beside the strip that says what to do next: it is the one that tells them why today is another day */ hooks.moved();
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && at) look(); }); return { look, shut };
}
