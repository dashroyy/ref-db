// The size of the interface. All lengths of the page are in rem, so one number scales everything: the panels, the text, the
// handles on the motor and the plots. The player chooses it in Settings, or it follows the window. fitSize() at the top of the
// page sets it before the first paint, with the classes on <html> that choose the layout: phone, compact, wide, vast; short, tall; touch.
const KEY = 'refdb-motor-size', STEPS = ['90', '100', '115', '130', '150'], page = typeof document !== 'undefined', root = page ? document.documentElement : null!; // the tests load this without a page
let kept = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })(), auto = 100, unit = 1; if (!STEPS.includes(kept ?? '')) kept = null;
const fit = () => { ({ unit, auto } = (window as unknown as { fitSize(kept: string | null): { unit: number; auto: number } }).fitSize(kept)); };
if (page) fit();
/** A length that is `n` px at the size 100%, for what is drawn by code. */
export const px = (n: number) => n * unit;
export const phone = () => page && root.classList.contains('phone');
/** So little height that text gives way to numbers. */
export const short = () => page && root.classList.contains('short');
/** Little height for a long list. */
export const tight = () => !phone() && innerHeight / unit < 1000;
/** A small plot on a canvas `H` high: it gets the pixels that its box has on the screen, and a pen that draws in px of the size 100%. Returns the pen and the width. */
export function pen(c: HTMLCanvasElement, H: number): [CanvasRenderingContext2D, number] {
  const W = c.clientWidth / unit || 288, k = unit * Math.min(3, devicePixelRatio || 1), g = c.getContext('2d')!; c.style.height = `${H / 10}rem`; c.width = Math.round(W * k); c.height = Math.round(H * k); g.setTransform(k, 0, 0, k, 0, 0); return [g, W];
}
/** Wires the choice in Settings. `changed` draws again what is drawn by code. */
export function startSize(changed: () => void) {
  const e = document.getElementById('size') as HTMLSelectElement, tell = () => { e.value = kept ?? 'auto'; document.getElementById('size-auto')!.textContent = kept ? 'Automatic' : `Automatic (${auto}%)`; }, again = () => { const was = `${unit} ${root.className}`; fit(); tell(); if (`${unit} ${root.className}` !== was) changed(); };
  e.onchange = () => { kept = e.value === 'auto' ? null : e.value; try { if (kept) localStorage.setItem(KEY, kept); else localStorage.removeItem(KEY); } catch { /* private window */ } again(); };
  addEventListener('resize', again); matchMedia('(pointer: coarse)').addEventListener('change', again); tell();
}
