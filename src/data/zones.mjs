// REF·DB topic plan — the single source of truth for navigation, numbering, banners, the orbit map, the route footer,
// the star map, the site map and the home page. Never hard-code a phase, a position or a label anywhere else: derive
// it from here. Each label is the title of its page (tests/zones.test.ts checks this). Icons are names of Tabler
// outline icons (src/lib/icons.ts makes them into one SVG sprite).

/** @typedef {{ k: string, n: string, sub: string, ico: string, d: string, dark: string, light: string }} Phase */

/** The phases, in the order a part is designed: from the basics to the release. */
/** @type {Phase[]} */
export const PHASES = [
  { k: 'orient', n: 'ORIENT', sub: 'Learn the basics', ico: 'compass', dark: '#7BA7C7', light: '#3E6F94',
    d: 'How a solid motor works, the requirements, and the material behaviour behind every later decision. Start here.' },
  { k: 'select', n: 'SELECT', sub: 'Choose the materials', ico: 'packages', dark: '#5BC48A', light: '#1E7A46',
    d: 'Screen and compare materials, read their data, and find the allowables.' },
  { k: 'motor', n: 'DESIGN', sub: 'Design the motor', ico: 'rocket', dark: '#FC3D21', light: '#C2261A',
    d: 'The propellant, the grain and its bond, the internal ballistics, the insulation, the nozzle and the motor as a whole.' },
  { k: 'size', n: 'SIZE', sub: 'Size the structure', ico: 'ruler-2', dark: '#8C93F2', light: '#4048B0',
    d: 'The case, its closures and its interfaces: wall thicknesses, load paths, envelopes and thermal growth.' },
  { k: 'feature', n: 'JOIN', sub: 'Joints and seals', ico: 'puzzle', dark: '#C77BAA', light: '#8F3F72',
    d: 'Threads, bolted joints, locking, seals and O-rings, and the pairs of metals that corrode.' },
  { k: 'verify', n: 'VERIFY', sub: 'Prove it survives', ico: 'checklist', dark: '#3EC5D3', light: '#13808C',
    d: 'Substantiation: show that it does not buckle, burst, crack or leak, and that the analysis behind that claim is sound.' },
  { k: 'detail', n: 'DETAIL', sub: 'Define the drawing', ico: 'pencil', dark: '#E0A94E', light: '#9A6A10',
    d: 'Tolerances, datums, fits, stacks, surface finish and gauging: everything that turns a shape into a specification.' },
  { k: 'make', n: 'MAKE', sub: 'Produce and inspect', ico: 'settings', dark: '#B98BD9', light: '#6E44A0',
    d: 'Processes, cost, welding and residual stress, and the inspection, leak tests and records that prove the part.' },
  { k: 'spec', n: 'RELEASE', sub: 'Specify and release', ico: 'file-check', dark: '#8CA0AC', light: '#4F616B',
    d: 'The material specifications, standards, guides, notes and records that release the drawing.' },
];

/** A phase name as a word in the interface: SIZE is written Size. @param {string} n */
export const word = (n) => n.charAt(0) + n.slice(1).toLowerCase();

