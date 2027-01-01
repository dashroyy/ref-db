// A round of a quiz in the page: one question at a time, by mouse, finger or keyboard. The rules are in src/lib/quiz/core.ts, the questions stand as data in
// the page of their section (src/components/Quiz.astro), so nothing has to be loaded once the page is there.
import { SLIDER, again, band, check, missing, nextRound, placeOf, readRound, resultText, rights, round, shown, solution, valueAt, withUnit, type Answer } from '../lib/quiz/core';
import { EMPTY, answered, finished, load, save, type Section } from '../lib/quiz/progress';
import type { Question, Quiz } from '../lib/quiz/types';

interface Data { quiz: Quiz; name: string; url: string; pages: Record<string, { t: string; u: string; h: Record<string, string> }>; places: Record<string, Record<string, [number, number]>>; next?: { t: string; u: string } }
const LEVEL = ['', 'Level 1 of 3: know it', 'Level 2 of 3: use it', 'Level 3 of 3: judge it'], ABC = 'ABCDEFGH';
const HOW: Record<Question['kind'], string> = { one: '', many: 'More than one can be right.', order: 'Drag the lines, or use the buttons.', match: 'Give each line its letter.', guess: 'Make a guess first. Do not calculate.', spot: 'Choose a number on the drawing.' };
const plain = (t: string) => { const d = document.createElement('div'); d.innerHTML = t; return d.textContent ?? ''; };
const quot = (t: string) => plain(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function start(root: HTMLElement) {
  const data: Data = JSON.parse(root.querySelector('[data-questions]')!.textContent!), { quiz, pages } = data, phase = quiz.phase;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!, card = $('[data-card]'), live = $('[data-live]'), at = $('[data-at]'), bar = $('[data-bar]'), level = $('[data-level]');
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('motion-off');
  let rec: Section = load()[phase] ?? EMPTY, n = 1, qs: Question[] = [], given: Answer[] = [], i = 0, now: Answer | undefined;
  const oks = () => given.map((a, k) => check(qs[k], a).ok), done = () => i < given.length;
  const keep = () => { rec = { ...rec, now: { n, ids: qs.map((q) => q.id), a: given, at: i } }; const p = load(); p[phase] = rec; save(p); };
  const linkOf = (q: Question) => { const p = pages[q.page]; return `${p.u}${q.at ? `#${q.at}` : ''}`; };
  const passage = (q: Question) => { const p = pages[q.page], h = q.at && p.h[q.at]; return `${p.t}${h ? `: ${h}` : ''}`; };
  const roundUrl = () => `${location.origin}${location.pathname}?n=${n}`;

  // ---------- the parts of a question ----------
  const key = (k: number | string) => `<span class="qz-k" aria-hidden="true">${k}</span>`;
  const body: { [K in Question['kind']]: (q: Extract<Question, { kind: K }>, list: number[]) => string } = {
    one: (q, list) => `<div class="qz-opts" role="group" aria-label="Answers">${list.map((o, k) => `<button type="button" class="qz-o" data-v="${o}">${key(k + 1)}<span>${q.options[o].t}</span><i data-m></i></button>`).join('')}</div>`,
    many: (q, list) => `<div class="qz-opts" role="group" aria-label="Answers">${list.map((o, k) => `<button type="button" class="qz-o many" role="checkbox" aria-checked="false" data-v="${o}">${key(k + 1)}<span>${q.options[o].t}</span><i data-m></i></button>`).join('')}</div>`,
    order: (q, list) => `<p class="qz-end">${q.ends[0]}</p><ol class="qz-row" data-row>${list.map((o) => `<li data-v="${o}" tabindex="0"><span class="qz-grip" aria-hidden="true"><svg viewBox="0 0 10 16"><path d="M2 3h.01M8 3h.01M2 8h.01M8 8h.01M2 13h.01M8 13h.01" /></svg></span><span class="qz-k" data-n aria-hidden="true"></span><span class="t">${q.items[o]}</span><span class="qz-ud"><button type="button" data-go="-1" aria-label="Up: ${quot(q.items[o])}">${ARROW}</button><button type="button" data-go="1" aria-label="Down: ${quot(q.items[o])}">${ARROW}</button></span></li>`).join('')}</ol><p class="qz-end">${q.ends[1]}</p>`,
    match: (q, list) => `<div class="qz-match"><div class="l">${q.pairs.map((p, k) => `<div class="qz-line" role="radiogroup" aria-label="${quot(p[0])}" data-l="${k}"><span class="t">${p[0]}</span><span class="abc">${list.map((o, c) => `<button type="button" role="radio" aria-checked="false" aria-label="${ABC[c]}: ${quot(rights(q)[o])}" tabindex="${c ? -1 : 0}" data-v="${o}">${ABC[c]}</button>`).join('')}</span><span class="was" data-was></span></div>`).join('')}</div><ol class="r">${list.map((o, c) => `<li data-r="${o}"><b>${ABC[c]}</b><span>${rights(q)[o]}</span></li>`).join('')}</ol></div>`,
    guess: (q) => `<div class="qz-guess"><output data-out>Somewhere on this scale</output><div class="track"><div class="hit" data-hit hidden></div><input type="range" min="0" max="${SLIDER}" step="1" value="0" aria-label="Your guess" aria-valuetext="no guess yet" data-slide /><div class="true" data-true hidden></div></div><p class="ends"><span>${withUnit(q.from, q.unit)}</span><span>${withUnit(q.to, q.unit)}</span></p></div>`,
    spot: (q) => `<div class="qz-art"><div class="art" role="img" aria-label="${quot(q.alt)}">${root.querySelector<HTMLTemplateElement>(`template[data-art="${q.art}"]`)?.innerHTML ?? ''}</div><svg class="lead" viewBox="0 0 1000 600" aria-hidden="true">${q.spots.map((s, k) => { const [x, y] = ball(q.art, s); return `<g data-l="${k}"><line x1="${x * 10}" y1="${y * 6}" x2="${s.x * 10}" y2="${s.y * 6}" /><circle cx="${s.x * 10}" cy="${s.y * 6}" r="7" /></g>`; }).join('')}</svg>${q.spots.map((s, k) => { const [x, y] = ball(q.art, s); return `<button type="button" class="qz-pin" data-v="${k}" style="left:${x}%;top:${y}%" aria-label="${k + 1}: ${quot(s.name)}"><span>${k + 1}</span></button>`; }).join('')}</div>`,
  };
  const ball = (art: string, s: { x: number; y: number }) => data.places[art]?.[`${s.x},${s.y}`] ?? [s.x, s.y];

  // ---------- one question ----------
  const head = () => {
    const ok = oks(); at.textContent = i < qs.length ? `Question ${i + 1} of ${qs.length}` : `Round ${n}`; level.textContent = i < qs.length ? LEVEL[qs[i].level] : '';
    bar.innerHTML = qs.map((_, k) => `<li data-s="${k < ok.length ? (ok[k] ? 'ok' : 'no') : ''}"${k === i ? ' data-here' : ''}></li>`).join('');
  };
  const draw = (focus = false) => {
    if (i >= qs.length) return result(focus);
    const q = qs[i], list = shown(q, n); now = q.kind === 'order' ? list : q.kind === 'many' ? [] : q.kind === 'match' ? q.pairs.map(() => -1) : undefined; head();
    card.innerHTML = `<h2 tabindex="-1" data-ask>${q.ask}</h2>${HOW[q.kind] ? `<p class="qz-how">${HOW[q.kind]}</p>` : ''}<div data-body>${(body[q.kind] as (q: Question, l: number[]) => string)(q, list)}</div><div class="qz-say" data-say hidden></div><div class="qz-act">${q.kind === 'one' || q.kind === 'spot' ? '' : '<button type="button" class="qz-go" data-do="check">Check</button>'}<p class="qz-need" data-need></p></div>`;
    card.dataset.kind = q.kind; live.textContent = '';
    if (q.kind === 'order') number();
    if (done()) mark(q, given[i], false); else if (focus) $('[data-ask]').focus({ preventScroll: true });
    if (focus) seen(root, 'start');
  };
  /** Brings a part into view, but only when it is not in view. */
  const seen = (el: HTMLElement, block: 'start' | 'end') => {
    const r = el.getBoundingClientRect(), top = parseFloat(getComputedStyle(root).scrollMarginTop) || 80;
    if (block === 'start' ? r.top < top || r.top > innerHeight * 0.6 : r.bottom > innerHeight) el.scrollIntoView({ block, behavior: still() ? 'auto' : 'smooth' });
  };
  const answer = (a: Answer) => {
    const q = qs[i], need = missing(q, a); if (need) { $('[data-need]').textContent = need; live.textContent = need; return; }
    const v = check(q, a); given = [...given.slice(0, i), a]; rec = answered(rec, q.id, v.ok);
    if (given.length === qs.length) rec = finished(rec, oks().filter(Boolean).length, qs.length, new Date().toISOString().slice(0, 10));
    keep(); mark(q, a, true);
  };
  /** The question after its answer: what was right, what the reader took, and why. */
  const mark = (q: Question, a: Answer, fresh: boolean) => {
    const v = check(q, a), last = i === qs.length - 1; head(); card.dataset.done = v.ok ? 'ok' : 'no';
    const tag = (el: Element | null, s: 'ok' | 'no' | 'miss', word: string) => { if (!el) return; (el as HTMLElement).dataset.s = s; const m = el.querySelector('[data-m]'); if (m) m.textContent = word; };
    card.querySelectorAll<HTMLButtonElement>('[data-body] button').forEach((b) => (b.disabled = true));
    if (q.kind === 'one') { tag(card.querySelector(`[data-v="${a}"]`), v.ok ? 'ok' : 'no', v.ok ? 'Right' : 'Your answer'); if (!v.ok) tag(card.querySelector(`[data-v="${q.options.findIndex((o) => o.right)}"]`), 'ok', 'Right'); }
    if (q.kind === 'many') q.options.forEach((o, k) => { const took = (a as number[]).includes(k), el = card.querySelector(`[data-v="${k}"]`); el?.setAttribute('aria-checked', String(took)); if (o.right) tag(el, took ? 'ok' : 'miss', took ? 'Right' : 'Also right'); else if (took) tag(el, 'no', 'Does not belong'); });
    if (q.kind === 'spot') { tag(card.querySelector(`.qz-pin[data-v="${a}"]`), v.ok ? 'ok' : 'no', ''); if (!v.ok) tag(card.querySelector(`.qz-pin[data-v="${q.spots.findIndex((s) => s.right)}"]`), 'ok', ''); }
    if (q.kind === 'order') {
      const mine = a as number[], row = $('[data-row]'); row.classList.add('done');
      q.items.forEach((_, k) => { const li = row.querySelector<HTMLElement>(`[data-v="${k}"]`)!, was = mine.indexOf(k); row.append(li); li.removeAttribute('tabindex'); li.dataset.s = was === k ? 'ok' : 'no'; li.querySelector('.qz-ud')!.outerHTML = `<i>${was === k ? 'Right' : `You had it at ${was + 1}`}</i>`; }); number();
    }
    if (q.kind === 'match') {
      const r = rights(q), list = shown(q, n);
      q.pairs.forEach((p, k) => { const line = card.querySelector<HTMLElement>(`[data-l="${k}"]`)!, mine = (a as number[])[k], ok = r[mine] === p[1]; line.dataset.s = ok ? 'ok' : 'no'; line.querySelector('.was')!.innerHTML = `<b>${ABC[list.indexOf(ok ? mine : k)]}</b> ${p[1]}${ok ? '' : ` <i>You chose ${ABC[list.indexOf(mine)]}</i>`}`; });
    }
    if (q.kind === 'guess') {
      const [lo, hi] = band(q).map((x) => 100 * placeOf(q, x)), hit = $('[data-hit]'), real = $('[data-true]'), slide = $<HTMLInputElement>('[data-slide]'), x = 100 * placeOf(q, q.answer);
      hit.hidden = real.hidden = false; hit.style.cssText = `left:${lo}%;width:${hi - lo}%`; real.style.left = `${x}%`; real.dataset.side = x > 70 ? 'l' : x < 30 ? 'r' : ''; real.innerHTML = `<span>${withUnit(q.answer, q.unit)}</span>`;
      slide.value = String(Math.round(SLIDER * placeOf(q, a as number))); slide.disabled = true; $('[data-out]').textContent = `Your guess: ${withUnit(a as number, q.unit)}`;
    }
    const spot = q.kind === 'spot' && !v.ok ? ` It is number ${q.spots.findIndex((s) => s.right) + 1}, ${q.spots.find((s) => s.right)!.name}.` : q.kind === 'spot' ? ` Number ${(a as number) + 1} is ${q.spots[a as number].name}.` : '';
    const say = $('[data-say]'); say.hidden = false; say.dataset.kind = v.ok ? 'ok' : 'no';
    say.innerHTML = `<p class="v"><b>${v.say}</b>${spot}</p>${v.remarks.map((r) => `<p class="no">${v.remarks.length > 1 ? `<i>${r.of}</i> ` : ''}${r.say}</p>`).join('')}<p>${q.why}</p><p class="to">Read it: <a href="${linkOf(q)}">${passage(q)}</a></p>`;
    $('.qz-act').innerHTML = `<button type="button" class="qz-go" data-do="next">${last ? 'See the result' : 'Next question'}</button><button type="button" class="qz-quiet" data-do="report" aria-haspopup="dialog">Report an error</button>`;
    if (!fresh) return;
    const best = v.ok || q.kind === 'spot' || q.kind === 'guess' ? '' : ` The right answer: ${plain(solution(q))}.`;
    live.textContent = plain(`${v.say}${spot} ${v.remarks.map((r) => r.say).join(' ')}${best} ${q.why}`);
    $('[data-do="next"]').focus({ preventScroll: true }); requestAnimationFrame(() => seen($('.qz-act'), 'end'));
  };

  // ---------- the end of a round ----------
  const WORDS = (ok: number, of: number) => (ok === of ? 'Nothing to read again. Try a section that is not yours.' : ok >= 0.7 * of ? 'Most of it holds. The rest is below.' : ok >= 0.4 * of ? 'About half. That is what the pages are for.' : 'Better here than on the test stand.');
  const result = (focus: boolean) => {
    const ok = oks(), good = ok.filter(Boolean).length, pagesAgain = again(qs, ok), best = rec.best && rec.rounds > 1 ? ` Your best round in this section: ${Math.round((rec.best / 100) * qs.length)} of ${qs.length}.` : ''; head(); delete card.dataset.done; card.dataset.kind = 'result';
    card.innerHTML = `<h2 tabindex="-1" data-ask>${good} of ${qs.length} right</h2><p class="qz-how">${WORDS(good, qs.length)}${best}</p>
      ${pagesAgain.length ? `<div class="qz-again"><h3>Worth reading again</h3><ul>${pagesAgain.map((q) => `<li><a href="${linkOf(q)}">${passage(q)}</a></li>`).join('')}</ul></div>` : ''}
      <div class="qz-act"><button type="button" class="qz-go" data-do="new">Another round</button><button type="button" data-do="copy">Copy the result</button>${data.next ? `<a class="qz-b" href="${data.next.u}">Next section: ${data.next.t}</a>` : ''}<p class="qz-need" data-need></p></div>
      <h3>The round</h3><ol class="qz-list">${qs.map((q, k) => `<li><details><summary data-s="${ok[k] ? 'ok' : 'no'}"><span class="s">${ok[k] ? 'Right' : 'Not right'}</span><span class="t">${q.ask}</span></summary><div><p><b>${solution(q)}</b></p><p>${q.why}</p><p class="to">Read it: <a href="${linkOf(q)}">${passage(q)}</a></p></div></details></li>`).join('')}</ol>`;
    if (focus) { $('[data-ask]').focus({ preventScroll: true }); seen(root, 'start'); live.textContent = `${good} of ${qs.length} right.`; }
  };

  // ---------- rounds ----------
  const begin = (to: number, focus = false) => {
    n = to; qs = round(quiz, n); given = []; i = 0; keep(); address(); draw(focus);
  };
  const address = () => { try { history.replaceState(history.state, '', `${location.pathname}?n=${n}${location.hash}`); } catch { /* the address stays */ } };
  const fresh = (page?: string) => nextRound(quiz, rec.q, rec.rounds, page);
  const open = () => {
    const ask = new URLSearchParams(location.search), wanted = readRound(ask.get('n')), old = rec.now;
    const same = old && round(quiz, old.n).map((q) => q.id).join() === old.ids.join();
    if (old && same && (wanted === old.n || (!wanted && old.at < old.ids.length && old.a.length))) { n = old.n; qs = round(quiz, n); given = old.a; i = old.at; address(); draw(); return; }
    begin(wanted ?? fresh(ask.get('from') ?? undefined));
  };

  // ---------- what the reader does ----------
  const number = () => $('[data-row]').querySelectorAll('[data-n]').forEach((el, k) => (el.textContent = String(k + 1)));
  const take = () => { now = [...$('[data-row]').children].map((li) => +(li as HTMLElement).dataset.v!); number(); $('[data-need]').textContent = ''; };
  const move = (li: HTMLElement, by: number, focus?: HTMLElement) => {
    const other = by < 0 ? li.previousElementSibling : li.nextElementSibling; if (!other) return;
    if (by < 0) other.before(li); else other.after(li);
    take(); focus?.focus(); live.textContent = `${li.querySelector('.t')!.textContent}: place ${[...li.parentElement!.children].indexOf(li) + 1}`;
  };
  const choose = (line: HTMLElement, b: HTMLButtonElement, focus = false) => {
    const k = +line.dataset.l!, v = +b.dataset.v!, a = [...(now as number[])], old = a.indexOf(v); if (old >= 0 && old !== k) a[old] = -1; a[k] = v; now = a; $('[data-need]').textContent = '';
    card.querySelectorAll<HTMLElement>('.qz-line').forEach((l, m) => l.querySelectorAll<HTMLElement>('[role="radio"]').forEach((x, c) => { const on = a[m] === +x.dataset.v!; x.setAttribute('aria-checked', String(on)); x.tabIndex = on || (a[m] < 0 && !c) ? 0 : -1; x.toggleAttribute('data-used', !on && a.includes(+x.dataset.v!)); }));
    if (focus) b.focus();
  };
  const slide = (el: HTMLInputElement) => { const q = qs[i]; if (q.kind !== 'guess') return; now = valueAt(q, +el.value / SLIDER); const t = withUnit(now, q.unit); $('[data-out]').textContent = t; el.setAttribute('aria-valuetext', t); $('[data-need]').textContent = ''; };
  const toggle = (b: HTMLElement) => { const v = +b.dataset.v!, a = now as number[], on = !a.includes(v); now = on ? [...a, v] : a.filter((x) => x !== v); b.setAttribute('aria-checked', String(on)); $('[data-need]').textContent = ''; };
  const pick = (b: HTMLElement) => { const q = qs[i]; if (q.kind === 'many') toggle(b); else answer(+b.dataset.v!); };
  const next = () => { i++; keep(); delete card.dataset.done; draw(true); };

  root.addEventListener('click', async (e) => {
    const t = e.target as Element, b = t.closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    if (b.matches('.qz-o, .qz-pin')) return pick(b);
    if (b.dataset.go) return move(b.closest('li')!, +b.dataset.go, b);
    if (b.matches('[role="radio"]')) return choose(b.closest<HTMLElement>('.qz-line')!, b);
    const what = b.dataset.do, need = root.querySelector<HTMLElement>('[data-need]');
    if (what === 'check') answer(now as Answer);
    if (what === 'next') next();
    if (what === 'new') begin(fresh(), true);
    if (what === 'copy') {
      const text = resultText(data.name, oks(), n, roundUrl()); let said = 'Copied, with the link of this round.';
      try { await navigator.clipboard.writeText(text); } catch { said = `Copy it by hand: ${text}`; }
      need!.textContent = said; live.textContent = said;
    }
    if (what === 'report') {
      const q = qs[i], page = `${location.origin}${location.pathname}`;
      (await import('./report')).openReport({ kind: 'Question', name: plain(q.ask), detail: q.id, page, link: roundUrl(), values: [['Question', [{ k: 'Right answer', v: plain(solution(q)), d: '' }, { k: 'Why', v: plain(q.why), d: '' }]]] });
    }
  });
  root.addEventListener('input', (e) => { const el = e.target as HTMLInputElement; if (el.matches('[data-slide]')) slide(el); });
  // a push on the slider where it already stands is a guess too
  root.addEventListener('pointerup', (e) => { const el = e.target as HTMLInputElement; if (el.matches?.('[data-slide]') && !el.disabled) slide(el); });

  // the keys: 1 to 9 take an answer or a line, the arrows go through them, Enter checks and goes on
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || i >= qs.length) return;
    const el = document.activeElement as HTMLElement | null, inside = !!el && root.contains(el), q = qs[i];
    if (el && !inside && el !== document.body) return; if (document.querySelector('dialog[open]')) return;
    if (e.repeat && (e.key === 'Enter' || /^\d$/.test(e.key))) { if (inside) e.preventDefault(); return; }
    if (done()) { if (e.key === 'Enter' && !el?.closest('a, button')) { e.preventDefault(); next(); } return; }
    const list = [...card.querySelectorAll<HTMLElement>('.qz-o, .qz-pin, [data-row] > li, .qz-line')], k = /^[1-9]$/.test(e.key) ? +e.key - 1 : -1;
    if (k >= 0 && list[k]) { e.preventDefault(); const t = list[k]; if (q.kind === 'order') t.focus(); else if (q.kind === 'match') t.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')!.focus(); else { t.focus({ preventScroll: true }); pick(t); } return; }
    if (e.key === 'Enter' && (inside || el === document.body) && !el!.matches('a, .qz-act button, .qz-ud button') && !(q.kind === 'one' || q.kind === 'spot')) { e.preventDefault(); answer(now as Answer); return; }
    if (!inside) return;
    const line = el!.closest<HTMLElement>('.qz-line');
    if (line && q.kind === 'match') {
      const all = [...line.querySelectorAll<HTMLButtonElement>('[role="radio"]')], letter = ABC.indexOf(e.key.toUpperCase());
      if (e.key.length === 1 && letter >= 0 && all[letter]) { e.preventDefault(); choose(line, all[letter], true); return; }
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, up = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, on = all.indexOf(el as HTMLButtonElement);
      if (by && on >= 0) { e.preventDefault(); choose(line, all[(on + by + all.length) % all.length], true); }
      if (up) { e.preventDefault(); const l = list[list.indexOf(line) + up]; l?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus(); }
      return;
    }
    const by = e.key === 'ArrowDown' || (e.key === 'ArrowRight' && q.kind !== 'order') ? 1 : e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && q.kind !== 'order') ? -1 : 0;
    if (!by || el!.matches('[data-slide], a')) return;
    const li = el!.closest<HTMLElement>('[data-row] > li'); e.preventDefault();
    if (li) { move(li, by, el!); return; }
    if (q.kind === 'match' || q.kind === 'guess') { (card.querySelector<HTMLElement>('[role="radio"][tabindex="0"], [data-slide]'))?.focus(); return; }
    const on = list.indexOf(el!); list[on < 0 ? (by > 0 ? 0 : list.length - 1) : (on + by + list.length) % list.length]?.focus();
  });

  // dragging a line: by the grip with a finger, so that the page still scrolls; anywhere on the line with a mouse
  root.addEventListener('pointerdown', (e) => {
    const t = e.target as Element, li = t.closest<HTMLElement>('[data-row]:not(.done) > li'); if (!li || t.closest('button') || e.button || (e.pointerType !== 'mouse' && !t.closest('.qz-grip'))) return;
    e.preventDefault(); li.focus({ preventScroll: true }); const row = li.parentElement!; let y0 = e.clientY; li.classList.add('drag'); li.setPointerCapture(e.pointerId);
    const drag = (m: PointerEvent) => {
      const prev = li.previousElementSibling as HTMLElement | null, foll = li.nextElementSibling as HTMLElement | null, d = m.clientY - y0, top = li.offsetTop;
      // the neighbour goes round the line: a line that leaves its place in the document would lose the pointer
      if (prev && d < -(prev.offsetHeight / 2 + 2)) li.after(prev); else if (foll && d > foll.offsetHeight / 2 + 2) li.before(foll);
      if (li.offsetTop !== top) { y0 += li.offsetTop - top; number(); }
      li.style.transform = `translateY(${m.clientY - y0}px)`;
    };
    const end = () => { li.classList.remove('drag'); li.style.transform = ''; li.removeEventListener('pointermove', drag); if (row.isConnected && !done()) take(); };
    li.addEventListener('pointermove', drag); li.addEventListener('lostpointercapture', end, { once: true });
  });

  open(); root.dataset.ready = '';
}
const ARROW = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 8l4-4 4 4" /></svg>';
