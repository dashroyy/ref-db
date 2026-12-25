// A formula of a page as something that can be calculated. It reads the LaTeX of the page itself and writes the same relation for a
// spreadsheet and for Python, so the text that a reader copies cannot say something else than the page. It is strict on purpose: a
// letter without a meaning, a sum, an integral, a range (±) or a fraction that can be read in two ways is refused, and the formula
// then has its LaTeX only. No DOM here. The meanings are in src/data/formulas.ts, and tests/formulas.test.ts works out numbers with
// each text and compares them with the function of the calculator.

import type { SheetParts } from './formulafind.ts';

export interface Sym { /** as it is written on the page */ tex: string; is: string; unit: string; /** an example value, in this unit */ eg?: number; /** its name in a spreadsheet or in Python */ code: string }
export type Node =
  | { t: 'n'; v: string } | { t: 's'; s: Sym } | { t: 'pi' } | { t: 'neg'; a: Node }
  | { t: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node } | { t: 'f'; f: Fn; a: Node[] };
export type Fn = 'sqrt' | 'ln' | 'log10' | 'exp' | 'sin' | 'cos' | 'tan' | 'tanh' | 'arcsin' | 'erfc' | 'cdf' | 'abs' | 'min' | 'rad';
/** `rhs`: the right-hand sides in the order of the page, or why one cannot be calculated: "σ = p·r/2t = σ_h/2" has two. */
export interface Equation { out: Sym; rhs: (Node | string)[] }

const DROP = new Set(['\\,', '\\;', '\\!', '\\:', '\\ ', '\\left', '\\right', '\\big', '\\Big', '\\bigl', '\\bigr', '\\textstyle', '\\displaystyle', '~']);
const ACCENT = new Set(['_', '^', '\\bar', '\\hat', '\\tilde', '\\dot', '\\ddot', '\\mathbf']);

/** The LaTeX in pieces. Spaces and the size of brackets go, a text is one piece, and p_{c} is p_c. */
export function tokens(tex: string): string[] {
  const raw = [...tex.matchAll(/\\(?:text|operatorname|mathrm)\s*\{[^{}]*\}|\\[a-zA-Z]+|\\.|[^\s]/g)].map((m) => m[0].replace(/^\\(text|mathrm)\s*\{\s*(.*?)\s*\}$/, '\\text{$2}').replace(/^\\[td]frac$/, '\\frac')).filter((t) => !DROP.has(t));
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    out.push(raw[i]);
    if (ACCENT.has(raw[i]) && raw[i + 1] === '{' && raw[i + 3] === '}' && raw[i + 2] !== '{') { out.push(raw[i + 2]); i += 3; }
  }
  return out;
}

