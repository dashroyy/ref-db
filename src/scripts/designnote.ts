// The page of the design note while it is in use (src/components/hud/DesignNote.astro). The document for paper stands ready in the
// page at all times, so the print command of the browser gives the same as the button. Rules and markup: src/lib/designnote.ts.
import { clean, day, differ, documentParts, emptyNote, esc, fileName, margins, marginTable, move, standing, unequalTable, type Note, type NoteSheet } from '../lib/designnote';
import type { Reading } from '../lib/calccases';
import { formulasOf } from './calcsheet';
import { load, onOther, save } from './notestore';

export function startNote(root: HTMLElement) {
  const one = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!, head = one<HTMLFormElement>('.dn-head'), list = one<HTMLOListElement>('.dn-list'), say = one('.dn-say'), file = one<HTMLInputElement>('[type=file]'), html = document.documentElement;
  let n = load(), last: Note | null = null, busy = false; const open = new Set<string>();
  const tell = (t: string, undo = false) => {
    say.textContent = t; if (!undo) { last = null; return; }
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.addEventListener('click', () => { if (last) { n = last; keep(); draw(); fields(); tell('The note is as it was.'); } }); say.append(b);
  };
  const keep = () => { if (!save(n)) tell('This browser did not store the change: its storage is full or not permitted. Save a copy of the note.'); paper(); };

  // ---- the list
  const rows = (l: Reading[]) => `<table><tbody>${l.map((r) => `<tr><th scope="row">${esc(r.k)}</th><td>${esc(r.v) || '<small>blank</small>'}${r.d ? `<small>${esc(r.d)}</small>` : ''}</td></tr>`).join('')}</tbody></table>`;
  const row = (s: NoteSheet, i: number) => {
    const m = margins([s]), least = m.length ? m.reduce((a, b) => (b.x < a.x ? b : a)) : null, first = s.results[0], fact = least ? `${least.k} ${least.v}` : first ? `${first.k} ${first.v}` : '', at = `${s.link.split('?')[0]}?calc=${s.calc}&note=${s.id}`;
    return `<li data-id="${esc(s.id)}"><span class="n">${i + 1}</span><div><h3>${esc(s.title)}</h3><p class="from">${[esc(s.page), esc(day(s.at)), esc(fact)].filter(Boolean).join(' · ')}</p>
      ${standing(s).map((x) => `<p class="now${x.bad ? ' bad' : ''}">${esc(x.text)}</p>`).join('')}
      ${s.later ? '<p class="now"><button type="button" data-act="new">Use the new values</button><button type="button" data-act="old">Keep the sheet as it is</button></p>' : s.checked?.diff.length ? '<p class="now"><button type="button" data-act="fresh">Use the new results</button></p>' : ''}
      <textarea rows="1" maxlength="6000" data-remark aria-label="Remark on sheet ${i + 1}" placeholder="Remark">${esc(s.remark)}</textarea>
      <details${open.has(s.id) ? ' open' : ''}><summary>Inputs and results</summary><div class="two"><div><h4>Inputs</h4>${rows(s.inputs)}</div><div><h4>Results</h4>${rows(s.results)}</div></div></details></div>
      <div class="act"><button type="button" data-by="-1" aria-label="Move sheet ${i + 1} up"${i ? '' : ' disabled'}>↑</button><button type="button" data-by="1" aria-label="Move sheet ${i + 1} down"${i < n.sheets.length - 1 ? '' : ' disabled'}>↓</button><a href="${esc(at)}" aria-label="Open sheet ${i + 1} in its calculator">Open</a><button type="button" data-act="drop" aria-label="Remove sheet ${i + 1}">Remove</button></div></li>`;
  };
  const table = (k: string, t: string) => { const s = one(`[data-${k}]`); s.hidden = !t; s.querySelector('.dn-t')!.innerHTML = t; };
  const draw = () => {
    list.innerHTML = n.sheets.map(row).join(''); list.hidden = !n.sheets.length; one('.dn-none').hidden = !!n.sheets.length; table('margins', marginTable(n)); table('unequal', unequalTable(n));
    root.querySelectorAll<HTMLButtonElement>('[data-do="print"], [data-do="check"]').forEach((b) => (b.disabled = !n.sheets.length || busy)); root.querySelectorAll<HTMLButtonElement>('[data-do="open"], [data-do="new"], .dn-list button').forEach((b) => { if (busy) b.disabled = true; });
  };
  const KEYS = ['title', 'ref', 'rev', 'author', 'remarks'] as const, TICKS = ['figures', 'formulas'] as const, tick = (k: string) => one<HTMLInputElement>(`[name="${k}"]`);
  const fields = () => { for (const k of KEYS) (head.elements.namedItem(k) as HTMLInputElement).value = n[k]; for (const k of TICKS) tick(k).checked = n[k]; };

  // ---- the document for paper
  const known = new Map<string, { page: string; formulas: { under: string; html: string }[] }>(); let wait = 0;
  const where = () => [...new Map(n.sheets.map((s) => [s.link.split('?')[0], s.page]))];
  const build = () => {
    document.querySelectorAll('body > .calc-sheet').forEach((x) => x.remove()); if (!n.sheets.length) { delete html.dataset.sheet; return; }
    const parts = documentParts(n, { origin: location.origin, date: day(new Date().toISOString()), math: where().map(([p]) => known.get(p)).filter((x) => x !== undefined) });
    document.body.prepend(...parts.map((h) => { const a = document.createElement('article'); a.className = 'calc-sheet sl-markdown-content'; a.innerHTML = h; return a; })); html.dataset.sheet = '';
  };
  /** The formulas come from the pages of the site as they are now. The note does not store them. */
  const learn = async () => { if (n.formulas) await Promise.all(where().filter(([p]) => !known.has(p)).map(async ([p, page]) => { try { const r = await fetch(p); if (r.ok) known.set(p, { page, formulas: formulasOf(new DOMParser().parseFromString(await r.text(), 'text/html'), page) }); } catch { /* the note prints without them */ } })); build(); };
  const paper = () => { clearTimeout(wait); wait = window.setTimeout(learn, 250); };
  let name = ''; addEventListener('beforeprint', () => { if (!n.sheets.length) return; clearTimeout(wait); build(); name = document.title; document.title = fileName(n); }); addEventListener('afterprint', () => { if (name) document.title = name; name = ''; });

  // ---- working a sheet out again: its calculator opens in a frame that nobody sees, with the inputs of the sheet
  const again = async (s: NoteSheet, later = false): Promise<NoteSheet | null> => {
    const f = document.createElement('iframe'); f.className = 'dn-frame'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.src = `${s.link.split('?')[0]}?calc=${s.calc}&note=${s.id}${later ? '&values=new' : ''}`;
    try {
      const loaded = new Promise((ok, no) => { f.addEventListener('load', ok); setTimeout(no, 20_000); }); document.body.append(f); await loaded;
      const calc = f.contentDocument?.querySelector<HTMLElement>(`.calc.${CSS.escape(s.calc)}`); if (!calc) return null;
      for (let i = 0; i < 100 && calc.dataset.set === undefined; i++) await new Promise((ok) => setTimeout(ok, 50));
      if (calc.dataset.set !== '0') return null;
      const ask: { sheet?: Promise<NoteSheet> } = {}, Ev = (f.contentWindow as Window & typeof globalThis).CustomEvent; calc.dispatchEvent(new Ev('refdb:sheet', { detail: ask })); return (await ask.sheet) ?? null;
    } catch { return null; } finally { f.remove(); }
  };
  const put = (id: string, f: (s: NoteSheet) => NoteSheet) => { n = clean({ ...n, sheets: n.sheets.map((s) => (s.id === id ? f(s) : s)) }); };
  const work = async (f: () => Promise<void>) => { if (busy) return; busy = true; draw(); try { await f(); } finally { busy = false; keep(); draw(); } };
  const check = () => work(async () => {
    let same = 0, other = 0; const lost: number[] = [], all = n.sheets.map((s) => s.id);
    for (const [i, id] of all.entries()) {
      tell(`Working out sheet ${i + 1} of ${all.length}`); const s = n.sheets.find((x) => x.id === id); if (!s) continue;
      const now = await again(s); if (!now || !(s.results.length + now.results.length)) { lost.push(i + 1); continue; } // a sheet with only a drawing has nothing to compare
      const diff = differ(s.results, now.results); if (diff.length) other++; else same++; put(id, (x) => ({ ...x, checked: { at: now.at, diff } })); keep(); draw();
    }
    tell([same ? `${same} ${same === 1 ? 'sheet gives' : 'sheets give'} the same results.` : '', other ? `${other} ${other === 1 ? 'sheet gives' : 'sheets give'} other results.` : '', lost.length ? `Not worked out: sheet ${lost.join(', ')}. Open it in its calculator.` : ''].filter(Boolean).join(' '));
  });
  const renew = (s: NoteSheet, later: boolean) => work(async () => {
    tell('Working out the sheet'); const old = n, now = await again(s, later); if (!now) { tell('The calculator did not take all inputs. Open the sheet in its calculator.'); return; }
    put(s.id, (x) => ({ ...now, id: x.id, remark: x.remark })); last = old; tell('The sheet is up to date.', true);
  });

  // ---- what the reader does
  head.addEventListener('submit', (e) => e.preventDefault());
  head.addEventListener('input', (e) => { const f = e.target as HTMLInputElement; n = { ...load(), [f.name]: f.value }; keep(); });
  for (const k of TICKS) tick(k).addEventListener('change', () => { n = { ...load(), [k]: tick(k).checked }; keep(); });
  list.addEventListener('input', (e) => { const f = e.target as HTMLTextAreaElement, id = f.closest('li')!.dataset.id!; if (f.dataset.remark !== undefined) { put(id, (s) => ({ ...s, remark: f.value })); keep(); } });
  list.addEventListener('toggle', (e) => { const d = e.target as HTMLDetailsElement, id = d.closest('li')!.dataset.id!; if (d.open) open.add(id); else open.delete(id); }, true);
  list.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'), id = b?.closest('li')?.dataset.id, s = n.sheets.find((x) => x.id === id); if (!b || !s || !id) return;
    const i = n.sheets.indexOf(s);
    if (b.dataset.by) { n = { ...n, sheets: move(n.sheets, id, +b.dataset.by) }; keep(); draw(); const li = list.querySelector(`[data-id="${CSS.escape(id)}"]`)!, again1 = li.querySelector<HTMLButtonElement>(`[data-by="${b.dataset.by}"]`)!; (again1.disabled ? li.querySelector<HTMLButtonElement>('[data-by]:not(:disabled)') : again1)?.focus(); tell(`${s.title} is sheet ${n.sheets.findIndex((x) => x.id === id) + 1} now.`); }
    if (b.dataset.act === 'drop') { const old = n; n = { ...n, sheets: n.sheets.filter((x) => x.id !== id) }; last = old; keep(); draw(); tell(`Sheet ${i + 1}, ${s.title}, is removed.`, true); say.querySelector('button')?.focus(); }
    if (b.dataset.act === 'new') renew(s, true); if (b.dataset.act === 'fresh') renew(s, false);
    if (b.dataset.act === 'old') { put(id, (x) => ({ ...x, later: undefined })); keep(); draw(); tell('The sheet keeps its values.'); }
  });
  root.addEventListener('click', async (e) => {
    const k = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do; if (!k) return;
    if (k === 'print') { clearTimeout(wait); await learn(); await document.fonts.ready; print(); }
    if (k === 'check') check(); if (k === 'open') file.click();
    if (k === 'save') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(n)], { type: 'application/json' })); a.download = `${fileName(n)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); tell(`Saved as ${a.download}.`); }
    if (k === 'new') { const old = n; n = { ...emptyNote(), author: n.author }; last = old; keep(); draw(); fields(); tell('This is a new note.', true); }
  });
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; file.value = ''; if (!f) return; let x: Note;
    try { if (f.size > 20_000_000) throw new Error(); x = clean(JSON.parse(await f.text())); if (!x.sheets.length && !x.title) throw new Error(); } catch { tell(`${f.name} is not a copy of a design note.`); return; }
    const old = n; n = x; last = old; keep(); draw(); fields(); tell(`${f.name} is open: ${x.sheets.length} ${x.sheets.length === 1 ? 'sheet' : 'sheets'}.`, true);
  });
  const fresh = () => { if (busy) return; const at = document.activeElement; if (at instanceof HTMLElement && root.contains(at) && /^(INPUT|TEXTAREA)$/.test(at.tagName)) { n = { ...n, sheets: load().sheets }; paper(); return; } n = load(); draw(); fields(); paper(); };
  onOther(fresh); addEventListener('pageshow', (e) => { if (e.persisted) fresh(); }); // the Back button shows the page as it was
  head.hidden = false; one('.dn-bar').hidden = false; draw(); fields(); paper();
}
