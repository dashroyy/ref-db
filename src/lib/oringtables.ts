// The reference tables of the "O-ring data" page, from src/data/oringsizes.json, oringref.json, orings.json and the O-ring library.
// Each table names its standard, its public source and what the second check of the data covered.
// The page fetches them as one static file (/oring-tables.json).
import R from '../data/oringref.json' with { type: 'json' };
import Z from '../data/oringsizes.json' with { type: 'json' };
import F from '../data/orings.json' with { type: 'json' };
import { AS568, BS4518 } from './oringdb.ts';
import { table, type Cell, type RefTable } from './reftables.ts';

const S = R.sources as Record<string, { t: string; u: string }>;
const src = (...k: string[]) => k.map((x) => S[x]);
const mm = (l: string, n = 2) => ({ l, u: 'mm', n }), inch = (l: string, n = 3) => ({ l, u: 'in', n });
const TWO = 'Two public sources agree for the values that were checked.';
const MAKER = 'One seal maker only. Do not mix the dimensions of two makers in one groove.';
const pair = (v?: number[] | null): [Cell, Cell] => (v ? [v[0], v[1]] : [null, null]);
// The Parker charts are in inches: the mm value comes from the inch value, so that it does not carry the rounding of the chart
const pairIn = (v: number[]): [number, number] => [v[0] * 25.4, v[1] * 25.4];
const word = (v?: string): Cell => (v === 'ok' ? 'good' : v === 'lim' ? 'limited' : v === 'no' ? 'no' : null);
const span = (v?: number[]): Cell => (v ? `${v[0]} to ${v[1]}` : null);
const text = (v: unknown): Cell => (v === undefined || v === null || v === '' ? null : typeof v === 'number' ? v : String(v));

type Gland = { section: number; dash: string; depthIn: number[]; squeezePct: number[]; diametralClearanceIn: number[]; grooveWidth: number[]; radiusIn: number[]; eccentricityMaxTIR: number };
const W0 = new Map(R.widths.filter((w) => /^Parker/.test(w.standard)).map((w, k) => [[1.78, 2.62, 3.53, 5.33, 6.99][k], w.widthIn])); // widths with no, one and two back-up rings
const radial = (key: string, name: string, rows: Gland[], std: string, check: string, notes: string[]) => table({
  key, group: 'Grooves', name, std, check, src: src('parker07'),
  cols: [mm('Section'), { l: 'AS568 sizes' }, mm('Gland depth min'), mm('max'), { l: 'Squeeze', u: '%' }, mm('Clearance on diameter min'), mm('max'), mm('Groove width min'), mm('max'), mm('Width, one back-up ring, min'), mm('max'), mm('Width, two back-up rings, min'), mm('max'), mm('Root radius min'), mm('max'), mm('Runout max')],
  rows: rows.map((r) => { const w = W0.get(r.section)! as Record<string, number[]>; return [r.section, r.dash, ...pairIn(r.depthIn), span(r.squeezePct), ...pairIn(r.diametralClearanceIn), ...pairIn(w['0']), ...pairIn(w['1']), ...pairIn(w['2']), ...pairIn(r.radiusIn), r.eccentricityMaxTIR]; }),
  notes,
});
type BackupSize = { section: number; dash?: string } & Record<string, number | number[] | string | undefined>;
const lim = (v: unknown): [Cell, Cell] => (Array.isArray(v) ? [v[0] * 25.4, v[1] * 25.4] : typeof v === 'number' ? [v * 25.4, v * 25.4] : [null, null]);

const MEDIA = F.media.map((m) => m.key);
const HEAD: Record<string, string> = { oil: 'Mineral oil', fuel: 'Fuel', water: 'Water', steam: 'Steam', phos: 'Phosphate ester', acid: 'Acid', ozone: 'Ozone, weather', gox: 'Oxygen gas', lox: 'Liquid oxygen' };
const CMED = ['oil', 'fuel', 'water', 'steam', 'phos', 'acid', 'ozone', 'lox'];
const sheets = [...new Set(R.compounds.map((c) => c.src))];

