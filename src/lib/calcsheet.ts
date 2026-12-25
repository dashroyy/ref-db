// A calculation on paper: what a checker needs to repeat it. The inputs, the results, the notes of the tool, the formulas of the
// page, the saved cases, the date and the link that opens the same case. No DOM here, so that the rules can be tested;
// src/scripts/calcsheet.ts reads the page and prints.
import { compare, type Case, type Reading } from './calccases.ts';

export interface Sheet {
  title: string; page: string; url: string; date: string;
  inputs: Reading[]; results: Reading[]; notes: { text: string; bad?: boolean }[]; method: string;
  /** Markup from the page itself: the drawings of the tool, and the formulas with the heading that they stand under. */
  figures?: string[]; formulas?: { under: string; html: string }[]; cases?: Case[];
}
/** The place of a sheet in a design note (src/lib/designnote.ts). `remark` is markup with its text escaped. */
export interface Place { note: string; id: string; place: string; standing: { bad: boolean; text: string }[]; remark: string; left: string }
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const blank = (v: string) => v || '<span class="cs-no">blank</span>';

export function sheetHtml(s: Sheet, of?: Place): string {
  const rows = (l: Reading[]) => l.map((r) => `<tr><th scope="row">${esc(r.k)}</th><td>${blank(esc(r.v))}${r.d ? `<small>${esc(r.d)}</small>` : ''}</td></tr>`).join('');
  const cases = (s.cases?.length ?? 0) > 1 ? compare(s.cases!) : null, under = new Map<string, string[]>();
  for (const f of s.formulas ?? []) under.set(f.under, [...(under.get(f.under) ?? []), f.html]);
  const head = of ? `<header id="${esc(of.id)}"><p><b>${esc(of.note)}</b></p><p>${esc(of.place)}</p></header>` : `<header><p><b>REF·DB</b> Calculation sheet</p><p>${esc(s.date)}</p></header>`;
  const by = of ? `${of.standing.map((x) => `<p class="nd-now${x.bad ? ' bad' : ''}">${esc(x.text)}</p>`).join('')}${of.left ? `<p class="nd-now bad">The link does not carry: ${esc(of.left)}.</p>` : ''}${of.remark ? `<section class="nd-text"><h2>Remarks</h2>${of.remark}</section>` : ''}`
    : `<dl class="cs-by">${['Project or part', 'Reference', 'Prepared by', 'Checked by'].map((x) => `<div><dt>${x}</dt><dd></dd></div>`).join('')}</dl>`;
  return `${head}
    <h1>${esc(s.title)}</h1><p class="cs-from">From the page ${esc(s.page)}${of && s.date ? `, ${esc(s.date)}` : ''}. Open this case again: <a href="${esc(s.url)}">${esc(s.url)}</a></p>
    ${by}
    <div class="cs-two"><section><h2>Inputs</h2><table><tbody>${rows(s.inputs)}</tbody></table></section><section><h2>Results</h2><table><tbody>${rows(s.results)}</tbody></table></section></div>
    ${s.notes.length ? `<section><h2>Notes of the tool</h2><ul>${s.notes.map((n) => `<li${n.bad ? ' class="bad"' : ''}>${esc(n.text)}</li>`).join('')}</ul></section>` : ''}
    ${s.figures?.length ? `<section class="cs-fig">${s.figures.join('')}</section>` : ''}
    ${cases ? `<section><h2>Saved cases</h2><table class="cs-cases"><thead><tr><th></th>${s.cases!.map((c) => `<th scope="col">${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${[...cases.inputs, ...cases.results].map((r) => `<tr><th scope="row">${esc(r.k)}</th>${r.v.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>` : ''}
    ${under.size ? `<section class="cs-math"><h2>Formulas of the page</h2>${[...under].map(([h, l]) => `<div><h3>${esc(h)}</h3>${l.join('')}</div>`).join('')}</section>` : ''}
    <section class="cs-end">${s.method ? `<p><b>Method and limits.</b> ${esc(s.method)}</p>` : ''}<p>Screening values for early design. Verify them against the governing standard and approved data before release.</p></section>`;
}
