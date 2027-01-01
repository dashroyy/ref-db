// The files that a player can save. Pure: it makes the text, and src/game/savefile.ts hands it to the browser.
//
//   traceFile(s, record, report)   the trace of a firing: time, pressure and thrust, with lines of text above them
//   warmFile(s, steps)             the motor over temperature, in the same form
//   studyFile(s, what, table)      the motors of a design study, in the same form
//   resultFile(s, rows, apart)     everything that the results pages show, one number on a line, for a spreadsheet
//   fileName(s, what, tempC)       a name that every system takes
//
// All of them have a decimal point, and commas between the columns.
// The first three are for programs as well: the firing calculator of the site, or a script that skips the lines with "#" at their start. So nothing unseen stands before the first "#", a line of
// text has nothing in it that cuts it into cells, and its words are plain ASCII, but for a name that a player has typed.
// The last one starts with the mark by which Excel knows UTF-8. A cell with a comma in it stands in quotes, and there is no semicolon: where the comma is the decimal sign a spreadsheet cuts at those.
// A name may begin with "+", "-", "=" or "@". A spreadsheet would run that as a formula, so in the table it gets an apostrophe before it. Numbers stay numbers, with the digits of the page.
import type { Apart } from './apart.ts';
import { linkOf } from './link.ts';
import { pointsOf } from './handnozzle.ts';
import { CHARGE_LOOKS, HIP, LOOKS, ROUTES, makeOf } from './make.ts';
import { T_REF, exitLoss, nozzlesOf, propOf, type FiringConditions, type MotorDesign } from './motor.ts';
import { PART_NAMES, choicesOf, nameOf, readSize, sizesOf, type Part } from './options.ts';
import { GENERATOR } from './orders.ts';
import { csvOf, type Recording, type Report } from './record.ts';
import type { Row } from './results.ts';
import { QUANTITIES, digitsFor, type Step } from './sweep.ts';
import { minus } from './words.ts';

/** Where the numbers of a file come from. `motor` and `company`: as the player typed them, or ''. `whose`: the sandbox, or the order. `which`: which of the motors it was. `day`: 2026-12-24. `site`: the address that the pages of the site start with. */
export interface Source {
  d: MotorDesign; motor: string; company: string; whose: string; which: string; day: string; site: string;
  tempC: number; outside: number; cond?: FiringConditions; told: boolean; // °C, MPa. told: the player has set the flaws and the wear on the stand, so they are conditions. In a contract nobody knows them before the firing
}
export interface Fact { label: string; v: string | number; unit?: string }

const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? `${s[0].toLowerCase()}${s.slice(1)}` : s), fact = (label: string, v: string | number, unit = ''): Fact => ({ label, v, unit });

