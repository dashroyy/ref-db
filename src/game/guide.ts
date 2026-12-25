// The pop-up guide for a first visit: a few short cards, each beside the thing it is about. It is remembered in the
// browser, and the Guide button opens it again.
import { h } from './dom.ts';
import { phone } from './size.ts';

const KEY = 'refdb-motor-guide';
/** `tap`: the text for a finger, where it is not only another word. */
const STEPS: { at: string; title: string; text: string; tap?: string }[] = [
  { at: '', title: 'Rocket Design Simulator', text: 'Design a solid rocket motor on this bench and test it on the range. This takes half a minute to explain.' },
  { at: '#modes', title: 'Choose how to play', text: 'A contract is an order from a customer. Meet every line of it, and then beat the bid of a rival. The sandbox has no limits, and a motor from there can be sent to the contract.' },
  { at: '#b-board', title: 'Pick your order', text: 'You start with the demonstration. After it comes the campaign: nine orders, and one decision in each. The board also has a new contract every day, others at three levels, and your career.' },
  { at: '#model', title: 'Pick a part', text: 'Click a part here, or on the motor itself.' },
  { at: '.right-pane', title: 'Change it', text: 'Simple shows the few rows that decide most, Expert shows all. A row with a small arrow opens a list: the shape of the hole in the charge, the metal of the case, the number of nozzles. Rest the mouse on an option and the whole page shows your motor with it. Click to use it, or leave, and nothing has changed. The sizes stand right under each choice. The key / finds all of them by name.', tap: 'Simple shows the few rows that decide most, Expert shows all. A row with a small arrow opens a list: the shape of the hole in the charge, the metal of the case, the number of nozzles. Tap an option to see your motor with it. Then use it, or go back, and nothing has changed. The sizes stand right under each choice.' },
  { at: '#stats', title: 'Watch the numbers', text: 'Mass, cost, impulse and pressure are here, with the change from your last design in blue. The curves are under the picture. Full results shows every number, how it is worked out, and what each size does. Compare puts saved designs side by side. A word with dots under it is explained when you rest the mouse on it.' },
  { at: '#b-start', title: 'Start from another motor', text: 'Fifteen ready-made motors show what can be built, from 40 mm to 1 m across, and from a burn of one second to one of almost a minute. Or tell the design helper what the motor has to do, and it gives you a few drafts. All of them open in the sandbox. Save keeps your own designs in the same window.' },
  { at: '#b-learn', title: 'New to this?', text: 'Short lessons show what each part does. Each one is a motor to put right, with goals that are measured as you work.' },
  { at: '.tools.studio', title: 'Look inside', text: 'Show the burn map, gas flow, stress, wear or heat. Drag the motor to turn it, and scroll to zoom.' },
  { at: '[data-go=make]', title: 'Say how it is made', text: 'Choose here how the case is made and what is inspected. The page shows what that costs, how many days it takes and how many motors would be lost to a hidden flaw.' },
  { at: '#b-range', title: 'Fire it', text: 'Before the first firing of an order, call its peak pressure, action time and impulse. Then watch the motor burn. Section cuts it open. After that you deliver the whole batch, and every motor of it is fired. Some may hide a flaw that nobody looked for.' },
];

/** On a touch screen there is no click and no wheel. */
const touch = () => matchMedia('(pointer: coarse)').matches || phone(), words = (s: string) => (touch() ? s.replace('Click', 'Tap').replace('scroll to zoom', 'pinch to zoom').replace(/A word with dots .*/, 'A small ? explains the word before it.') : s);