/** [phase, key, label, icon], in route order. The label is the title of the page. */
export const ZONE_PLAN = [
  ['orient', 'home', 'Overview', 'planet'],
  ['orient', 'primer-srm', 'How a solid motor works', 'bulb'],
  ['orient', 'reqs', 'Requirements & ICD', 'clipboard-list'],
  ['orient', 'duty', 'Duty cycle & environment', 'chart-line'],
  ['orient', 'risk', 'Criticality & DFMEA', 'alert-triangle'],
  ['orient', 'metal', 'Metallurgy', 'grid-dots'],
  ['orient', 'fatigue', 'Fatigue', 'wave-sine'],
  ['orient', 'visco', 'Viscoelasticity', 'ripple'],
  ['orient', 'sandbox', 'Molecular sandbox', 'atom-2'],
  ['orient', 'worked', 'Worked example', 'notebook'],
  ['orient', 'read', 'Further reading', 'books'],

  ['select', 'materials', 'Material selection', 'filter'],
  ['select', 'trade', 'Trade study', 'scale'],
  ['select', 'sheet', 'Material datasheet', 'table'],
  ['select', 'allow', 'Allowables', 'chart-histogram'],
  ['select', 'cryo', 'Cryogenic design', 'snowflake'],
  ['select', 'xref', 'Material designations', 'arrows-exchange'],
  ['select', 'density', 'Density', 'weight'],
  ['select', 'plastics', 'Plastics', 'bottle'],
  ['select', 'elast', 'Silicone & PU', 'droplet'],
  ['select', 'coat', 'Coatings', 'paint'],

  ['motor', 'rocket', 'Motor hardware', 'components'],
  ['motor', 'propellant', 'Propellant properties', 'flame'],
  ['motor', 'primer-proptests', 'Propellant tests', 'test-pipe'],
  ['motor', 'grain', 'Propellant grain', 'star'],
  ['motor', 'primer-charge', 'Charge design', 'cylinder-plus'],
  ['motor', 'primer-bond', 'Bondlines', 'link'],
  ['motor', 'primer-erosive', 'Erosive burning', 'wind'],
  ['motor', 'primer-instability', 'Combustion instability', 'wave-square'],
  ['motor', 'ablative', 'Insulation & liners', 'shield'],
  ['motor', 'primer-nozzle', 'Nozzle design', 'cone'],
  ['motor', 'primer-tvc', 'Thrust vector control', 'arrows-move'],
  ['motor', 'primer-mass', 'Mass properties', 'circle-dot'],
  ['motor', 'primer-heating', 'External heating', 'sun'],

  ['size', 'pv', 'Case sizing', 'cylinder'],
  ['size', 'primer-composite', 'Composite cases', 'texture'],
  ['size', 'primer-closures', 'Case closures', 'circle-dotted'],
  ['size', 'loadpath', 'Load paths & joints', 'route'],
  ['size', 'access', 'Envelope & access', 'box-margin'],
  ['size', 'handcalc', 'Hand calculations', 'calculator'],
  ['size', 'thermal', 'Transient thermal', 'temperature'],
  ['size', 'diffexp', 'Differential expansion', 'arrows-horizontal'],

  ['feature', 'threads', 'Threads', 'spiral'],
  ['feature', 'primer-threaddata', 'Thread & fastener data', 'list-details'],
  ['feature', 'bolts', 'Bolted joints', 'nut'],
  ['feature', 'locking', 'Locking & retention', 'lock'],
  ['feature', 'sealstrat', 'Sealing strategy', 'shield-check'],
  ['feature', 'oring', 'O-ring design', 'lifebuoy'],
  ['feature', 'primer-oringdata', 'O-ring data', 'list-search'],
  ['feature', 'galvanic', 'Galvanic corrosion', 'battery'],

  ['verify', 'margins', 'Margin policy', 'plus-minus'],
  ['verify', 'buckling', 'Shell buckling', 'fold'],
  ['verify', 'lbb', 'Leak before break', 'droplet-half'],
  ['verify', 'vibration', 'Random vibration', 'activity'],
  ['verify', 'primer-handling', 'Handling & transport', 'forklift'],
  ['verify', 'proof', 'Proof testing', 'gauge'],
  ['verify', 'primer-firing', 'Static firing', 'chart-area-line'],
  ['verify', 'primer-reliability', 'Reliability', 'circle-check'],
  ['verify', 'feamat', 'FEA material cards', 'cards'],
  ['verify', 'fea', 'FEA & test', 'grid-3x3'],
  ['verify', 'correl', 'Test correlation', 'chart-dots'],
  ['verify', 'ageing', 'Storage & ageing', 'hourglass'],
  ['verify', 'primer-cycles', 'Thermal cycles & damage', 'repeat'],

  ['detail', 'gdt', 'GD&T', 'focus-2'],
  ['detail', 'gdtprac', 'Datums & position', 'crosshair'],
  ['detail', 'fits', 'Fits & limits', 'circles-relation'],
  ['detail', 'stack', 'Tolerance stack', 'stack-2'],
  ['detail', 'surf', 'Surface finish', 'wave-saw-tool'],
  ['detail', 'gauge', 'Gauging', 'ruler-measure'],

  ['make', 'process', 'Process & AM', 'tool'],
  ['make', 'cost', 'Cost', 'coin'],
  ['make', 'weld', 'Welding', 'sparkles'],
  ['make', 'residual', 'Residual stress', 'arrows-minimize'],
  ['make', 'ndt', 'NDT', 'scan'],
  ['make', 'primer-flaws', 'Grain flaws', 'zoom-exclamation'],
  ['make', 'leak', 'Leak testing', 'bubble'],
  ['make', 'certs', 'Certs & traceability', 'certificate'],

  ['spec', 'matspec', 'Material specifications', 'file-text'],
  ['spec', 'standards', 'Standards', 'license'],
  ['spec', 'guides', 'Design guides', 'directions'],
  ['spec', 'drawing', 'Drawing frame & notes', 'layout'],
  ['spec', 'release', 'Revision & sign-off', 'signature'],
  ['spec', 'export', 'Archive & export', 'archive'],
];

