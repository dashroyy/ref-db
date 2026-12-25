// The symbols and the short names that an engineer types into the search: what each one means, its unit, and the part of a page
// that explains it. No values here. tests/lookup.test.ts checks that each page and each heading exists.
export interface Sym {
  /** As it is written: "K_IC". An underscore starts a subscript. */
  s: string;
  /** Other ways to type it. */
  w?: string;
  name: string;
  unit?: string;
  page: string;
  /** The heading on the page, as its text is written there. */
  at?: string;
}

export const SYMBOLS: Sym[] = [
  // pressure vessels and stress
  { s: 'σ_h', w: 'sigma_h sigma h', name: 'hoop stress', unit: 'MPa', page: 'motor/case-sizing', at: 'The intuition: why cylinders split lengthwise' },
  { s: 'σ_a', w: 'sigma_a sigma a', name: 'axial stress of a cylinder', unit: 'MPa', page: 'motor/case-sizing', at: 'The intuition: why cylinders split lengthwise' },
  { s: 'MEOP', name: 'maximum expected operating pressure', unit: 'MPa', page: 'motor/case-sizing', at: 'The three pressures' },
  { s: 'σ_vM', w: 'von mises sigma vm equivalent stress', name: 'von Mises stress', unit: 'MPa', page: 'verify/margin-policy', at: 'Combined loading' },
  { s: 'MS', name: 'margin of safety', page: 'verify/margin-policy', at: 'The margin of safety' },
  { s: 'RF', name: 'reserve factor', page: 'verify/margin-policy', at: 'The margin of safety' },
  { s: 'K_IC', w: 'kic k1c k_1c k ic', name: 'fracture toughness', unit: 'MPa√m', page: 'verify/leak-before-break', at: 'Two questions' },
  { s: 'LBB', name: 'leak before break', page: 'verify/leak-before-break', at: 'Two questions' },
  { s: 'E', w: 'youngs modulus', name: 'Young’s modulus', unit: 'GPa', page: 'materials/datasheet' },
  { s: 'ν', w: 'nu', name: 'Poisson’s ratio', page: 'materials/datasheet' },
  { s: 'F_ty', w: 'rp0.2 rp02 sigma_y sy', name: 'yield strength', unit: 'MPa', page: 'materials/datasheet' },
  { s: 'F_tu', w: 'uts rm sigma_u su', name: 'ultimate tensile strength', unit: 'MPa', page: 'materials/datasheet' },
  { s: 'ρ', w: 'rho', name: 'density', unit: 'g/cm³', page: 'materials/density' },
  { s: 'α', w: 'alpha cte', name: 'coefficient of thermal expansion', unit: 'µm/(m·K)', page: 'joints/differential-expansion', at: 'Free and constrained expansion' },
  { s: 'P_cr', w: 'pcr euler load', name: 'buckling load of a column', unit: 'kN', page: 'fundamentals/hand-calcs', at: 'Columns' },
  { s: 'I', w: 'second moment of area', name: 'second moment of area', unit: 'mm⁴', page: 'fundamentals/hand-calcs', at: 'Beams' },

  // the motor
  { s: 'C_F', w: 'cf', name: 'thrust coefficient', page: 'motor/nozzle', at: 'The exit cone: from pressure to speed' },
  { s: 'c*', w: 'cstar c star', name: 'characteristic velocity', unit: 'm/s', page: 'motor/nozzle', at: 'The throat sets the pressure' },
  { s: 'I_sp', w: 'isp', name: 'specific impulse', unit: 's', page: 'verify/static-firing', at: 'From traces to performance' },
  { s: 'A_t', w: 'at', name: 'throat area', unit: 'mm²', page: 'motor/nozzle', at: 'The throat sets the pressure' },
  { s: 'K_n', w: 'kn', name: 'burning area divided by throat area', page: 'fundamentals/how-a-solid-motor-works', at: 'Why chamber pressure settles at one value' },
  { s: 'n', w: 'burn rate exponent pressure exponent', name: 'burn-rate exponent', page: 'fundamentals/how-a-solid-motor-works', at: 'How the propellant burns' },
  { s: 'L*', w: 'lstar l star', name: 'characteristic length of the chamber', unit: 'm', page: 'motor/combustion-instability', at: 'The bulk mode and L\\*' },
  { s: 'Δv', w: 'delta v dv', name: 'ideal velocity change', unit: 'm/s', page: 'motor/hardware', at: 'The number every part answers to: mass fraction' },

  // heat and time
  { s: 'Bi', w: 'biot', name: 'Biot number', page: 'motor/transient-thermal', at: 'When one temperature is not enough: the Biot number' },
  { s: 'Fo', w: 'fourier', name: 'Fourier number', page: 'motor/transient-thermal', at: 'Conduction through slabs, cylinders and spheres' },
  { s: 'T_r', w: 'recovery temperature adiabatic wall', name: 'recovery temperature', unit: '°C', page: 'motor/external-heating', at: 'The recovery temperature' },
  { s: 'E_a', w: 'ea', name: 'activation energy', unit: 'kJ/mol', page: 'verify/storage-ageing', at: 'Ageing is chemistry, and chemistry is temperature' },
  { s: 'MKT', name: 'mean kinetic temperature', unit: '°C', page: 'verify/storage-ageing', at: 'The average temperature is the wrong average' },

  // bolts and threads
  { s: 'K', w: 'nut factor torque coefficient', name: 'nut factor', page: 'joints/bolted-joints', at: 'Torque and preload' },
  { s: 'F_i', w: 'fi', name: 'preload', unit: 'kN', page: 'joints/bolted-joints', at: 'Torque and preload' },
  { s: 'Φ', w: 'phi', name: 'load factor of a bolted joint', page: 'joints/bolted-joints', at: 'Stiffness and the joint diagram' },
  { s: 'A_s', w: 'as stress area', name: 'tensile stress area of a thread', unit: 'mm²', page: 'joints/threads', at: 'Thread stripping' },

  // fatigue and vibration
  { s: 'S_e', w: 'se fatigue limit', name: 'endurance limit', unit: 'MPa', page: 'fundamentals/fatigue', at: 'From a laboratory coupon to your part' },
  { s: 'K_t', w: 'kt scf', name: 'stress concentration factor', page: 'fundamentals/fatigue', at: 'Notches' },
  { s: 'K_f', w: 'kf', name: 'fatigue notch factor', page: 'fundamentals/fatigue', at: 'Notches' },
  { s: 'σ_m', w: 'sigma_m', name: 'mean stress', unit: 'MPa', page: 'fundamentals/fatigue', at: 'Mean stress' },
  { s: 'PSD', w: 'asd g2/hz', name: 'power spectral density', unit: 'g²/Hz', page: 'verify/random-vibration', at: 'The PSD: power spread over frequency' },
  { s: 'G_rms', w: 'grms', name: 'root mean square acceleration', unit: 'g', page: 'verify/random-vibration', at: 'What Grms means' },
  { s: 'Q', w: 'amplification quality factor transmissibility', name: 'amplification at resonance', page: 'verify/random-vibration', at: 'Miles’ equation: a part picks its own band' },
  { s: 'f_n', w: 'fn', name: 'natural frequency', unit: 'Hz', page: 'verify/random-vibration', at: 'Miles’ equation: a part picks its own band' },

  // the drawing and the inspection
  { s: 'Ra', name: 'arithmetic mean roughness', unit: 'µm', page: 'drawing/surface-finish', at: 'The profile and its parameters' },
  { s: 'Rz', name: 'peak-to-valley height of the profile', unit: 'µm', page: 'drawing/surface-finish', at: 'The profile and its parameters' },
  { s: 'IT', w: 'it6 it7 it8 it9 tolerance grade', name: 'tolerance grade of ISO 286', page: 'drawing/fits-and-limits', at: 'The system' },
  { s: 'MMC', w: 'maximum material requirement', name: 'maximum material condition', page: 'drawing/gdt', at: 'MMC, bonus tolerance and virtual condition' },
  { s: 'RSS', w: 'root sum square', name: 'root sum square stack', page: 'drawing/tolerance-stack', at: 'Worst case and RSS' },
  { s: 'C_pk', w: 'cpk cp', name: 'process capability index', page: 'drawing/tolerance-stack', at: 'Statistical stacks: Cpk and Monte Carlo' },
  { s: 'TUR', name: 'test uncertainty ratio', page: 'drawing/gauging', at: 'Decision rules and guard bands' },
  { s: 'GRR', w: 'gr&r gauge r&r', name: 'gauge repeatability and reproducibility', page: 'drawing/gauging', at: 'Gauge repeatability and reproducibility' },
  { s: 'POD', w: 'a90/95 a90', name: 'probability of detection', page: 'make/ndt', at: 'Probability of detection' },
  { s: 'A-basis', w: 'a basis b-basis b basis s-basis t99 t90', name: 'statistical basis of an allowable', page: 'materials/allowables', at: 'The bases' },
  { s: 't8/5', w: 't85', name: 'cooling time of a weld from 800 to 500 °C', unit: 's', page: 'make/welding', at: 'Cooling time' },
  { s: 'CET', w: 'cev carbon equivalent', name: 'carbon equivalent', unit: '%', page: 'make/welding', at: 'Hydrogen cracking and preheat' },
  { s: 'FAT', w: 'fat class', name: 'fatigue class of a weld', unit: 'MPa', page: 'make/welding', at: 'Fatigue of welded joints' },
  { s: 'M_s', w: 'ms martensite start', name: 'martensite start temperature', unit: '°C', page: 'fundamentals/metallurgy', at: 'Quenching, hardenability and martensite' },
  { s: 'FMEA', w: 'dfmea fmeca rpn', name: 'failure mode and effects analysis', page: 'fundamentals/criticality' },
  { s: 'ICD', name: 'interface control document', page: 'fundamentals/requirements' },
  { s: 'MAC', name: 'modal assurance criterion', page: 'verify/test-correlation' },
];
