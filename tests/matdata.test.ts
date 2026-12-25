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