/** `first`: after the tour of a first visit, or when it was skipped. */
export function makeGuide(before: () => void, first: () => void) {
  const veil = document.getElementById('guide')!, ring = h('div', { className: 'ring' }), card = h('div', { className: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', tabIndex: -1 });
  veil.append(ring, card); let i = 0, back: HTMLElement | null = null, was: { roll: number; page: number; stats: boolean } | null = null;
  const roll = document.querySelector('.left.studio .roll')!, stats = document.getElementById('stats') as HTMLDetailsElement, bar = document.querySelector('.left.studio .act')!, narrow = phone;
  const place = () => {
    const target = STEPS[i].at ? document.querySelector<HTMLElement>(STEPS[i].at) : null, W = innerWidth, H = innerHeight; ring.hidden = !target;
    if (!target) { card.style.left = `${(W - card.offsetWidth) / 2}px`; card.style.top = `${(H - card.offsetHeight) / 2}px`; veil.classList.add('plain'); return; }
    veil.classList.remove('plain'); const r = target.getBoundingClientRect(), x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, r.right + 5), edge = bar.contains(target) ? 0 : bar.getBoundingClientRect().top, y1 = Math.min(narrow() && edge > y0 ? edge - 4 : H - 4, r.bottom + 5), w = card.offsetWidth, t = card.offsetHeight;
    Object.assign(ring.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${Math.max(0, y1 - y0)}px` });
    // beside the target if there is room, or else under or over it, or else over its lower end
    const right = x1 + 14 + w < W, left = x0 - 14 - w > 0, mid = Math.min(H - t - 12, Math.max(12, (y0 + y1 - t) / 2));
    const [x, y] = right ? [x1 + 14, mid] : left ? [x0 - 14 - w, mid] : [Math.max(12, Math.min(W - w - 12, (x0 + x1 - w) / 2)), y1 + 14 + t < H ? y1 + 14 : y0 - 14 - t > 0 ? y0 - 14 - t : H - t - 12];
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  let visit = false; const close = () => { veil.hidden = true; try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } removeEventListener('resize', place); if (was) { stats.open = was.stats; roll.scrollTop = was.roll; scrollTo(0, was.page); was = null; } (back && back !== document.body ? back : document.getElementById('b-check'))?.focus({ preventScroll: true }); if (visit) { visit = false; first(); } }; // the page is as it was before
  const show = (n: number) => {
    i = n; const s = STEPS[n], last = n === STEPS.length - 1, next = h('button', { type: 'button', className: 'main', textContent: last ? 'Start' : 'Next', onclick: () => (last ? close() : show(n + 1)) });
    card.replaceChildren(h('h2', { id: 'g-title' }, s.title), h('p', {}, (touch() && s.tap) || words(s.text)), h('div', { className: 'row' }, h('span', { className: 'n' }, `${n + 1} of ${STEPS.length}`), ...(n ? [h('button', { type: 'button', textContent: 'Back', onclick: () => show(n - 1) })] : [h('button', { type: 'button', textContent: 'Skip', onclick: close })]), next));
    if (was) stats.open = was.stats || s.at === '#stats';
    // on a phone the target goes to the top of the page, so that the card finds room under it and above the buttons that stay there
    const e = s.at ? document.querySelector(s.at) : null; if (e && narrow()) { if (!bar.contains(e)) scrollTo(0, Math.max(0, scrollY + e.getBoundingClientRect().top - (e.closest('#stage') ? 60 : 12))); } else e?.scrollIntoView({ block: 'nearest' }); place(); next.focus({ preventScroll: true });
  };
  const open = () => { before(); back = document.activeElement as HTMLElement | null; was = { roll: roll.scrollTop, page: scrollY, stats: stats.open }; veil.hidden = false; addEventListener('resize', place); show(0); };
  veil.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); /* or the same key would close the window that opens next */ return close(); } if (e.key === 'ArrowRight' && i < STEPS.length - 1) return show(i + 1); if (e.key === 'ArrowLeft' && i) return show(i - 1);
    if (e.key === 'Tab') { const all = [...card.querySelectorAll('button')], a = all.indexOf(document.activeElement as HTMLButtonElement), n = (a + (e.shiftKey ? -1 : 1) + all.length) % all.length; e.preventDefault(); all[n].focus(); }
  });
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
  return { open, close, first() { if (!seen()) { visit = true; open(); } } };
}
