// With the keyboard of a phone up, the row that is typed in stands over it, and so does the line under it that says what the size does (liveRow of panel.ts). The browser brings only the box itself into sight, and the
// line lay behind the keyboard. The page gets room at its end meanwhile, or its last rows could not come up.
import { liftFor } from '../lib/game/finger.ts';
import { phone } from './size.ts';

export function startOverKeys() {
  const view = window.visualViewport; if (!view) return; let timer = 0, row: HTMLElement | null = null; const grows = new ResizeObserver(() => later(60));
  /** What the keyboard hides of the page, px: 0 while it is down. Less than a fifth is the bar of the browser. */
  const hides = () => { const v = innerHeight - view.height; return phone() && view.scale < 1.05 && v > 0.2 * innerHeight ? v : 0; };
  const typed = () => { const e = document.activeElement as HTMLElement | null; return e?.matches("input[type='text'], input[type='number']") ? (e.closest<HTMLElement>('.field') ?? e) : null; };
  const settle = () => {
    const room = hides(), e = room ? typed() : null, body = document.body.style; body.marginBottom = room ? `${Math.round(room)}px` : ''; if (e !== row) { if (row) grows.unobserve(row); row = e; if (e) grows.observe(e); } if (!e || e.closest('dialog, .act, header')) return;
    const over = [...document.querySelectorAll<HTMLElement>('#path, #mini')].filter((q) => q.getClientRects().length).map((q) => q.getBoundingClientRect()).filter((q) => q.top < 120), by = liftFor(e.getBoundingClientRect(), Math.max(0, ...over.map((q) => q.bottom)), view.offsetTop + view.height);
    if (Math.abs(by) > 1) scrollBy({ top: by, behavior: 'instant' });
  };
  const later = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(settle, ms); };
  view.addEventListener('resize', () => later(80)); document.addEventListener('focusin', () => later(350)); document.addEventListener('focusout', () => later(350));
}
