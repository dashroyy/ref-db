// Writes a STEP file (ISO 10303-21, with the schema AP214 that nearly every CAD program reads): solids with true faces in millimetres, each a part with a name and a colour, and one assembly that says where they stand.
// The solids come from brep.ts. Nothing here knows what a motor is. No DOM and no three.js.
import { type Body, type Curve, type P3, type Spline, type Surface } from './brep.ts';
import type { Placed } from './threemf.ts';

/** One part, of one solid as a rule. `at`: each copy of it, with its name, and where it stands: a turn, by its three rows, and a shift. */
export interface CadPart { name: string; color: string; bodies: Body[]; at: (Placed & { name: string })[] }

/** A text: a quote twice, a backslash twice, and all that is no plain ASCII by its number. */
const text = (s: string) => `'${[...s.replace(/[\u0000-\u001f\u007f]/g, ' ')].map((c) => (c === "'" ? "''" : c === '\\' ? '\\\\' : c.charCodeAt(0) < 127 ? c : c.length > 1 ? `\\X4\\${c.codePointAt(0)!.toString(16).toUpperCase().padStart(8, '0')}\\X0\\` : `\\X2\\${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}\\X0\\`)).join('')}'`;
/** A number always has its point. */
const num = (v: number, digits = 10) => { if (!Number.isFinite(v)) throw new Error('not a number'); const s = v.toFixed(digits).replace(/0+$/, ''); return s === '-0.' ? '0.' : s; };

