// What is new in the game, for a player who comes back: quiet lines under the toolbar, in the manner of the line of since.ts and over it. Never a window. Each line has one key, which leads to the thing
// and takes the line away. The × closes all of them for good. A first visit gets none. The list and its rules are in src/lib/game/news.ts.
import { NEWS_TO, newsFor, readNews, shutNews, usedNews, type News, type NewsKept, type NewsTo } from '../lib/game/news.ts';
import { h } from './dom.ts';

const KEY = 'refdb-motor-news';
/** Has this browser had the game open before? Asked when the page is loaded, before it writes anything of its own: the day of a visit, a delivery, or a design on the bench. */
export const BACK = (() => { try { return ['refdb-motor-visit', 'refdb-motor-career', 'refdb-motor-lab'].some((k) => localStorage.getItem(k) !== null); } catch { return false; } })();

export interface NewsHooks { /** Go where a line leads. */ go(to: NewsTo): void; /** The lines came or went, so the picture has another size. */ moved(): void }
export function makeNews(box: HTMLElement, hooks: NewsHooks) {
  let kept: NewsKept = { seen: [], open: [] }; const keep = (v: NewsKept) => { kept = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a private window: nothing was shown there */ } };
  // on a phone the lines are folded under one key, or they would push the motor off the screen
  const head = h('button', { type: 'button', className: 'news-h', 'aria-expanded': 'false', onclick: () => { const open = box.classList.toggle('open'); head.setAttribute('aria-expanded', String(open)); hooks.moved(); } });
  const list = h('ul'), draw = (show: News[]) => {
    list.replaceChildren(...show.map((n) => h('li', { 'data-k': n.key }, h('span', {}, n.text), h('button', { type: 'button', textContent: NEWS_TO[n.to].button, onclick: () => { keep(usedNews(kept, n.key)); draw(show.filter((q) => q !== n)); hooks.go(n.to); } }))));
    head.textContent = show.length === 1 ? 'New: 1 thing' : `New: ${show.length} things`; box.hidden = !show.length; hooks.moved();
  };
  box.replaceChildren(h('b', {}, 'New'), head, list, h('button', { type: 'button', className: 'quiet', textContent: '×', title: 'Close these lines for good', 'aria-label': 'Close these lines for good', onclick: () => { const next = box.parentElement?.nextElementSibling?.querySelector<HTMLElement>('button:not(:disabled)'); keep(shutNews(kept)); draw([]); next?.focus({ preventScroll: true }); } }));
  return {
    /** Once, when the page is ready. */
    look() { let was: NewsKept | null = null; try { was = readNews(localStorage.getItem(KEY)); } catch { return; } const { show, keep: now } = newsFor(was, BACK); keep(now); if (show.length) draw(show); },
  };
}
