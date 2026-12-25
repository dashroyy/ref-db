// What is usual for a motor, by its diameter and its burn time: the table behind the figures of usual.ts. Every value is a game value.
// scripts/usual-bands.ts works its lines out anew.
// It holds what the design helper (helper.ts) draws. For each diameter (mm) and burn time it was asked for motors whose charge is about 3 and about 7 diameters long, at the wish
// "cheap", with a burst factor of 1.5 from −40 to +60 °C, and gave up to five for each: the cheapest, the lightest, the soonest and so on. Of those that meet every line, the
// middle four fifths count. `step` is the burn time in seconds for 200 mm: a burn time grows with the diameter, so the same step is the same shape of motor.
// `share`: propellant ÷ whole motor, %. `isp`: s, at 20 °C and sea level. `load`: propellant ÷ room inside the insulation, over the length of the charge, %. `level`: peak ÷ mean pressure.

/** What each figure is, and what it means to lie outside the usual. */
export const SPANS = {
  share: { label: 'Propellant share', unit: '%', places: 0, better: 'more', below: 'Its propellant share is low: much of the mass is case, insulation and closures that do no work.', above: 'Its propellant share is high: very little of its mass is hardware.' },
  isp: { label: 'Specific impulse', unit: ' s', places: 0, better: 'more', below: 'Its specific impulse is low. The propellant, a low pressure, or an exit cone that does not fit the pressure can cause that.', above: '' },
  load: { label: 'Space filled', unit: '%', places: 0, better: 'more', below: 'The port takes much of the room, so the case holds less propellant than most of its size. Another port shape would fill it better.', above: '' },
  level: { label: 'Peak ÷ mean pressure', unit: '', places: 2, better: 'less', below: '', above: 'Its pressure peaks far above the mean. The case is built for the peak, and the rest of the burn does not use it. Another port shape, or more room for the gas, would even it out.' },
} as const satisfies Record<string, { label: string; unit: string; places: number; better: 'more' | 'less'; below: string; above: string }>;
/** The fewest motors behind a line of the table. */
export const PER_CELL = 4;
export interface Band { od: number; step: number; share: [number, number]; isp: [number, number]; load: [number, number]; level: [number, number] }
export const BANDS: Band[] = [
  { od: 40, step: 2, share: [34.9, 58.2], isp: [216, 221], load: [40, 69], level: [1.01, 1.22] },
  { od: 40, step: 5, share: [51.2, 66.3], isp: [207, 230], load: [73, 82], level: [1.31, 1.6] },
  { od: 40, step: 12, share: [52.9, 71.8], isp: [196, 208], load: [87, 93], level: [1.25, 1.99] },
  { od: 80, step: 2, share: [43.2, 60.6], isp: [223, 238], load: [33, 77], level: [1.05, 2.11] },
  { od: 80, step: 5, share: [54.6, 70.6], isp: [213, 224], load: [76, 85], level: [1.18, 1.49] },
  { od: 80, step: 12, share: [59.7, 70.5], isp: [200, 216], load: [89, 93], level: [1.41, 1.75] },
  { od: 160, step: 2, share: [52.3, 67.9], isp: [214, 244], load: [54, 71], level: [1.06, 1.66] },
  { od: 160, step: 5, share: [56.2, 74.5], isp: [215, 231], load: [62, 89], level: [1.04, 1.72] },
  { od: 160, step: 12, share: [57.3, 69.7], isp: [202, 224], load: [81, 91], level: [1.06, 1.56] },
  { od: 320, step: 2, share: [57.9, 70.3], isp: [220, 244], load: [58, 75], level: [1.24, 1.7] },
  { od: 320, step: 5, share: [60.2, 74.6], isp: [212, 241], load: [69, 82], level: [1.09, 1.93] },
  { od: 320, step: 12, share: [62.1, 75.9], isp: [202, 229], load: [81, 93], level: [1.07, 1.5] },
  { od: 640, step: 2, share: [61.4, 71.3], isp: [226, 246], load: [58, 76], level: [1.05, 1.34] },
  { od: 640, step: 5, share: [61.6, 77.7], isp: [213, 245], load: [61, 82], level: [1.06, 1.82] },
  { od: 640, step: 12, share: [62.2, 76.4], isp: [203, 232], load: [80, 93], level: [1.08, 1.48] },
  { od: 1000, step: 2, share: [62, 73.3], isp: [228, 247], load: [58, 76], level: [1.06, 1.35] },
  { od: 1000, step: 5, share: [64, 78.7], isp: [220, 244], load: [70, 81], level: [1.06, 1.54] },
  { od: 1000, step: 12, share: [64.7, 78.4], isp: [220, 233], load: [79, 92], level: [1.06, 1.34] },
];