/** `about`: what the file is, a sentence to an entry: it stands in the head of the file and in the description of every product. */
export function stepFile(parts: CadPart[], name: string, about: string[], program: string): string {
  const out: string[] = [], known = new Map<string, number>(); let n = 0;
  const add = (s: string) => { out.push(`#${++n}=${s};`); return `#${n}`; }, same = (s: string) => { const k = known.get(s); if (k) return `#${k}`; const id = add(s); known.set(s, n); return id; }, list = (a: string[]) => `(${a.join(',')})`; // `same`: a point or a direction that is there already is not written again
  const point = (p: readonly number[]) => same(`CARTESIAN_POINT('',${list(p.map((v) => num(v)))})`), way = (p: readonly number[]) => { const l = Math.hypot(...p); return same(`DIRECTION('',${list(p.map((v) => num(v / l, 12)))})`); };
  const axes = (o: readonly number[], z: P3, x?: P3) => { const a: P3 = Math.abs(z[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0], k = a[0] * z[0] + a[1] * z[1] + a[2] * z[2]; return same(`AXIS2_PLACEMENT_3D('',${point(o)},${way(z)},${way(x ?? [a[0] - k * z[0], a[1] - k * z[1], a[2] - k * z[2]])})`); };
  const knots = (s: Spline) => list(s.u.map((_, i) => (i && i < s.u.length - 1 ? '1' : '4'))), spline = (s: Spline) => same(`B_SPLINE_CURVE_WITH_KNOTS('',3,${list(s.p.map(point))},.UNSPECIFIED.,.F.,.F.,${knots(s)},${list(s.u.map((u) => num(u)))},.UNSPECIFIED.)`);
  const curve = (c: Curve, a: P3, b: P3) => { if (c.k === 'circle') return same(`CIRCLE('',${axes(c.c, c.n)},${num(c.r)})`); if (c.k === 'spline') return spline(c.s); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return same(`LINE('',${point(a)},${same(`VECTOR('',${way(d)},1.)`)})`); };
  const surface = (s: Surface) => s.k === 'plane' ? same(`PLANE('',${axes(s.o, s.n)})`) : s.k === 'cylinder' ? same(`CYLINDRICAL_SURFACE('',${axes(s.o, s.n)},${num(s.r)})`) : s.k === 'cone' ? same(`CONICAL_SURFACE('',${axes(s.o, s.n)},${num(s.r)},${num(Math.atan(s.t), 12)})`) : s.k === 'turned' ? same(`SURFACE_OF_REVOLUTION('',${spline(s.s)},${same(`AXIS1_PLACEMENT('',${point(s.o)},${way([1, 0, 0])})`)})`) : s.k === 'drawn' ? same(`SURFACE_OF_LINEAR_EXTRUSION('',${spline(s.s)},${same(`VECTOR('',${way(s.n)},1.)`)})`)
    : same(`B_SPLINE_SURFACE_WITH_KNOTS('',3,1,${list(s.s.p.map((p, i) => list([point(p), point(s.z.p[i])])))},.UNSPECIFIED.,.F.,.F.,.F.,${knots(s.s)},(2,2),${list(s.s.u.map((u) => num(u)))},(0.,1.),.UNSPECIFIED.)`);

  const app = add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')"); add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`); const maker = add(`PRODUCT_CONTEXT('',${app},'mechanical')`), stage = add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
  const mm = add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), rad = add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), sr = add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())'), near = add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-05),${mm},'distance_accuracy_value','confusion accuracy')`);
  const space = add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${near}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${rad},${sr}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))`), home = axes([0, 0, 0], [0, 0, 1], [1, 0, 0]), said = about.join(' ');
  /** A product with its definition: what an assembly refers to. */
  const product = (title: string, id: string) => { const p = add(`PRODUCT(${text(id)},${text(title)},${text(said)},(${maker}))`); add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${p}))`); const d = add(`PRODUCT_DEFINITION('design','',${add(`PRODUCT_DEFINITION_FORMATION('','',${p})`)},${stage})`); return { d, shape: add(`PRODUCT_DEFINITION_SHAPE('','',${d})`) }; };

  const root = product(name, 'model'), places: string[] = [], links: { d: string; rep: string; from: string; to: string; name: string }[] = [], styled: string[] = [];
  parts.forEach((part, i) => {
    const solids = part.bodies.map((b) => { const v = b.v.map((p) => add(`VERTEX_POINT('',${point(p)})`)), e = b.e.map((q) => add(`EDGE_CURVE('',${v[q.a]},${v[q.b]},${curve(q.c, b.v[q.a], b.v[q.b])},.T.)`));
      const faces = b.f.map((f) => { const loops = f.loops.map((l, k) => add(`${k ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',${add(`EDGE_LOOP('',${list(l.map((u) => add(`ORIENTED_EDGE('',*,*,${e[Math.abs(u) - 1]},${u > 0 ? '.T.' : '.F.'})`)))})`)},.T.)`)); return add(`ADVANCED_FACE('',${list(loops)},${surface(f.s)},${f.same ? '.T.' : '.F.'})`); });
      return add(`MANIFOLD_SOLID_BREP(${text(part.name)},${add(`CLOSED_SHELL('',${list(faces)})`)})`);
    }), rep = add(`ADVANCED_BREP_SHAPE_REPRESENTATION(${text(part.name)},${list([home, ...solids])},${space})`), own = product(part.name, `part-${i + 1}`); add(`SHAPE_DEFINITION_REPRESENTATION(${own.shape},${rep})`);
    const rgb = [1, 3, 5].map((k) => num(parseInt(part.color.slice(k, k + 2), 16) / 255, 6)), paint = same(`PRESENTATION_STYLE_ASSIGNMENT((${same(`SURFACE_STYLE_USAGE(.BOTH.,${same(`SURFACE_SIDE_STYLE('',(${same(`SURFACE_STYLE_FILL_AREA(${same(`FILL_AREA_STYLE('',(${same(`FILL_AREA_STYLE_COLOUR('',${same(`COLOUR_RGB('',${rgb.join(',')})`)})`)}))`)})`)}))`)})`)}))`); styled.push(...solids.map((s) => add(`STYLED_ITEM('color',(${paint}),${s})`)));
    // the rows of the turn say where the axes of the file go to: its columns are the axes of the part, as the assembly sees them
    for (const { turn: m = [1, 0, 0, 0, 1, 0, 0, 0, 1], shift, name: title } of part.at) { const to = axes(shift, [m[2], m[5], m[8]], [m[0], m[3], m[6]]); places.push(to); links.push({ d: own.d, rep, from: home, to, name: title }); }
  });
  const whole = add(`SHAPE_REPRESENTATION(${text(name)},${list([...new Set([home, ...places])])},${space})`); add(`SHAPE_DEFINITION_REPRESENTATION(${root.shape},${whole})`);
  links.forEach((l, i) => { const u = add(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${i + 1}',${text(l.name)},'',${root.d},${l.d},$)`), s = add(`PRODUCT_DEFINITION_SHAPE('Placement','Placement of an item',${u})`), t = add(`ITEM_DEFINED_TRANSFORMATION('','',${l.from},${l.to})`), r = add(`(REPRESENTATION_RELATIONSHIP('','',${l.rep},${whole})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${t})SHAPE_REPRESENTATION_RELATIONSHIP())`); add(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${r},${s})`); });
  add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',${list(styled)},${space})`);
  // no time in it: the same motor gives the same file
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(${list(about.map(text))},'2;1');\nFILE_NAME(${text(`${name}.step`)},'1980-01-01T00:00:00',(''),(''),${text(program)},${text(program)},'');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${out.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