/** The whole design: every choice and every size, part by part. */
export function designOf(d: MotorDesign): (Fact & { part: string })[] {
  const m = makeOf(d), b = d.bolts, out: (Fact & { part: string })[] = [];
  for (const key of Object.keys(PART_NAMES) as Part[]) {
    const part = PART_NAMES[key], had = new Set<string>(), add = (label: string, v: string | number, unit = '') => { const s = label === part ? 'kind' : had.has(label) ? `number of ${low(label)}` : low(label); had.add(label); out.push({ part, label: s, v, unit }); };
    for (const c of choicesOf(key, d)) add(c.label, nameOf(c, d)); for (const z of sizesOf(key, d, true)) add(z.label, readSize(d, z.key), z.unit);
    if (key === 'case') { add('Made by', ROUTES[m.route].name); if (m.route === 'lpbf') add('After printing', m.hip ? HIP.name : HIP.short); add('Inspected by', LOOKS[m.look].name); add('Proof test ÷ hottest peak', m.proof ? +m.proof.toFixed(2) : 'none'); }
    if (key === 'charge') add('Inspected by', CHARGE_LOOKS[m.charge].name);
    if (key === 'charge' && d.port.kind === 'drawn') { const p = d.port; add('Line between the points', p.curve ? 'smooth' : 'straight'); p.pts.forEach(([u, r], i) => { add(`Point ${i + 1} of half an arm, radius`, r, 'mm'); add(`Point ${i + 1} of half an arm, angle from its axis`, +((180 * u) / p.arms).toFixed(3), '°'); }); }
    if (key === 'cone' && d.profile) { add('Wall between the points', d.profile.curve ? 'smooth' : 'straight'); pointsOf(d).forEach(([x, r], i, all) => { const name = i === all.length - 1 ? 'Lip' : `Point ${i + 1} of the wall`; add(`${name}, behind the throat`, +x.toFixed(2), 'mm'); add(`${name}, radius`, +r.toFixed(2), 'mm'); }); }
    if (key === 'bolts' && b && (d.joint ?? 'flange') === 'flange') { add('Number', b.n); add('Size', `M${b.size}`); add('Class', b.cls); }
    if (key === 'throat' && nozzlesOf(d) > 1) add('Note', 'the diameters of throat and exit are those of one nozzle with the area of all');
  }
  return out;
}
const aboutOf = (s: Source): Fact[] => [fact('Saved on', s.day), fact('Version of the model', GENERATOR), fact('Motor', s.motor || 'No name'), ...(s.company ? [fact('Company', s.company)] : []), fact('Contract', s.whose), fact('This motor in the game', `${s.site}game/${linkOf(s.d)}`)];
/** How the motor was fired. */
function firedOf(s: Source): Fact[] {
  const c = s.cond, out = [fact('Which motor', s.which), fact('Temperature of the motor', s.tempC, '°C'), fact('Pressure outside', +s.outside.toPrecision(4), 'MPa')]; if (!s.told || !c) return out;
  return [...out, fact('Cracks in the charge', c.cracks?.count ?? 0), ...(c.cracks?.count ? [fact('Depth of the cracks', c.cracks.depth, 'mm')] : []), fact('Depth of the flaw in the case', +(c.weldFlaw ?? 0).toFixed(3), 'mm'), fact('Wear of the throat, 1 is the model', c.wear ?? 1), fact('Erosive burning, 1 is the model', c.erosion ?? 1)];
}

// ---------- The files with lines of text above the columns ----------

const ASCII: [RegExp, string][] = [[/\s?°C/g, ' deg C'], [/\s?°/g, ' deg'], [/[−–—]/g, '-'], [/×/g, 'x'], [/÷/g, '/'], [/·/g, ' '], [/[‘’]/g, "'"], [/[“”]/g, ' '], [/²/g, '2'], [/³/g, '3']];
/** One line of text: one cell for every spreadsheet, whatever it cuts at. */
const note = (s: string) => `# ${ASCII.reduce((t, [a, b]) => t.replace(a, b), s).replace(/[\s",;\p{Cc}]*[,;][\s",;\p{Cc}]*/gu, ' - ').replace(/[\s"\p{Cc}\u2028\u2029]+/gu, ' ').replace(/^ (- )?| (- ?)?$/g, '')}`;
const noteOf = (f: Fact) => note(`${f.label}: ${f.v}${f.unit ? ` ${f.unit}` : ''}`), COMMAS = 'Decimal point. Commas between the columns';
const above = (s: Source, what: string, fired: boolean) => {
  const all = designOf(s.d); return [note(`Rocket design simulator: ${what}. No real motor was fired`), ...aboutOf(s).map(noteOf), ...(fired ? ['# CONDITIONS', ...firedOf(s).map(noteOf)] : []),
    '# DESIGN', ...[...new Set(all.map((f) => f.part))].map((part) => note([part, ...all.filter((f) => f.part === part).map((f) => `${f.label}: ${f.v}${f.unit ? ` ${f.unit}` : ''}`)].join(' | ')))];
};

/** What the firing calculator of the site asks for beside the trace, in its own words. The half-angle is the one that loses as much as this cone does. */
const askedFor = (s: Source, r: Recording, q: Report) => { const { mp, dPre, dPost } = r.taken; return { mp: mp.toFixed(mp < 1 ? 4 : mp < 10 ? 3 : 2), web: String(+q.web.toFixed(2)), d0: dPre.toFixed(2), d1: dPost.toFixed(2), de: String(+s.d.exitD.toFixed(2)), g: String(propOf(s.d).gamma), pa: String(+s.outside.toPrecision(6)), th: String(+((Math.acos(2 * exitLoss(s.d, (2 * s.d.exitD ** 2) / (dPre ** 2 + dPost ** 2)) - 1) * 180) / Math.PI).toFixed(2)) }; };
/** The firing calculator with all that filled in, so that only the trace has to be pasted. */
export const calculatorFor = (s: Source, r: Recording, q: Report) => `${s.site}verify/static-firing/?${new URLSearchParams(askedFor(s, r, q))}`;

