// The list of the formulas: the LaTeX of each page, in its order, with the meanings of src/data/formulas.ts. The formula finder
// (src/components/hud/FormulaList.astro), the search and tests/formulas.test.ts use it. It stops where the two do not agree.
import { FORMULAS, NOT_LISTED, type FormulaDef } from '../data/formulas.ts';
import { TOOLS } from '../data/tools.ts';
import type { Entry } from './lookup.ts';
import { route } from '../data/zones.mjs';
import { anchor } from './lookupdata.ts';
import { codeName, equations, inputs, plainSym, pythonText, sheetParts, symbolsIn, toText, type Node, type Sym, type Written } from './formula.ts';
import type { Row } from './formulafind.ts';

/** An equation that a reader can copy as text. `n` is its number in the entry: 1, 2 or 1.2. */
export interface Offer { n: number; out: Sym; expr: Node; in: Sym[] }
export interface Formula {
  id: string; name: string; say: string; tex: string;
  page: string; topic: string; phase: string; under: string; link: string;
  tool: { id: string; title: string; link: string } | null;
  syms: Sym[]; offers: Offer[]; def: FormulaDef;
  /** the results and what each one needs, as places in `syms` */
  eqs: { o: number; i: number[] }[];
}

/** The display formulas of a page, each with the heading that it stands under. */
export function displayed(text: string): { tex: string; under: string }[] {
  let under = ''; const out: { tex: string; under: string }[] = [];
  for (const m of text.replace(/^---\n[\s\S]*?\n---\n/, '').matchAll(/^#{2,3} ([^\n]*)$|\$\$([\s\S]+?)\$\$/gm)) {
    if (m[2] === undefined) under = m[1].trim(); else out.push({ tex: m[2].trim().replace(/\s+/g, ' '), under });
  }
  return out;
}
const symbol = (tex: string, said: string): Sym => {
  const [is, unit = '', eg = '', code = ''] = said.split('|');
  return { tex, is, unit, code: code || codeName(tex), ...(eg ? { eg: +eg } : {}) };
};
const idOf = (name: string) => `f-${name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** `pages`: the text of each page by its folder/name. */
export function formulaList(pages: Map<string, string>): Formula[] {
  const zones = route().filter((z) => z.slug), stop = (page: string, why: string): never => { throw new Error(`src/data/formulas.ts, ${page}: ${why}`); };
  for (const [page, text] of pages) if (!NOT_LISTED.includes(page) && displayed(text).length && !FORMULAS.some((f) => f.page === page)) stop(page, 'the page has formulas, and no entry says what they mean');
  const place = new Map(zones.map((z, i) => [z.slug, i]));
  return [...FORMULAS].sort((a, b) => place.get(a.page)! - place.get(b.page)!).flatMap((p) => {
    const zone = zones.find((z) => z.slug === p.page) ?? stop(p.page, 'no such page'), shown = displayed(pages.get(p.page) ?? '');
    if (shown.length !== p.list.length) stop(p.page, `the page has ${shown.length} formulas, and the list has ${p.list.length}`);
    return p.list.map((def, i): Formula => {
      const { tex, under } = shown[i]; if (!tex.startsWith(def.is)) stop(p.page, `formula ${i + 1} is "${tex.slice(0, 60)}", and the list expects "${def.is}"`);
      const all = Object.entries({ ...p.sym, ...def.sym }).filter(([, s]) => s).map(([t, s]) => symbol(t, s)), { used, unknown } = symbolsIn(tex, all, def.skip?.split(' '));
      if (unknown.length) stop(p.page, `"${def.name}" does not say what ${unknown.join(', ')} means`);
      const eqs = equations(tex, all), place = (s: Sym) => used.indexOf(s), found: Formula['eqs'] = [];
      // the search needs to know what a formula gives and what it takes, also where it cannot be calculated: then it takes all other letters
      for (const e of eqs) if (typeof e !== 'string') for (const r of e.rhs) { const i = typeof r === 'string' ? used.filter((s) => s !== e.out).map(place) : inputs(r).map(place); if (i.length) found.push({ o: place(e.out), i }); }
      if (!found.length) found.push({ o: 0, i: used.map((_, j) => j).slice(1) });
      const offers = (def.calc ?? []).map((n): Offer => {
        const e = eqs[Math.floor(n) - 1], expr = e && typeof e !== 'string' ? e.rhs[Math.max(0, Math.round((n % 1) * 10) - 1)] : undefined;
        if (!e || typeof e === 'string' || !expr || typeof expr === 'string') return stop(p.page, `equation ${n} of "${def.name}": ${typeof e === 'string' ? e : expr ?? 'there is none'}`);
        const out = def.as?.[n] ? { ...e.out, code: def.as[n] } : e.out;
        return { n, out, expr, in: inputs(expr) };
      });
      const id = def.tool === undefined ? p.tool : def.tool, t = id ? TOOLS.find((x) => x.page === p.page && x.id === id) ?? stop(p.page, `no calculator ${id}`) : null;
      return { id: idOf(def.name), name: def.name, say: def.say ?? '', tex, page: p.page, topic: zone.label, phase: zone.phase, under: under.replace(/\\/g, ''), link: `${p.page}/#${anchor(under)}`, tool: t && { id: t.id, title: t.title, link: `${t.page}/?calc=${t.id}` }, syms: used, offers, def, eqs: found };
    });
  });
}
/** What the text for a spreadsheet and for Python needs. `site`: the address of the site with a slash at its end. */
export const written = (f: Formula, o: Offer, site: string): Written => ({ name: f.name, url: `${site}${f.link}`, out: o.out, n: o.expr, in: o.in });
/** The formulas for the search in the header: the name, the equation if it is short, and the letters. */
export const formulaEntries = (list: Formula[]): Entry[] => list.map((f) => {
  const o = f.offers[0], line = o ? `${plainSym(o.out.tex)} = ${toText(o.expr)}` : '';
  return { k: 'formula', t: f.name, s: `${line && line.length < 64 ? `${line}. ` : ''}In ${f.topic}`, u: `start/formulas/#${f.id}`, w: [...new Set(f.syms.flatMap((s) => [plainSym(s.tex), ...(/^(frac|mathbf|partial)/.test(s.code) ? [] : [s.code])]).concat(f.eqs.map((e) => f.syms[e.o].is.replace(/[,:(].*/, ''))))].join(' ') };
});
/** What the page of the finder loads: the words to search, and the texts to copy. */
export const rowOf = (f: Formula, words: string, site: string): Row => ({
  id: f.id, name: f.name, words: `${f.say} ${f.topic} ${words}`.trim(), tex: f.tex, syms: f.syms.map((s) => ({ s: plainSym(s.tex), c: s.code, is: s.is })), eqs: f.eqs.map((e) => [e.o, ...e.i]),
  texts: f.offers.map((o) => { const w = written(f, o, site); return { o: f.syms.findIndex((s) => s.tex === o.out.tex), sheet: sheetParts(w), py: pythonText(w) }; }),
});
