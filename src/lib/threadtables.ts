// The reference tables of the "Thread and fastener data" page, from src/data/threadref.json, threads.json and the tolerance
// code. Each table names its standard, its public source and what the second check of the data covered.
// The page fetches them as one static file (/thread-tables.json).
import R from '../data/threadref.json' with { type: 'json' };
import { THREAD_DB } from './threaddb.ts';
import { trapLimits, acmeLimits } from './powerthreads.ts';
import { table, type RefTable } from './reftables.ts';

const S = R.sources as Record<string, { t: string; u: string }>;
const src = (...k: string[]) => k.map((x) => S[x]);
const mm = (l: string, n = 3) => ({ l, u: 'mm', n }), inch = (l: string, n = 4) => ({ l, u: 'in', n });
const BOTH = 'Two public sources agree for the values that were checked.';
const ONE = 'One public source only. Check these values against the standard before you use them on a drawing.';

const trapFit = (key: string, name: string, screw: string, nut: string, text: string) => table({
  key, group: 'Power threads', name, std: 'ISO 2903 and ISO 2904', check: BOTH, src: src('iso2904', 'iso2903_16', 'iso2903'),
  cols: [{ l: 'Thread' }, mm('Screw major max'), mm('min'), mm('Screw pitch max'), mm('min'), mm('Screw minor max'), mm('min'), mm('Nut major min'), mm('Nut pitch min'), mm('max'), mm('Nut minor min'), mm('max')],
  rows: R.trapSizes.flatMap(({ d, P }) => {
    const l = trapLimits(d, P, screw, nut);
    return l ? [[`Tr${d}x${P}`, l.screw.dmax, l.screw.dmin, l.screw.d2max, l.screw.d2min, l.screw.d3max, l.screw.d3min, l.nut.D4min, l.nut.D2min, l.nut.D2max, l.nut.D1min, l.nut.D1max]] : [];
  }),
  notes: [text, 'For a multi-start thread, multiply the pitch diameter tolerance by 1.12 for 2 starts, 1.25 for 3, 1.4 for 4, and 1.6 for 5 or more.'],
});

const M = THREAD_DB.filter((t) => t.family === 'M'), U = THREAD_DB.filter((t) => ['UNC', 'UNF', 'UNEF', 'UN'].includes(t.family));

