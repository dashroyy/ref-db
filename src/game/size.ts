// The size of the interface, and the layout that fits it. All lengths of the page are in rem, so one number scales everything:
// the panels, the text, the handles on the motor and the plots. The player chooses it in Settings, or it follows the window.
// The page then has the width and height of the window divided by the size, and the classes on <html> say what that leaves:
// phone, compact, wide, vast; short, tall; and touch, where a finger needs room.
const KEY = 'refdb-motor-size', STEPS = [90, 100, 115, 130, 150], page = typeof document !== 'undefined', root = page ? document.documentElement : null!, coarse = page ? matchMedia('(pointer: coarse)') : null!; // the tests load this without a page
let kept = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })(), unit = 1;
/** A length that is `n` px at the size 100%, for what is drawn by code. */
export const px = (n: number) => n * unit;
/** A small plot on a canvas `H` high: it gets the pixels that its box has on the screen, and a pen that draws in px of the size 100%. Returns the pen and the width. */
export function pen(c: HTMLCanvasElement, H: number): [CanvasRenderingContext2D, number] {
  const W = c.clientWidth / unit || 288, k = unit * Math.min(3, devicePixelRatio || 1), g = c.getContext('2d')!; c.style.height = `${H / 10}rem`; c.width = Math.round(W * k); c.height = Math.round(H * k); g.setTransform(k, 0, 0, k, 0, 0); return [g, W];
}
export const phone = () => page && root.classList.contains('phone');
/** Little height for a long list. */
export const tight = () => !phone() && innerHeight / unit < 1000;
/** A very wide screen stands further away and has room beside everything, so there the text grows sooner. */
const auto = () => { const fit = 100 * Math.min(innerWidth / 1600, innerHeight / (innerWidth > 3 * innerHeight ? 870 : 1000)); return Math.max(100, ...STEPS.filter((s) => s <= fit)); };
const chosen = () => (STEPS.includes(Number(kept)) ? Number(kept) : 0);
function fit() {
  root.style.setProperty('--size', String((chosen() || auto()) / 100)); unit = parseFloat(getComputedStyle(root).fontSize) / 10 || 1; // the browser may have a text size of its own
  const W = innerWidth / unit, H = innerHeight / unit, is = { phone: W <= 860, compact: W > 860 && W <= 1240, wide: W >= 1680, vast: W >= 2500, short: W > 860 && H <= 820, tall: W > 860 && H >= 1060, touch: coarse.matches };
  for (const [k, v] of Object.entries(is)) root.classList.toggle(k, v);
}
if (page) fit();
/** Wires the choice in Settings. `changed` draws again what is drawn by code. */
export function startSize(changed: () => void) {
  const e = document.getElementById('size') as HTMLSelectElement, tell = () => { e.value = chosen() ? String(chosen()) : 'auto'; document.getElementById('size-auto')!.textContent = chosen() ? 'Automatic' : `Automatic (${auto()}%)`; }, again = () => { const was = `${unit} ${root.className}`; fit(); tell(); if (`${unit} ${root.className}` !== was) changed(); };
  e.onchange = () => { kept = e.value === 'auto' ? null : e.value; try { if (kept) localStorage.setItem(KEY, kept); else localStorage.removeItem(KEY); } catch { /* private window */ } again(); };
  addEventListener('resize', again); coarse.addEventListener('change', again); tell();
}
