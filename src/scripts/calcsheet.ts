// Prints one calculation: reads the tool and its page, builds the sheet (src/lib/calcsheet.ts), prints it alone, and removes it.
// The bar of the calculators (CalcCases.astro) loads this file at the first use. The rules for paper are in src/styles/print.css.
import { sheetHtml, type Sheet } from '../lib/calcsheet';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

export function printSheet(calc: HTMLElement, s: Pick<Sheet, 'title' | 'url' | 'inputs' | 'results' | 'cases'>) {
  const page = text(document.querySelector('main h1')), shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 180 && r.height > 60; };
  // the drawings of the tool as they are now, at most three
  const figures = [...calc.querySelectorAll<SVGSVGElement>('svg')].filter((x) => shown(x) && !x.closest('button, .cc-panel')).slice(0, 3).map((x) => x.outerHTML);
  // the formulas of the text, each under its heading
  let under = page; const formulas: Sheet['formulas'] = [];
  document.querySelectorAll('.sl-markdown-content :is(h2, h3, .katex-display)').forEach((el) => { if (el.closest('.calc')) return; if (/^H\d$/.test(el.tagName)) under = text(el); else if (!/worked example/i.test(under)) formulas.push({ under, html: el.outerHTML }); });
  const notes = [...calc.querySelectorAll<HTMLElement>('[data-notes] li')].filter((x) => x.offsetParent).map((x) => ({ text: text(x), bad: x.classList.contains('bad') }));
  const foot = calc.querySelector('.calc-foot'), sheet = document.createElement('article'); sheet.className = 'calc-sheet sl-markdown-content';
  sheet.innerHTML = sheetHtml({ ...s, page, notes, figures, formulas: formulas.slice(0, 14), method: text(foot).replace(/^Method\.\s*/, ''), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) });
  // the first element of the body: a gradient or a hatch in a drawing is then taken from this copy and not from the hidden page
  document.body.prepend(sheet); document.documentElement.dataset.sheet = '';
  const name = document.title; document.title = `${s.title.split(':')[0]}, calculation sheet`; // the browser offers it as the name of the PDF
  addEventListener('afterprint', () => { sheet.remove(); delete document.documentElement.dataset.sheet; document.title = name; }, { once: true });
  print();
}
