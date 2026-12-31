// The company in the header: its mark and the money in hand, in sight on every page and on a phone, where the bar at the foot is not shown. A press opens the company's pages.
// The sum counts up or down when a report pays or a machine is bought. It is never red: a first contract that ends in a small loss must not shame a newcomer.
import { countAt, pounds } from '../lib/game/company.ts';
import { calmNow, h } from './dom.ts';

export interface ChipHooks { /** The company's name, or '' before it has one. */ name(): string; logo(size: number): Node; /** Money in hand, £. */ cash(): number; /** Contracts delivered. */ contracts(): number; open(): void }
export function makeChip(box: HTMLButtonElement, hooks: ChipHooks) {
  const sum = h('span', { className: 'n' }), mark = h('span', { className: 'chip-m' }); let shown: number | null = null, run = 0, name = '\u0000'; box.replaceChildren(mark, sum); box.onclick = () => hooks.open();
  const write = (v: number) => { sum.textContent = pounds(v); };
  return {
    /** The company, its money or its contracts may have changed. */
    paint() {
      const n = hooks.name(), cash = hooks.cash(), any = !!n || hooks.contracts() > 0; box.hidden = !any; if (!any) return;
      if (n !== name) { name = n; mark.replaceChildren(hooks.logo(22)); }
      box.title = `${n || 'Your company'}: ${pounds(cash)} in hand. Opens the company's pages`; box.setAttribute('aria-label', `${n || 'Your company'}, ${pounds(cash)} in hand`);
      if (shown === null || shown === cash || calmNow() || document.hidden) { run++; shown = cash; write(cash); return; }
      const from = shown, mine = ++run, t0 = performance.now(), ms = 900; shown = cash; box.classList.add('counting');
      const step = () => { if (mine !== run) return; const f = Math.min(1, (performance.now() - t0) / ms); write(from + countAt(cash - from, f)); if (f < 1) requestAnimationFrame(step); else box.classList.remove('counting'); }; requestAnimationFrame(step);
    },
  };
}
