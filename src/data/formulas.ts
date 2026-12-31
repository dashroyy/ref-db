// What the display formulas of the pages mean: a name, the letters with their units, and the calculator that works them out. The
// formulas themselves are not here. src/lib/formulalist.ts takes them from the pages at the build, in the order of the page, and
// stops if a page has a formula that has no entry here, or an entry whose formula is gone.
//
// A letter: 'what it is | unit | example value | name in a spreadsheet or in Python (only if the one from the LaTeX is not good)'.
// `calc` names the equations of the display formula that a reader can copy for a spreadsheet and for Python: 1 is the first with an
// "=", and 1.2 its second right-hand side. An equation is offered only if tests/formulas.test.ts compares it with the function of a
// calculator. The units are such that the formula holds as it stands, with no hidden factor; the test checks that too. `fixed` marks
// a formula with constants that belong to these units (a fit to tests, or a temperature in °C).

export interface FormulaDef {
  /** how its LaTeX starts on the page */
  is: string;
  name: string;
  /** when it holds, in one sentence */
  say?: string;
  /** letters that mean something else here than on the rest of the page; '' takes one away, so that p_e/p_c is a fraction of two */
  sym?: Record<string, string>;
  calc?: number[];
  /** a name for the result, where two equations of one formula have the same letter: { 2: 'Q_molecular' } */
  as?: Record<number, string>;
  fixed?: true;
  /** another calculator of the page, or none */
  tool?: string | null;
  /** letters that only count: the i of a sum */
  skip?: string;
}
export interface FormulaPage { page: string; tool: string | null; sym: Record<string, string>; list: FormulaDef[] }

/** Pages whose formulas are not in the finder. */
export const NOT_LISTED = ['fundamentals/viscoelasticity', 'motor/propellant', 'motor/propellant-tests', 'motor/charge-design', 'motor/bondlines', 'motor/composite-cases', 'motor/closures', 'make/grain-flaws'];