/** Topic key → page slug ('' is the home page). A topic without a page opens the v1 archive at that zone. */
export const REBUILT = {
  home: '',
  'primer-srm': 'fundamentals/how-a-solid-motor-works',
  reqs: 'fundamentals/requirements',
  duty: 'fundamentals/duty-cycle',
  risk: 'fundamentals/criticality',
  metal: 'fundamentals/metallurgy',
  fatigue: 'fundamentals/fatigue',
  visco: 'fundamentals/viscoelasticity',
  sandbox: 'fundamentals/molecular-sandbox',
  worked: 'fundamentals/worked-example',
  read: 'fundamentals/reading',
  materials: 'materials/selection',
  trade: 'materials/trade-study',
  sheet: 'materials/datasheet',
  allow: 'materials/allowables',
  cryo: 'materials/cryogenic',
  xref: 'materials/designations',
  density: 'materials/density',
  plastics: 'materials/plastics',
  elast: 'materials/silicone-and-pu',
  coat: 'materials/coatings',
  rocket: 'motor/hardware',
  propellant: 'motor/propellant',
  'primer-proptests': 'motor/propellant-tests',
  grain: 'motor/propellant-grain',
  'primer-charge': 'motor/charge-design',
  'primer-bond': 'motor/bondlines',
  'primer-erosive': 'motor/erosive-burning',
  'primer-instability': 'motor/combustion-instability',
  ablative: 'motor/insulation',
  'primer-nozzle': 'motor/nozzle',
  'primer-tvc': 'motor/thrust-vector-control',
  'primer-mass': 'motor/mass-properties',
  'primer-heating': 'motor/external-heating',
  pv: 'motor/case-sizing',
  'primer-composite': 'motor/composite-cases',
  'primer-closures': 'motor/closures',
  loadpath: 'joints/load-paths',
  access: 'joints/envelope-and-access',
  handcalc: 'fundamentals/hand-calcs',
  thermal: 'motor/transient-thermal',
  diffexp: 'joints/differential-expansion',
  threads: 'joints/threads',
  'primer-threaddata': 'joints/thread-data',
  bolts: 'joints/bolted-joints',
  locking: 'joints/locking-and-retention',
  sealstrat: 'seals/sealing-strategy',
  oring: 'seals/o-ring-design',
  'primer-oringdata': 'seals/o-ring-data',
  galvanic: 'materials/galvanic',
  margins: 'verify/margin-policy',
  buckling: 'verify/shell-buckling',
  lbb: 'verify/leak-before-break',
  vibration: 'verify/random-vibration',
  'primer-handling': 'verify/handling-and-transport',
  proof: 'verify/proof-testing',
  'primer-firing': 'verify/static-firing',
  'primer-reliability': 'verify/reliability',
  feamat: 'verify/fea-cards',
  fea: 'verify/fea-and-test',
  correl: 'verify/test-correlation',
  ageing: 'verify/storage-ageing',
  'primer-cycles': 'verify/thermal-cycles',
  gdt: 'drawing/gdt',
  gdtprac: 'drawing/datums-and-position',
  fits: 'drawing/fits-and-limits',
  stack: 'drawing/tolerance-stack',
  surf: 'drawing/surface-finish',
  gauge: 'drawing/gauging',
  process: 'make/process-and-am',
  cost: 'make/cost',
  weld: 'make/welding',
  residual: 'materials/residual-stress',
  ndt: 'make/ndt',
  'primer-flaws': 'make/grain-flaws',
  leak: 'make/leak-testing',
  certs: 'make/certs',
  matspec: 'materials/specification',
  standards: 'drawing/standards',
  guides: 'drawing/design-guides',
  drawing: 'drawing/drawing-frame',
  release: 'drawing/revision-and-sign-off',
  export: 'drawing/archive-and-export',
};

