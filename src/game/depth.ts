// The switch over the properties: Simple shows the few rows that decide most of a motor, Expert all of them. It is a matter of this browser, not of the motor.
import { phone } from './size.ts';

const KEY = 'refdb-motor-depth';
/** What a browser holds in which somebody has played before the switch was there. For them nothing may go missing, so they begin with Expert. */
const PLAYED = ['refdb-motor-lab', 'refdb-motor-career', 'refdb-motor-company', 'refdb-motor-campaign', 'refdb-motor-saved'];

/** Is the page in Simple? Before the switch has written it on the page (the first numbers are drawn earlier), by what the browser holds: the same rule as the switch's own. The motor summary of a first visit read “Peak pressure” until the first change. */
export const isSimple = (): boolean => { const d = document.body.dataset.depth; if (d) return d === 'simple'; try { const v = localStorage.getItem(KEY); return v === 'simple' || (v !== 'expert' && !PLAYED.some((k) => localStorage.getItem(k))); } catch { return true; } };
export function makeDepth(change: () => void) {
  const store = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private window: it lasts until the page is closed */ } }, read = () => { try { const v = localStorage.getItem(KEY); return v === 'simple' || v === 'expert' ? v : PLAYED.some((k) => localStorage.getItem(k)) ? 'expert' : 'simple'; } catch { return 'simple'; } };
  let simple = read() === 'simple'; store(simple ? 'simple' : 'expert'); /* at once: soon there is a design in the browser, and then the first visit cannot be told from a later one */
  const box = document.getElementById('depth')!, [a, b] = box.querySelectorAll('button'), mark = () => { a.setAttribute('aria-pressed', String(simple)); b.setAttribute('aria-pressed', String(!simple)); document.body.dataset.depth = simple ? 'simple' : 'expert'; }; // the page knows it too: what is `deep` shows in Expert only (the resonance of the chamber, on the range)
  const turn = (to: boolean) => { if (simple === to) return; simple = to; store(to ? 'simple' : 'expert'); mark(); const roll = box.parentElement!; change(); if (!phone()) roll.scrollTop = 0; };
  a.onclick = () => turn(true); b.onclick = () => turn(false); mark();
  addEventListener('storage', (e) => { if (e.key !== KEY || !e.newValue || (e.newValue === 'simple') === simple) return; simple = !simple; mark(); change(); }); // the other tab
  return { get simple() { return simple; }, /** Everything, from the line under the rows. The focus goes to the switch, because the button that was pressed is gone. */ all() { turn(false); b.focus({ preventScroll: phone() ? false : true }); } };
}