export const FORMULAS: FormulaPage[] = [
  {
    page: 'fundamentals/how-a-solid-motor-works', tool: 'peq',
    sym: {
      r: 'burn rate|mm/s||', a: 'burn-rate coefficient|mm/s at 1 MPa|5', 'p_c': 'chamber pressure|MPa|7', n: 'pressure exponent of the burn rate||0.35', '\\rho_p': 'density of the propellant|t/mm³|1.75e-9', 'A_b': 'burning area|mm²|350000', 'A_t': 'throat area|mm²|1450',
      'c^*': 'characteristic velocity|mm/s|1.54e6', '\\tau': 'time constant of the chamber|s', V: 'free volume of the chamber|m³|0.0072', '\\Gamma^2': 'flow factor of the gas, squared: 0.42 at γ = 1.2||0.42|Gamma2', 'p_{eq}': 'pressure of the balance|MPa', 't': 'time|s', 'C_F': 'thrust coefficient||1.6', F: 'thrust|N',
      '\\frac{\\Delta p_c}{p_c}': 'relative change of the chamber pressure|||dp_over_p', '\\frac{\\Delta K_n}{K_n}': 'relative change of the area ratio K_n = A_b/A_t||0.01|dKn_over_Kn',
    },
    list: [
      { is: 'r = a', name: 'Burn rate against pressure (Saint-Robert’s law)', calc: [1], fixed: true, tool: null },
      { is: '\\underbrace{\\rho_p', name: 'Chamber pressure from the burning area and the throat', say: 'The steady pressure, for n below 1. The units are those of a finite-element model (tonne, mm, s), so that the pressure comes in MPa.', calc: [2], fixed: true, sym: { 'p_c': 'chamber pressure|MPa' } },
      { is: '\\tau = \\frac{V}', name: 'Filling time of the chamber', say: 'The gas in the chamber over the gas that leaves it each second.', calc: [1], tool: null, skip: 'd', sym: { 'A_t': 'throat area|m²|0.00145', 'c^*': 'characteristic velocity|m/s|1540' } },
      { is: '\\frac{\\Delta p_c}{p_c}', name: 'Change of pressure from a small change of the burning area', say: 'For small changes of the burning area or the throat area.', calc: [1] },
      { is: 'F = C_F', name: 'Thrust from the chamber pressure', calc: [1], tool: null },
    ],
  },
  {
    page: 'fundamentals/requirements', tool: 'reqcalc',
    sym: { '\\mathbf{M}_B': 'moment about the point B|N·m', '\\mathbf{M}_A': 'moment about the point A|N·m', '\\mathbf{r}_A': 'position of A|m', '\\mathbf{r}_B': 'position of B|m', '\\mathbf{F}': 'force|N' },
    list: [{ is: '\\mathbf{M}_B', name: 'Moving a load to another reference point', say: 'Vectors with three components. The force stays the same.' }],
  },
  {
    page: 'fundamentals/duty-cycle', tool: 'dutycalc',
    sym: { 'N_\\text{eq}': 'equivalent number of cycles at the reference level|cycles', 'n_i': 'number of cycles of event i|cycles', 'S_i': 'stress range or pressure range of event i|MPa', 'S_\\text{ref}': 'range at the reference level|MPa', m: 'slope of the S-N curve', 'A_\\text{peak}': 'peak acceleration|m/s²', e: 'rebound coefficient, 0 to 1||0.3', v: 'speed at the impact|m/s|3.13', '\\tau': 'duration of the pulse|s|0.01' },
    list: [
      { is: 'N_\\text{eq}', name: 'Equivalent cycles of a life history', say: 'Miner’s rule on an S-N curve of one slope.', skip: 'i' },
      { is: 'A_\\text{peak}', name: 'Peak acceleration of a drop', say: 'A half-sine pulse that stops the part.', calc: [1] },
    ],
  },
  {
    page: 'fundamentals/criticality', tool: 'riskcalc',
    sym: { 'Q_\\text{pair}': 'probability that both barriers fail', '\\beta': 'share of the failures with a common cause||0.05', Q: 'probability that one barrier fails||0.0002' },
    list: [{ is: 'Q_\\text{pair}', name: 'Failure of two redundant barriers with a common cause', say: 'The β-factor model, for two equal barriers.', calc: [1] }],
  },
  {
    page: 'fundamentals/metallurgy', tool: 'metalcalc',
    sym: { P: 'Hollomon-Jaffe parameter|K', T: 'absolute temperature|K|833.15', C: 'constant of the steel, approximately 20||20', t: 'time|h|2', '\\frac{c(x) - c_0}{c_s - c_0}': 'share of the change at the surface that is reached at the depth x|||share', x: 'depth|m|0.0005', D: 'diffusion coefficient|m²/s|2.5e-11' },
    list: [
      { is: 'P = T', name: 'Tempering parameter (Hollomon-Jaffe)', say: 'Two tempers with the same value give approximately the same hardness.', calc: [1], fixed: true },
      { is: '\\frac{c(x)', name: 'Concentration under a surface after diffusion', say: 'A constant concentration at the surface of a thick part.', calc: [1], sym: { t: 'time|s|14400' } },
    ],
  },
  {
    page: 'fundamentals/fatigue', tool: 'ftcalc',
    sym: {
      'S_e': 'endurance limit of the part|MPa', 'k_a': 'factor for the surface||0.78', 'k_b': 'factor for the size||0.85', 'k_c': 'factor for the kind of load||0.85', 'k_d': 'factor for the temperature||1', 'k_e': 'factor for the reliability||0.814', "S'_e": 'endurance limit of the test bar|MPa|450|Se_test',
      'K_f': 'fatigue notch factor', q: 'notch sensitivity, 0 to 1||0.85', 'K_t': 'elastic stress-concentration factor||2.5', a: 'Peterson’s length of the material|mm|0.11', r: 'radius of the notch|mm|1.5', D: 'damage sum', 'n_i': 'cycles of block i|cycles', 'N_i': 'life at the level of block i|cycles',
    },
    list: [
      { is: 'S_e = k_a', name: 'Endurance limit of a real part (Marin factors)', calc: [1] },
      { is: 'K_f = 1', name: 'Fatigue notch factor and notch sensitivity', say: 'Peterson’s form of the sensitivity.', calc: [1, 2] },
      { is: 'D = ', name: 'Damage of a spectrum of loads (Miner’s rule)', say: 'Failure is predicted at D = 1. Tests scatter from approximately 0.3 to 3.', skip: 'i D' },
    ],
  },
  {
    page: 'fundamentals/hand-calcs', tool: 'hccalc',
    sym: {
      '\\sigma': 'bending stress|MPa', M: 'bending moment|N·mm|500000', Z: 'section modulus|mm³|2500', '\\tau_{max}': 'largest shear stress|MPa', V: 'shear force|N|12000', Q: 'first moment of area above the neutral axis|mm³|1500', I: 'second moment of area|mm⁴|40000', b: 'width at the neutral axis|mm|20',
      '\\sigma_{SS}': 'stress at the centre, edge free to turn|MPa', '\\sigma_{clamped}': 'stress at the clamped edge|MPa', '\\nu': 'Poisson’s ratio||0.3', q: 'pressure|MPa|1', a: 'radius of the plate|mm|100', t: 'thickness|mm|10',
      '\\sigma_\\theta': 'hoop stress|MPa', '\\sigma_x': 'axial stress, closed ends|MPa', p: 'pressure|MPa|10', r: 'mean radius|mm|150', '\\beta': 'parameter of the edge zone|1/mm', '\\sigma_b': 'bending stress at the clamped edge|MPa', E: 'Young’s modulus|MPa|205000', w: 'free radial growth|mm|0.15',
      P: 'load|N|50000', g: 'gap between the lug and the clevis|mm|1', 't_2': 'thickness of one clevis plate|mm|10', d: 'diameter of the pin|mm|20',
      'P_{cr}': 'buckling load|N', K: 'effective-length factor||1', L: 'length|mm|1000', '\\sigma_{cr}': 'buckling stress of a short column|MPa', 'F_{ty}': 'yield strength|MPa|500', '\\sigma_{max}': 'largest stress|MPa', A: 'area of the section|mm²|600', e: 'eccentricity of the load|mm|2', c: 'distance from the axis to the outer fibre|mm|20', '\\theta': 'angle of the secant formula|rad|0.6',
    },
    list: [
      { is: '\\sigma = \\frac{M}{Z}', name: 'Bending stress and shear stress of a beam', calc: [2] },
      { is: '\\sigma_{SS}', name: 'Circular plate under pressure, edge free to turn', calc: [1], sym: { t: 'thickness of the plate|mm|10' } },
      { is: '\\sigma_{clamped}', name: 'Circular plate under pressure, clamped edge', calc: [1], sym: { t: 'thickness of the plate|mm|10' } },
      { is: '\\sigma_\\theta', name: 'Membrane stress of a thin cylinder on its mean radius', calc: [1, 2], sym: { t: 'wall thickness|mm|3' } },
      { is: '\\beta', name: 'Edge zone of a thin shell', say: 'The bending dies away within approximately π/β.', calc: [1], sym: { t: 'wall thickness|mm|3' } },
      { is: '\\sigma_b', name: 'Bending of a shell at a clamped edge', calc: [1] },
      { is: 'M = ', name: 'Bending moment in the pin of a lug', calc: [1], sym: { t: 'thickness of the lug|mm|20' } },
      { is: '\\sigma = \\frac{32M}', name: 'Bending stress of a round pin', calc: [1] },
      { is: 'P_{cr}', name: 'Buckling load of a slender column (Euler)', say: 'For a slenderness KL/r above π√(2E/F_ty).', calc: [1] },
      { is: '\\sigma_{cr}', name: 'Buckling stress of a short column (Johnson)', say: 'For a slenderness KL/r below π√(2E/F_ty).', calc: [1], sym: { r: 'radius of gyration|mm|20' } },
      { is: '\\sigma_{max}', name: 'Stress of a column with an eccentric load (secant formula)', calc: [1], sym: { r: 'radius of gyration|mm|15' } },
      { is: '\\theta', name: 'Angle of the secant formula', calc: [1], sym: { r: 'radius of gyration|mm|15', '\\theta': 'angle of the secant formula|rad' } },
    ],
  },
  {
    page: 'materials/selection', tool: 'mcalc',
    sym: { m: 'mass|kg', r: 'radius|m', L: 'length|m', p: 'pressure|Pa', '\\rho': 'density|kg/m³', '\\sigma': 'allowable stress|Pa', M: 'index of the material', E: 'Young’s modulus|Pa' },
    list: [
      { is: 'm = 2', name: 'Mass of a pressure case, and its material index', say: 'The wall just carries the hoop stress. The best material has the largest σ/ρ.' },
      { is: 'M = \\frac{E', name: 'Material index of a light, stiff beam', say: 'A square section of free size. On a log-log chart, materials of equal value are on a line of slope 2.' },
    ],
  },
  {
    page: 'materials/trade-study', tool: 'tradecalc',
    sym: { 'T_i': 'weighted total of option i, 0 to 100', 'w_k': 'weight of criterion k', 's_{ik}': 'score of option i on criterion k', 'w_c^{*}': 'weight of criterion c at which the options a and b tie', 's_{ak}': 'score of option a', 's_{bk}': 'score of option b', 's_{ac}': 'score of option a on criterion c', 's_{bc}': 'score of option b on criterion c' },
    list: [
      { is: 'T_i', name: 'Weighted total of an option', skip: 'k' },
      { is: 'w_c^{*}', name: 'Weight at which two options tie', skip: 'k c' },
    ],
  },
  {
    page: 'materials/allowables', tool: 'alcalc',
    sym: { 'x_\\text{basis}': 'basis value|MPa', '\\bar{x}': 'mean of the tests|MPa|620|x_mean', k: 'tolerance factor, for the number of tests and the basis||3.4', s: 'standard deviation of the tests|MPa|12', "t'_{0.95}": '95% point of the noncentral t-distribution', n: 'number of tests', 'z_p': 'normal value of the proportion: 2.326 for 99%, 1.282 for 90%', MS: 'margin of safety', '\\text{allowable}': 'allowable stress|MPa|500', FS: 'factor of safety||1.25', '\\text{applied stress}': 'stress at the limit load|MPa|300' },
    list: [
      { is: 'x_\\text{basis}', name: 'A-basis or B-basis value from tests', calc: [1] },
      { is: 'k = ', name: 'Tolerance factor of a basis value', say: 'The confidence is 95%.' },
      { is: 'MS', name: 'Margin of safety against an allowable', calc: [1] },
    ],
  },
  {
    page: 'materials/galvanic', tool: 'gvcalc',
    sym: { 'i_a': 'current density at the anode|µA/cm²', 'i_c': 'current density at the cathode|µA/cm²|20', 'A_c': 'area of the cathode|cm²|100', 'A_a': 'area of the anode|cm²|10', '\\text{rate}': 'loss of metal|mm/year', EW: 'equivalent weight of the anode|g|9', '\\rho': 'density of the anode|g/cm³|2.7' },
    list: [{ is: 'i_a', name: 'Galvanic attack from the ratio of the areas', say: 'The cathode sets the current (Faraday’s law).', calc: [1, 2], fixed: true, sym: { 'i_a': 'current density at the anode|µA/cm²|200' } }],
  },
  {
    page: 'materials/residual-stress', tool: 'rscalc',
    sym: { '\\sigma_{res}': 'residual stress|MPa|200', A: 'area of the section|mm²', y: 'distance from the neutral axis|mm', "\\sigma'_{res}": 'residual stress that is left|MPa||sigma_res_left', 'F_{ty}': 'yield strength|MPa|900', '\\sigma_{max}': 'largest service stress|MPa|600', '\\sigma_{m,eff}': 'mean stress for the fatigue check|MPa', '\\sigma_m': 'mean stress of the service|MPa|250', K: 'stress intensity|MPa√m', Y: 'factor for the shape of the crack||1.12', '\\sigma': 'service stress|MPa|400', a: 'depth of the crack|m|0.002', 'p_A': 'autofrettage pressure|MPa', c: 'radius to which the wall yields|mm|65', b: 'outside radius|mm|100' },
    list: [
      { is: '\\int_A \\sigma_{res}\\,dA', name: 'Residual stress: the force balance', skip: 'd', tool: null },
      { is: '\\int_A \\sigma_{res}\\,y', name: 'Residual stress: the moment balance', skip: 'd', tool: null },
      { is: "\\sigma'_{res}", name: 'Residual stress that is left after a high load', say: 'For tension. The part above yield is lost.', calc: [1] },
      { is: '\\sigma_{m,eff}', name: 'Mean stress with a residual stress', sym: { "\\sigma'_{res}": 'residual stress that is left|MPa' } },
      { is: 'K = Y', name: 'Stress intensity with a residual stress', calc: [1] },
      { is: 'p_A', name: 'Autofrettage pressure of a thick cylinder', say: 'Tresca, for a wall that yields from the bore to the radius c.', calc: [1], sym: { a: 'radius of the bore|mm|50' } },
    ],
  },
  {
    page: 'motor/hardware', tool: 'mbcalc',
    sym: { '\\zeta': 'propellant mass fraction', 'm_p': 'mass of propellant|kg|115', 'm_\\text{inert}': 'inert mass of the motor|kg|25', '\\Delta v': 'velocity change with no drag and no gravity|m/s', 'I_{sp}': 'specific impulse|s|245', 'g_0': 'standard gravity|m/s²|9.80665', 'm_0': 'mass at ignition|kg|180', 'm_f': 'mass at burnout|kg|65', 'm_\\text{payload}': 'mass that the motor pushes|kg|40', '\\frac{\\partial\\,\\Delta v}{\\partial m_\\text{inert}}': 'change of Δv for one more kilogram of inert mass|m/(s·kg)||dv_per_kg' },
    list: [
      { is: '\\zeta', name: 'Propellant mass fraction', calc: [1] },
      { is: '\\Delta v', name: 'Rocket equation', say: 'No drag and no gravity: the ideal value.', calc: [1, 2, 3] },
      { is: '\\frac{\\partial', name: 'What one kilogram of inert mass costs', calc: [1] },
    ],
  },
  {
    page: 'motor/propellant-grain', tool: 'bbsim',
    sym: {
      'A_b(y)': 'burning area after the web y|mm²||A_b', d: 'diameter of the port|mm|50', y: 'web that has burned|mm|10', L: 'length of the segment|mm|150', D: 'outer diameter of the grain|mm|100', 'p_c(y)': 'chamber pressure|MPa||p_c', '\\rho_p': 'density of the propellant|t/mm³|1.75e-9', a: 'burn-rate coefficient|mm/s at 1 MPa|5', 'c^*': 'characteristic velocity|mm/s|1.54e6', 'A_t': 'throat area|mm²|140', n: 'pressure exponent of the burn rate||0.35', '\\frac{dt}{dy}': 'time for each millimetre of web|s/mm||dt_dy', 'p_c': 'chamber pressure|MPa|6', F: 'thrust|N', 'C_F': 'thrust coefficient||1.5',
      'I_t': 'total impulse|N·s', 'm_p': 'mass of propellant|kg|115', t: 'time|s',
      '\\varepsilon_{\\theta}(a)': 'hoop strain at the bore', '\\Delta T': 'change of temperature|K', '\\alpha_p': 'expansion coefficient of the propellant|1/K', '\\alpha_c': 'expansion coefficient of the case|1/K', m: 'ratio of the outer radius to the bore radius, b/a', '\\sigma_r(b)': 'radial stress at the case|MPa', E: 'relaxed modulus of the propellant|MPa',
      '\\varepsilon_{\\theta,\\text{case}}': 'hoop strain of the case', '\\varepsilon_{z,\\text{case}}': 'axial strain of the case', p: 'pressure|MPa', K: 'bulk modulus of the propellant|MPa', b: 'outer radius of the grain|mm', 'E_c': 'Young’s modulus of the case|MPa', h: 'wall of the case|mm', '\\nu_c': 'Poisson’s ratio of the case',
    },
    list: [
      { is: 'A_b(y)', name: 'Burning area of a BATES segment', say: 'The port and the two ends burn.', calc: [1] },
      { is: 'L = ', name: 'Length of a neutral BATES segment', say: 'The burning area at the end is equal to the area at the start.', calc: [1] },
      { is: 'p_c(y)', name: 'Pressure, burning time and thrust from the burning area', say: 'The units are those of a finite-element model (tonne, mm, s), so that the pressure comes in MPa.', calc: [1, 2, 3], fixed: true, sym: { 'A_b(y)': 'burning area|mm²|33000|A_b' } },
      { is: 'I_t = ', name: 'Total impulse from the mass of propellant', say: 'For any shape of the grain.', calc: [1.2], skip: 'd', sym: { 'c^*': 'characteristic velocity|m/s|1540' } },
      { is: '\\varepsilon_{\\theta}(a) = \\Delta T', name: 'Strain of the bore on cooling', tool: 'gscalc' },
      { is: '\\sigma_r(b)', name: 'Stress between the grain and the case on cooling', tool: 'gscalc' },
      { is: '\\varepsilon_{\\theta}(a) = m^2', name: 'Strain of the bore under pressure', tool: 'gscalc' },
      { is: '\\varepsilon_{\\theta,\\text{case}}', name: 'Strain of a metal case under pressure', say: 'A thin, isotropic case with closed ends.', tool: 'gscalc' },
    ],
  },
  {
    page: 'motor/erosive-burning', tool: 'ercalc',
    sym: {
      '\\dot m(x)': 'gas flow at the distance x|kg/s', x: 'distance from the head end|m', '\\rho_p': 'density of the propellant|kg/m³|1750', r: 'burn rate|m/s', P: 'burning perimeter of the port|m', 'G(x)': 'mass flux at the distance x|kg/(m²·s)', 'A_p': 'area of the port|m²|0.005', 'G_\\text{aft}': 'mass flux at the end of the port|kg/(m²·s)', 'p_0': 'chamber pressure at the nozzle|Pa|7000000', 'c^*': 'characteristic velocity|m/s|1540', 'A_t': 'throat area|m²|0.0025',
      p: 'static pressure|Pa', '\\rho': 'density of the gas|kg/m³', u: 'speed of the gas|m/s', 'p_\\text{head}': 'pressure at the head end|Pa', '\\frac{p_\\text{head}}{p_\\text{aft}}': 'pressure at the head end over the pressure at the end of the port|||p_ratio', '\\gamma': 'ratio of the specific heats||1.2', 'M_\\text{aft}': 'Mach number at the end of the port||0.32',
      a: 'burn-rate coefficient', n: 'pressure exponent', '\\alpha': 'factor of the erosive part', G: 'mass flux|kg/(m²·s)', D: 'hydraulic diameter of the port|m', '\\beta': 'constant from firings, 53',
      '\\eta': 'burn rate over the rate without flow', g: 'mass flux without a dimension||60', 'g_\\text{th}': 'its threshold||35', 'g_0': 'mass flux over the flux that leaves the surface||80', 'Re_0': 'Reynolds number of the port||20000', 'G_\\text{th}': 'threshold of the mass flux|kg/(m²·s)', 'r_0': 'burn rate without flow|m/s|0.0057',
      '\\tau': 'shear stress at the case|MPa', 'A_\\text{case}': 'area inside the case|mm²', 'A_\\text{port}': 'area of the port|mm²', b: 'outer radius of the grain|mm',
    },
    list: [
      { is: '\\dot m(x)', name: 'Mass flow and mass flux along the port', skip: 'd' },
      { is: 'G_\\text{aft}', name: 'Mass flux at the end of the port', say: 'It depends on the pressure and the port-to-throat ratio only.', calc: [1] },
      { is: 'p + \\rho u^2', name: 'Pressure drop along the port', say: 'No friction, and a port of constant area.', calc: [2] },
      { is: 'r = a', name: 'Erosive burn rate (Lenoir and Robillard)', say: 'The rate r is on both sides: solve it by iteration.' },
      { is: '\\eta', name: 'Erosive burn rate (Mukunda and Paul)', say: 'Above the threshold. Below it, η is 1.', calc: [1, 3] },
      { is: 'G_\\text{th}', name: 'Mass flux at which erosive burning starts', calc: [1] },
      { is: '\\tau', name: 'Shear at the case from the pressure gradient', skip: 'd' },
    ],
  },
  {
    page: 'motor/combustion-instability', tool: 'iscalc',
    sym: { 'f_{nL}': 'frequency of the longitudinal mode n|Hz', n: 'number of the mode||1', a: 'speed of sound in the gas|m/s|1080', L: 'length of the chamber|m|1', 'f_T': 'frequency of the transverse mode|Hz', '\\alpha_{mn}': 'root for the mode: 1.84 for 1T, 3.05 for 2T, 3.83 for 1R||1.84|alpha_mn', D: 'diameter of the port|m|0.1', 'd_\\text{best}': 'particle size with the most damping|m', '\\mu': 'viscosity of the gas|Pa·s|9e-5', '\\rho_p': 'density of the particle|kg/m³|2700', '\\omega': 'angular frequency, 2πf|rad/s|50000', '\\tau': 'time that the gas stays in the chamber|s', s: 'growth of the change|1/s', 'R_p(s)': 'pressure response of the propellant', 'L^*': 'free volume over the throat area|m|5', '\\Gamma^2': 'flow factor of the gas, squared: 0.42 at γ = 1.2||0.42|Gamma2', 'c^*': 'characteristic velocity|m/s|1540', V: 'free volume of the chamber|m³|0.0072', 'A_t': 'throat area|m²|0.00145' },
    list: [
      { is: 'f_{nL}', name: 'Acoustic frequencies of the chamber', calc: [1, 2] },
      { is: 'd_\\text{best}', name: 'Particle size that damps a frequency best', calc: [1] },
      { is: '\\tau\\,s', name: 'Bulk mode and the characteristic length L*', calc: [2, 3] },
    ],
  },
  {
    page: 'motor/insulation', tool: 'inscalc',
    sym: { '\\frac{T - T_0}{T_s - T_0}': 'temperature rise at the depth x, as a share of the rise at the surface|||share', x: 'depth|m|0.001', '\\alpha': 'thermal diffusivity|m²/s|2e-7', t: 'time|s|10', k: 'thermal conductivity|W/(m·K)|0.3', '\\rho': 'density|kg/m³|1200', 'c_p': 'specific heat|J/(kg·K)|1800', '\\theta(\\xi, t)': 'temperature rise as a share of the rise at the surface|||theta', '\\xi': 'depth below the surface of the moment|m|0.001', v: 'speed at which the surface moves back|m/s|0.0001', '\\delta_{\\text{char}}': 'steady thickness of the char|m', '\\theta_p': 'share of the temperature rise at which the material chars||0.3', SF: 'factor of safety', '\\text{MAD}': 'affected depth of the material|mm', 'T_\\text{bond,peak}(t)': 'peak temperature at the case|°C', 'T_\\text{limit}': 'limit of the bond or the case|°C' },
    list: [
      { is: '\\frac{T - T_0}{T_s', name: 'Heat that soaks into a thick wall', say: 'The surface goes to its temperature at once and stays there.', calc: [1] },
      { is: '\\theta(\\xi, t)', name: 'Heat in a wall that erodes', say: 'A surface that moves back at a steady speed.', calc: [1] },
      { is: '\\delta_{\\text{char}}', name: 'Steady thickness of the char', calc: [1] },
      { is: 't \\;\\ge', name: 'Sizing rule of the insulation', sym: { t: 'thickness of the insulation|mm' } },
    ],
  },
  {
    page: 'motor/nozzle', tool: 'nzcalc',
    sym: {
      'p_c': 'chamber pressure|MPa|7', n: 'pressure exponent of the burn rate||0.35', '\\rho_p': 'density of the propellant|kg/m³', a: 'burn-rate coefficient', 'c^*': 'characteristic velocity|m/s|1540', 'A_b': 'burning area|mm²', 'A_t': 'throat area|mm²|1450', '\\frac{\\Delta p_c}{p_c}': 'relative change of the chamber pressure|||dp_over_p', '\\frac{\\Delta A_t}{A_t}': 'relative change of the throat area||0.01|dAt_over_At',
      '\\varepsilon': 'area ratio of the nozzle, exit over throat||8|eps', 'A_e': 'exit area|mm²|11600', 'M_e': 'Mach number at the exit||3', '\\gamma': 'ratio of the specific heats||1.2', '\\frac{p_e}{p_c}': 'exit pressure over chamber pressure|||pe_over_pc', 'C_F': 'thrust coefficient', '\\lambda': 'loss from the angle of the exit cone, 0.983 for 15°||0.983', 'p_e': 'exit pressure|MPa|0.105', 'p_a': 'ambient pressure|MPa|0.101325', 'p_i': 'pressure at the wall where the jet leaves it|MPa', '\\ell': 'length as a share of the 15° cone||0.8|len',
      h: 'heat transfer coefficient|W/(m²·K)', 'D_t': 'throat diameter|m|0.043', '\\mu': 'viscosity of the gas|Pa·s|9e-5', Pr: 'Prandtl number||0.83', 'r_c': 'radius of the throat contour|m|0.043', A: 'area at the station|m²|0.00145', '\\sigma': 'factor for the properties across the boundary layer||1', 'T_w': 'temperature of the surface|K|2200', 'T_c': 'temperature of the gas|K|3200', k: 'k = 1 + (γ − 1)/2·M²||1.1', 'q_r': 'radiant heat flux|W/m²', '\\sigma_{SB}': 'Stefan-Boltzmann constant|W/(m²·K⁴)|5.670374e-8',
      d: 'throat diameter|mm', 'd_0': 'throat diameter at the start|mm', '\\dot e_0': 'erosion rate at the start, on the radius|mm/s', 't_{b0}': 'burn time without erosion|s', w: 'share of the web that has burned', 'F_{\\text{joint}}': 'axial load on the joint, aft is positive|N', 'd_s': 'diameter of the seal|mm|120', F: 'thrust|N|15000', 'F_{\\text{exit cone}}': 'forward load on the exit cone|N', 'F_{\\text{vac}}': 'thrust in vacuum|N|17000', 'I_t': 'momentum and pressure force at the throat|N|12600',
    },
    list: [
      { is: 'p_c^{\\,1-n}', name: 'Pressure change from a change of the throat area', say: 'For small changes.', calc: [2] },
      { is: '\\varepsilon', name: 'Area ratio, exit Mach number and exit pressure', say: 'Ideal one-dimensional flow with a constant γ.', calc: [1, 1.2, 2] },
      { is: 'C_F', name: 'Thrust coefficient of a nozzle', say: 'The jet fills the cone.', calc: [1], sym: { '\\frac{p_e}{p_c}': '' } },
      { is: 'p_i', name: 'Pressure at which the jet leaves the wall', say: 'The criterion of Kalt and Badal for conical nozzles.', calc: [1] },
      { is: '\\lambda', name: 'Angle loss of a contoured exit cone', say: 'A fit for lengths of 0.7 to 1 and area ratios of 5 to 20.', tool: null },
      { is: 'h = ', name: 'Heat transfer at the throat (Bartz)', calc: [1], fixed: true, sym: { 'p_c': 'chamber pressure|Pa|7000000', 'A_t': 'throat area|m²|0.00145', 'c_p': 'specific heat of the gas|J/(kg·K)|2000' } },
      { is: '\\sigma = ', name: 'Property factor of the Bartz correlation', calc: [1] },
      { is: 'q_r', name: 'Radiation from the gas to the wall', calc: [1], sym: { '\\varepsilon': 'effective emissivity||0.8|eps' } },
      { is: 'd^{\\,k+1}', name: 'Throat diameter through a burn with erosion', say: 'A neutral grain, and an erosion rate that follows the heat transfer.', sym: { k: 'exponent of the pressure fall' } },
      { is: 'F_{\\text{joint}}', name: 'Axial loads on the nozzle', calc: [1, 2] },
    ],
  },
  {
    page: 'motor/thrust-vector-control', tool: 'tvcalc',
    sym: {
      'F_\\text{side}': 'side force|N', F: 'thrust|N|15000', '\\delta': 'angle of the nozzle|rad|0.0873', M: 'control moment|N·m', L: 'distance from the pivot to the centre of gravity|m|1.2', '\\Delta F_\\text{axial}': 'loss of axial thrust|N||dF_axial', '\\delta_\\text{trim}': 'angle that holds the misalignment|rad', 'd_m': 'offset of the thrust line at the centre of gravity|m|0.002', 'y_{cg}': 'lateral offset of the centre of gravity|m|0.001',
      'F_{ax}': 'axial load on the bearing|N', 'p_c': 'chamber pressure|MPa|7', 'p_a': 'ambient pressure|MPa|0.1', 'r_m': 'middle radius of the bearing|mm|70', '\\sigma': 'pressure on the pads|MPa', 'r_o': 'outer radius of the bearing|mm|85', 'r_i': 'inner radius of the bearing|mm|55', 'E_c': 'modulus of the pad in compression|MPa', G: 'shear modulus of the rubber|MPa|0.6', S: 'shape factor: loaded area over free area||15', '\\gamma_c': 'shear strain at the bonded edge from the compression', '\\gamma_r': 'shear strain from the turn', R: 'radius of the pads from the pivot|mm|150', n: 'number of pads||8', 't_e': 'thickness of one pad|mm|1', k: 'stiffness of one pad against the turn|N·mm', 'c_1': 'cosine of the inner polar angle||0.93', 'c_2': 'cosine of the outer polar angle||0.82', '\\sigma_s': 'stress of a shim from one face|MPa', 't_s': 'thickness of a shim|mm|0.5',
    },
    list: [
      { is: 'F_\\text{side}', name: 'Side force, moment and axial loss of a turned nozzle', calc: [1, 2, 3] },
      { is: '\\delta_\\text{trim}', name: 'Nozzle angle that holds a misalignment', calc: [1] },
      { is: 'F_{ax}', name: 'Axial load on a flexible bearing', calc: [1] },
      { is: '\\sigma = ', name: 'Pressure on the pads of a flexible bearing', calc: [1], sym: { 'F_{ax}': 'axial load on the bearing|N|90000' } },
      { is: 'E_c', name: 'Compression modulus of a bonded rubber pad', say: 'A long strip. The rubber itself does not compress (Gent).', calc: [1] },
      { is: '\\gamma_c', name: 'Shear of a rubber pad from the compression', calc: [1], sym: { '\\sigma': 'pressure on the pad|MPa|7' } },
      { is: '\\gamma_r', name: 'Shear of a rubber pad from the turn', calc: [1] },
      { is: 'k = ', name: 'Stiffness of one pad against the turn', say: 'In N·mm for each radian. The pads act in series.', calc: [1] },
      { is: '\\sigma_s', name: 'Stress of a shim between two pads', say: 'A long strip. Each face of the shim adds this stress.', calc: [1], sym: { '\\sigma': 'pressure on the pad|MPa|7' } },
    ],
  },
  {
    page: 'motor/mass-properties', tool: 'mpcalc',
    sym: {
      m: 'total mass|kg|180', 'm_i': 'mass of part i|kg', '\\bar x': 'centre of gravity along the axis|m', 'x_i': 'position of part i along the axis|m', '\\bar y': 'centre of gravity across the axis|m|0.001', 'y_i': 'position of part i across the axis|m', I: 'moment of inertia|kg·m²|40', 'I_i': 'moment of inertia of part i about its own centre|kg·m²', 'd_i': 'distance of part i from the axis of the whole|m',
      '\\ddot\\theta': 'angular acceleration|rad/s²', F: 'thrust|N|15000', '\\delta': 'angle of the nozzle|rad|0.0873', L: 'distance from the pivot to the centre of gravity|m|1.2', 'm_p': 'mass of the propellant|kg', '\\bar y_p': 'centre of gravity of the propellant across the axis|m', '\\rho_p': 'density of the propellant|kg/m³|1750', a: 'radius of the bore|m', e: 'offset of the bore|m|0.001', R: 'inner radius of the case|m|0.15', 'm_\\text{web}': 'mass of the motor at that moment|kg|30', M: 'moment about the centre of gravity|N·m', d: 'offset of the thrust line|m|0.002', '\\delta_\\text{trim}': 'nozzle angle that holds the moment|rad',
      'W_1': 'reading of support 1|N|900', 'x_1': 'position of support 1|m|0.2', 'W_2': 'reading of support 2|N|850', 'x_2': 'position of support 2|m|1.4', g: 'gravity|m/s²|9.80665', r: 'distance of the wires from the axis|m|0.2', T: 'period of the swing|s|2.5', h: 'length of the wires|m|2',
    },
    list: [
      { is: 'm = \\sum', name: 'Mass, centre of gravity and inertia of an assembly', skip: 'i' },
      { is: '\\ddot\\theta', name: 'Angular acceleration from the nozzle angle' },
      { is: 'm_p\\,\\bar y_p', name: 'Offset of the propellant when the bore is off the axis', sym: { L: 'length of the grain|m' } },
      { is: '\\bar y = ', name: 'Largest offset of the centre of gravity, at web burnout', say: 'A round bore that is off the axis by e.', calc: [1], sym: { L: 'length of the grain|m|1', '\\bar y': 'centre of gravity across the axis|m' } },
      { is: 'M = F', name: 'Thrust misalignment and the angle that trims it', calc: [1, 2] },
      { is: '\\bar x = ', name: 'Centre of gravity from two scales', calc: [1] },
      { is: 'I = ', name: 'Moment of inertia from a filar pendulum', say: 'Subtract the inertia of the fixture.', calc: [1], sym: { m: 'mass that swings|kg|140', I: 'moment of inertia about the vertical axis|kg·m²' } },
    ],
  },
  {
    page: 'motor/external-heating', tool: 'htcalc',
    sym: { 'T_r': 'recovery temperature|K|580', 'T_\\infty': 'temperature of the air|K|223', r: 'recovery factor: 0.89 turbulent, 0.84 laminar||0.89', '\\gamma': 'ratio of the specific heats of air||1.4', M: 'Mach number||3', 'T^*': 'reference temperature|K', 'T_w': 'temperature of the wall|K|350' },
    list: [
      { is: 'T_r', name: 'Recovery temperature of a wall in high-speed flow', say: 'The temperature of a wall that loses no heat.', calc: [1], sym: { 'T_r': 'recovery temperature|K' } },
      { is: 'T^*', name: 'Reference temperature (Eckert)', say: 'Take the density and the viscosity of the air at this temperature.', calc: [1] },
    ],
  },
  {
    page: 'motor/case-sizing', tool: 'pvcalc',
    sym: { '\\sigma_h': 'hoop stress|MPa|500', p: 'internal pressure|MPa|10', r: 'inner radius|mm|150', t: 'wall thickness|mm|3', '\\sigma_a': 'axial stress|MPa', 't_{\\text{proof}}': 'wall for the proof pressure|mm', 't_{\\text{burst}}': 'wall for the burst pressure|mm', 'p_{\\text{proof}}': 'proof pressure|MPa', 'p_{\\text{burst}}': 'burst pressure|MPa', '\\eta': 'weld efficiency', '\\sigma_y': 'yield strength|MPa', '\\sigma_{\\text{UTS}}': 'ultimate strength|MPa', '\\sigma_{h,\\text{bore}}': 'hoop stress at the bore|MPa', 'r_o': 'outer radius|mm|153', 'r_i': 'inner radius|mm|150', '\\sigma': 'allowable stress|MPa|600', '\\sigma_{\\text{vM,bore}}': 'von Mises stress at the bore|MPa', 'c_{\\text{crit}}': 'half-length of the critical crack|m', 'K_{IC}': 'fracture toughness|MPa√m|90' },
    list: [
      { is: '\\sigma_h', name: 'Hoop stress and axial stress of a thin cylinder', say: 'For a wall below approximately a tenth of the radius.', calc: [1, 2] },
      { is: 't_{\\text{proof}}', name: 'Wall for proof pressure and for burst pressure', say: 'The thicker wall applies.' },
      { is: '\\sigma_{h,\\text{bore}}', name: 'Thick cylinder: hoop stress at the bore, and the wall (Lamé)', calc: [1, 2] },
      { is: '\\sigma_{\\text{vM', name: 'Thick cylinder: von Mises stress at the bore', say: 'Closed ends.', calc: [1] },
      { is: 'c_{\\text{crit}}', name: 'Critical crack through the wall (Irwin)', say: 'The first screen: no bulging and no plastic collapse.', calc: [1] },
    ],
  },
  {
    page: 'joints/load-paths', tool: 'lpcalc',
    sym: { 'F_{end}': 'end load of the closure|N', p: 'pressure|MPa|7', D: 'diameter of the seal|mm|300', F: 'thrust|N|16000', 'C_F': 'thrust coefficient||1.6', 'A_t': 'throat area|mm²|1450', 'F_{skirt}': 'load through the forward skirt|N', 'm_{ahead}': 'mass ahead of the motor|kg|60', 'm_{motor}': 'mass of the motor|kg|140', N: 'load for each millimetre of circumference|N/mm', P: 'axial compression|N|10000', M: 'bending moment|N·mm|5000000', 'F_{bolt}': 'load of the bolt with the most tension|N', n: 'number of bolts||24', 'D_b': 'diameter of the bolt circle|mm|320', 'P_1': 'load in path 1|N', 'k_1': 'stiffness of path 1|N/mm|200000', 'k_2': 'stiffness of path 2|N/mm|50000', '\\delta': 'difference of length between the paths|mm|0.1' },
    list: [
      { is: 'F_{end}', name: 'End load of a closure', calc: [1] },
      { is: 'F = C_F', name: 'Thrust as a load on the structure', calc: [1], sym: { F: 'thrust|N' } },
      { is: 'F_{skirt}', name: 'Thrust that goes through the forward skirt', calc: [1] },
      { is: 'N = ', name: 'Running load of a shell in compression and bending', sym: { D: 'diameter of the shell|mm' } },
      { is: 'F_{bolt}', name: 'Bolt with the most load at an attach ring', say: 'Equal bolts, a closed joint and the neutral axis at the centre.', calc: [1] },
      { is: 'P_1', name: 'Load that two paths share', calc: [1], tool: 'lscalc', sym: { P: 'total load|N|10000' } },
      { is: 'F = \\delta', name: 'Force from a misfit between two paths', calc: [1], tool: 'lscalc', sym: { F: 'force in each path|N' } },
    ],
  },
  {
    page: 'motor/transient-thermal', tool: 'thcalc',
    sym: { '\\rho': 'density|kg/m³|7850', c: 'specific heat|J/(kg·K)|480', V: 'volume|m³|0.001', T: 'temperature|K', h: 'heat transfer coefficient|W/(m²·K)|500', A: 'heated area|m²|0.1', 'T_\\infty': 'temperature of the surroundings|K', 't': 'time|s|30', '\\frac{T - T_\\infty}{T_0 - T_\\infty}': 'share of the first temperature difference that is left|||share', '\\tau': 'time constant|s|75', 'L_c': 'characteristic length, V/A|m|0.01', Bi: 'Biot number', k: 'thermal conductivity|W/(m·K)|40', r: 'position or radius|m', m: '0 for a slab, 1 for a cylinder, 2 for a sphere', '\\alpha': 'thermal diffusivity|m²/s', '\\frac{V}{A}': 'volume over the heated area|mm', 'r_o': 'outer radius|mm', 'r_i': 'inner radius|mm', S: 'signal of the camera', '\\varepsilon': 'emissivity', 'L(T)': 'radiation of a black body at T in the band of the camera', 'L(T_\\text{surr})': 'radiation of a black body at the temperature of the surroundings' },
    list: [
      { is: '\\rho c', name: 'Heating or cooling of a part at one temperature', say: 'For a Biot number below approximately 0.1.', calc: [2, 3, 3.2], skip: 'd', sym: { '\\tau': 'time constant|s|75' } },
      { is: 'Bi', name: 'Biot number', say: 'Below approximately 0.1, one temperature describes the part.', calc: [1] },
      { is: '\\frac{\\partial T}', name: 'Heat conduction in a slab, a cylinder or a sphere', skip: 't r T' },
      { is: '\\frac{V}{A}', name: 'Characteristic length of a ring that is heated at the bore', tool: null, sym: { t: 'thickness of the ring|mm' } },
      { is: 'S = ', name: 'What an infrared camera reads', tool: null },
    ],
  },
  {
    page: 'joints/differential-expansion', tool: 'excalc',
    sym: {
      '\\sigma': 'thermal stress|MPa', E: 'Young’s modulus|MPa|205000', '\\alpha': 'coefficient of thermal expansion|1/K|1.2e-5', '\\Delta T': 'change of temperature|K|100', '\\nu': 'Poisson’s ratio||0.3', '\\Delta\\delta': 'change of the fit on the diameter, more interference is positive|mm||d_delta', d: 'diameter of the fit|mm|50', '\\alpha_{inner}': 'expansion coefficient of the inner part|1/K|2.3e-5', '\\alpha_{outer}': 'expansion coefficient of the outer part|1/K|1.2e-5',
      p: 'pressure between the parts|MPa', '\\delta': 'interference on the diameter|mm|0.04', 'E_o': 'Young’s modulus of the outer part|MPa|205000', D: 'outside diameter of the outer part|mm|90', '\\nu_o': 'Poisson’s ratio of the outer part||0.29', 'E_i': 'Young’s modulus of the inner part|MPa|71000', 'd_i': 'bore of the inner part|mm|20', '\\nu_i': 'Poisson’s ratio of the inner part||0.33',
      '\\tau_{max}': 'largest shear stress, at the ends of the overlap|MPa', G: 'shear modulus of the adhesive|MPa|1000', 't_a': 'thickness of the adhesive|mm|0.2', '\\Delta\\alpha': 'difference of the expansion coefficients|1/K|1.1e-5', '\\beta': 'shear-lag parameter|1/mm|0.22', L: 'length of the overlap|mm|50', 'E_1': 'Young’s modulus of part 1|MPa|205000', 't_1': 'thickness of part 1|mm|2', 'E_2': 'Young’s modulus of part 2|MPa|71000', 't_2': 'thickness of part 2|mm|3',
    },
    list: [
      { is: '\\sigma = E', name: 'Thermal stress of a part held in one direction', calc: [1] },
      { is: '\\sigma = \\frac', name: 'Thermal stress of a part held in a plane', calc: [1] },
      { is: '\\Delta\\delta', name: 'Change of a fit with temperature', calc: [1] },
      { is: 'p = ', name: 'Pressure of an interference fit', say: 'Lamé, for a hub and a solid or hollow shaft of the same length.', calc: [1] },
      { is: '\\tau_{max}', name: 'Shear at the end of a bonded overlap from temperature', calc: [1] },
      { is: '\\beta^2', name: 'Shear-lag parameter of a bonded overlap', calc: [1], sym: { '\\beta^2': 'square of the shear-lag parameter β|1/mm²||beta_sq' } },
    ],
  },
  {
    page: 'joints/threads', tool: 'thcalc',
    sym: { 'A_\\text{int}': 'shear area of the internal thread|mm²', 'L_e': 'length of engagement|mm|10', 'd_{min}': 'smallest major diameter of the bolt|mm|9.732', P: 'pitch|mm|1.5', 'D_{2,max}': 'largest pitch diameter of the nut|mm|9.206', 'A_\\text{ext}': 'shear area of the bolt thread|mm²', 'D_{1,max}': 'largest minor diameter of the nut|mm|8.676', 'd_{2,min}': 'smallest pitch diameter of the bolt|mm|8.862' },
    list: [
      { is: 'A_\\text{int}', name: 'Shear area of an internal thread', calc: [1] },
      { is: 'A_\\text{ext}', name: 'Shear area of a bolt thread', calc: [1] },
    ],
  },
  {
    page: 'joints/bolted-joints', tool: 'btcalc',
    sym: {
      T: 'tightening torque|N·mm', 'F_i': 'preload|N|30000', P: 'external load on one bolt|N|10000', '\\mu_t': 'friction in the thread||0.12', 'd_2': 'pitch diameter|mm|9.026', '\\mu_b': 'friction under the head||0.12', 'D_{km}': 'mean diameter of the bearing face|mm|13.5', K: 'nut factor||0.165', d: 'major diameter|mm|10',
      '\\frac{1}{k_b}': 'one over the stiffness of the bolt|mm/N||inv_k_b', 'E_b': 'Young’s modulus of the bolt|MPa|205000', 'A_d': 'area of the shank|mm²|78.54', 'l_s': 'length of the plain shank in the grip|mm|20', 'l_t': 'length of the thread in the grip|mm|10', 'A_{d3}': 'area at the minor diameter|mm²|52.29', 'k_m': 'stiffness of the clamped parts|N/mm|1200000', 'E_m': 'Young’s modulus of the clamped parts|MPa|71000', l: 'length of the grip|mm|30', 'd_w': 'diameter of the bearing face|mm|15.5', '\\Phi': 'load factor: share of the external load that the bolt feels||0.2|Phi', 'k_b': 'stiffness of the bolt|N/mm|350000', 'P_{sep}': 'external load that opens the joint|N', 'F_b': 'load of the bolt|N', 'F_c': 'load that still clamps the parts|N', '\\Delta F_i': 'change of the preload|N', '\\alpha_m': 'expansion coefficient of the clamped parts|1/K|2.3e-5', '\\alpha_b': 'expansion coefficient of the bolt|1/K|1.2e-5', '\\Delta T': 'change of temperature|K|-60', 'F_Z': 'loss of preload|N', 'f_Z': 'embedding of all the faces|mm|0.011', p: 'pressure|MPa|10', 'D_s': 'diameter of the seal|mm|250', n: 'number of bolts||24',
    },
    list: [
      { is: 'T = F_i', name: 'Tightening torque and preload', calc: [1, 1.2], sym: { P: 'pitch of the thread|mm|1.5' } },
      { is: '\\frac{1}{k_b}', name: 'Stiffness of a bolt', say: 'One over the sum gives k_b.', calc: [1] },
      { is: 'k_m', name: 'Stiffness of the clamped parts', say: 'Two cones of 30° in parts of one material.', calc: [1], sym: { 'k_m': 'stiffness of the clamped parts|N/mm' } },
      { is: '\\Phi', name: 'Load factor and separation load of a bolted joint', calc: [1, 2] },
      { is: 'F_b', name: 'Bolt load and clamp load under an external load', say: 'Until the joint opens.', calc: [1, 2] },
      { is: '\\Delta F_i', name: 'Change of the preload with temperature', calc: [1] },
      { is: 'F_Z', name: 'Loss of preload from embedding', calc: [1] },
      { is: 'P = ', name: 'Load of one bolt of a pressure closure', calc: [1], sym: { P: 'external load on one bolt|N' } },
    ],
  },
  {
    page: 'joints/locking-and-retention', tool: 'lkcalc',
    sym: { 'T_\\text{ramp}': 'torque that turns the nut back|N·mm', 'F_i': 'preload|N|30000', P: 'pitch of the thread|mm|1.5', 'F_{Q,\\text{slip}}': 'transverse load at which the joint slips|N', '\\mu_T': 'friction between the parts||0.15', q: 'number of slip planes||1', 'F_{i,min}': 'smallest preload|N|24000', '\\Phi': 'load factor||0.2|Phi', k: 'factor of the programme', 'F_Q': 'transverse load on one bolt|N', '\\sigma_\\text{bearing}': 'bearing stress at the edge of the groove|MPa', F: 'load on the ring|N', D: 'diameter of the groove|mm', h: 'depth of the groove|mm', '\\tau_\\text{land}': 'shear stress of the land|MPa', L: 'length of the land|mm' },
    list: [
      { is: 'T_\\text{ramp}', name: 'Torque that turns a nut back during slip', calc: [1] },
      { is: 'F_{Q,', name: 'Transverse load at which a bolted joint slips', calc: [1], sym: { P: 'axial load on one bolt|N|5000' } },
      { is: '\\sigma_\\text{bearing}', name: 'Groove of a retaining ring: bearing and shear', tool: null },
    ],
  },
  {
    page: 'seals/sealing-strategy', tool: 'slcalc',
    sym: { '\\Delta r': 'growth of the radius|mm', p: 'pressure|MPa|7', r: 'inner radius|mm|150', E: 'Young’s modulus|MPa|205000', t: 'wall thickness|mm|3', '\\nu': 'Poisson’s ratio||0.3', Q: 'leak rate, in standard cm³/s|atm·cm³/s', V: 'volume between the seals|cm³|5', '\\Delta p': 'pressure drop|atm|0.01' },
    list: [
      { is: '\\Delta r', name: 'Growth of the bore of a case under pressure', say: 'A thin case with closed ends.', calc: [1] },
      { is: 'Q = ', name: 'Leak rate from the pressure drop at a leak-check port', say: 'Only at a constant temperature.', calc: [1], sym: { t: 'time of the hold|s|600' } },
    ],
  },
  {
    page: 'seals/o-ring-design', tool: 'orcalc',
    sym: { "d'": 'section of the stretched ring|mm||d_stretched', d: 'section of the ring|mm|3.53', '\\varepsilon': 'stretch, as a fraction||0.02|stretch', L: 'leak rate, in standard cm³/s', F: 'permeability of the compound', D: 'inside diameter of the ring|inch', P: 'pressure difference|psi', Q: 'factor for the squeeze and the lubricant', S: 'squeeze, as a fraction' },
    list: [
      { is: "d' = ", name: 'Section of a stretched O-ring', say: 'The volume of the rubber stays the same.', calc: [1] },
      { is: 'L = 0.7', name: 'Permeation of gas through an O-ring', say: 'A rough estimate of the handbook, ±50% for helium.', tool: null },
    ],
  },
  {
    page: 'verify/margin-policy', tool: 'mgcalc',
    sym: { MS: 'margin of safety', '\\text{allowable}': 'allowable value, in the unit of the applied value||500', k: 'factor for this check||1.25', '\\text{applied}': 'value at the limit load||300', 'R_i': 'use of the allowable for load i|||R', 'e_i': 'exponent of load i', '\\text{applied}_i': 'applied value of load i||300|applied', '\\text{allowable}_i': 'allowable value of load i||500|allowable' },
    list: [
      { is: 'MS', name: 'Margin of safety', say: 'Zero or more passes.', calc: [1] },
      { is: '\\sum_i R_i', name: 'Interaction of combined loads', say: 'The sum may not be more than 1.', calc: [1], skip: 'i' },
    ],
  },
  {
    page: 'verify/shell-buckling', tool: 'bkcalc',
    sym: { '\\sigma_\\text{cl}': 'classical buckling stress|MPa', E: 'Young’s modulus|MPa|71000', t: 'wall thickness|mm|2', r: 'radius|mm|300', '\\nu': 'Poisson’s ratio||0.3', '\\gamma_\\text{axial}': 'knockdown factor in compression', '\\gamma_\\text{bending}': 'knockdown factor in bending', '\\phi': 'parameter of the radius and the wall||0.77', '\\sigma_b': 'bending stress|MPa', M: 'bending moment|N·mm|20000000', 'p_\\text{cl}': 'classical external pressure|MPa', Z: 'Batdorf parameter||300', L: 'length|mm|500', 'R_a': 'share of the axial load', 'R_b': 'share of the bending', 'R_p': 'share of the pressure', R: 'use of the allowable', '\\text{applied}': 'applied load or stress||30', '\\text{allowable}': 'allowable of the same load, with its knockdown||100' },
    list: [
      { is: '\\sigma_\\text{cl}', name: 'Classical buckling stress of a cylinder', say: 'A perfect shell. Multiply it by the knockdown factor.', calc: [1] },
      { is: '\\gamma_\\text{axial}', name: 'Knockdown factors of a cylinder (NASA SP-8007)', calc: [1, 2, 3], sym: { '\\phi': 'parameter of the radius and the wall||1.4' } },
      { is: '\\sigma_b', name: 'Bending stress of a thin cylinder', calc: [1] },
      { is: 'p_\\text{cl}', name: 'Buckling of a cylinder under external pressure', say: 'Moderate length, with the ends held round (Batdorf).', calc: [1, 2] },
      { is: 'R_a', name: 'Buckling under combined loads', say: 'A linear sum: a simple screen.', calc: [1] },
    ],
  },
  {
    page: 'verify/leak-before-break', tool: 'lbbcalc',
    sym: { K: 'stress intensity|MPa√m', '\\sigma': 'hoop stress|MPa|500', a: 'depth of the crack|m|0.001', Q: 'shape factor of the crack||1.5', 'F\\left(\\frac{a}{c}, \\frac{a}{t}, \\varphi\\right)': 'boundary factor of Newman and Raju||1.1|F_NR', c: 'half-length of the crack|m|0.002', M: 'bulging factor (Folias)||1.15', z: 'parameter of the crack length||0.6', D: 'diameter of the case|m|0.3', t: 'wall thickness|m|0.003', '\\sigma_\\text{hoop}': 'hoop stress|MPa', 'K_{IC}': 'fracture toughness|MPa√m', '\\sigma_\\text{flow}': 'flow stress: mean of yield and ultimate|MPa' },
    list: [
      { is: 'K = \\sigma\\sqrt', name: 'Stress intensity of a surface crack (Newman and Raju)', calc: [1, 2] },
      { is: 'K = M', name: 'Stress intensity of a through crack in a cylinder', say: 'For z up to 50.', calc: [1, 2, 3] },
      { is: '\\sigma_\\text{hoop}', name: 'When a through crack is stable' },
    ],
  },
  {
    page: 'verify/random-vibration', tool: 'vbcalc',
    sym: {
      '\\int_{f_1}^{f_2} \\text{ASD}\\,df': 'mean square of one segment|g²||mean_square', 'a_1': 'level at the start of the segment|g²/Hz|0.01', 'f_1': 'frequency at the start|Hz|20', 'f_2': 'frequency at the end|Hz|80', n: 'slope on logarithmic scales: dB/oct over 3.01||1', 'G_\\text{rms}': 'rms response|g', 'f_n': 'natural frequency|Hz|150', Q: 'amplification at the resonance||25', '\\text{ASD}(f_n)': 'level of the input at the natural frequency|g²/Hz|0.04|ASD', '\\zeta': 'damping ratio||0.02',
      '\\frac{\\Delta\\varepsilon}{2}': 'strain amplitude|||strain_amplitude', "\\sigma'_f": 'fatigue strength coefficient|MPa|1200|sigma_f', E: 'Young’s modulus|MPa|205000', 'N_f': 'cycles to failure|cycles|10000', b: 'fatigue strength exponent||-0.09', "\\varepsilon'_f": 'fatigue ductility coefficient||0.6|eps_f', c: 'fatigue ductility exponent||-0.6', '2N_t': 'reversals at which the elastic and the plastic strain are equal|||reversals_t',
      D: 'damage sum', 'n_i': 'cycles of block i|cycles', 'N_i': 'life at the level of block i|cycles', 'S_{FF}': 'limit of the force spectrum|N²/Hz', 'C^2': 'constant from the mounting in flight', 'M_0': 'mass of the unit|kg', 'S_{AA}': 'acceleration specification|(m/s²)²/Hz', f: 'frequency|Hz', 'f_0': 'first main resonance of the unit|Hz',
    },
    list: [
      { is: '\\int_{f_1}', name: 'Mean square of one segment of a random spectrum', say: 'Not for a slope of −3 dB/oct (n = −1), which has its own form.', calc: [1], fixed: true },
      { is: 'G_\\text{rms}', name: 'Response of one mode to random vibration (Miles)', say: 'An input that is flat across the resonance.', calc: [1], fixed: true },
      { is: '\\frac{\\Delta', name: 'Strain-life curve and the transition life', calc: [1, 2] },
      { is: 'D = ', name: 'Damage of a random load (Miner’s rule)', skip: 'i D' },
      { is: 'S_{FF}', name: 'Force limit of a vibration test', tool: null },
    ],
  },
  {
    page: 'verify/handling-and-transport', tool: 'hdcalc',
    sym: { 'M_\\text{support}': 'bending moment at a support|N·mm', w: 'load for each millimetre of length|N/mm|3', A: 'distance of a support from its end|mm|300', 'M_\\text{mid}': 'bending moment in the middle|N·mm', L: 'length of the motor|mm|1500', '\\sigma_\\text{long}': 'axial stress at the saddle|MPa', 'K_1': 'Zick factor of the axial stress||0.107', R: 'radius of the shell|mm|150', t: 'wall thickness|mm|3', '\\tau': 'shear stress at the saddle|MPa', 'K_2': 'Zick factor of the shear stress||1.171', V: 'shear force just inside the saddle|N|1350', '\\sigma_\\text{horn}': 'stress at the horn of the saddle|MPa', Q: 'load of one saddle|N|2250', b: 'width of the saddle|mm|50', 'K_6': 'Zick factor of the ring bending||0.053' },
    list: [
      { is: 'M_\\text{support}', name: 'Bending of a motor on two supports', calc: [1, 2] },
      { is: '\\sigma_\\text{long}', name: 'Stresses of a shell at a cradle (Zick)', say: 'A shell with no ring at the saddle. The last formula is for L of 8R or more.', calc: [1, 2, 3], sym: { 'M_\\text{support}': 'bending moment at the support|N·mm|135000' } },
    ],
  },
  {
    page: 'verify/proof-testing', tool: 'pscalc',
    sym: {
      'a_\\text{screen}': 'deepest crack that passes the proof test|m|0.002', 'K_{IC,\\text{proof}}': 'toughness at the proof temperature|MPa√m|90', Y: 'factor for the shape of the crack||1.12', '\\sigma_\\text{proof}': 'stress at the proof pressure|MPa|660', 'a_\\text{crit}': 'critical depth at MEOP|m|0.0024', 'K_{IC,\\text{service}}': 'toughness in service|MPa√m|85', '\\sigma_\\text{MEOP}': 'stress at MEOP|MPa|600', '\\frac{a_\\text{crit}}{a_\\text{screen}}': 'critical depth over the depth that the proof test screens|||a_ratio', R: 'proof factor||1.1', N: 'cycles from the screened depth to the critical depth|cycles', m: 'exponent of the Paris law||3', C: 'constant of the Paris law|m and MPa√m|6.9e-12', '\\Delta\\sigma': 'stress range|MPa|600',
      'E_\\text{liquid}': 'energy in the liquid|J', p: 'pressure, absolute|Pa|11000000', V: 'volume of the vessel|m³|0.085', K: 'bulk modulus of the liquid|Pa|2.2e9', 'E_\\text{gas}': 'energy in the gas|J', '\\gamma': 'ratio of the specific heats of the gas||1.4', 'p_\\text{atm}': 'ambient pressure|Pa|101325', 'E_\\text{wall}': 'energy in the wall|J', '\\Delta V': 'growth of the volume|m³|0.0009', '\\frac{dp}{dT}': 'change of the pressure for each kelvin|MPa/K||dp_dT', '\\beta_\\text{liquid}': 'volume expansion of the liquid|1/K|0.00021', '\\alpha_\\text{vessel}': 'linear expansion of the vessel|1/K|1.2e-5',
    },
    list: [
      { is: 'a_\\text{screen}', name: 'Crack that a proof test screens, and the critical crack', calc: [1, 2], sym: { 'a_\\text{screen}': 'deepest crack that passes the proof test|m', 'a_\\text{crit}': 'critical depth at MEOP|m' } },
      { is: '\\frac{a_\\text{crit}}', name: 'Growth that a proof test leaves', calc: [1] },
      { is: 'N = ', name: 'Crack-growth life after a proof test (Paris law)', say: 'Y stays the same, and m is not 2.', calc: [1], fixed: true },
      { is: 'E_\\text{liquid}', name: 'Energy in a proof test with liquid and with gas', calc: [1, 2, 3], tool: 'prcalc' },
      { is: '\\frac{dp}{dT}', name: 'Pressure drift of a hold with temperature', calc: [1], tool: 'prcalc', sym: { K: 'bulk modulus of the liquid|MPa|2200', C: 'share of the volume that the vessel grows for each MPa|1/MPa|0.00047' } },
    ],
  },
  {
    page: 'verify/static-firing', tool: 'frcalc',
    sym: {
      '\\tau': 'time constant of the chamber|s', V: 'free volume of the chamber|m³|0.0079', '\\Gamma^2': 'flow factor of the gas, squared||0.42|Gamma2', 'c^*': 'characteristic velocity|m/s|1540', 'A_t': 'throat area|m²|0.00145', 'L^*': 'free volume over the throat area|m|5.4', '\\gamma': 'ratio of the specific heats||1.2', p: 'chamber pressure|MPa', 'p_{eq}': 'pressure of the balance|MPa', n: 'pressure exponent of the burn rate||0.35', t: 'time|s',
      'I_{sp}': 'specific impulse|s', 'I_t': 'total impulse|N·s|275000', 'm_p': 'mass of propellant|kg|115', 'g_0': 'standard gravity|m/s²|9.80665', '\\int p\\,A_t\\,dt': 'pressure times throat area, summed over the burn|N·s|177000|int_pAt', 'C_F': 'thrust coefficient', '\\bar r': 'mean burn rate|mm/s', w: 'web|mm', 't_b': 'burn time|s',
      '\\frac{u(I_{sp})}{I_{sp}}': 'relative uncertainty of the specific impulse|||u_isp', 'u_F': 'relative uncertainty of the thrust integral||0.003', 'u_m': 'relative uncertainty of the propellant mass||0.001', '\\frac{u(c^*)}{c^*}': 'relative uncertainty of the characteristic velocity|||u_cstar', 'u_p': 'relative uncertainty of the pressure||0.004', 'u_A': 'relative uncertainty of the throat area||0.002', 'u_{\\text{erosion}}': 'relative uncertainty from the history of the erosion||0.005',
      a: 'burn-rate coefficient', F: 'thrust|N', '\\int p\\,dt': 'pressure integral|MPa·s', 'u_f': 'standard deviation of a result f', '\\frac{\\partial f}{\\partial x_i}': 'change of the result f for a change of the input i', 'u_i': 'standard deviation of the input i', 'x_\\text{measured}': 'measured result', 'x_\\text{predicted}': 'predicted result', 'u_\\text{model}': 'relative uncertainty of the model', 'u_\\text{motors}': 'spread from motor to motor||0.02', 'u_\\text{gauges}': 'relative uncertainty of the gauges||0.005',
      '\\hat a': 'burn-rate coefficient over the predicted one', '\\hat t': 'burn time over the predicted one||0.97', '\\hat p': 'pressure over the predicted one||1.05', '\\hat c^*': 'characteristic velocity over the predicted one', '\\hat m_p': 'propellant mass over the predicted one', '\\hat A_t': 'throat area over the predicted one', '\\hat C_F': 'thrust coefficient over the predicted one', '\\hat F': 'thrust over the predicted one', 'u_\\text{next}^2': 'square of the spread of the next prediction|||u_next_sq', N: 'number of motors fired||3',
    },
    list: [
      { is: '\\tau = ', name: 'Time constant of the chamber, and the flow factor Γ²', calc: [1, 1.2, 2], tool: null },
      { is: '\\tau\\,\\frac{dp}', name: 'Pressure at the start and at the end of a burn', tool: null, skip: 'd' },
      { is: 'I_{sp}', name: 'Specific impulse, c* and thrust coefficient from a firing', calc: [1, 2, 3] },
      { is: '\\frac{u(I_{sp})}', name: 'Uncertainty of the results of a firing', say: 'Independent terms, each as a share of its value.', calc: [1, 2] },
      { is: 'p \\propto', name: 'What each input does to pressure, time and thrust', tool: 'prcalc' },
      { is: 'u_f^2', name: 'How independent spreads add up', tool: 'prcalc', skip: 'i' },
      { is: '\\left|\\frac{x_', name: 'When a firing agrees with its prediction', tool: 'prcalc' },
      { is: '\\hat a', name: 'What a firing says about the inputs', say: 'Each value is measured over predicted.', calc: [1], tool: 'prcalc' },
      { is: 'u_\\text{next}^2', name: 'Spread of the next motor', calc: [1], tool: 'prcalc' },
    ],
  },
  {
    page: 'verify/reliability', tool: 'relcalc',
    sym: { 'R_L': 'lower bound of the reliability', C: 'confidence||0.9', n: 'number of tests with no failure||22', R: 'reliability to show||0.9', '\\beta': 'reliability index||3', '\\tilde S': 'median of the capability|MPa|900|S_median', '\\tilde L': 'median of the load|MPa|600|L_median', '\\sigma_{\\ln S}': 'scatter of the capability: standard deviation of ln S||0.05|sigma_lnS', '\\sigma_{\\ln L}': 'scatter of the load: standard deviation of ln L||0.08|sigma_lnL', 'P_f': 'probability of failure' },
    list: [
      { is: 'R_L', name: 'Reliability shown by tests with no failure', say: 'Round the number of tests up.', calc: [1, 2] },
      { is: '\\beta', name: 'Reliability from margin and scatter', say: 'A lognormal load and capability.', calc: [1, 2] },
    ],
  },
  {
    page: 'verify/fea-cards', tool: 'cdcalc',
    sym: {
      '\\sigma_t': 'true stress|MPa|1050', '\\sigma': 'engineering stress|MPa|1000', '\\varepsilon': 'engineering strain||0.05', '\\varepsilon_t': 'true strain||0.0488', '\\varepsilon_p': 'true plastic strain', E: 'Young’s modulus|MPa|205000', n: 'exponent of the Ramberg-Osgood curve', 'e_u': 'uniform elongation||0.07', 'F_{tu}': 'ultimate strength|MPa|1100', 'F_{ty}': 'yield strength|MPa|1000', '\\bar\\alpha(T)': 'mean expansion coefficient from the reference temperature|1/K', T: 'temperature|°C', 'T_{ref}': 'reference temperature|°C', '\\alpha': 'expansion coefficient at a temperature|1/K',
      '\\Delta': 'determinant of the compliance', '\\nu_{12}': 'Poisson’s ratio 12', '\\nu_{21}': 'Poisson’s ratio 21', '\\nu_{23}': 'Poisson’s ratio 23', '\\nu_{32}': 'Poisson’s ratio 32', '\\nu_{13}': 'Poisson’s ratio 13', '\\nu_{31}': 'Poisson’s ratio 31', '\\nu': 'Poisson’s ratio', K: 'bulk modulus|MPa|2000',
    },
    list: [
      { is: '\\sigma_t', name: 'True stress and true strain', say: 'Up to necking.', calc: [1, 2] },
      { is: '\\varepsilon_p', name: 'True plastic strain of a material card', calc: [1] },
      { is: 'n = ', name: 'Ramberg-Osgood exponent from the tensile properties', calc: [1] },
      { is: '\\bar\\alpha(T)', name: 'Mean expansion coefficient of a material card', skip: 'd' },
      { is: '\\begin{aligned}', name: 'Check of an orthotropic material card', say: 'The elastic constants are possible only if this is above zero.' },
      { is: '\\nu = ', name: 'Poisson’s ratio from the bulk modulus', calc: [1], sym: { E: 'Young’s modulus|MPa|5' } },
    ],
  },
  {
    page: 'verify/fea-and-test', tool: 'fecalc',
    sym: { p: 'order of convergence||2', 'f_3': 'result of the coarse mesh||91', 'f_2': 'result of the middle mesh||97', 'f_1': 'result of the fine mesh||99', r: 'ratio of the element sizes||2', 'f_{exact}': 'estimate for an infinitely fine mesh', '\\Delta t': 'smallest useful increment|s', '\\rho': 'density|kg/m³', c: 'specific heat|J/(kg·K)', k: 'thermal conductivity|W/(m·K)', '\\Delta l': 'size of the element|m', '\\varepsilon_{1,2}': 'principal strains', '\\varepsilon_a': 'strain at 0°||0.0008', '\\varepsilon_c': 'strain at 90°||-0.0002', '\\varepsilon_b': 'strain at 45°||0.0005', R: 'radius of the strain circle' },
    list: [
      { is: 'p = ', name: 'Order of convergence of three meshes', calc: [1], sym: { p: 'order of convergence' } },
      { is: 'f_{exact}', name: 'Result for an infinitely fine mesh (Richardson)', calc: [1] },
      { is: '\\Delta t', name: 'Smallest time increment of a transient run', tool: null },
      { is: '\\varepsilon_{1,2}', name: 'Principal strains from a strain-gauge rosette', say: 'Gauges at 0°, 45° and 90°.' },
      { is: 'R = ', name: 'Radius of the strain circle of a rosette', calc: [1] },
    ],
  },
  {
    page: 'verify/test-correlation', tool: 'cocalc',
    sym: { '\\text{MAC}(\\phi_a, \\phi_t)': 'modal assurance criterion, 0 to 1', '\\phi_a': 'mode shape of the analysis', '\\phi_t': 'mode shape of the test', '\\frac{\\Delta p}{p}': 'relative change of the parameter|||dp_over_p', 'f_{test}': 'frequency of the test|Hz|104', 'f_{model}': 'frequency of the model|Hz|100', S: 'sensitivity: 0.5 for a stiffness, −0.5 for a mass||0.5' },
    list: [
      { is: '\\text{MAC}', name: 'Modal assurance criterion', say: '1 for the same shape, 0 for shapes that are not related.', skip: 'T' },
      { is: '\\frac{\\Delta p}{p}', name: 'Change of a parameter that closes a frequency gap', calc: [1] },
    ],
  },
  {
    page: 'verify/storage-ageing', tool: 'agcalc',
    sym: { AF: 'acceleration factor', 'E_a': 'activation energy|J/mol|80000', R: 'gas constant|J/(mol·K)|8.314', 'T_\\text{service}': 'service temperature|K|298.15', 'T_\\text{test}': 'test temperature|K|343.15', 'T_\\text{MKT}': 'mean kinetic temperature|K', n: 'number of readings', 'T_i': 'reading i|K', T: 'temperature|K' },
    list: [
      { is: 'AF', name: 'Acceleration factor of an ageing test (Arrhenius)', calc: [1] },
      { is: 'T_\\text{MKT}', name: 'Mean kinetic temperature of a store', skip: 'i' },
    ],
  },
  {
    page: 'verify/thermal-cycles', tool: 'tccalc',
    sym: { '\\delta': 'depth to which a cycle goes|m', '\\alpha': 'thermal diffusivity|m²/s|2e-7', '\\omega': 'angular frequency of the cycle, 2π over its period|rad/s|7.27e-5', '\\varepsilon_\\text{bore}': 'hoop strain at the bore', '\\alpha_p': 'expansion coefficient of the propellant|1/K', m: 'ratio of the outer radius to the bore radius', '\\Delta\\bar T_p': 'change of the mean temperature of the web|K', '\\alpha_c': 'expansion coefficient of the case|1/K', '\\Delta T_c': 'change of the temperature of the case|K', 'N_f': 'cycles to failure|cycles', '\\varepsilon_\\text{cap}': 'strain that fails the material in one cycle', '\\varepsilon': 'strain of the cycle', k: 'exponent of the life curve' },
    list: [
      { is: '\\delta', name: 'Depth to which a daily or a seasonal cycle goes', calc: [1] },
      { is: '\\varepsilon_\\text{bore}', name: 'Strain of the bore through a temperature cycle' },
      { is: 'N_f', name: 'Cycles to failure at one strain' },
    ],
  },
  {
    page: 'drawing/gdt', tool: 'gdcalc',
    sym: { 't_{allowed}': 'tolerance that applies to this part|mm', t: 'position tolerance in the frame|mm|0.2', 'd_{actual}': 'actual size|mm|10.3', 'd_{MMC}': 'size at maximum material|mm|10.1', 'VC_{hole}': 'virtual condition of the hole|mm', 'VC_{pin}': 'virtual condition of the pin|mm', MMC: 'size at maximum material: smallest hole, largest pin|mm|10.1' },
    list: [
      { is: 't_{allowed}', name: 'Position tolerance with the bonus at MMC', calc: [1] },
      { is: 'VC_{hole}', name: 'Virtual condition of a hole', calc: [1] },
      { is: 'VC_{pin}', name: 'Virtual condition of a pin', calc: [1] },
    ],
  },
  {
    page: 'drawing/datums-and-position', tool: 'dmcalc',
    sym: { '\\text{shift available}': 'datum shift, on the diameter|mm||shift', MMB: 'maximum material boundary of the pilot|mm|100.05', 'd_{AME}': 'actual mating envelope of the pilot|mm|100.01' },
    list: [{ is: '\\text{shift available}', name: 'Datum shift at the maximum material boundary', say: 'For a pilot. The pattern can move half of it in any direction.', calc: [1] }],
  },
  {
    page: 'drawing/fits-and-limits', tool: 'ftcalc',
    sym: { 'c_{max}': 'largest clearance|mm', 'c_{min}': 'smallest clearance, negative is interference|mm', ES: 'upper deviation of the hole|mm|0.021', EI: 'lower deviation of the hole|mm|0', es: 'upper deviation of the shaft|mm|-0.007', ei: 'lower deviation of the shaft|mm|-0.02', '\\Delta c': 'change of the clearance|mm', d: 'diameter|mm|50', '\\alpha_{shaft}': 'expansion coefficient of the shaft|1/K|2.3e-5', '\\alpha_{hole}': 'expansion coefficient of the part with the hole|1/K|1.2e-5', T: 'temperature of the two parts|°C|80' },
    list: [
      { is: 'c_{max}', name: 'Largest clearance of a fit', calc: [1] },
      { is: 'c_{min}', name: 'Smallest clearance of a fit', calc: [1] },
      { is: '\\Delta c', name: 'Change of a clearance with temperature', calc: [1], fixed: true },
    ],
  },
  {
    page: 'drawing/tolerance-stack', tool: 'stcalc',
    sym: { g: 'depth of the gland on the open side|mm', 'D_{bore}': 'diameter of the bore|mm|120.02', 'D_{pilot}': 'diameter of the pilot|mm|119.95', 'D_{root}': 'diameter of the groove root|mm|113.9', e: 'runout of the groove|mm|0.02', 't_{WC}': 'worst-case tolerance|mm', 's_i': 'sensitivity of dimension i', 't_i': 'half-tolerance of dimension i|mm', 't_{RSS}': 'root-sum-square tolerance|mm', '\\sigma_y': 'standard deviation of the assembly|mm|0.03', '\\sigma_i': 'standard deviation of dimension i|mm', 'C_{pk,y}': 'capability of the assembly|||Cpk', USL: 'upper limit|mm|3.3', LSL: 'lower limit|mm|2.9', '\\mu': 'mean of the assembly|mm|3.12' },
    list: [
      { is: 'g = ', name: 'Gland depth of a plug seal from its stack', calc: [1] },
      { is: 't_{WC}', name: 'Worst-case tolerance stack' },
      { is: 't_{RSS}', name: 'Root-sum-square tolerance stack', say: 'Independent, centred parts at ±3σ.' },
      { is: '\\sigma_y', name: 'Scatter of an assembly', sym: { '\\sigma_y': 'standard deviation of the assembly|mm' } },
      { is: 'C_{pk,y}', name: 'Capability of an assembly', calc: [1] },
    ],
  },
  {
    page: 'drawing/surface-finish', tool: 'sfcalc',
    sym: { Ra: 'mean roughness|mm', Rq: 'root-mean-square roughness|mm', l: 'evaluation length|mm', 'z(x)': 'height of the profile|mm', 'z^2(x)': 'square of the height of the profile|mm²', x: 'position along the profile|mm', Rt: 'height of the profile from peak to valley|mm', f: 'feed for each turn|mm|0.2', r: 'nose radius of the tool|mm|0.8', '\\Delta U': 'loss of interference|µm', 'Rz_{inner}': 'Rz of the shaft|µm|4', 'Rz_{outer}': 'Rz of the bore|µm|6.3' },
    list: [
      { is: 'Ra = ', name: 'Mean roughness Ra', skip: 'd' },
      { is: 'Rq = ', name: 'Root-mean-square roughness Rq', skip: 'd' },
      { is: 'Rt', name: 'Smallest roughness of a turned surface', say: 'In mm: multiply by 1000 for µm. A real surface is rougher.', calc: [1, 2] },
      { is: '\\Delta U', name: 'Interference that the roughness takes', say: 'The estimate of DIN 7190-1.', calc: [1] },
    ],
  },
  {
    page: 'drawing/gauging', tool: 'gacalc',
    sym: { 'u_c': 'combined standard uncertainty|µm|1.5', 'u_i': 'standard uncertainty of source i|µm', U: 'expanded uncertainty|µm|3', k: 'coverage factor, 2 for approximately 95%||2', '\\Delta L': 'error of the length|mm', L: 'length|mm|150', '\\alpha_\\text{part}': 'expansion coefficient of the part|1/K|1.2e-5', 'T_\\text{part}': 'temperature of the part|°C|24', '\\alpha_\\text{ref}': 'expansion coefficient of the reference|1/K|1.15e-5', 'T_\\text{ref}': 'temperature of the reference|°C|22', '\\text{TUR}': 'test uncertainty ratio', USL: 'upper limit|µm|40', LSL: 'lower limit|µm|0', GRR: 'repeatability and reproducibility of the gauge|µm|2.1', EV: 'repeatability: one operator again|µm|1.8', AV: 'reproducibility: between operators|µm|1.1', TV: 'total variation|µm', PV: 'variation of the parts|µm|9' },
    list: [
      { is: 'u_c', name: 'Combined and expanded uncertainty', skip: 'i', calc: [2], sym: { U: 'expanded uncertainty|µm' } },
      { is: '\\Delta L', name: 'Length error from temperature', say: 'The size of a part is its size at 20 °C.', calc: [1], fixed: true },
      { is: '\\text{TUR}', name: 'Test uncertainty ratio', say: 'A usual minimum is 4.', calc: [1] },
      { is: 'GRR', name: 'Gauge repeatability and reproducibility', calc: [1, 2] },
    ],
  },
  {
    page: 'make/process-and-am', tool: 'prcalc2',
    sym: { C: 'cost of one part|currency', 'C_\\text{tooling}': 'cost of the tooling|currency|20000', N: 'quantity||50', '\\text{BTF}': 'buy-to-fly ratio: mass that is bought over the finished mass||8', m: 'finished mass|kg|3', p: 'price of the material|currency/kg|12', 'C_\\text{process}': 'cost of the process for one part|currency|150', h: 'machining time for one part|h|6', r: 'hourly rate|currency/h|70' },
    list: [{ is: 'C = ', name: 'Cost of one part by a route', calc: [1] }],
  },
  {
    page: 'make/cost', tool: 'costcalc',
    sym: { 'T_n': 'cost of unit n|currency', 'T_1': 'cost of the first unit|currency|10000', n: 'number of the unit||20', b: 'exponent of the learning curve||-0.2345', '\\text{learning rate}': 'cost ratio when the quantity doubles||0.85|learning_rate' },
    list: [{ is: 'T_n', name: 'Learning curve', say: 'The unit curve of Crawford.', calc: [1, 2] }],
  },
  {
    page: 'make/welding', tool: 'weldcalc',
    sym: {
      Q: 'heat input|kJ/mm|1.5', k: 'thermal efficiency: 0.6 TIG, 0.8 MIG/MAG, 1.0 submerged arc||0.8', U: 'arc voltage|V|24', I: 'current|A|220', v: 'travel speed|mm/s|5', '\\text{CET}': 'carbon equivalent|%|0.45', '\\text{C}': 'carbon|%|0.3', '\\text{Mn}': 'manganese|%|0.6', '\\text{Mo}': 'molybdenum|%|0.25', '\\text{Cr}': 'chromium|%|1', '\\text{Cu}': 'copper|%|0.1', '\\text{Ni}': 'nickel|%|0.2', 'T_p': 'preheat temperature|°C', d: 'thickness of the plate|mm|20', '\\text{HD}': 'diffusible hydrogen|ml/100 g|4',
      't_{8/5}^{\\,3D}': 'cooling time from 800 to 500 °C, thick plate|s||t85_3D', 't_{8/5}^{\\,2D}': 'cooling time from 800 to 500 °C, thin plate|s||t85_2D', 'T_0': 'preheat or interpass temperature|°C|150', 'F_3': 'joint factor for thick plate||1', 'F_2': 'joint factor for thin plate||1', N: 'cycles to failure|cycles', '\\text{FAT}': 'detail class: range for 2 million cycles|MPa|80', '\\Delta\\sigma': 'stress range|MPa|120', s: 'shrinkage across the weld|mm', 'A_w': 'area of the weld|mm²|80', t: 'thickness of the plate|mm|10', g: 'root gap|mm|2',
    },
    list: [
      { is: 'Q = ', name: 'Heat input of a weld pass', say: 'In J/mm: divide by 1000 for kJ/mm.', calc: [1], sym: { Q: 'heat input|J/mm' } },
      { is: '\\text{CET}', name: 'Carbon equivalent CET', calc: [1], fixed: true, sym: { '\\text{CET}': 'carbon equivalent|%' } },
      { is: 'T_p', name: 'Preheat temperature of a steel (EN 1011-2, method B)', say: 'For CET 0.2 to 0.5, d 10 to 90 mm, HD 1 to 20 and Q 0.5 to 4 kJ/mm.', calc: [1], fixed: true },
      { is: 't_{8/5}^{\\,3D}', name: 'Cooling time of a weld in thick plate', calc: [1], fixed: true },
      { is: 't_{8/5}^{\\,2D}', name: 'Cooling time of a weld in thin plate', calc: [1], fixed: true, sym: { d: 'thickness of the plate|mm|6' } },
      { is: 'N = ', name: 'Fatigue life of a welded joint', say: 'Above the knee of the curve, at 10 million cycles.', calc: [1] },
      { is: 's = ', name: 'Shrinkage across a butt weld', say: 'Steel (Blodgett).', calc: [1] },
    ],
  },
  {
    page: 'make/ndt', tool: 'ndtcalc',
    sym: { '\\text{POD}(a)': 'probability to find a flaw of the size a|||POD', a: 'size of the flaw|mm|1.5', '\\mu': 'middle of the curve: ln of the size found in half of the cases||0', '\\sigma': 'spread of the curve||0.4', 'a_{90}': 'size found with a probability of 90%|mm' },
    list: [{ is: '\\text{POD}(a)', name: 'Probability of detection', say: 'The log-normal curve of MIL-HDBK-1823A.', calc: [1, 2], fixed: true }],
  },
  {
    page: 'make/leak-testing', tool: 'leakcalc',
    sym: { Q: 'leak rate|Pa·m³/s', V: 'volume under test|m³|0.002', t: 'time of the hold|s|600', '\\Delta p': 'measured pressure drop|Pa|50', 'p_\\text{abs}': 'absolute pressure|Pa|800000', '\\Delta T': 'fall of the gas temperature|K|0.01', T: 'absolute temperature|K|293.15', '\\Delta p_\\text{uptake}': 'pressure that the rubber takes out|Pa', S: 'solubility of the gas in the rubber|mol/(m³·Pa)', R: 'gas constant|J/(mol·K)|8.314462618', '\\Delta p_{\\text{N}_2}': 'rise of the nitrogen pressure at the fill|Pa', A: 'area of rubber in contact with the gas|m²', D: 'diffusion coefficient in the rubber|m²/s', d: 'diameter of the leak path|m|1e-5', '\\mu': 'viscosity of the gas|Pa·s|1.96e-5', L: 'length of the leak path|m|0.01', 'p_1': 'pressure on the high side|Pa|200000', 'p_2': 'pressure on the low side|Pa|100000', '\\bar v': 'mean speed of the molecules|m/s|1245|v_mean', M: 'molar mass|kg/mol|0.0040026' },
    list: [
      { is: 'Q = ', name: 'Leak rate from a pressure decay, corrected for temperature', calc: [1] },
      { is: '\\Delta p_\\text{uptake}', name: 'Pressure drop from gas that the rubber absorbs', say: 'A short time after the fill.', tool: null, sym: { t: 'time after the fill|s' } },
      { is: '\\text{viscous:}', name: 'Leak through a capillary: viscous and molecular flow', calc: [1, 2, 3], as: { 1: 'Q_viscous', 2: 'Q_molecular' } },
    ],
  },
  {
    page: 'make/certs', tool: 'certcalc',
    sym: { 'P_\\text{accept}': 'probability to accept the lot', n: 'size of the sample', c: 'largest number of defectives that is accepted', p: 'defect rate of the lot', C: 'confidence', 'n_{c=0}': 'sample for a plan that accepts no defective' },
    list: [{ is: 'P_\\text{accept}', name: 'Acceptance of a sample, and the sample with no defective', say: 'A large lot. The brackets round up to a whole number.', skip: 'k' }],
  },
];