export const THREAD_TABLES: RefTable[] = [
  table({ key: 'iso261', group: 'Size series', name: 'ISO metric sizes, 1 to 100 mm', std: 'ISO 261', check: BOTH, src: src('iso261'),
    cols: [{ l: 'Thread' }, mm('Pitch', 2), { l: 'Series' }, { l: 'Choice' }, mm('Pitch diameter'), mm('Minor diameter, nut'), { l: 'Stress area', u: 'mm²', n: 2 }],
    rows: M.map((t) => [t.key, t.P, t.coarse ? 'coarse' : 'fine', t.choice ?? null, t.d2, t.d - 1.082532 * t.P, t.As]),
    notes: ['Choice 1 diameters are the preferred ones. The limits of size of each thread are in the limits calculator on the Threads page.'] }),
  table({ key: 'unified', group: 'Size series', name: 'Unified sizes: UNC, UNF, UNEF and UN', std: 'ASME B1.1', check: 'The limits from these sizes agree with 965 of 1000 published values, and the others differ in the last decimal. No published limit was found for 4-UN.', src: src('h28_2b', 'h28_2a'),
    cols: [{ l: 'Thread' }, { l: 'Threads per inch' }, inch('Major diameter'), inch('Pitch diameter'), inch('Minor diameter, nut'), { l: 'Stress area', u: 'in²', n: 4 }],
    rows: U.map((t) => [t.key, t.tpi!, t.inch!, t.d2 / 25.4, t.inch! - 1.082532 / t.tpi!, t.As / 645.16]) }),

  table({ key: 'trap', group: 'Power threads', name: 'Trapezoidal threads: basic sizes', std: 'ISO 2904, 30° profile', check: BOTH, src: src('iso2904', 'iso2901'),
    cols: [{ l: 'Thread' }, { l: 'Choice' }, mm('Pitch', 1), mm('Pitch diameter'), mm('Nut major D4'), mm('Screw minor d3'), mm('Nut minor D1')],
    rows: R.trapSizes.map((r) => [`Tr${r.d}x${r.P}`, r.choice, r.P, r.d2, r.D4, r.d3, r.D1]),
    notes: ['Choice 1 diameters are the preferred ones. The flanks carry the load, so the major and minor diameters have a clearance.'] }),
  trapFit('trap7', 'Trapezoidal limits: medium fit 7H/7e', '7e', '7H', 'The usual fit for a normal length of engagement.'),
  trapFit('trap8', 'Trapezoidal limits: coarse fit 8H/8c', '8c', '8H', 'For dirt, long threads or a rough finish, at a normal length of engagement.'),
  table({ key: 'acme', group: 'Power threads', name: 'Acme threads, general purpose', std: 'ASME B1.5 (from NBS Handbook H28)', check: 'A second table agrees on the sizes and the basic diameters. The class limits come from the formulas of the handbook.', src: src('h28_57'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, inch('Pitch diameter'), inch('Minor diameter'), inch('Thread height'), inch('Screw pitch 2G max'), inch('min'), inch('Nut pitch 2G max'), inch('Screw pitch 3G max'), inch('min'), { l: 'Stress area 3G', u: 'in²', n: 4 }],
    rows: R.acme.map((r) => { const a = acmeLimits(r.size, '2G')!, b = acmeLimits(r.size, '3G')!; return [`${r.size}-${r.tpi}`, r.tpi, r.d2, r.d1, r.h, a.d2max, a.d2min, a.D2max, b.d2max, b.d2min, r.stressArea3G]; }),
    notes: ['29° profile. Class 2G is the usual choice. Classes 3G and 4G have less backlash.'] }),
  table({ key: 'stub', group: 'Power threads', name: 'Stub Acme threads', std: 'ASME B1.8 (from NBS Handbook H28)', check: ONE, src: src('h28_57'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, inch('Major diameter'), inch('Pitch diameter'), inch('Minor diameter'), inch('Screw allowance'), inch('Pitch tolerance')],
    rows: R.stub.map((r) => [`${r.size}-${r.tpi}`, r.tpi, r.D, r.d2, r.d1, r.allowance, r.pdTol]), notes: ['The thread height is 0.3 of the pitch, against 0.5 for Acme. It suits thin walls.'] }),
  table({ key: 'buttress', group: 'Power threads', name: 'Metric buttress threads', std: 'DIN 513 and IS 4696, 3° load flank', check: 'All diameters repeat from the profile formulas. No second table with rows was found.', src: src('is4696_2', 'is4696_3', 'gn_butt'),
    cols: [{ l: 'Thread' }, { l: 'Choice' }, mm('Pitch', 1), mm('Screw pitch diameter'), mm('Nut minor D1'), mm('Screw minor d3')],
    rows: R.buttress.map((r) => [`S${r.d}x${r.P}`, r.choice, r.P, r.d2, r.D1, r.d3]), notes: ['It carries a large load in one direction only. The steep flank has almost no radial force, so it does not split the nut.'] }),
  table({ key: 'buttin', group: 'Power threads', name: 'Inch buttress: pitches and allowances', std: 'ASME B1.9, 7° load flank (from NBS Handbook H28)', check: 'The allowances repeat from the formulas. No second table was found.', src: src('h28_57'),
    cols: [{ l: 'Diameter range, in' }, { l: 'Threads per inch' }, inch('Allowance')], rows: R.buttressInch.flatMap((r) => r.tpi.map((t, k) => [r.range, t, r.allowanceG[k]])) }),

  table({ key: 'bsw', group: 'British threads', name: 'British Standard Whitworth, BSW', std: 'BS 84, 55° profile', check: 'A second table agrees with 17 core diameters. The other diameters are calculated from the profile.', src: src('npl', 'gn_bsw', 'etb_bsw'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, inch('Major diameter'), inch('Effective diameter'), inch('Core diameter'), mm('Tap drill', 1)], rows: R.bsw.map((r) => [r.size, r.tpi, r.D, r.effective, r.minor, r.tapDrill_mm ?? null]) }),
  table({ key: 'bsf', group: 'British threads', name: 'British Standard Fine, BSF', std: 'BS 84, 55° profile', check: 'A second table agrees with 23 core diameters. The other diameters are calculated from the profile.', src: src('torq_bsf', 'npl'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, mm('Major diameter'), mm('Effective diameter'), mm('Core diameter')], rows: R.bsf.map((r) => [r.size, r.tpi, r.size.split(' ').reduce((a, x) => a + (x.includes('/') ? +x.split('/')[0] / +x.split('/')[1] : +x), 0) * 25.4, r.effective_mm, r.minor_mm]) }),
  table({ key: 'ba', group: 'British threads', name: 'British Association, BA', std: 'BS 93, 47.5° profile', check: 'A second table agrees with 12 core diameters.', src: src('npl', 'fd_ba'),
    cols: [{ l: 'Size' }, mm('Pitch', 2), mm('Major diameter', 2), mm('Effective diameter'), mm('Core diameter'), mm('Tap drill', 2)], rows: R.ba.map((r) => [`${r.no} BA`, r.P_mm, r.effective_mm + 0.6 * r.P_mm, r.effective_mm, r.minor_mm, r.tapDrill_mm]) }),

  table({ key: 'clear', group: 'Holes and inserts', name: 'Clearance holes for bolts', std: 'ISO 273', check: ONE, src: src('iso273'),
    cols: [{ l: 'Bolt' }, mm('Fine', 1), mm('Medium', 1), mm('Coarse', 1)], rows: R.clearance.map((r) => [`M${r.d}`, r.fine, r.medium, r.coarse]), notes: ['ISO 273 suggests a tolerance of H12 for the fine series, H13 for medium and H14 for coarse.'] }),
  table({ key: 'drillm', group: 'Holes and inserts', name: 'Tap drills, metric', std: 'Workshop values', check: ONE, src: src('hpa'),
    cols: [{ l: 'Thread' }, { l: 'Series' }, mm('Drill', 2), { l: 'Thread depth', u: '%', n: 0 }], rows: R.drillMetric.map((r) => [r.thread, r.coarse ? 'coarse' : 'fine', r.drill, r.percent]),
    notes: ['Thread depth = 100 (d − drill) / 1.299P. The finished hole must be inside the minor diameter limits of the class. Measure it.'] }),
  table({ key: 'drilli', group: 'Holes and inserts', name: 'Tap drills, Unified', std: 'FED-STD-H28/2A', check: ONE, src: src('h28_2a'),
    cols: [{ l: 'Thread' }, { l: 'Drill' }, inch('Drill diameter'), { l: 'Thread depth', u: '%', n: 0 }], rows: R.drillInch.flatMap((r) => r.drills.map((x) => [`${r.size}-${r.tpi}`, (x as { drill?: string }).drill ?? 'decimal size', x.d, x.percent])),
    notes: ['Thread depth = 100 (D − drill) n / 1.299, with n threads per inch. A depth above 83% means that the drill is smaller than the least minor diameter of the nut thread, D − 1.0825 / n. H28 lists these drills because a drill usually cuts a larger hole than its size. Do not use one for a hole that is reamed or milled to size, and measure the finished hole.'] }),
  table({ key: 'stim', group: 'Holes and inserts', name: 'Holes for wire inserts (STI), metric', std: 'Producer data', check: 'The basic diameters repeat from the profile. The pitch diameter limits and the drills have one source. Drills below the least minor diameter were left out.', src: src('vargus_hc'),
    cols: [{ l: 'Insert thread' }, mm('Minor diameter min'), mm('max'), mm('Pitch diameter min'), mm('max 4H'), mm('max 5H'), mm('Drill, aluminium', 2), mm('Drill, steel', 2)],
    rows: R.stiMetric.map((r) => [r.thread, r.D1min, r.D1max, r.D2min, r.D2max4H, r.D2max5H, r.drillAluminium, r.drillSteel]) }),
  table({ key: 'stii', group: 'Holes and inserts', name: 'Holes for wire inserts (STI), Unified', std: 'MS33537E', check: 'The basic diameters repeat from the profile. The limits have one source.', src: src('ms33537e'),
    cols: [{ l: 'Insert thread' }, inch('Minor diameter min'), inch('max'), inch('Pitch diameter min'), inch('max 3B'), inch('max 2B'), inch('Countersink min', 3), inch('max', 3)],
    rows: R.stiInch.map((r) => [`${r.size}-${r.tpi}`, r.D1min, r.D1max3B ?? r.D1max ?? null, r.D2min, r.D2max3B, r.D2max2B, r.csinkMin ?? null, r.csinkMax ?? null]),
    notes: ['Install the end of the insert 0.75 to 1.5 pitches below the surface when the hole has a countersink. The countersink angle is 120°.'] }),
  table({ key: 'inslen', group: 'Holes and inserts', name: 'Wire insert length, in diameters', std: 'MS33537E', check: ONE, src: src('ms33537e'),
    cols: [{ l: 'Shear strength of the part', u: 'MPa', n: 0 }, ...['54', '75', '96', '108', '125', '132', '160', '180', '220'].map((k) => ({ l: `Bolt ${Math.round(+k * 6.895)} MPa` }))],
    rows: R.insertLength.map((r) => [r.parentShear_psi * 0.0068948, ...['54', '75', '96', '108', '125', '132', '160', '180', '220'].map((k) => (r.lengthInDiametersByBoltUTS_ksi as Record<string, number>)[k] ?? null)]),
    notes: ['The insert length that lets the bolt break before the part strips. A dash: the table gives no length for that pair.'] }),

  table({ key: 'boss', group: 'Ports and pipe threads', name: 'Straight-thread boss for tube fittings', std: 'MS33649C, superseded by AS5202', check: 'The ring sizes agree with a second table. The boss dimensions have one source.', src: src('ms33649', 'as568_apple'),
    cols: [{ l: 'Dash' }, { l: 'Thread' }, inch('Spotface C bore A', 3), inch('B min', 3), inch('C', 3), inch('D', 3), inch('E', 3), inch('G min', 3), inch('J min', 3), { l: 'O-ring' }],
    rows: R.boss.map((r) => [`-${r.dash}`, r.thread, r.A, r.Bmin, r.C, r.D, r.E, r.Gmin, r.Jmin, r.ring]), notes: ['The letters are those of the drawing in MS33649. SAE J1926-1 ports use the same rings, but not the same thread class.'] }),
  table({ key: 'r900', group: 'Ports and pipe threads', name: 'O-rings for tube fitting bosses', std: 'AS568, 900 series', check: BOTH, src: src('as568_apple'),
    cols: [{ l: 'Ring' }, { l: 'Tube, in' }, inch('Inside diameter', 3), inch('±', 3), inch('Section', 3), inch('±', 3)], rows: R.rings900.map((r) => [r.dash, r.tubeOD, r.ID, r.IDtol, r.W, r.Wtol]) }),
  table({ key: 'iso6149', group: 'Ports and pipe threads', name: 'Metric ports with an O-ring', std: 'ISO 6149-1', check: 'Two editions agree, except for the gland of M8 and M10. The table has the 2022 value.', src: src('iso6149_22', 'iso6149_06'),
    cols: [{ l: 'Thread' }, mm('Spotface, wide', 1), mm('narrow', 1), mm('Gland d5', 1), mm('Gland depth L1', 1), mm('Thread depth L4 min', 1), mm('Drill depth L2 min', 1), { l: 'Gland angle', u: '°', n: 0 }],
    rows: R.iso6149.map((r) => [r.thread, r.d2wide, r.d2narrow, r.d5, r.L1, r.L4min, r.L2min ?? null, r.Zdeg]), notes: ['Thread class 6H. Tolerances: d5 +0.1 mm and L1 +0.4 mm. The M20 x 1.5 port is for cartridge valves only.'] }),
  table({ key: 'flare', group: 'Ports and pipe threads', name: '37° flared fitting ends', std: 'MS33656J, superseded by AS4395', check: ONE, src: src('ms33656'),
    cols: [{ l: 'Dash' }, { l: 'Tube, in' }, { l: 'Thread' }, inch('Bore', 3), inch('Hexagon', 3)], rows: R.flare37.map((r) => [`-${r.dash}`, r.tubeOD, r.thread, r.bore, r.hex]) }),
  table({ key: 'g', group: 'Ports and pipe threads', name: 'G threads (BSPP)', std: 'ISO 228-1', check: BOTH, src: src('iso228'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, mm('Major diameter'), mm('Pitch diameter'), mm('Minor diameter'), mm('Pitch tolerance A'), mm('B'), mm('Nut minor tolerance'), mm('Screw major tolerance')],
    rows: R.G.map((r) => [`G ${r.size}`, r.tpi, r.d, r.d2, r.d1, r.Td2A, r.Td2B, r.TD1, r.Td]) }),
  table({ key: 'r', group: 'Ports and pipe threads', name: 'R, Rc and Rp threads (BSPT)', std: 'ISO 7-1', check: BOTH, src: src('iso7_1'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, mm('Major diameter'), mm('Gauge length', 1), mm('Gauge length min', 1), mm('max', 1), mm('Useful thread', 1), mm('Wrench allowance', 1)],
    rows: R.R.map((r) => [`R ${r.size}`, r.tpi, r.d, r.gauge, r.gaugeMin, r.gaugeMax, r.usefulNom, r.fitting]), notes: ['The diameters are at the gauge plane. Taper 1 in 16 on the diameter.'] }),
  table({ key: 'npt', group: 'Ports and pipe threads', name: 'NPT and ANPT threads', std: 'ASME B1.20.1 and MIL-P-7105B', check: 'A second table agrees on the outside diameters and pitches. The gauge lengths have one source.', src: src('milp7105b', 'gn_npt'),
    cols: [{ l: 'Size' }, { l: 'Threads per inch' }, inch('Outside diameter', 3), inch('Hand-tight L1'), inch('Effective L2'), inch('E0 at the end'), inch('E1 at L1'), mm('Tap drill', 1)],
    rows: R.NPT.map((r) => [r.size, r.tpi, r.D, r.L1 ?? null, r.L2, r.E0, r.E1 ?? null, r.tapDrill_mm ?? null]), notes: ['ANPT has the same sizes. It adds gauge checks on L1, L2 and L3 and on the crests, the roots and the taper.'] }),
  table({ key: 'nptf', group: 'Ports and pipe threads', name: 'NPTF dryseal: crest and root truncation', std: 'ASME B1.20.3 (from the 1949 supplement of H28)', check: ONE, src: src('h28_49'),
    cols: [{ l: 'Threads per inch' }, { l: 'At' }, { l: 'Least', u: 'pitches', n: 3 }, { l: 'Most', u: 'pitches', n: 3 }, inch('Least'), inch('Most')], rows: R.nptf.map((r) => [r.tpi, r.at, r.minTruncation_p, r.maxTruncation_p, r.min_in, r.max_in]),
    notes: ['The crests close on the roots before or with the flanks, so the thread can seal without a sealant.'] }),

  table({ key: 'cls', group: 'Bolts and nuts', name: 'Property classes of steel bolts', std: 'ISO 898-1', check: 'A second table agrees with 10 classes. Its hardness limits come from another edition and differ.', src: src('iso898_1'),
    cols: [{ l: 'Class' }, { l: 'Size' }, { l: 'Tensile min', u: 'MPa', n: 0 }, { l: 'Yield or proof min', u: 'MPa', n: 0 }, { l: 'Proof stress', u: 'MPa', n: 0 }, { l: 'Elongation min', u: '%', n: 0 }, { l: 'Hardness', u: 'HV' }],
    rows: R.classes.map((r) => [r.cls, r.range ?? 'all', r.Rm, r.Rp, r.proofStress, r.A_percent ?? null, `${r.HVmin} to ${r.HVmax}`]) }),
  table({ key: 'proof', group: 'Bolts and nuts', name: 'Proof loads of metric bolts, coarse thread', std: 'ISO 898-1', check: BOTH, src: src('iso898_1'),
    cols: [{ l: 'Bolt' }, { l: 'Stress area', u: 'mm²', n: 1 }, ...['4.6', '8.8', '10.9', '12.9'].map((c) => ({ l: `Class ${c}`, u: 'kN', n: 1 }))], rows: R.proofLoads.map((r) => [`M${r.d}`, r.As, r.F4_6 / 1000, r.F8_8 / 1000, r.F10_9 / 1000, r.F12_9 / 1000]) }),
  table({ key: 'nuts', group: 'Bolts and nuts', name: 'Proof stress of nuts by class', std: 'ISO 898-2:1992', check: BOTH, src: src('iso898_2'),
    cols: [{ l: 'Class' }, ...['To M4', 'M5 to M7', 'M8 to M10', 'M12 to M16', 'M18 to M39'].map((l) => ({ l, u: 'MPa', n: 0 }))], rows: R.nutStress.map((r) => [r.cls, ...r.Sp]),
    notes: ['The class 8 values are for style 1 to M16. Thin nuts: class 04 has a proof stress of 380 MPa and class 05 has 500 MPa.'] }),
  table({ key: 'nutload', group: 'Bolts and nuts', name: 'Proof loads of nuts, coarse thread', std: 'ISO 898-2:1992', check: BOTH, src: src('iso898_2'),
    cols: [{ l: 'Nut' }, { l: 'Class 8', u: 'kN', n: 1 }, { l: 'Class 10', u: 'kN', n: 1 }, { l: 'Class 12, style 2', u: 'kN', n: 1 }], rows: R.nutLoads.map((r) => [`M${r.d}`, r.proof8 / 1000, r.proof10 / 1000, r.proof12style2 / 1000]) }),
  table({ key: 'inox', group: 'Bolts and nuts', name: 'Stainless steel bolts', std: 'ISO 3506-1:1997', check: ONE, src: src('iso3506_1_97', 'iso3506_1_20'),
    cols: [{ l: 'Grade' }, { l: 'Class' }, { l: 'Size' }, { l: 'Tensile min', u: 'MPa', n: 0 }, { l: '0.2% proof min', u: 'MPa', n: 0 }, { l: 'Extension min, mm' }], rows: R.stainless.map((r) => [r.grade, r.cls, r.range ?? 'by agreement', r.Rm, r.Rp, r.elongation_mm]),
    notes: ['The 2020 edition adds class 100, grade A8 and duplex grades. Those values are not in this table.'] }),
  table({ key: 'inoxt', group: 'Bolts and nuts', name: 'Breaking torque of small A2 and A4 screws', std: 'ISO 3506-1:1997', check: ONE, src: src('iso3506_1_97'),
    cols: [{ l: 'Screw' }, ...['50', '70', '80'].map((c) => ({ l: `Class ${c}`, u: 'N·m', n: 2 }))], rows: R.breakTorque.map((r) => [`M${r.d}`, r.T50, r.T70, r.T80]) }),
  table({ key: 'inchb', group: 'Bolts and nuts', name: 'Inch bolt grades', std: 'SAE J429 and ASTM', check: 'A second table agrees on the strengths and proof stresses that it lists. The yield strengths have one source.', src: src('fastenal'),
    cols: [{ l: 'Grade' }, { l: 'Size' }, { l: 'Proof stress', u: 'MPa', n: 0 }, { l: 'Tensile min', u: 'MPa', n: 0 }, { l: 'Yield min', u: 'MPa', n: 0 }, { l: 'Tensile min', u: 'ksi', n: 0 }], rows: R.inchBolts.map((r) => [r.std, r.range, r.proof_MPa ?? null, r.Rm_MPa, r.Rp_MPa ?? null, r.Rm_ksi]) }),
  table({ key: 'inchn', group: 'Bolts and nuts', name: 'Inch nut grades', std: 'ASTM A563, A194 and SAE J995', check: ONE, src: src('fastenal'),
    cols: [{ l: 'Grade' }, { l: 'Type' }, { l: 'Proof stress', u: 'MPa', n: 0 }, { l: 'Proof stress', u: 'ksi', n: 0 }], rows: R.inchNuts.map((r) => [r.std, r.range, r.proof_MPa, r.proof_ksi]) }),
  table({ key: 'b180', group: 'Bolts and nuts', name: 'Aerospace steel bolts, 180 ksi class', std: 'MIL-B-8831B, superseded by NASM8831', check: ONE, src: src('milb8831b'),
    cols: [{ l: 'Size' }, { l: 'Ultimate tension min', u: 'kN', n: 1 }, { l: 'Double shear min', u: 'kN', n: 1 }, { l: 'Ultimate tension min', u: 'lbf', n: 0 }, { l: 'Double shear min', u: 'lbf', n: 0 }], rows: R.bolts180.map((r) => [r.size, r.ultimateTension_kN, r.doubleShear_kN, r.ultimateTension_lbf, r.doubleShear_lbf]),
    notes: ['Tensile strength 180 ksi (1241 MPa) and shear strength 108 ksi (745 MPa), for two shear planes.',
      'From 3/8 up, the tension load is 180 ksi times the area at the pitch diameter. That area is 4 to 9% larger than the tensile stress area, so 180 ksi times the stress area gives a lower load. The three smaller sizes have 173 ksi on the same area.'] }),
  table({ key: 'b220', group: 'Bolts and nuts', name: 'Aerospace alloy 718 bolts, 220 ksi class', std: 'MIL-B-85604A', check: ONE, src: src('milb85604a'),
    cols: [{ l: 'Size' }, { l: 'Ultimate tension min', u: 'kN', n: 1 }, { l: 'Ultimate tension min', u: 'lbf', n: 0 }, { l: 'Tension at 482 °C', u: 'lbf', n: 0 }, { l: 'Double shear', u: 'lbf', n: 0 }, { l: 'Double shear at 482 °C', u: 'lbf', n: 0 }], rows: R.bolts220.map((r) => [r.size, r.ultimateTensionMin_kN, r.ultimateTensionMin_lbf, r.ultimateTension900F_lbf, r.doubleShear_lbf, r.doubleShear900F_lbf]),
    notes: ['The tension load is 220 ksi times the area at the pitch diameter, as in the 180 ksi table from 3/8 up. That area is 5 to 13% larger than the tensile stress area, so 220 ksi times the stress area gives a lower load.'] }),
  table({ key: 'hex', group: 'Bolts and nuts', name: 'Hexagon heads', std: 'ISO 4014 and ISO 4017', check: ONE, src: src('iso4014'),
    cols: [{ l: 'Bolt' }, mm('Across flats', 0), mm('Head height', 1), mm('Across corners min', 2), mm('Bearing diameter min', 2)], rows: R.hexHeads.map((r) => [`M${r.d}`, r.s, r.k, r.eMin, r.dwMin]), notes: ['The minimums are for grade A to M24 and for grade B above.'] }),
  table({ key: 'socket', group: 'Bolts and nuts', name: 'Socket head cap screws', std: 'ISO 4762', check: ONE, src: src('iso4762'),
    cols: [{ l: 'Screw' }, mm('Head diameter max', 1), mm('Head height max', 1), mm('Socket', 1), mm('Socket depth min', 2), mm('Thread length', 0), mm('Bearing diameter min', 2)], rows: R.socketHeads.map((r) => [`M${r.d}`, r.dkMax, r.kMax, r.socket, r.tMin, r.bRef, r.dwMin]),
    notes: ['The head diameter is for a plain head. A knurled head can be larger: up to 10.22 mm for M6, 13.27 mm for M8, 16.27 mm for M10 and 18.27 mm for M12 in ISO 4762. Use the larger value for a counterbore or for screws side by side.'] }),
];
