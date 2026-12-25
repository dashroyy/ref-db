// A phone shows the inputs or the results of a calculator, not both. While the inputs are on the screen and the main result is not,
// a strip at the bottom shows that result, and a tap goes to all of them. CalcCases.astro loads this file on a narrow screen only.
export function resultStrip(calc: HTMLElement) {
  const form = calc.querySelector('form'); if (!form) return;
  const main = () => { const all = [...calc.querySelectorAll<HTMLElement>('.readout')].filter((r) => r.offsetParent); return all.find((r) => r.classList.contains('primary')) ?? all[0] ?? calc.querySelector<HTMLElement>('[data-verdict]') ?? undefined; }; // data-verdict: one sentence in place of a main result
  const strip = document.createElement('button'); strip.type = 'button'; strip.className = 'cc-strip'; strip.hidden = true; strip.innerHTML = '<span></span><b></b><i>All results</i>'; calc.append(strip);
  const part = (r: HTMLElement, s: string) => { const c = r.querySelector(s)?.cloneNode(true) as HTMLElement | undefined; const small = c?.querySelector('small')?.textContent?.trim() ?? ''; c?.querySelectorAll('small').forEach((x) => x.remove()); return [(c?.textContent ?? '').replace(/\s+/g, ' ').trim(), small]; };
  let due = 0;
  const draw = () => {
    due = 0; const r = main(), f = form.getBoundingClientRect(), h = innerHeight, at = r?.getBoundingClientRect();
    const on = !!r && !!at && f.top < h * 0.6 && f.bottom > h * 0.25 && (at.top > h - 60 || at.bottom < 110);
    strip.hidden = !on; if (!on) return;
    const said = r.matches('[data-verdict]'), [v, u] = said ? [r.querySelector('.v')?.textContent ?? '', ''] : part(r, 'dd'), unit = u.split(/\s|·/)[0];
    strip.querySelector('span')!.textContent = said ? r.dataset.verdict! : part(r, 'dt')[0]; strip.querySelector('b')!.textContent = `${v}${/\d$/.test(v) && unit && unit.length < 7 ? ` ${unit}` : ''}`;
    for (const k of ['ok', 'warn', 'bad']) strip.classList.toggle(k, r.classList.contains(k));
  };
  const ask = (ms = 0) => { if (!due) due = window.setTimeout(() => requestAnimationFrame(draw), ms); };
  addEventListener('scroll', () => ask(80), { passive: true }); calc.addEventListener('input', () => ask(250)); calc.addEventListener('change', () => ask(250)); calc.addEventListener('click', () => ask(250));
  strip.addEventListener('click', () => { const r = main(); r?.scrollIntoView({ block: 'center' }); });
}