export const ORING_TABLES: RefTable[] = [
  // ---- sizes
  table({ key: 'as568', group: 'Sizes', name: 'AS568 inch sizes', std: 'SAE AS568 (to -475: ISO 3601-1:2012 class A)', check: 'All 369 sizes were compared with two editions of the Parker handbook and the ERIKS chart. 13 sizes had an error on this site and are now correct.', src: src('parker07', 'eriks'),
    cols: [{ l: 'Size' }, inch('Inside diameter'), inch('± tolerance'), inch('Section'), inch('± tolerance'), mm('Inside diameter'), mm('± tolerance'), mm('Section'), mm('± tolerance')],
    rows: AS568.map((r) => [r.dash, r.idIn, r.idTolIn, r.csIn, r.csTolIn, r.id, r.idTol, r.cs, r.csTol]),
    notes: ['The sizes -901 to -932 are for tube-fitting ports. The last two digits are the tube size in sixteenths of an inch.'] }),
  table({ key: 'isoa', group: 'Sizes', name: 'ISO 3601-1 Series A: metric aerospace sizes', std: 'ISO 3601-1:1988, and tables 7 to 11 of the 2012 edition', check: 'All sizes and tolerances agree with two supplier lists.', src: src('parker07', 'iso2002'),
    cols: [mm('Inside diameter', 1), mm('± tolerance'), ...Z.isoSection.map(([s, t]) => ({ l: `${s} ± ${t} section` }))],
    rows: Z.isoA.map((r) => [r.id, r.idTol, ...Z.isoSection.map(([s]) => (r.sections.includes(s) ? 'yes' : null))]),
    notes: ['These sections are near AS568 sections, but not equal: 1.80 and 1.78, 2.65 and 2.62, 3.55 and 3.53, 5.30 and 5.33, 7.00 and 6.99 mm.'] }),
  table({ key: 'isog', group: 'Sizes', name: 'ISO 3601-1 Series G: older general metric sizes', std: 'ISO 3601-1:1988', check: 'One public list, of which only a sample was compared with the standard. The 2002 edition has other sizes, and the 2012 edition replaced this series with the inch-based sizes.', src: src('parker07'),
    cols: [mm('Inside diameter', 1), mm('± tolerance'), ...Z.isoSection.map(([s]) => ({ l: `${s} section` }))],
    rows: Z.isoG.map((r) => [r.id, r.idTol, ...Z.isoSection.map(([s]) => (r.sections.includes(s) ? 'yes' : null))]),
    notes: ['Rings to this series are still on sale. Do not use it for a new design.'] }),
  table({ key: 'bs4518', group: 'Sizes', name: 'BS 4518 metric sizes', std: 'BS 4518', check: TWO, src: src('roymech'),
    cols: [{ l: 'Size' }, mm('Inside diameter', 1), mm('± tolerance'), mm('Section', 1), mm('± tolerance')],
    rows: BS4518.map((r) => [r.dash, r.id, r.idTol, r.cs, r.csTol]),
    notes: ['The number is the inside diameter and the section in tenths of a millimetre: 0545-30 is 54.5 × 3.0 mm.'] }),
  table({ key: 'jis', group: 'Sizes', name: 'JIS B 2401 sizes', std: 'JIS B 2401, series P, G, V and S', check: 'The P, G and V sizes agree with two supplier lists, but G205, G215 and the other sizes marked "one source" are in one table only. The S tolerances come from an older edition.', src: src('polyjis', 'parker07', 'eriks'),
    cols: [{ l: 'Size' }, mm('Inside diameter', 1), mm('± tolerance'), mm('Section', 1), mm('± tolerance'), { l: 'Check' }],
    rows: Z.jis.map((r) => [r.no, r.id, r.idTol, r.cs, r.csTol, r.one || r.no[0] === 'S' ? 'one source' : 'two sources']),
    notes: ['P is for moving and static seals, G is for static seals, V is for vacuum flanges, and S is a small static series.', 'Some P numbers have two sections. The letter A gives the larger one: P22 has a 2.4 mm section and P22A has a 3.5 mm section.'] }),

  // ---- grooves
  radial('static', 'Static radial grooves (piston or bore)', R.glands.staticRadial as Gland[], 'Parker chart 4-2, industrial', TWO,
    ['The depth is the full space for the ring, from the groove root to the sealing surface, and it includes the clearance.', 'For silicone and fluorosilicone, use half of the clearance.', 'For vacuum, use the same groove with no back-up ring and a surface finish of 0.4 µm Ra.', 'The widths with back-up rings are for shaped rubber rings. PTFE rings need the width from their own table.']),
  radial('dynamic', 'Moving radial grooves (reciprocating)', R.glands.dynamic as Gland[], 'Parker chart 5-2, industrial', TWO,
    ['Use only the sizes in the second column. Larger rings of the same section are too thin for their diameter: they roll and twist in a moving seal.', 'A moving seal has less squeeze than a static seal, because friction and wear increase with the squeeze.']),
  table({ key: 'face', group: 'Grooves', name: 'Face seal grooves', std: 'Parker chart 4-3', check: 'A second maker gives almost the same depths.', src: src('parker07'),
    cols: [mm('Section'), mm('Groove depth min'), mm('max'), { l: 'Squeeze', u: '%' }, mm('Width for liquid min'), mm('max'), mm('Width for vacuum and gas min'), mm('max')],
    rows: R.glands.face.map((r) => [r.section, ...pairIn(r.depthIn), span(r.squeezePct), ...pairIn(r.widthLiquidIn), ...pairIn(r.widthVacuumGasIn)]),
    notes: ['With internal pressure, the outside of the ring touches the outside wall of the groove. With external pressure or an internal vacuum, the inside of the ring touches the inside wall.'] }),
  table({ key: 'dovetail', group: 'Grooves', name: 'Dovetail and half dovetail grooves', std: 'Parker charts 4-4 and 4-5, 66° wall', check: `${MAKER} Other makers use different widths and depths.`, src: src('parker07'),
    cols: [{ l: 'Type' }, mm('Section'), mm('Depth min'), mm('max'), { l: 'Squeeze', u: '%' }, mm('Width at the sharp corner min'), mm('max'), mm('Top corner radius'), mm('Bottom radius')],
    rows: [...R.glands.dovetail.map((r) => ['dovetail', r.section, ...pairIn(r.depthIn), r.squeezePct, ...pairIn(r.widthAtSharpCornerIn), r.topRadius, r.bottomRadius] as Cell[]),
      ...R.glands.halfDovetail.map((r) => ['half dovetail', r.section, ...pairIn(r.depthIn), r.squeezePct, ...pairIn(r.widthIn), null, null] as Cell[])],
    notes: ['These grooves hold the ring in a cover that opens. They are more expensive to make, so use them only when the ring must stay in the cover.', 'The radius at the top corner is critical. A small radius cuts the ring, and a large radius lets it out.'] }),
  table({ key: 'crush', group: 'Grooves', name: 'Crush seals in a 45° triangle', std: 'Parker chart 4-6', check: 'A second maker gives depths that are 0.6 to 3% larger.', src: src('parker07'),
    cols: [mm('Section'), mm('Triangle depth'), mm('+ tolerance'), mm('- tolerance')],
    rows: R.glands.crush.map((r) => [r.section, r.depth, r.tolPlus, r.tolMinus]),
    notes: ['The ring fills the triangle and takes a permanent set. Fit a new ring at each assembly.'] }),
  table({ key: 'metricdynamic', group: 'Grooves', name: 'Moving radial grooves for metric sections', std: 'Parker table 5-2b', check: MAKER, src: src('parker07'),
    cols: [mm('Section', 1), mm('Groove depth'), mm('Groove width', 1), mm('Root radius min', 1), mm('max', 1)],
    rows: R.glands.metricDynamic.map((r) => [r.section, r.depth, r.width, r.radius[0], r.radius[1]]) }),
  table({ key: 'bsgroove', group: 'Grooves', name: 'BS 4518 grooves', std: 'BS 4518', check: 'One public source only.', src: src('roymech'),
    cols: [mm('Section', 1), mm('Static width min', 1), mm('max', 1), mm('Static depth min'), mm('max'), mm('Moving width min', 1), mm('max', 1), mm('Hydraulic depth min'), mm('max'), mm('Pneumatic depth min'), mm('max'), mm('Face depth min', 1), mm('max', 1), mm('Clearance max'), mm('Lead-in, static', 1), mm('Lead-in, moving', 1)],
    rows: R.glands.bs4518.map((r) => [r.section, ...pair(r.staticWidth), ...pair(r.staticDepth), ...pair(r.dynamicWidth), ...pair(r.hydraulicDepth), ...pair(r.pneumaticDepth), ...pair(r.faceDepth), r.clearanceMax, r.leadIn, r.leadInDynamic]) }),
  table({ key: 'widths', group: 'Grooves', name: 'Aerospace groove widths, with and without back-up rings', std: 'SAE AS5857 (static) and AS4716 (moving)', check: 'The values agree with the tables of the Parker handbook of 2007. The current standards were not read.', src: src('parker07'),
    cols: [{ l: 'Standard' }, { l: 'Use' }, { l: 'AS568 sizes' }, inch('No back-up ring min'), inch('max'), inch('One ring min'), inch('max'), inch('Two rings min'), inch('max')],
    rows: R.widths.filter((w) => !/^Parker/.test(w.standard)).map((w) => { const x = w.widthIn as Record<string, number[]>; return [w.standard, w.use, w.dash, ...x['0'], ...x['1'], ...x['2']]; }),
    notes: ['AS4716 permits a clearance on the diameter of 0.10 to 0.28 mm (0.004 to 0.011 in) by size.'] }),
  table({ key: 'encap', group: 'Grooves', name: 'Encapsulated O-rings: smallest diameter and compression', std: 'Freudenberg and Marco T1021', check: MAKER, src: src('fst-enc', 'marco-T1021'),
    cols: [mm('Section'), mm('Smallest inside diameter, standard', 1), mm('Smallest, special with silicone core'), mm('Smallest, special with FKM core'), mm('Compression'), mm('Section tolerance ±')],
    rows: [...new Set([...R.glands.encapsulated, ...R.glands.encapsulatedCompression].map((r) => r.section))].sort((a, b) => a - b).map((s) => {
      const a = R.glands.encapsulated.find((r) => r.section === s), b = R.glands.encapsulatedCompression.find((r) => r.section === s);
      return [s, a?.idMinStandard ?? null, a?.idMinSpecialVMQ ?? null, a?.idMinSpecialFKM ?? null, b?.compression ?? null, b?.sectionTol ?? null];
    }),
    notes: ['Static use only. The jacket does not stretch, so use a groove that opens.', 'Warm the ring in hot water for 10 minutes before you fit it, and use a chamfer of 30° to 40° that is at least half of the section long.', 'Pressure limits of the Marco sheet: approximately 10 MPa with a solid core and 3.4 MPa with a hollow core.'] }),
  table({ key: 'spring', group: 'Grooves', name: 'Spring-energised PTFE seals: smallest groove', std: 'Marco Rubber', check: `${MAKER} Another maker uses longer grooves for the two smallest sections. Use the drawing of the seal maker.`, src: src('marco-spring'),
    cols: [{ l: 'AS568 sizes' }, { l: 'Nominal section', u: 'in' }, mm('Groove length min'), mm('Corner radius max'), mm('Clearance max')],
    rows: R.glands.springEnergised.map((r) => [r.dash, r.nominalSectionIn, r.grooveLengthMinIn * 25.4, r.radiusMax, r.clearanceMax]) }),

  // ---- back-up rings
  table({ key: 'backupdims', group: 'Back-up rings', name: 'Back-up ring dimensions', std: 'MS and AS standards, and the Parker Parbak range', check: 'The dimensions agree with the tables of a second maker. The width of AS5781 for the 1.78 mm section was not legible, so it is left out.', src: src('coors', 'sae5860', 'parker07'),
    cols: [{ l: 'Standard' }, mm('O-ring section'), { l: 'Sizes' }, mm('Thickness min', 3), mm('max', 3), mm('Width min', 3), mm('max', 3), { l: 'Thickness is' }],
    rows: R.backup.flatMap((b) => (b.sizes as unknown as BackupSize[]).map((z): Cell[] => {
      const turn = z.thicknessPerTurnIn, parbak = z.overallThicknessIn as number | undefined, wt = z.widthTolIn as number | undefined, w = z.widthIn as number;
      const width: [Cell, Cell] = b.id === 'AS5781' && z.section === 1.78 ? [null, null] : wt ? [(w - wt) * 25.4, (w + wt) * 25.4] : lim(z.widthIn);
      return [b.id, z.section, z.dash ?? null, ...lim(parbak ?? turn ?? z.thicknessIn), ...width, parbak ? 'over the crown' : turn ? 'one turn of two' : 'solid'];
    })) }),
  table({ key: 'backupstd', group: 'Back-up rings', name: 'Back-up ring standards and status', std: 'SAE, MS and maker data', check: 'The status comes from SAE pages, notices and supplier charts. Ask for the current revision before you put a number on a drawing.', src: src('coors', 'sae8791', 'sae5860', 'sae5861', 'parker07'),
    cols: [{ l: 'Standard' }, { l: 'Type' }, { l: 'Material' }, { l: 'Groove' }, { l: 'Temperature', u: '°C' }, { l: 'Status' }],
    rows: R.backup.map((b) => { const x = b as Record<string, unknown>; return [b.id, b.type, b.material, text(x.glands ?? x.use), x.tMin !== undefined ? `${x.tMin} to ${x.tMax}` : null, text(x.status ?? x.note)]; }),
    notes: R.backupRules }),

  // ---- compounds
  table({ key: 'families', group: 'Compounds', name: 'Polymer families: limits and media', std: 'Typical values for general grades', check: 'Each value was compared with a second maker. When two makers did not agree, the more cautious value is here.', src: src('parker07', 'eriks', 'sand94'),
    cols: [{ l: 'Code' }, { l: 'Name' }, { l: 'Coldest', u: '°C' }, { l: 'Hottest', u: '°C' }, { l: 'Seals leaked from', u: '°C' }, { l: 'Hardness', u: 'Shore A' }, ...MEDIA.map((m) => ({ l: HEAD[m] }))],
    rows: F.compounds.map((c) => [c.code, c.name, c.tMin, c.tMax, c.leak?.first ?? null, c.hardness, ...MEDIA.map((m) => word((c.media as Record<string, string>)[m]))]),
    notes: ['The coldest value is a limit of the rubber, and no promise that a seal holds. "Seals leaked from" is the warmest temperature at which a seal of the family began to leak helium in the tests of Sandia (SAND94-2207, Table 3). One of the test flanges had a nick and gave some of the warmest values; a real joint can have one too. An empty place: not tested. Below that temperature, prove the seal by a test with its own squeeze.', '"Limited" means that some grades or some conditions are not suitable. Ask the seal maker.', 'For oxygen, a chemical rating is not an ignition approval. The exact seal must pass an ignition test.'] }),
  table({ key: 'compounds', group: 'Compounds', name: 'Compounds: properties', std: 'Data sheets of the makers', check: 'Each row agrees with the sheet of its own maker. No second maker tests the same compound, so this is not an independent test. Rows with no compound number give the range of the family.', src: src(...sheets),
    cols: [{ l: 'Compound' }, { l: 'Family' }, { l: 'Description' }, { l: 'Hardness', u: 'Shore A' }, { l: 'Coldest', u: '°C' }, { l: 'Hottest', u: '°C' }, { l: 'TR-10', u: '°C' }, { l: 'Seals leaked from', u: '°C' }, { l: 'Tensile strength', u: 'MPa' }, { l: 'Elongation', u: '%' }, { l: 'Compression set' }, { l: 'Specifications and parts' }, { l: 'Note' }],
    rows: R.compounds.map((c) => [c.code, c.family, c.name, text(c.hard), text(c.tMin), text(c.tMax), text(c.tr10), text((c as { leak?: { first: number } }).leak?.first), text(c.Rm), text(c.A), text(c.set), text(c.spec), text([c.note, c.search ? 'Read from a search result only.' : ''].filter(Boolean).join(' '))]),
    notes: ['These are typical test results of one batch. They are not design minimums.', 'The coldest value of the maker is often for a static seal. TR-10 compares rubbers: it is no temperature at which a seal holds. "Seals leaked from" is the warmest leak of this compound in the helium tests of Sandia (SAND94-2207), where it was tested. Prove a cold seal by a test with its own squeeze, and a seal in a joint that opens with the opening.', 'Compare compression set only between the same time and the same temperature.'] }),
  table({ key: 'compoundmedia', group: 'Compounds', name: 'Compounds: media', std: 'Parker media ratings, applied to each polymer', check: 'Compared with the ERIKS table. The more cautious value is here when the two did not agree.', src: src('parker07', 'eriks'),
    cols: [{ l: 'Compound' }, { l: 'Family' }, ...CMED.map((m) => ({ l: HEAD[m] }))],
    rows: R.compounds.filter((c) => c.media).map((c) => [c.code, c.family, ...CMED.map((m) => word((c.media as Record<string, string>)[m]))]),
    notes: ['"Acid" is the worse rating of 3 molar hydrochloric acid and 3 molar sulphuric acid at 70 °C.', '"Phosphate ester" is the alkyl type (Skydrol). Some FKM grades are used in the non-flammable HFD fluids.'] }),
  table({ key: 'fkm', group: 'Compounds', name: 'Fluoroelastomer types', std: 'FKM types A to ETP', check: 'The TR-10 and the ratings come from one maker. The fluorine content comes from a search result only.', src: src('marco-fkm-types'),
    cols: [{ l: 'Type' }, { l: 'Fluorine', u: '%' }, { l: 'TR-10', u: '°C' }, { l: 'Strong base' }, { l: 'Hot water, steam, mineral acid' }, { l: 'Engine oil' }, { l: 'Fuel with alcohol' }, { l: 'Compression set' }],
    rows: R.fkmTypes.map((r) => [r.type, r.fluorinePct ?? null, r.tr10, r.strongBase, r.aqueousSteamMineralAcid, r.engineOilSGSH, r.oxygenatedFuel, r.compressionSet]),
    notes: ['More fluorine gives better resistance to fluids and a worse cold limit. GLT and GFLT use a different monomer that keeps the rubber soft at a lower temperature, and they cost more.', 'TR-10 compares rubbers, and it is no temperature at which a seal holds: a GLT compound with a rating of −40 °C leaked from −28 °C in helium tests, and another FKM with the same rating from −7 °C (Sandia SAND94-2207, Table 3).'] }),
  table({ key: 'specs', group: 'Compounds', name: 'Aerospace material specifications and part numbers', std: 'AMS, AMS-P, AMS-R, NAS and A-A', check: 'Each number is in a supplier chart of 2025 or 2026. The status was not read in the specifications.', src: src('ord5800', 'marco-milspec'),
    cols: [{ l: 'Specification' }, { l: 'Material' }, { l: 'O-ring part standards' }, { l: 'Status in the chart' }],
    rows: R.spec.map((r) => [r.spec, r.material, r.parts || null, r.status]) }),

  // ---- permeation and storage
  table({ key: 'permeation', group: 'Leakage and storage', name: 'Gas permeability', std: 'Parker O-Ring Handbook, 2007', check: 'The rows agree with the handbook, which collects the tests of four laboratories. For hydrogen, another table gives values that are 2 to 4 times lower.', src: src('parker07'),
    cols: [{ l: 'Gas' }, { l: 'Polymer' }, { l: 'Compound' }, { l: 'Temperature', u: '°C' }, { l: 'Permeability', u: '10⁻⁸ cm³·cm/(cm²·s·bar)' }],
    rows: (R.perm as { gas: string; polymer: string; compound?: string; tempC?: number; value: number | number[] }[]).map((r) => [r.gas, r.polymer, r.compound ?? null, r.tempC ?? 'room', Array.isArray(r.value) ? `${r.value[0]} to ${r.value[1]}` : String(r.value)]),
    notes: ['The gas volume is at 0 °C and 1 atm. Use these values for a first estimate: a value can be wrong by ±50%, and by a factor of 3 for hydrogen.', 'From 25 to 80 °C the rate goes up 5 to 10 times for most rubbers, but only approximately 2 times for silicone.'] }),
  table({ key: 'storage', group: 'Leakage and storage', name: 'Storage life', std: 'ISO 2230:2002, SAE AS5316 and MIL-HDBK-695C', check: 'The periods agree with two supplier lists. ISO 2230:2002 was withdrawn in March 2026, and the periods of the new edition were not read.', src: src('iso2230', 'eriksst', 'prepst', 'globalst', 'marcost'),
    cols: [{ l: 'Standard' }, { l: 'Period', u: 'years' }, { l: 'Extension after inspection', u: 'years' }, { l: 'Polymers' }],
    rows: [...R.iso2230.map((r): Cell[] => [`${r.standard} group ${r.group}`, r.initialYears, r.extensionYears, r.polymers.join(', ')]),
      ...R.sae.map((r): Cell[] => [r.standard, String(r.years), null, r.polymers.join(', ')]), ...R.mil.map((r): Cell[] => [r.standard, String(r.years), null, r.polymers.join(', ')])],
    notes: ['Count the period from the cure date on the package, not from the delivery date.', 'Keep the rings below 25 °C and below 65% relative humidity, in the dark, in a closed bag, and not stretched or folded. At 10 °C more, the life is approximately half.', 'The storage life is not the service life. A ring in a joint is under strain and in contact with a fluid.'] }),
];
