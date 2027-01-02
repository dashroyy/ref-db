// Every calculator, table and viewer of the site: where it is, what a reader gets from it, and the words that an engineer looks
// for. The list feeds the page "Calculators", the bar at the top of a page, the search and the home page.
// tests/tools.test.ts compares it with the pages and the components, so a new tool cannot be forgotten here.

export interface Tool {
  /** The page: folder/name. */
  page: string;
  /** The tool's own class, which is also its key in a link: ?calc=pvcalc */
  id: string;
  /** The title in its frame. */
  title: string;
  /** What a reader gets, in one sentence. */
  does: string;
  /** Other words for the same thing. The search also looks here. */
  words?: string;
  /** A tool without inputs and results of its own: a table to search, or something to look at. */
  kind?: 'table' | 'view';
}

export const TOOLS: Tool[] = [
  // the basics
  { page: 'fundamentals/how-a-solid-motor-works', id: 'peq', title: 'Chamber pressure balance', does: 'The pressure at which the gas that the propellant makes and the gas that leaves the throat are equal.', words: 'equilibrium burn rate exponent throat area kn', kind: 'view' },
  { page: 'fundamentals/requirements', id: 'reqcalc', title: 'Requirements and interfaces', does: 'Check the wording of a requirement, move an interface load to its bolt pattern, and keep a budget with a reserve.', words: 'shall icd verification interface load growth allowance mass power budget' },
  { page: 'fundamentals/duty-cycle', id: 'dutycalc', title: 'Duty cycle', does: 'Turn a life history into equivalent pressure cycles, count a load history, and find the shock of a drop.', words: 'rainflow counting equivalent cycles miner life drop height' },
  { page: 'fundamentals/criticality', id: 'riskcalc', title: 'Criticality', does: 'Class a part by what its failure does, score an FMEA, and see what a second seal is worth.', words: 'fmea dfmea fmeca rpn severity occurrence detection redundancy risk' },
  { page: 'fundamentals/metallurgy', id: 'cvcalc', title: 'Crystals and bonds in 3D', does: 'Turn the BCC, FCC and HCP cells, see their slip planes, and see why metals bend.', words: 'crystal lattice slip plane bcc fcc hcp', kind: 'view' },
  { page: 'fundamentals/metallurgy', id: 'mfcalc', title: 'Metal families', does: 'Every metal of the library by class: its crystal structure, what makes it strong, and what to watch for.', words: 'steel stainless titanium aluminium nickel strengthening', kind: 'view' },
  { page: 'fundamentals/metallurgy', id: 'metalcalc', title: 'Steel heat treatment', does: 'The phases of a steel on the iron-carbon diagram, its hardness after tempering, and the depth of diffusion.', words: 'ac1 ac3 ms martensite hollomon jaffe temper hardness carburise case depth' },
  { page: 'fundamentals/fatigue', id: 'ftcalc', title: 'Fatigue: stress-life and Miner’s rule', does: 'The life and the margin of a part under cyclic stress, with its surface, its notch, the mean stress and a load spectrum.', words: 's-n sn curve goodman endurance limit marin kt kf damage cycles' },
  { page: 'fundamentals/viscoelasticity', id: 'vecalc', title: 'Viscoelastic workbench', does: 'The workbench of the Viscoelasticity page.', words: 'relaxation modulus prony shift factor wlf' },
  { page: 'fundamentals/molecular-sandbox', id: 'sbcalc', title: 'Molecular sandbox', does: 'Pull, heat and cool a live model of polymer chains.', words: 'polymer rubber chain glass transition', kind: 'view' },
  { page: 'fundamentals/worked-example', id: 'wxcalc', title: 'One motor, end to end', does: 'Follow one motor of 300 mm through every step. Change one input, and every answer that depends on it moves.', words: 'worked example chain', kind: 'view' },
  { page: 'fundamentals/reading', id: 'rdcalc', title: 'Reading list', does: 'Find a book, a report or a course by its subject, and see which pages of the site use it.', words: 'books references sources textbooks', kind: 'table' },
  { page: 'fundamentals/hand-calcs', id: 'hccalc', title: 'Hand calcs', does: 'Stress, deflection and margins of a beam, a flat plate, a thin shell, a lug with its pin, and a column.', words: 'bending moment section modulus second moment of area euler lug bearing shear deflection plate' },

  // materials
  { page: 'materials/selection', id: 'mcalc', title: 'Material selection chart', does: 'Rank the materials by the combination of properties that the part needs, on a chart of any two of them.', words: 'ashby specific strength stiffness index compare' },
  { page: 'materials/trade-study', id: 'tradecalc', title: 'Trade study', does: 'Score options against weighted criteria, and see which weight or score would change the winner.', words: 'decision matrix weighting pugh monte carlo' },
  { page: 'materials/datasheet', id: 'dscalc', title: 'Material datasheet', does: 'All properties of a material on one sheet, with a second material beside it.', words: 'yield ultimate modulus density conductivity expansion toughness properties' },
  { page: 'materials/allowables', id: 'alcalc', title: 'Design allowables from test data', does: 'A-basis and B-basis values from coupon results, with the knockdowns and the margin.', words: 'a-basis b-basis tolerance factor statistics coupons' },
  { page: 'materials/cryogenic', id: 'crcalc', title: 'Cryogenic design', does: 'Contraction, fits and bolted joints on cooldown, the boil-off through a support, and materials for the cold.', words: 'lox lh2 liquid oxygen nitrogen hydrogen cooldown shrinkage' },
  { page: 'materials/designations', id: 'xref', title: 'Designation cross-reference', does: 'Find the EN, Werkstoff, UNS, AMS and old BS names of the same alloy.', words: 'equivalent grade steel number', kind: 'table' },
  { page: 'materials/density', id: 'dncalc2', title: 'Density, units and mass', does: 'Look up a density, convert it to the units of a finite-element model, and find the mass of a simple shape.', words: 'tonne mm3 weight filled polymer' },
  { page: 'materials/plastics', id: 'plcalc', title: 'Plastics: selection and fit', does: 'Screen the polymers against temperature, load and media, and fit a plastic part to a metal one.', words: 'polymer peek ptfe nylon acetal water absorption' },
  { page: 'materials/silicone-and-pu', id: 'spcalc', title: 'Silicone and polyurethane', does: 'Compare the classes, check a platinum cure for poisoning, and find the stress that a potting compound causes.', words: 'potting encapsulation rtv urethane cure inhibition' },
  { page: 'materials/coatings', id: 'coatcalc', title: 'Coating', does: 'The size before coating, the change of preload with a new finish, and the life of a zinc coating.', words: 'plating zinc anodise thickness thread allowance corrosion' },
  { page: 'materials/galvanic', id: 'gvcalc', title: 'Galvanic corrosion', does: 'Check a pair of metals or a whole joint on the anodic index, and estimate the attack from the area ratio.', words: 'dissimilar metals anodic index couple' },
  { page: 'materials/residual-stress', id: 'rscalc', title: 'Residual stress', does: 'What a residual stress does to fatigue and to a crack, and the stresses that autofrettage leaves.', words: 'autofrettage shot peening stress corrosion mean stress' },
  { page: 'materials/specification', id: 'specb', title: 'Material specification builder', does: 'Build the material block of a drawing: standard, form, condition, finish and tests.', words: 'callout ams astm bs en heat treatment condition' },

  // the motor
  { page: 'motor/hardware', id: 'mbcalc', title: 'Motor mass budget', does: 'Propellant mass fraction and ideal velocity change, and what each kilogram of inert mass costs.', words: 'delta v rocket equation specific impulse mass ratio' },
  { page: 'motor/propellant', id: 'meopcalc', title: 'MEOP build-up', does: 'The maximum expected pressure, from the nominal pressure and its variations.', words: 'maximum expected operating pressure' },
  { page: 'motor/propellant', id: 'mccalc', title: 'Master-curve explorer', does: 'The master curve of the Propellant properties page.', kind: 'view' },
  { page: 'motor/propellant-tests', id: 'ptcalc', title: 'From tensile tests to a strain allowable', does: 'The calculator of the Propellant tests page.' },
  { page: 'motor/propellant-grain', id: 'bbsim', title: 'Grain burn-back & thrust profile', does: 'Burn a grain layer by layer, and read its pressure and thrust against time.', words: 'thrust curve star slotted tubular port progressive neutral regressive web' },
  { page: 'motor/propellant-grain', id: 'gscalc', title: 'Case-bonded grain: structural screen', does: 'The strain at the bore and the stress at the bond after cooldown and at ignition, against the capability.', words: 'cold soak bore strain bond stress' },
  { page: 'motor/charge-design', id: 'chcalc', title: 'Charge design', does: 'The calculator of the Charge design page.' },
  { page: 'motor/bondlines', id: 'bdcalc', title: 'Bondlines: the grain end, acceleration and slump', does: 'The calculator of the Bondlines page.' },
  { page: 'motor/erosive-burning', id: 'ercalc', title: 'Erosive burning and port flow', does: 'Pressure and burn rate along the port at ignition, and how the port opens during the burn.', words: 'mass flux port to throat ratio head end' },
  { page: 'motor/combustion-instability', id: 'iscalc', title: 'Combustion instability: mode map and particle damping', does: 'The acoustic modes of the chamber during the burn, and the damping that particles give.', words: 'acoustic frequency oscillation resonance' },
  { page: 'motor/insulation', id: 'expmap', title: 'Where the case is exposed first', does: 'How long each station along the case sees the flame, from the burn-back of the grain.', words: 'exposure time map' },
  { page: 'motor/insulation', id: 'inscalc', title: 'Insulation thickness at one location', does: 'The thickness that covers erosion, char and the heat after burnout, with its margin.', words: 'epdm ablative char liner soak-back' },
  { page: 'motor/nozzle', id: 'nzcalc', title: 'Nozzle: performance, throat erosion, loads and heat', does: 'Thrust, specific impulse and exit pressure of a nozzle, with its throat erosion, its loads and the heat to its wall.', words: 'thrust coefficient cf expansion ratio mach characteristic velocity c* isp separation' },
  { page: 'motor/thrust-vector-control', id: 'tvcalc', title: 'Movable nozzle: flexible bearing, actuator and authority', does: 'The stiffness of a flexible bearing, the torque of its actuator, and the steering that it gives.', words: 'tvc gimbal flex seal' },
  { page: 'motor/mass-properties', id: 'mpcalc', title: 'Mass properties through the burn', does: 'Centre of gravity and moments of inertia during the burn, and the results of weighing and pendulum tests.', words: 'cg inertia centre of mass pendulum weighing' },
  { page: 'motor/external-heating', id: 'htcalc', title: 'External heating: aeroheating and case insulation', does: 'Recovery temperature and heat flux in flight, and the insulation that keeps the case below its limit.', words: 'aerodynamic heating recovery factor cork' },

  // the structure
  { page: 'motor/case-sizing', id: 'pvcalc', title: 'Motor case sizing: metallic, membrane only', does: 'The wall of a metal case for proof and burst, with its stresses, its margins and its mass.', words: 'pressure vessel hoop stress wall thickness lame barlow meop burst factor proof factor dome' },
  { page: 'motor/composite-cases', id: 'cccalc', title: 'Filament-wound case: netting sizing', does: 'The calculator of the Composite cases page.' },
  { page: 'motor/closures', id: 'clcalc', title: 'Closure joint, flat end and end ring', does: 'A lock ring, radial pins, a thread, a flat end in one piece, or the ring at the end of the case.', words: 'forward closure front end lock ring pins threaded flat head joint ring discontinuity' },
  { page: 'joints/load-paths', id: 'lpcalc', title: 'Motor load path', does: 'The loads from pressure, thrust and acceleration at each joint of the motor.', words: 'skirt end load running load attach ring' },
  { page: 'joints/load-paths', id: 'lscalc', title: 'Two load paths', does: 'How two parallel members share a load, and what a gap or a mismatch does to them.', words: 'redundant stiffness sharing fail-safe' },
  { page: 'joints/envelope-and-access', id: 'accalc', title: 'Fastener access and assembly envelope', does: 'Room for the socket and the wrench, the bolts that fit on a circle, and a gap over the temperature range.', words: 'socket clearance wrench swing bolt circle pitch' },
  { page: 'motor/transient-thermal', id: 'thcalc', title: 'Transient thermal: lumped against conduction', does: 'The temperature through a wall while it heats and after, by the lumped method and by conduction.', words: 'biot fourier number heat soak' },
  { page: 'joints/differential-expansion', id: 'excalc', title: 'Differential expansion', does: 'A fit, a bonded overlap and the slip of a bolt pattern when two materials change temperature.', words: 'cte thermal growth mismatch' },

  // joints and seals
  { page: 'joints/threads', id: 'tlcalc', title: 'Thread limits of size', does: 'Major, pitch and minor diameters of a metric or a unified thread in its tolerance classes.', words: '6g 6h unc unf pitch diameter allowance stress area' },
  { page: 'joints/threads', id: 'ptcalc', title: 'Pipe threads: G, R and NPT', does: 'The limits of size of a pipe thread, and the position of its gauge plane.', words: 'bsp bspp bspt taper parallel' },
  { page: 'joints/threads', id: 'thcalc', title: 'Thread engagement: one bolt', does: 'Which fails first, the bolt or a thread, and the engagement that makes it the bolt.', words: 'thread stripping shear area tapped hole insert length of engagement' },
  { page: 'joints/thread-data', id: 'reft', title: 'Threads, holes, ports, bolts and nuts', does: 'Tables of tap drills, clearance holes, heads, nuts, proof loads, inserts, ports and pipe threads.', words: 'tapping drill size clearance hole proof load nut head insert port', kind: 'table' },
  { page: 'joints/bolted-joints', id: 'btcalc', title: 'Bolted joint: one bolt', does: 'The preload from a torque with its scatter, and the separation, yield and ultimate margins of the joint.', words: 'torque preload nut factor clamp load joint diagram stiffness' },
  { page: 'joints/locking-and-retention', id: 'lkcalc', title: 'Locking and slip: one bolt', does: 'Whether the joint slips and turns the nut back, and what the locking feature adds.', words: 'self-loosening prevailing torque vibration' },
  { page: 'seals/sealing-strategy', id: 'slcalc', title: 'Seal at pressure and leak check', does: 'How much a gland opens when the case grows under pressure, and how sensitive a leak check between two seals is.', words: 'gap dilation bore seal pressure decay' },
  { page: 'seals/o-ring-design', id: 'oscalc', title: 'O-ring sizes and limits', does: 'Find a ring by its dash number, its section or the diameter of the groove, with its limits of size.', words: 'dash number as568 bs 4518 iso 3601 section inside diameter' },
  { page: 'seals/o-ring-design', id: 'orcalc', title: 'O-ring gland: design and worst-case check', does: 'Squeeze, stretch, fill and extrusion gap of a gland, at the worst tolerances and temperatures.', words: 'groove depth width compression gland fill backup ring' },
  { page: 'seals/o-ring-data', id: 'reft', title: 'O-ring sizes, grooves, compounds and storage', does: 'Tables of ring sizes, grooves, backup rings, compounds, media and storage life.', words: 'dash number groove compound compatibility shelf life', kind: 'table' },

  // verification
  { page: 'verify/margin-policy', id: 'mgcalc', title: 'Margin report builder', does: 'The margin of safety of each failure mode in each load case, in one table, with combined loads.', words: 'factor of safety reserve factor interaction' },
  { page: 'verify/shell-buckling', id: 'bkcalc', title: 'Cylinder buckling: unpressurised', does: 'The buckling margin of a thin cylinder in compression, in bending and under external pressure.', words: 'knockdown factor critical stress collapse' },
  { page: 'verify/leak-before-break', id: 'lbbcalc', title: 'Leak before break: axial surface flaw', does: 'Whether a crack goes through the wall and leaks before it runs.', words: 'fracture toughness critical crack size kic' },
  { page: 'verify/random-vibration', id: 'vbcalc', title: 'Random vibration: one mode', does: 'The response, the load and the fatigue of a part on its mount, from a test spectrum.', words: 'psd asd grms miles equation natural frequency' },
  { page: 'verify/handling-and-transport', id: 'hdcalc', title: 'Handling and transport: cradles, lifts and shock', does: 'The stresses at the cradles, a lift on two slings, and the shock of a drop.', words: 'saddle sling zick support' },
  { page: 'verify/proof-testing', id: 'pscalc', title: 'Proof-test flaw screen', does: 'The largest flaw that can pass a proof test, and the cycles that it has left.', words: 'crack growth screening life' },
  { page: 'verify/proof-testing', id: 'prcalc', title: 'Test rig: energy, expansion, hold drift', does: 'The energy in the test fluid, the growth of the vessel, and the drift of a pressure hold.', words: 'hydrotest hydrostatic pneumatic stored energy volume' },
  { page: 'verify/static-firing', id: 'frcalc', title: 'Static firing: data reduction, stand and uncertainty', does: 'Reduce a pressure and thrust record, check the stand, and put an uncertainty on the result.', words: 'total impulse thrust stand load cell' },
  { page: 'verify/static-firing', id: 'prcalc', title: 'A firing against its prediction', does: 'Whether a difference from the prediction is normal, what it points to, and how well the next motor is known.', words: 'scatter band test' },
  { page: 'verify/reliability', id: 'relcalc', title: 'Reliability and qualification', does: 'What a number of good firings demonstrates, what a margin with scatter predicts, and what a lot plan can catch.', words: 'confidence binomial stress-strength sampling acceptance' },
  { page: 'verify/fea-cards', id: 'cdcalc', title: 'Material card checks', does: 'A solver card for a library material, with checks of its units, its stability and its plastic curve.', words: 'finite element card units true stress orthotropic' },
  { page: 'verify/fea-and-test', id: 'fecalc', title: 'Model checks', does: 'Mesh convergence, equilibrium, the stress at details, and strain-gauge rosettes.', words: 'finite element richardson hot spot singularity rosette' },
  { page: 'verify/test-correlation', id: 'cocalc', title: 'Test correlation', does: 'Compare strain gauges and vibration modes with the model, and find what could close the gap.', words: 'modal assurance criterion mac strain gauge' },
  { page: 'verify/storage-ageing', id: 'agcalc', title: 'Service life from accelerated ageing', does: 'The life at the storage temperature from oven tests, by an Arrhenius fit.', words: 'arrhenius shelf life activation energy' },
  { page: 'verify/thermal-cycles', id: 'tccalc', title: 'Thermal cycles and cumulative damage', does: 'The strain that a storage climate causes at the bore, and the damage over the years.', words: 'daily cycle miner storage climate' },

  // the drawing
  { page: 'drawing/gdt', id: 'fbcalc', title: 'Feature control frame builder', does: 'Build a feature control frame, check it against the rules, and copy it.', words: 'geometric tolerance symbol datum mmc' },
  { page: 'drawing/gdt', id: 'gdcalc', title: 'GD&T', does: 'Bonus tolerance, virtual condition, and the fastener formulas for a hole pattern.', words: 'geometric tolerancing true position mmc floating fixed fastener' },
  { page: 'drawing/datums-and-position', id: 'dmcalc', title: 'Datums & position', does: 'A measured hole pattern in its datum frame, and the sizes of a functional gauge.', words: 'datum shift composite position' },
  { page: 'drawing/fits-and-limits', id: 'ftcalc', title: 'Fits & limits', does: 'The limits and the clearance of an ISO fit over the temperature range, and the pressure and force of a press fit.', words: 'iso 286 h7 g6 interference press fit shrink fit tolerance grade' },
  { page: 'drawing/fits-and-limits', id: 'gtcalc', title: 'General tolerances', does: 'Every general tolerance for one size, and the note for the title block.', words: 'iso 2768 untoleranced' },
  { page: 'drawing/tolerance-stack', id: 'stcalc', title: 'Tolerance stack', does: 'Worst case, root sum square and simulated results of a stack, and the tolerances that meet a target.', words: 'tolerance analysis rss monte carlo statistical' },
  { page: 'drawing/surface-finish', id: 'sfcalc', title: 'Surface finish', does: 'Measure a profile as an instrument does, choose the finish and the process for a function, and copy the callout.', words: 'ra rz roughness' },
  { page: 'drawing/gauging', id: 'gacalc', title: 'Gauging', does: 'An uncertainty budget with its decision rule, a gauge study, and the sizes of limit gauges.', words: 'msa gauge r&r tur go no-go measurement uncertainty' },

  // making and inspecting
  { page: 'make/process-and-am', id: 'prcalc2', title: 'Process selection', does: 'The processes that can make a part, its cost by route and quantity, and checks for laser powder bed fusion.', words: 'additive manufacturing 3d printing machining forging casting' },
  { page: 'make/cost', id: 'costcalc', title: 'Cost estimate', does: 'The cost of a machined part against the batch size, the price of a tolerance, and a learning curve.', words: 'price batch setup' },
  { page: 'make/welding', id: 'weldcalc', title: 'Welded joint', does: 'Preheat against cracking, cooling time and shrinkage, and the fatigue of the weld.', words: 'carbon equivalent t8/5 fat class distortion' },
  { page: 'make/ndt', id: 'ndtcalc', title: 'NDT capability', does: 'Each method against the critical flaw, and the probability of finding a flaw of a given size.', words: 'pod ultrasonic radiography penetrant eddy current inspection' },
  { page: 'make/grain-flaws', id: 'flcalc', title: 'Flaws in the grain', does: 'What a void, a crack or an unbond does to the pressure and the insulation, and where a flaw is acceptable.', words: 'void crack unbond porosity' },
  { page: 'make/leak-testing', id: 'leakcalc', title: 'Leak test', does: 'Pressure decay with its temperature correction, helium in a hood, and a leak rate converted to another gas.', words: 'helium leak rate mbar sccm' },
  { page: 'make/certs', id: 'certcalc', title: 'Certificate check', does: 'Check a material certificate against the drawing, hardness against strength, and a sampling plan.', words: 'en 10204 3.1 hardness conversion traceability aql' },

  // the release
  { page: 'drawing/standards', id: 'stcalc2', title: 'Standards register', does: 'Find a standard and the reason to use it, and check the references that are written on a drawing.', words: 'iso astm asme bs en norm', kind: 'table' },
  { page: 'drawing/design-guides', id: 'gdcalc', title: 'Design guide tools', does: 'The flat pattern of a bent part, a compression spring, and the shear along a bonded lap.', words: 'sheet metal bend allowance k-factor spring rate adhesive' },
  { page: 'drawing/drawing-frame', id: 'dncalc', title: 'Drawing frame and general notes', does: 'Fill in the title block, write the general notes, and find the notes that nobody can verify.', words: 'title block drawing notes' },
  { page: 'drawing/revision-and-sign-off', id: 'relcalc', title: 'Revision control and sign-off', does: 'A revision or a new part number, the next revision letter, and who signs.', words: 'form fit function interchangeability change' },
  { page: 'drawing/archive-and-export', id: 'arccalc', title: 'Archive and export', does: 'The contents of a release package, the checksums of its files, and a check before technical data goes out.', words: 'step checksum sha-256 export control' },
];

/** The tools of a page, in the order of the page. */
export const toolsOf = (page: string) => TOOLS.filter((t) => t.page === page);
/** The link that opens a tool: the page, the tool in view, and ADVANCED on if the tool needs it. */
export const linkOf = (t: Tool, base = '/') => `${base.replace(/\/?$/, '/')}${t.page}/?calc=${t.id}`;

/** What to type into the search, and what it gives. The search box and the home page show these. */
export const EXAMPLES: [string, string][] = [
  ['M10 tap drill', 'a row of a thread table'],
  ['6082-T6', 'the properties of a material'],
  ['25 H7/g6', 'the limits of a fit'],
  ['60 ksi', 'a value in another unit'],
  ['K_IC', 'a symbol, and where it is explained'],
  ['hoop stress', 'a term, and its calculator'],
];
