// The pop-up guide for a first visit: a few short cards, each beside the thing it is about. It is remembered in the
// browser, and the Guide button opens it again.
import { h } from './panel.ts';

const KEY = 'refdb-motor-guide';
const STEPS: { at: string; title: string; text: string }[] = [
  { at: '', title: 'Rocket Design Simulator', text: 'Design a solid rocket motor on this bench and test it on the range. This takes half a minute to explain.' },
  { at: '#modes', title: 'Choose how to play', text: 'Contract gives you a customer, a diameter and limits to meet. Sandbox has no limits. A sandbox motor can be sent to the contract, and it keeps its materials.' },
  { at: '#tree', title: 'Pick a part', text: 'Click a part here, or on the motor itself.' },
  { at: '.right-pane', title: 'Change it', text: 'Its sizes and materials are here. You can also drag the round handles on the motor to change its shape. The pressure curve and the weight follow at once.' },
  { at: '#stats', title: 'Watch the numbers', text: 'Mass, rough cost, impulse and pressure stay in this corner, with the change from your last design in blue. Full results shows every number, how it is worked out, and what each size does. Compare keeps designs side by side.' },
  { at: '#b-learn', title: 'New to this?', text: 'Ten short lessons show what each part does. Each one is a motor to put right, with goals that are measured as you work.' },
  { at: '.tools.studio', title: 'Look inside', text: 'Show the burn map, gas flow, stress, wear or heat. Drag the motor to turn it, and scroll to zoom.' },
  { at: '#b-range', title: 'Fire it', text: 'When you are happy with it, take it to the range. The motor is cut open there, so you can watch the charge burn back, the pressure and the resonances. If the case is too weak, you will find out.' },
];

export function makeGuide(before: () => void) {
  const veil = document.getElementById('guide')!, ring = h('div', { className: 'ring' }), card = h('div', { className: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', tabIndex: -1 });
  veil.append(ring, card); let i = 0, back: HTMLElement | null = null;
  const place = () => {
    const target = STEPS[i].at ? document.querySelector<HTMLElement>(STEPS[i].at) : null, W = innerWidth, H = innerHeight; ring.hidden = !target;
    if (!target) { card.style.left = `${(W - card.offsetWidth) / 2}px`; card.style.top = `${(H - card.offsetHeight) / 2}px`; veil.classList.add('plain'); return; }
    veil.classList.remove('plain'); const r = target.getBoundingClientRect(), x0 = Math.max(4, r.left - 5), y0 = Math.max(4, r.top - 5), x1 = Math.min(W - 4, r.right + 5), y1 = Math.min(H - 4, r.bottom + 5), w = card.offsetWidth, t = card.offsetHeight;
    Object.assign(ring.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${Math.max(0, y1 - y0)}px` });
    // beside the target if there is room, or else under or over it, or else over its lower end
    const right = x1 + 14 + w < W, left = x0 - 14 - w > 0, mid = Math.min(H - t - 12, Math.max(12, (y0 + y1 - t) / 2));
    const [x, y] = right ? [x1 + 14, mid] : left ? [x0 - 14 - w, mid] : [Math.max(12, Math.min(W - w - 12, (x0 + x1 - w) / 2)), y1 + 14 + t < H ? y1 + 14 : y0 - 14 - t > 0 ? y0 - 14 - t : H - t - 12];
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  const close = () => { veil.hidden = true; try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } removeEventListener('resize', place); back?.focus(); };
  const show = (n: number) => {
    i = n; const s = STEPS[n], last = n === STEPS.length - 1, next = h('button', { type: 'button', className: 'main', textContent: last ? 'Start' : 'Next', onclick: () => (last ? close() : show(n + 1)) });
    card.replaceChildren(h('h2', { id: 'g-title' }, s.title), h('p', {}, s.text), h('div', { className: 'row' }, h('span', { className: 'n' }, `${n + 1} of ${STEPS.length}`), ...(n ? [h('button', { type: 'button', textContent: 'Back', onclick: () => show(n - 1) })] : [h('button', { type: 'button', textContent: 'Skip', onclick: close })]), next));
    if (s.at) document.querySelector(s.at)?.scrollIntoView({ block: 'nearest' }); place(); next.focus({ preventScroll: true });
  };
  const open = () => { before(); back = document.activeElement as HTMLElement | null; veil.hidden = false; addEventListener('resize', place); show(0); };
  veil.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.key === 'Escape') return close(); if (e.key === 'ArrowRight' && i < STEPS.length - 1) return show(i + 1); if (e.key === 'ArrowLeft' && i) return show(i - 1);
    if (e.key === 'Tab') { const all = [...card.querySelectorAll('button')], a = all.indexOf(document.activeElement as HTMLButtonElement), n = (a + (e.shiftKey ? -1 : 1) + all.length) % all.length; e.preventDefault(); all[n].focus(); }
  });
  const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
  return { open, close, first() { if (!seen()) open(); } };
}