export function traceFile(s: Source, r: Recording, q: Report): string {
  const a = askedFor(s, r, q); return `${csvOf(r, [...above(s, 'the trace of a simulated firing', true),
    '# MEASURED BESIDE THE GAUGES', note(`Propellant burned: ${a.mp} kg`), note(`Throat before: ${a.d0} mm`), note(`Throat after: ${a.d1} mm`), ...(r.burst ? [note(`The case burst at ${r.burst.t.toFixed(3)} s and ${r.burst.p.toFixed(2)} MPa. The record ends there`)] : []), note(`The firing calculator of the site with the sizes of this motor: ${calculatorFor(s, r, q)}`),
    '# COLUMNS', note('Time after the first flame. Pressure at the front of the charge and absolute. Thrust as the load cell reads it'), note(`${r.hz} readings a second. ${COMMAS}`)])}\n`;
}
export function warmFile(s: Source, steps: Step[]): string {
  const at = steps.find((q) => q.tempC === T_REF && !q.burst) ?? steps.find((q) => !q.burst) ?? steps[0], k = QUANTITIES.map((q) => digitsFor(at ? at[q.key] : NaN) + 1); // one digit more than on the page, so that a line drawn through them is smooth
  return `${[...above(s, 'the motor at one temperature after the other', false), '# COLUMNS', note('Each line is one firing of the motor as drawn at sea level as the model has it. After a burst there is only the pressure that the case came to'), note(COMMAS),
    `temperature (deg C),${QUANTITIES.map((q) => `${q.name.toLowerCase()} (${q.unit.replace('·', ' ')})`).join(',')},burst (1 is yes)`, ...steps.map((q) => [q.tempC, ...QUANTITIES.map((v, i) => (Number.isFinite(q[v.key]) ? q[v.key].toFixed(k[i]) : '')), q.burst ? 1 : 0].join(','))].join('\n')}\n`;
}

