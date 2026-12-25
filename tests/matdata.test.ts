import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MATERIALS } from '../src/lib/materials.ts';
import { DETAIL, SOURCES, hotCaption, hotOffset, type Comp } from '../src/lib/matdetail.ts';
import { sameAlloy } from '../src/lib/datasheet.ts';
import { REGISTER } from '../src/lib/density.ts';
import xref from '../src/data/xref.json' with { type: 'json' };
import domains from '../src/data/domains.json' with { type: 'json' };
import specs from '../src/data/specs.json' with { type: 'json' };
import * as ti from '../src/data/specs-ti.mjs';

// The rules that hold the material data together: physics inside one entry, one value for one thing, and one
// designation number for one alloy.

const LIB = MATERIALS.filter((m) => m.family !== 'prop');
const METAL = new Set(['al', 'mg', 'ti', 'steel', 'ss', 'ni', 'cu', 'refract']);
const row = (name: string) => { const r = xref.rows.find((x) => x.name === name); assert.ok(r, name); return r!; };
const mat = (name: string) => { const m = MATERIALS.find((x) => x.name === name); assert.ok(m, name); return m!; };

test('strength, stiffness and density of every entry are possible', () => {
  for (const m of LIB) {
    if (m.Fty && m.Ftu) assert.ok(m.Fty <= m.Ftu, `${m.name}: yield ${m.Fty} above ultimate ${m.Ftu}`);
    if (METAL.has(m.family) && m.E && m.rho && !/^Beryllium \(|AlBeMet|MMC|TiAl/.test(m.name)) { // beryllium, metal-matrix and intermetallic metals are stiffer
      const s = m.E / m.rho; // specific stiffness of the structural metals, MPa·m³/kg
      assert.ok(s > 7 && s < 40, `${m.name}: E/rho ${s.toFixed(1)}`);
    }
  }
});

test('the detail records are in order: melting range, service temperature, fatigue strength, sources', () => {
  for (const [name, d] of Object.entries(DETAIL)) {
    const m = mat(name);
    if (d.melt && d.melt[1]) assert.ok(d.melt[0] <= d.melt[1], name);
    if (d.melt && m.Tmax) assert.ok(m.Tmax < d.melt[0], `${name}: service temperature above the solidus`);
    if (d.fat && m.Ftu) assert.ok(d.fat[0] < 0.75 * m.Ftu, `${name}: fatigue strength`);
    if (d.hot) for (let i = 1; i < d.hot.length; i++) assert.ok(d.hot[i][0] > d.hot[i - 1][0], `${name}: hot table not in ascending temperature`);
    for (const s of d.src) assert.ok(SOURCES[s], `${name}: no source ${s}`);
  }
});

test('the chart of strength at temperature says what its source leaves open and where it starts', () => {
  const set = (name: string, tag?: string) => { const m = mat(name); return { name, tag, d: DETAIL[name], Fty: m.Fty, Ftu: m.Ftu }; };
  // MIL-HDBK-694A gives no time at heat
  for (const n of ['Al 2011-T3', 'Al 3003-H14', 'Al 5052-H34']) {
    assert.ok(!hotCaption([set(n)]).includes('short time'), n);
    assert.match(hotCaption([set(n)]), /gives no soak time/, n);
  }
  assert.match(hotCaption([set('Stainless 316')]), /^Strength at temperature after a short time at heat: Stainless 316\. Long/);
  // minimum in the table, typical in the curve
  assert.match(hotCaption([set('17-4PH (H1150)', 'red'), set('Stainless 316', 'blue')]), /17-4PH \(H1150\) \(red\) and Stainless 316 \(blue\).*924\/1021 MPa.*not at the 724\/930 MPa of the table, which are the specification minimum/);
  assert.equal(hotOffset(set('Inconel 725 (aged)')), undefined);
  // and the page uses it
  assert.match(readFileSync(new URL('../src/components/DatasheetCalc.astro', import.meta.url), 'utf8'), /data-hotcap\]'\)!\.textContent = hotCaption\(/);
});

// ---------------------------------------------------------------------------------------------- designation numbers
const RX = { enNo: /\b[123]\.\d{4}\b/g, uns: /\b[A-HJ-NP-Z]\d{5}\b/g };
const nums = (s: string, f: 'enNo' | 'uns') => (/nearest/.test(s) ? [] : [...new Set(s.match(RX[f]) ?? [])]);
/** Names for one alloy (or for a fastener class and its steel) that a program cannot see from the text. */
const SAME = [['4140', 'ASTM A193 B7'], ['Brass CZ114', 'Manganese bronze C67500'], ['36NiCrMo16', '35NCD16'], ['304', 'A2-70'], ['316', 'A4-80'], ['Aluminium bronze AB2', 'Nickel aluminium bronze C95800']];

test('one designation number belongs to one alloy', () => {
  const by = new Map<string, string[]>();
  for (const r of xref.rows) for (const f of ['enNo', 'uns'] as const) for (const n of nums(r[f], f)) by.set(n, [...(by.get(n) ?? []), r.name]);
  const base = (n: string) => n.replace(/^(Aluminium|Stainless|Titanium|Magnesium|Copper) /, '').split(/[ ,(]/)[0].replace(/-(T|H|O|F)\d*$/, '');
  for (const [n, names] of by) for (const a of names) for (const b of names) {
    if (a === b || base(a) === base(b) || base(a).startsWith(`${base(b)}-`) || base(b).startsWith(`${base(a)}-`) || a.split(' (')[0].startsWith(b.split(' (')[0]) || b.split(' (')[0].startsWith(a.split(' (')[0])) continue;
    if (/^(Inconel|Cu-15Ni)/.test(a) && a.split(/[ (]/)[1] === b.split(/[ (]/)[1]) continue;
    assert.ok(SAME.some(([p, q]) => (a.includes(p) && b.includes(q)) || (a.includes(q) && b.includes(p))), `${n}: ${a} and ${b}`);
  }
});

test('a specification sheet gives the numbers of the equivalence table', () => {
  const sheets = [...specs.specs, ...Object.values(ti).flat()] as { name: string; family: string; base?: string }[];
  let n = 0;
  for (const s of sheets) for (const f of ['enNo', 'uns'] as const) {
    const here = nums(s.base ?? '', f), there = xref.rows.filter((r) => sameAlloy(s, r) || sameAlloy(r, s)).flatMap((r) => nums(r[f], f));
    if (!here.length || !there.length) continue;
    n++;
    assert.ok(here.some((x) => there.includes(x)), `${s.name}: ${here} on the sheet, ${there} in the table`);
  }
  assert.ok(n > 35, `${n} compared`);
});

test('numbers that were once given to the wrong alloy', () => {
  assert.equal(row('Aluminium A356 / LM25').uns, 'A13560'); // A03560 is 356.0
  assert.equal(row('Magnesium ZK61A-T5').uns, 'M16610');
  assert.match(row('Ti-6Al-4V ELI (Grade 23)').uns, /R56407 \(Grade 23\)/);
  assert.equal(row('15CDV6').uns, '—'); // K11562 is 1Cr-0.5Mo steel (ASTM A335 P12)
  assert.equal(row('Structural steel S355').uns, '—');
  assert.equal(row('Maraging 18Ni-300').en, 'X2NiCoMo18-9-5'); // X3NiCoMoTi18-9-5 is tool steel 1.2709
  assert.match(row('Nimonic 901 / Incoloy 901').legacyBs, /HR 53/);
  assert.match(row('Aluminium 2014A').uns, /nearest/);
  const s = specs.specs.find((x) => x.name.includes('7010'))!;
  assert.match(s.base, /3\.4394/); // 3.4144 is 7050
  assert.ok(!JSON.stringify(specs).includes('K11562'));
  // NASA, "Aluminum 2195 T8 Gore Development" (NTRS 20160008018): 2219 is the baseline of the SLS core stage
  assert.ok(!/2195[^"]*SLS core barrel/.test(JSON.stringify(domains)));
  assert.match(MATERIALS.find((m) => m.name.startsWith('Zircaloy-4'))!.spec ?? '', /UNS R60804/);
});