const GREEK = 'alpha beta gamma delta epsilon varepsilon zeta eta theta lambda mu nu xi rho sigma tau phi varphi psi omega Gamma Delta Theta Phi Psi Omega chi kappa'.split(' ');
const LETTER: Record<string, string> = Object.fromEntries(GREEK.map((g, i) => [g, 'αβγδεεζηθλμνξρστφφψωΓΔΘΦΨΩχκ'[i]]));
/** The name of a symbol where only letters, digits and "_" are permitted: \sigma_h is sigma_h, c^* is c_star, \Delta T is dT. */
export function codeName(tex: string): string {
  let s = tokens(tex).map((t) => (t.startsWith('\\text{') ? t.slice(6, -1).replace(/[^A-Za-z0-9]+/g, '_') : t)).join(' ');
  s = s.replace(/\\(bar|hat|tilde|dot|ddot) (\\?[A-Za-z]+)/g, (_, a, x) => `${x}_${a}`).replace(/\^ \*/g, '_star').replace(/ '/g, '_eff').replace(/\\infty/g, 'inf').replace(/\\Delta /g, 'd');
  s = s.replace(/\\(var)?([A-Za-z]+)/g, (_, v, g) => (g === 'lambda' ? 'lam' : g === 'epsilon' ? 'eps' : g)).replace(/ /g, '').replace(/[{}]/g, '').replace(/[^A-Za-z0-9_]+/g, '_');
  return s.replace(/_+/g, '_').replace(/^_|_$/g, '');
}
/** A symbol as plain text, for the list of the search: σ_h, c*, Δp. */
const GROUP = String.raw`\{((?:[^{}]|\{[^{}]*\})*)\}`, FRACTION = new RegExp(String.raw`\\frac${GROUP}${GROUP}`, 'g');
export const plainSym = (tex: string) => tokens(tex.replace(FRACTION, '$1/$2').replace(/\\mathbf\{(\w+)\}/g, '$1')).map((t) => (t.startsWith('\\text{') ? t.slice(6, -1) : t === '\\infty' ? '∞' : t === '\\partial' ? '∂' : t === '\\bar' ? '' : t.startsWith('\\') ? LETTER[t.slice(1)] ?? t.slice(1) : t)).join('').replace(/[{}]/g, '').replace(/\^\*/g, '*');

/** The longest symbol that starts here. */
type Known = { key: string[]; s: Sym }[];
const known = (syms: Sym[]): Known => syms.map((s) => ({ key: tokens(s.tex), s })).sort((a, b) => b.key.length - a.key.length);
const at = (l: string[], i: number, k: Known) => k.find(({ key }) => key.every((x, j) => l[i + j] === x));

const COMMANDS = new Set(['\\frac', '\\sqrt', '\\pi', '\\cdot', '\\times', '\\ln', '\\log', '\\exp', '\\sin', '\\cos', '\\tan', '\\tanh', '\\sec', '\\arcsin', '\\operatorname{erfc}', '\\min', '\\sum', '\\int', '\\qquad', '\\quad', '\\Longrightarrow', '\\Rightarrow', '\\approx', '\\le', '\\ge', '\\ne', '\\pm', '\\circ', '\\lceil', '\\rceil', '\\binom', '\\propto', '\\underbrace', '\\begin', '\\end', '\\partial', '\\mathsf', '\\\\']);
/** The symbols that a formula uses, in the order in which it names them, and the letters that nobody has explained. */
export function symbolsIn(tex: string, syms: Sym[], skip: string[] = []): { used: Sym[]; unknown: string[] } {
  const l = tokens(tex), k = known(syms), used: Sym[] = [], unknown: string[] = [];
  for (let i = 0; i < l.length; i++) {
    const m = at(l, i, k); if (m) { if (!used.includes(m.s)) used.push(m.s); i += m.key.length - 1; continue; }
    const t = l[i];
    if (skip.includes(t) || t.startsWith('\\text{') || COMMANDS.has(t) || (t === 'e' && l[i + 1] === '^') || (t === '\\Phi' && l[i + 1] === '(')) continue;
    if (t === '{' && l[i - 1] === '\\begin' || t === '{' && l[i - 1] === '\\end') { while (l[i] !== '}') i++; continue; }
    if (/^[A-Za-z']$|^\\[a-zA-Z]/.test(t)) unknown.push(t);
  }
  return { used, unknown };
}

const FUNCS: Record<string, Fn> = { '\\ln': 'ln', '\\exp': 'exp', '\\sin': 'sin', '\\cos': 'cos', '\\tan': 'tan', '\\tanh': 'tanh', '\\arcsin': 'arcsin', '\\operatorname{erfc}': 'erfc', '\\sqrt': 'sqrt', '\\Phi': 'cdf', '\\min': 'min' };
const num = (v: number): Node => ({ t: 'n', v: String(v) });

/** One side of an equation, from its pieces. It stops with an error at anything that it cannot read in exactly one way. */
function parse(l: string[], k: Known): Node {
  let i = 0;
  const fail = (why: string): never => { throw new Error(`${why} at "${l.slice(i, i + 6).join(' ')}"`); };
  const need = (t: string) => { if (l[i] !== t) fail(`expected ${t}`); i++; };
  const CLOSE: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  const inside = (): Node => { const c = CLOSE[l[i]] ?? fail('a bracket is missing'); i++; const n = sum(false); need(c); return n; };
  const starts = (bars: boolean) => { const t = l[i]; return t !== undefined && (!!at(l, i, k) || /^[\d.([{]$/.test(t) || (t === '|' && !bars) || ['\\frac', '\\pi', '\\sec', '\\log', '\\underbrace'].includes(t) || t in FUNCS || (t === 'e' && l[i + 1] === '^')); };
  function sum(bars: boolean): Node {
    let a: Node;
    if (l[i] === '-') { i++; a = { t: 'neg', a: product(bars) }; } else a = product(bars);
    while (l[i] === '+' || l[i] === '-') { const t = l[i++] as '+' | '-'; a = { t, a, b: product(bars) }; }
    return a;
  }
  function product(bars: boolean): Node {
    let a = power(bars), over = false;
    for (;;) {
      const t = l[i];
      if (t === '\\cdot' || t === '\\times') { i++; const b = power(bars); a = a.t === 'n' && b.t === 'n' && b.v.startsWith('1e') ? { t: 'n', v: a.v + b.v.slice(1) } : { t: '*', a, b }; over = false; }
      else if (t === '/') { i++; a = { t: '/', a, b: power(bars) }; over = true; }
      else if (starts(bars)) { if (over) fail('a product after "/" can be read in two ways'); a = { t: '*', a, b: power(bars) }; }
      else return a;
    }
  }
  function power(bars: boolean): Node {
    const deg = /^\d$/.test(l[i] ?? ''), a = atom(bars);
    if (l[i] === '_' || l[i] === "'") fail('a symbol without a meaning');
    if (l[i] !== '^') return a;
    i++;
    if (l[i] === '\\circ') { if (!deg) fail('a degree sign after something that is not a number'); i++; return { t: 'f', f: 'rad', a: [a] }; }
    const b = l[i] === '{' ? inside() : single();
    if (l[i] === '^') fail('a power of a power');
    const e = b.t === 'n' ? b.v : b.t === 'neg' && b.a.t === 'n' ? `-${b.a.v}` : ''; // 10^{-3} is a number
    return a.t === 'n' && a.v === '10' && e ? { t: 'n', v: `1e${e}` } : { t: '^', a, b };
  }
  /** the one piece after "^" or "\frac" without braces */
  const single = (): Node => { const m = at(l, i, k); if (m && m.key.length === 1) { i++; return { t: 's', s: m.s }; } if (/^\d$/.test(l[i] ?? '')) return num(+l[i++]); return fail('unreadable'); };
  /** What a function works on: a bracket, a fraction, or one symbol or number. "\ln x y" would be a guess only if a power follows. */
  const argument = (): Node => {
    const a = l[i] === '(' || l[i] === '[' || l[i] === '{' ? inside() : power1();
    if (l[i] === '^') fail('a power after a function can be read in two ways');
    return a;
  };
  const power1 = (): Node => { const deg = /^\d$/.test(l[i] ?? ''), a = atom(false); if (deg && l[i] === '^' && l[i + 1] === '\\circ') { i += 2; return { t: 'f', f: 'rad', a: [a] }; } return a; };
  function atom(bars: boolean): Node {
    const m = at(l, i, k); if (m) { if (m.key[0] === '\\mathbf') fail('a vector'); i += m.key.length; return { t: 's', s: m.s }; }
    const t = l[i];
    if (/^[\d.]$/.test(t ?? '')) { let v = ''; while (/^[\d.]$/.test(l[i] ?? '')) v += l[i++]; return Number.isFinite(+v) ? { t: 'n', v } : fail('not a number'); }
    if (t === '(' || t === '[' || t === '{') return inside();
    if (t === '|' && !bars) { i++; const a = sum(true); need('|'); return { t: 'f', f: 'abs', a: [a] }; }
    if (t === '\\pi') { i++; return { t: 'pi' }; }
    if (t === '\\frac') { i++; const a = l[i] === '{' ? inside() : single(), b = l[i] === '{' ? inside() : single(); return { t: '/', a, b }; }
    if (t === '\\underbrace') { i++; const a = inside(); if (l[i] === '_') { i++; if (l[i] === '{') { let n = 0; do { n += l[i] === '{' ? 1 : l[i] === '}' ? -1 : 0; i++; } while (n && i < l.length); } else i++; } return a; }
    if (t === 'e' && l[i + 1] === '^') { i += 2; return { t: 'f', f: 'exp', a: [l[i] === '{' ? inside() : single()] }; }
    if (t === '\\sec') { i++; return { t: '/', a: num(1), b: { t: 'f', f: 'cos', a: [argument()] } }; }
    if (t === '\\log') {
      i++; need('_'); let b = ''; if (l[i] === '{') { i++; while (/^\d$/.test(l[i] ?? '')) b += l[i++]; need('}'); } else b = l[i++];
      const a = argument(); return b === '10' ? { t: 'f', f: 'log10', a: [a] } : /^\d+$/.test(b) ? { t: '/', a: { t: 'f', f: 'ln', a: [a] }, b: { t: 'f', f: 'ln', a: [num(+b)] } } : fail('unknown base');
    }
    if (t === '\\min') { i++; if (l[i] !== '(') fail('expected ('); i++; const a = [sum(false)]; while (l[i] === ',') { i++; a.push(sum(false)); } need(')'); return a.length === 2 ? { t: 'f', f: 'min', a } : fail('not two values'); }
    if (t === '\\sqrt' && l[i + 1] !== '{') { i++; return fail('a root without braces'); }
    if (t !== undefined && t in FUNCS) { i++; return { t: 'f', f: FUNCS[t], a: [argument()] }; }
    return fail('unreadable');
  }
  const n = sum(false); if (i < l.length) fail('unreadable'); return n;
}

const uses = (n: Node, s: Sym): boolean => (n.t === 's' ? n.s === s : n.t === 'neg' ? uses(n.a, s) : n.t === 'f' ? n.a.some((x) => uses(x, s)) : 'b' in n ? uses(n.a, s) || uses(n.b, s) : false);
const STOP = new Set(['\\qquad', '\\quad', '\\Longrightarrow', '\\Rightarrow', '\\\\', ',', ':', '<', '>', '\\le', '\\ge', '\\ne']);
/** The equations of a display formula: "symbol = something". Each is an equation, or the reason why it is none that can be calculated. */
export function equations(tex: string, syms: Sym[]): (Equation | string)[] {
  const l = tokens(tex), k = known(syms), parts: string[][][] = [[[]]];
  let depth = 0;
  for (let i = 0; i < l.length; i++) {
    const seg = parts.at(-1)!, m = at(l, i, k), t = l[i];
    if (m) { seg.at(-1)!.push(...m.key); i += m.key.length - 1; continue; }
    if ('([{'.includes(t)) depth++; else if (')]}'.includes(t)) depth--;
    // words end an equation, but not the words under a brace, nor words that a sign follows: there the expression goes on
    const words = t.startsWith('\\text{') && l[i - 1] !== '_' && !['+', '-', '/', '^', '_', '\\cdot', '\\times'].includes(l[i + 1]);
    if (depth <= 0 && (STOP.has(t) || words)) { parts.push([[]]); continue; }
    if (depth <= 0 && (t === '=' || t === '\\approx')) { seg.push([]); continue; }
    seg.at(-1)!.push(t);
  }
  return parts.filter((s) => s.length > 1).map((s) => {
    const m = at(s[0], 0, k);
    if (!m || m.key.length !== s[0].length) return `"${s[0].join(' ')}" is not one symbol`;
    return { out: m.s, rhs: s.slice(1).map((x) => { try { const n = parse(x, k); return uses(n, m.s) ? `${m.s.tex} is on both sides` : n; } catch (e) { return (e as Error).message; } }) };
  });
}

/** The inputs of an expression, in the order in which they come. */
export function inputs(n: Node, out: Sym[] = []): Sym[] {
  if (n.t === 's') { if (!out.includes(n.s)) out.push(n.s); } else if (n.t === 'neg') inputs(n.a, out); else if (n.t === 'f') n.a.forEach((x) => inputs(x, out)); else if ('b' in n) { inputs(n.a, out); inputs(n.b, out); }
  return out;
}

// ---------- the two languages. A spreadsheet takes the sign before the power (−2^2 is 4 there) and works out 2^3^2 from the left,
// Python does neither; so each base, exponent and sign that is not one plain thing is in brackets, and both read it the same way.
const plain = (n: Node) => n.t === 's' || n.t === 'n' || n.t === 'pi' || (n.t === 'f' && n.f !== 'rad');
interface Lang { sym: (s: Sym) => string; pi: string; pow: string; fn: (f: Fn, a: string[]) => string }
function write(n: Node, L: Lang): string {
  const w = (x: Node) => write(x, L), box = (x: Node, ok: boolean) => (ok ? w(x) : `(${w(x)})`);
  switch (n.t) {
    case 'n': return String(Number(n.v));
    case 's': return L.sym(n.s);
    case 'pi': return L.pi;
    case 'neg': return `-${box(n.a, plain(n.a))}`;
    case 'f': return L.fn(n.f, n.a.map(w));
    case '^': return `${box(n.a, plain(n.a))}${L.pow}${box(n.b, plain(n.b))}`;
    case '*': case '/': { const right = plain(n.b) || n.b.t === '^' || (n.t === '*' && n.b.t === '*') || (n.b.t === 'f'); return `${box(n.a, plain(n.a) || ['*', '/', '^', 'f'].includes(n.a.t))}${n.t}${box(n.b, right)}`; }
    case '+': return `${w(n.a)} + ${box(n.b, n.b.t !== 'neg')}`;
    case '-': return `${w(n.a)} - ${box(n.b, n.b.t !== 'neg' && n.b.t !== '+' && n.b.t !== '-')}`;
  }
}
const SHEET: Record<Fn, string> = { sqrt: 'SQRT', ln: 'LN', log10: 'LOG10', exp: 'EXP', sin: 'SIN', cos: 'COS', tan: 'TAN', tanh: 'TANH', arcsin: 'ASIN', erfc: 'ERFC', cdf: 'NORMSDIST', abs: 'ABS', min: 'MIN', rad: 'RADIANS' };
const PY: Record<Fn, string> = { sqrt: 'sqrt', ln: 'log', log10: 'log10', exp: 'exp', sin: 'sin', cos: 'cos', tan: 'tan', tanh: 'tanh', arcsin: 'asin', erfc: 'erfc', cdf: 'cdf', abs: 'abs', min: 'min', rad: 'radians' };

/** The expression as a spreadsheet has it. `cell` gives the cell of a symbol. */
export const toSheet = (n: Node, cell: (s: Sym) => string) => write(n, { sym: cell, pi: 'PI()', pow: '^', fn: (f, a) => `${SHEET[f]}(${a.join(',')})` });
/** The expression as a person writes it on one line: σ_h = p·r/t. */
export const toText = (n: Node) => write(n, { sym: (s) => plainSym(s.tex).replace('*', '∗'), pi: 'π', pow: '^', fn: (f, a) => (f === 'abs' ? `|${a[0]}|` : `${f === 'cdf' ? 'Φ' : f === 'sqrt' ? '√' : f === 'rad' ? '' : f}(${a.join(', ')}${f === 'rad' ? '°' : ''})`) }).replace(/\*/g, '·').replace(/∗/g, '*').replace(/ - /g, ' − ').replace(/^-/, '−');
export const toPython = (n: Node) => write(n, { sym: (s) => s.code, pi: 'pi', pow: '**', fn: (f, a) => (f === 'cdf' ? `erfc(-(${a[0]})/sqrt(2))/2` : `${PY[f]}(${a.join(', ')})`) });

/** The complementary error function, for the example value: the series near zero and the continued fraction far from it. */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2.5) { let t = x, s = x; for (let n = 1; n < 80; n++) { t *= (-x * x) / n; s += t / (2 * n + 1); } return 1 - (2 / Math.sqrt(Math.PI)) * s; }
  let f = 0; for (let n = 60; n > 0; n--) f = n / 2 / (x + f); return Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f);
}
const DO: Record<Fn, (...a: number[]) => number> = { sqrt: Math.sqrt, ln: Math.log, log10: Math.log10, exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, tanh: Math.tanh, arcsin: Math.asin, erfc, cdf: (z) => erfc(-z / Math.SQRT2) / 2, abs: Math.abs, min: Math.min, rad: (d) => (d * Math.PI) / 180 };
/** The value of an expression. */
export function value(n: Node, of: (s: Sym) => number): number {
  switch (n.t) {
    case 'n': return +n.v; case 's': return of(n.s); case 'pi': return Math.PI; case 'neg': return -value(n.a, of);
    case 'f': return DO[n.f](...n.a.map((x) => value(x, of)));
    default: { const a = value(n.a, of), b = value(n.b, of); return n.t === '+' ? a + b : n.t === '-' ? a - b : n.t === '*' ? a * b : n.t === '/' ? a / b : a ** b; }
  }
}
/** Five significant figures, and no exponent where a reader can count the zeros. */
export const show = (x: number) => { const v = Number(x.toPrecision(5)); return v !== 0 && (Math.abs(v) < 1e-4 || Math.abs(v) >= 1e7) ? v.toExponential().replace('e+', 'E').replace('e-', 'E-') : String(v); };

// ---------- the text that a reader copies
export interface Written { name: string; url: string; out: Sym; n: Node; in: Sym[] }
/** What the spreadsheet text is made of. The page keeps it, because the cells depend on where the reader pastes it. */
export const sheetParts = (w: Written): SheetParts => ({ name: w.name, url: w.url, in: w.in.map((s) => [s.code, String(s.eg ?? ''), s.unit, s.is]), out: [w.out.code, w.out.unit, w.out.is], x: toSheet(w.n, (s) => `<${w.in.indexOf(s)}>`) });
/** A function with the names, the meanings and the units, and the value of the example to check it. */
export function pythonText(w: Written): string {
  const body = toPython(w.n), need = ['asin', 'cos', 'erfc', 'exp', 'log', 'log10', 'pi', 'radians', 'sin', 'sqrt', 'tan', 'tanh'].filter((f) => new RegExp(`\\b${f}\\b${f === 'pi' ? '' : '\\('}`).test(body));
  const said = (s: Sym) => `${s.is}${s.unit ? `, ${s.unit}` : ''}`, eg = value(w.n, (s) => s.eg ?? NaN);
  return `${need.length ? `from math import ${need.join(', ')}\n\n` : ''}def ${w.out.code}(${w.in.map((s) => s.code).join(', ')}):\n    """${w.name}: ${said(w.out)}.\n\n${w.in.map((s) => `    ${s.code}: ${said(s)}`).join('\n')}\n    """\n    return ${body}\n\n# ${w.out.code}(${w.in.map((s) => `${s.code}=${s.eg}`).join(', ')}) gives ${show(eg)}\n# ${w.url}\n`;
}

// ---------- units: does the formula hold with the units beside it, without a hidden factor?
type Dim = number[]; // kg, m, s, K, mol, money
const BASE: Record<string, [number, Dim]> = {
  kg: [1, [1]], g: [1e-3, [1]], t: [1e3, [1]], m: [1, [0, 1]], mm: [1e-3, [0, 1]], 'µm': [1e-6, [0, 1]], cm: [1e-2, [0, 1]], s: [1, [0, 0, 1]], h: [3600, [0, 0, 1]], K: [1, [0, 0, 0, 1]], mol: [1, [0, 0, 0, 0, 1]], currency: [1, [0, 0, 0, 0, 0, 1]],
  N: [1, [1, 1, -2]], kN: [1e3, [1, 1, -2]], Pa: [1, [1, -1, -2]], MPa: [1e6, [1, -1, -2]], GPa: [1e9, [1, -1, -2]], atm: [101325, [1, -1, -2]], J: [1, [1, 2, -2]], kJ: [1e3, [1, 2, -2]], W: [1, [1, 2, -3]], V: [1, [1, 2, -3]], A: [1, []], Hz: [1, [0, 0, -1]], rad: [1, []], cycles: [1, []],
};
const SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁻': '-' };
/** The size and the dimensions of a unit such as "W/(m·K)" or "MPa√m", or null if it has a part that is not known. */
export function unitOf(u: string): { f: number; d: Dim } | null {
  let f = 1; const d = [0, 0, 0, 0, 0, 0];
  if (!u.trim()) return { f, d };
  const m = /^([^/]*)(?:\/\(([^()]*)\)|\/([^/()]*))?$/.exec(u.trim()); if (!m) return null;
  const take = (s: string, sign: number) => s.replace(/√(\S+)/, '·√$1').split('·').filter(Boolean).every((x) => {
    const p = /^(√?)([A-Za-zµ]+|1)([⁻⁰¹²³⁴]*)$/.exec(x); if (!p) return false; if (p[2] === '1') return true;
    const b = BASE[p[2]], e = (sign * (p[3] ? +[...p[3]].map((c) => SUP[c]).join('') : 1)) / (p[1] ? 2 : 1); if (!b) return false;
    f *= b[0] ** e; b[1].forEach((v, i) => { d[i] += v * e; }); return true;
  });
  return take(m[1], 1) && take(m[2] ?? m[3] ?? '', -1) ? { f, d } : null;
}