/**
 * The key topics: the topics that the site shows first, for learning and for everyday design work on a solid motor
 * and its hardware, from the motor itself to the drawing and the release. ADVANCED shows the specialised ones too.
 * The route order still sets their order.
 */
export const CORE = [
  'home', 'primer-srm', 'duty', 'metal', 'fatigue', 'worked', 'read',
  'materials', 'trade', 'sheet',
  'rocket', 'propellant', 'pv', 'primer-composite', 'primer-closures', 'grain', 'ablative', 'primer-nozzle',
  'margins', 'proof', 'primer-firing', 'feamat', 'fea', 'ageing',
  'gdt', 'gdtprac', 'fits', 'stack', 'surf',
  'threads', 'bolts', 'locking', 'sealstrat', 'oring',
  'cost', 'ndt', 'leak', 'matspec', 'certs',
  'standards', 'guides', 'release',
];

/** Briefing pages outside the route. */
export const BRIEFING = [
  { slug: 'start/how-to-use', label: 'How to use' },
  { slug: 'start/calculators', label: 'Calculators' },
  { slug: 'start/formulas', label: 'Formulas' },
  { slug: 'start/problems', label: 'Problems' },
  { slug: 'start/quiz', label: 'Quiz' },
  { slug: 'start/design-note', label: 'Design note' },
  { slug: 'start/site-map', label: 'Site map' },
  { slug: 'start/changes', label: 'What changed' },
  { slug: 'privacy', label: 'Privacy and contact' },
];

/**
 * @typedef {{ key: string, phase: string, label: string, ico: string, step: number, of: number,
 *   slug: string | null, core: boolean }} RouteItem
 */

/** The full route in order. `step` is the place of the topic in its phase (1, 2, …) and `of` the number in the phase. */
export function route() {
  /** @type {RouteItem[]} */
  const out = [];
  ZONE_PLAN.forEach(([phase, key, label, ico]) => {
    const slug = key in REBUILT ? REBUILT[/** @type {keyof typeof REBUILT} */ (key)] : null;
    const step = out.filter((z) => z.phase === phase).length + 1;
    out.push({ key, phase, label, ico, step, of: 0, slug, core: CORE.includes(key) });
  });
  for (const z of out) z.of = out.filter((x) => x.phase === z.phase).length;
  return out;
}

/**
 * The pages before and after `key` on the route, among the pages that `keep` accepts. The page itself does not have to
 * be one of them: from a specialised page, the key-topic neighbours are the nearest key topics on each side.
 */
export function around(/** @type {string} */ key, keep = (/** @type {RouteItem} */ _z) => true) {
  const r = route().filter((z) => z.slug !== null);
  const i = r.findIndex((z) => z.key === key);
  if (i < 0) return { prev: null, next: null };
  return { prev: r.slice(0, i).reverse().find(keep) ?? null, next: r.slice(i + 1).find(keep) ?? null };
}

export const phaseOf = (/** @type {string} */ k) => PHASES.find((p) => p.k === k);

/** Normalise a URL pathname or slug to a bare slug: '/motor/case-sizing/' → 'motor/case-sizing'. */
export const toSlug = (/** @type {string} */ path, base = '/') =>
  path.replace(new RegExp('^' + base.replace(/\/$/, '')), '').replace(/^\/+|\/+$/g, '');

/** Where a route item opens: its page, or the v1 archive at that zone. */
export const hrefOf = (/** @type {{ key: string, slug: string | null }} */ item, base = '/') => {
  const b = base.endsWith('/') ? base : base + '/';
  return item.slug !== null ? `${b}${item.slug}${item.slug ? '/' : ''}` : `${b}legacy/?z=${item.key}`;
};