/** A design study (study.ts): the present motor and every step on a line of its own, under lines of text with the motor that it began from. */
export function studyFile(s: Source, what: string, t: { head: string[]; rows: (string | number)[][] }): string {
  const put = (v: string | number) => { const q = ASCII.reduce((w, [a, b]) => w.replace(a, b), safe(String(v))).replace(/\( /g, '(').replace(/[\r\n\t]+/g, ' ').replace(/;/g, ' -'); return /[",]/.test(q) ? `"${q.replace(/"/g, '""')}"` : q; };
  return `${[...above(s, `a design study - ${what}`, false), '# COLUMNS', note('Each line is one motor as drawn, fired at 20 °C unless its temperature is varied, and checked on the coldest and the hottest day. The first line is the present motor'), note(COMMAS), ...[t.head, ...t.rows].map((r) => r.map(put).join(','))].join('\n')}\n`;
}

// ---------- The table of all results ----------

/** A line as the page shows it. `hidden`: a margin that waits for the check of the design. Then the file has neither the value nor the working, just as the page. */
export interface Shown extends Row { hidden?: boolean; predicted?: string; measured?: string }
type Cell = string | number | undefined;
export const COLUMNS = ['Group', 'Quantity', 'Value', 'Unit', 'Predicted', 'Measured', 'Plus or minus', 'What it means', 'How it is worked out', 'Topic page'] as const;
type Line = [group: string, name: string, value?: Cell, unit?: string, predicted?: Cell, measured?: Cell, u?: Cell, say?: string, how?: string, page?: string];

const NUMBER = /([+−-]?)£?(\d[\d,]*(?:\.\d+)?)(?: ± (\d[\d,]*(?:\.\d+)?))?|(?:^|\s)–(?=$|[\s,])/g, plain = (s = '') => s.replace(/,/g, '');
/** The numbers in a value as the page shows it, each with its ±, and with the digits that they have there: "8.0" stays "8.0". A "–" is a number that nobody knows, and gives ''. */
export const numbersIn = (s: string): { v: string; u: string }[] => [...s.matchAll(NUMBER)].map((m) => ({ v: m[2] ? `${m[1] === '−' || m[1] === '-' ? '-' : ''}${plain(m[2])}` : '', u: plain(m[3]) }));
/** One number and its unit, and nothing else: "8.62 ± 0.09 MPa", "£15,620", "81%". Not "1 in 63". */
const ONE = /^[+−-]?£?\d[\d,]*(?:\.\d+)?(?: ± [\d,.]+)?(?: ?([^\d\s][^\d]*))?$/;
/**
 * The lines with several numbers: a name and a unit for each, in the order in which they stand there. null: a number that is part of the name.
 * A line with several numbers that is not in here goes into the file as text, as the page has it, so nothing is lost.
 */
const PARTS: Record<string, ([name: string, unit: string] | null)[][]> = {
  thrust: [[['Mean thrust', 'kN'], ['Peak thrust', 'kN']]], time: [[['Burn time', 's'], ['Action time', 's'], ['Total time', 's']]], peak: [[['Peak pressure', 'MPa'], ['Mean pressure', 'MPa']]],
  levels: [[['Boost ÷ sustain thrust', ''], ['Boost thrust', 'kN'], ['Sustain thrust', 'kN']]], cstar: [[['Delivered c*', 'm/s'], ['Stay time at ignition', 'ms'], ['Stay time at the end', 'ms']]], lstar: [[['L*', 'm'], ['Margin against puffing', 'times']], [['L*', 'm']]],
  temp: [[['Peak pressure, coldest', 'MPa'], ['Peak pressure, hottest', 'MPa']]], web: [[['Web', 'mm'], ['Mean burn rate', 'mm/s']], [['Web, thinnest', 'mm'], ['Web, thickest', 'mm'], ['Mean burn rate', 'mm/s']]],
  wear: [[['Throat before', 'mm'], ['Throat after', 'mm']], [['Throats', ''], ['Each throat before', 'mm'], ['Each throat after', 'mm']]], mass: [[['Total mass', 'kg'], ['Propellant share', '%']]], bolt: [[['Force in each bolt', 'kN'], ['What one bolt can hold', 'kN']]],
  throatmetal: [[['Metal behind the throat', '°C']]], bond: [[['Case behind the charge when the burn ends', '°C'], ['Case behind the charge at its hottest', '°C']]], ends: [[['Case at the ends when the burn ends', '°C'], ['Case at the ends at its hottest', '°C']]], ring: [[['Ring at the nozzle end when the burn ends', '°C'], ['Ring at the nozzle end at its hottest', '°C']]],
  'r-mean': [[['Mean pressure, action time', 'MPa'], ['Mean pressure, burn time', 'MPa']], [['Mean pressure, action time', 'MPa']]], 'r-thrust': [[['Mean thrust', 'kN'], ['Peak thrust', 'kN']]], 'r-cstar': [[['c* from the trace', 'm/s'], ['c* ÷ table value', '%']]],
  'r-cf': [[['Thrust coefficient', ''], ['Nozzle efficiency', '%']], [['Thrust coefficient', '']]], 'r-rate': [[['Burn rate', 'mm/s'], ['Mean pressure for that burn rate', 'MPa']]], 'r-throat': [[['Throat before', 'mm'], ['Throat after', 'mm']]],
  'r-tail': [[['Burn ÷ action time', ''], ['Pressure integral after the knee', '%']]], 'r-port': [[['Mach number at the nozzle end of the port', ''], ['Gas through each area of the port', 'kg/m²s']]], 'r-rise': [[null, null, ['Rise of the pressure from 10% to 90%', 'ms']]], 'r-stand': [[['Ringing of the stand, full motor', 'Hz'], ['Ringing of the stand, empty motor', 'Hz']]],
};
/** The lines of the file for one line of the page. */
export function linesFor(r: Shown, site: string): Line[] {
  if (r.hidden) return [[r.group, r.label, 'Shown once the design is checked']];
  const two = r.predicted !== undefined, shown = two ? [r.predicted!, r.measured ?? '–'] : [r.sure?.[0] ?? r.value], nums = shown.map(numbersIn), n = Math.max(...nums.map((q) => q.length)), had = /, (?:if it had held|up to the burst)$/.exec(r.label)?.[0] ?? '', more = [minus(r.say), minus(r.how.join(' ')), `${site}${r.page}/`] as const;
  const one = shown.map((s) => ONE.exec(s)).find((m) => m), names = PARTS[r.key]?.find((p) => p.length === n) ?? (n === 1 && one ? [[r.label.slice(0, r.label.length - had.length), shown.some((s) => s.includes('£')) ? '£' : (one[1] ?? '')] as [string, string]] : null), text = (s: string) => (s === '–' ? undefined : minus(s));
  if (!names) return [[r.group, r.label, two ? undefined : text(r.value), '', two ? text(shown[0]) : undefined, two ? text(shown[1]) : undefined, undefined, ...more]];
  const of = /^[a-z]*/.exec(r.sure?.[1] ?? '')![0], sure = !r.sure ? -1 : names.length > 1 ? names.findIndex((q) => q?.[0].toLowerCase().includes(of)) : 0; // "mean ± 1.3 kN" belongs to the mean of the two numbers, and a ± without a word to the first one
  return names.flatMap((name, i): Line[] => (name ? [[r.group, `${name[0]}${had}`, two ? undefined : nums[0][i]?.v, name[1], two ? nums[0][i]?.v : undefined, two ? nums[1][i]?.v : undefined, two ? nums[1][i]?.u : i === sure ? numbersIn(r.sure![1])[0].v : undefined, ...more]] : []));
}

/** A cell that is safe to open. What could start a formula gets an apostrophe before it, also behind blanks and in the wide signs of an Asian keyboard. A number is no formula, whatever its sign. */
export const safe = (s: string) => (!/^-?\d+(\.\d+)?$/.test(s) && /^[\s\p{C}]*[=+\-@\uff1d\uff0b\uff0d\uff20]/u.test(s) ? `'${s}` : s);
const cell = (v: Cell) => { if (v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return ''; const s = safe(String(v).replace(/[\r\n\t]+/g, ' ').replace(/;/g, ',')); return /[",]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** `rows`: the lines of the results pages, as they show them now. `when`: what the page says that they are for. */
export function resultFile(s: Source, rows: Shown[], a: Apart | null, when: string): string {
  const all: Line[] = [
    ...aboutOf(s).map((f): Line => ['About', f.label, f.v, f.unit]), ['About', 'These results', when], ['About', 'Column “Value”', 'What the model works out. The contracts use these values'], ['About', 'Columns “Predicted” and “Measured”', 'What the gauges of the test stand should read, and what they read'],
    ...firedOf(s).map((f): Line => ['Conditions', f.label, f.v, f.unit]), ...designOf(s.d).map((f): Line => ['Design', `${f.part}, ${f.label}`, f.v, f.unit]), ...rows.flatMap((r) => linesFor(r, s.site)),
    ...(a ? QUANTITIES.flatMap((q) => a.lines.map((l): Line => ['Predicted against measured', `${q.name}, ${low(l.label)}${l.value ? '' : ': change'}`, ...(({ v, u }): [string, string, undefined, undefined, string] => [v, q.unit, undefined, undefined, u])(numbersIn(l.text[q.key])[0]), minus(l.why)])) : []),
  ];
  return `\ufeff${[COLUMNS, ...all].map((line) => COLUMNS.map((_, i) => cell(line[i] as Cell)).join(',')).join('\r\n')}\r\n`;
}

// ---------- The names ----------

/** "Kestrel-7_trace_+44C.csv": letters and digits of any alphabet, and nothing that a system or a shell would read as something else. */
export function fileName(s: Pick<Source, 'motor'>, what: string, tempC?: number): string {
  const name = s.motor.normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40); return `${[name || 'motor', what, ...(tempC === undefined ? [] : [`${tempC < 0 ? '-' : '+'}${Math.abs(tempC)}C`])].join('_')}.csv`;
}
