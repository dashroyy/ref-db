// Prints one calculation: reads the tool and its page, builds the sheet (src/lib/calcsheet.ts), prints it alone, and removes it.
// The bar of the calculators (CalcCases.astro) loads this file at the first use. The rules for paper are in src/styles/print.css.
import { sheetHtml, type Sheet } from '../lib/calcsheet';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The drawings of the tool as they are now, at most three. */
export const drawingsOf = (calc: HTMLElement) => [...calc.querySelectorAll<SVGSVGElement>('svg')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 180 && r.height > 60 && !x.closest('button, .cc-panel'); }).slice(0, 3);
/** The formulas of the text of a page, each under its heading. The design note reads them from a page that is not open. */
export function formulasOf(doc: Document, page: string): { under: string; html: string }[] {
  let under = page; const out: { under: string; html: string }[] = [];
  doc.querySelectorAll('.sl-markdown-content :is(h2, h3, .katex-display)').forEach((el) => { if (el.closest('.calc')) return; if (/^H\d$/.test(el.tagName)) under = text(el); else if (!/worked example/i.test(under)) out.push({ under, html: el.outerHTML }); });
  return out.slice(0, 14);
}
/** What the page and the tool say about the calculation. */
export function readTool(calc: HTMLElement): Pick<Sheet, 'page' | 'notes' | 'method'> {
  const notes = [...calc.querySelectorAll<HTMLElement>('[data-notes] li')].filter((x) => x.offsetParent).map((x) => ({ text: text(x), bad: x.classList.contains('bad') }));
  return { page: text(document.querySelector('main h1')), notes, method: text(calc.querySelector('.calc-foot')).replace(/^Method\.\s*/, '') };
}

export function printSheet(calc: HTMLElement, s: Pick<Sheet, 'title' | 'url' | 'inputs' | 'results' | 'cases'>) {
  const tool = readTool(calc), figures = drawingsOf(calc).map((x) => x.outerHTML), sheet = document.createElement('article'); sheet.className = 'calc-sheet sl-markdown-content';
  sheet.innerHTML = sheetHtml({ ...s, ...tool, figures, formulas: formulasOf(document, tool.page), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) });
  // the first element of the body: a gradient or a hatch in a drawing is then taken from this copy and not from the hidden page
  document.body.prepend(sheet); document.documentElement.dataset.sheet = '';
  const name = document.title; document.title = `${s.title.split(':')[0]}, calculation sheet`; // the browser offers it as the name of the PDF
  addEventListener('afterprint', () => { sheet.remove(); delete document.documentElement.dataset.sheet; document.title = name; }, { once: true });
  print();
}
