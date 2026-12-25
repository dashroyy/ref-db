// The formula finder while it is in use (src/components/hud/FormulaList.astro): the search, what the reader knows and looks for, and
// the copies. The rules are in src/lib/formulafind.ts. The formulas are in the page; their texts come with /formulas.json.
import { fits, hits, sheetText, type Row } from '../lib/formulafind';

export async function startFinder(root: HTMLElement) {
  const form = root.querySelector('form')!, q = form.elements.namedItem('q') as HTMLInputElement, look = form.elements.namedItem('for') as HTMLInputElement, add = form.elements.namedItem('know') as HTMLInputElement;
  const chips = root.querySelector<HTMLElement>('[data-known]')!, count = root.querySelector<HTMLElement>('[data-count]')!, clear = form.querySelector<HTMLButtonElement>('[type=reset]')!, best = root.querySelector<HTMLElement>('[data-best]')!, none = root.querySelector<HTMLElement>('.fx-none')!;
  const cards = new Map([...root.querySelectorAll<HTMLElement>('article')].map((a) => [a.id, a])), home = new Map([...cards.values()].map((a) => [a, a.parentElement!])), sections = [...root.querySelectorAll<HTMLElement>('section')];
  let know: string[] = [], rows: Row[] = [];

  const args = new URLSearchParams(location.search);
  q.value = args.get('q') ?? ''; look.value = args.get('for') ?? ''; know = (args.get('know') ?? '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12);

  const back = () => { for (const s of sections) for (const a of cards.values()) if (home.get(a) === s) s.append(a); best.hidden = true; };
  const mark = (a: HTMLElement, known: number[], at: number) => a.querySelectorAll<HTMLElement>('[data-sym]').forEach((d) => { const i = +d.dataset.sym!; d.classList.toggle('known', known.includes(i)); d.classList.toggle('look', i === at); });
  let sorted = false;
  const run = () => {
    const ask = q.value.trim(), want = look.value.trim(), rank = !!want || know.length > 0; let n = 0;
    if (rank) {
      const l = rows.filter((r) => hits(r, ask)).map((r, i) => ({ r, i, f: fits(r, want, know) })).filter((x) => x.f).sort((a, b) => a.f!.order - b.f!.order || a.i - b.i); n = l.length;
      for (const s of sections) s.hidden = true; for (const a of cards.values()) a.hidden = true;
      best.hidden = false; best.replaceChildren(...l.map(({ r, f }) => {
        const a = cards.get(r.id)!, need = a.querySelector<HTMLElement>('.fx-need')!, lacks = f!.missing.map((i) => r.syms[i].is.split(/[,:(]/)[0].trim()); a.hidden = false; mark(a, f!.known, f!.look);
        const pick = a.querySelector('select'), at = r.texts.findIndex((t) => t.o === f!.look); if (pick && at >= 0) pick.value = String(at); // the copy gives what the reader looks for
        need.textContent = [f!.solve ? `Turn it round to get the ${r.syms[f!.look].is.split(/[,:(]/)[0].trim()}.` : '', know.length ? (lacks.length ? `You also need: ${lacks.join(', ')}.` : 'You know all that it needs.') : ''].filter(Boolean).join(' '); need.hidden = !need.textContent;
        return a;
      })); sorted = true;
    } else {
      if (sorted) { back(); sorted = false; }
      for (const r of rows) { const a = cards.get(r.id)!, on = hits(r, ask); a.hidden = !on; n += +on; mark(a, [], -1); a.querySelector<HTMLElement>('.fx-need')!.hidden = true; }
      for (const s of sections) s.hidden = !s.querySelector('article:not([hidden])');
    }
    const asked = !!ask || rank; clear.hidden = !asked; none.hidden = n > 0; none.querySelector<HTMLElement>('button')!.dataset.q = ask || want;
    count.textContent = asked ? `${n} of ${rows.length} formulas${rank && n ? ', the nearest first' : ''}` : count.dataset.total!;
    const now = new URLSearchParams(); if (ask) now.set('q', ask); if (want) now.set('for', want); if (know.length) now.set('know', know.join(','));
    try { history.replaceState(null, '', `${location.pathname}${now.size ? `?${now}` : ''}${asked ? '' : location.hash}`); } catch { /* the search works without the address */ }
  };
  const draw = () => {
    chips.replaceChildren(...know.map((w, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.setAttribute('aria-label', `Remove ${w}`); b.addEventListener('click', () => { know.splice(i, 1); draw(); add.focus(); }); return b; }));
    add.placeholder = know.length ? '' : 'pressure'; if (rows.length) run();
  };
  const take = () => { const l = add.value.split(',').map((x) => x.trim()).filter((x) => x && !know.includes(x)); add.value = ''; if (l.length) { know = [...know, ...l].slice(0, 12); draw(); } };
  form.addEventListener('submit', (e) => { e.preventDefault(); take(); });
  form.addEventListener('reset', () => { know = []; setTimeout(() => { draw(); q.focus(); }); });
  q.addEventListener('input', () => run()); look.addEventListener('input', () => run());
  add.addEventListener('keydown', (e) => { if (e.isComposing) return; if (e.key === 'Enter' || (e.key === ',' && add.value.trim())) { e.preventDefault(); take(); } else if (e.key === 'Backspace' && !add.value && know.length) { know.pop(); draw(); } });
  add.addEventListener('input', (e) => { const t = (e as InputEvent).inputType; if (add.value && (!t || t === 'insertReplacementText')) take(); }); // chosen from the list
  add.addEventListener('blur', take);

  // ---- copy
  const spot = (a: HTMLElement) => { let o = a.querySelector<HTMLElement>('.fx-out'); if (!o) { o = document.createElement('div'); o.className = 'fx-out'; o.innerHTML = '<p><span role="status"></span><label hidden>First cell <input value="A1" maxlength="8" spellcheck="false" autocomplete="off" aria-label="Cell where you paste the text" /></label></p><pre tabindex="0" aria-label="The text"></pre>'; a.append(o); } return o; };
  let cell = 'A1';
  const write = async (a: HTMLElement, kind: string) => {
    const r = rows.find((x) => x.id === a.id)!, t = r.texts[+(a.querySelector<HTMLSelectElement>('.fx-copy select')?.value ?? 0)], out = spot(a), say = out.querySelector('[role=status]')!, label = out.querySelector('label')!, field = label.querySelector('input')!;
    const text = kind === 'tex' ? r.tex : kind === 'py' ? t.py : sheetText(t.sheet, cell);
    out.dataset.kind = kind; label.hidden = kind !== 'sheet'; if (document.activeElement !== field) field.value = cell; out.querySelector('pre')!.textContent = text.trimEnd();
    a.querySelectorAll('[data-copy]').forEach((b) => b.setAttribute('aria-expanded', String((b as HTMLElement).dataset.copy === kind)));
    let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; }
    say.textContent = !ok ? 'The browser did not permit the copy. Select the text here.' : kind === 'sheet' ? `Copied. Paste it into the cell ${cell}.` : 'Copied.';
  };
  root.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-copy]'); if (b) write(b.closest('article')!, b.dataset.copy!); });
  root.addEventListener('change', (e) => { const el = e.target as HTMLElement, a = el.closest('article'), out = a?.querySelector<HTMLElement>('.fx-out'); if (!a || !out) return; if (el instanceof HTMLInputElement) cell = /^\s*\$?[a-z]{1,3}\$?[1-9]\d*\s*$/i.test(el.value) ? el.value.trim().toUpperCase().replace(/\$/g, '') : 'A1'; write(a, out.dataset.kind!); if (el instanceof HTMLInputElement) el.value = cell; });

  try { rows = await (await fetch(root.dataset.src!)).json() as Row[]; } catch { return; } // the list is complete without it
  root.querySelectorAll<HTMLElement>('.fx-copy').forEach((c) => { c.hidden = false; });
  // the Tab key stops at a formula only where it is wider than its place; one that is far from the screen is not measured
  const near = new IntersectionObserver((l) => l.forEach(({ target: t, isIntersecting }) => { if (isIntersecting) { if (t.scrollWidth > t.clientWidth + 1) (t as HTMLElement).tabIndex = 0; else t.removeAttribute('tabindex'); } }), { rootMargin: '100% 0px' });
  root.querySelectorAll('.fx-tex').forEach((t) => near.observe(t));
  draw();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
