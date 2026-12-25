// What is usual for a motor, by its diameter and its burn time: the table behind the figures of usual.ts. Every value is a game value.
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
  { od: 40, step: 5, share: [52.4, 65.3], isp: [206, 231], load: [73, 82], level: [1.31, 1.48] },
  { od: 40, step: 12, share: [50.9, 69.7], isp: [195, 201], load: [89, 94], level: [1.39, 1.83] },
  { od: 80, step: 5, share: [56.2, 68.5], isp: [210, 219], load: [77, 87], level: [1.24, 1.54] },
  { od: 80, step: 12, share: [59.2, 70.9], isp: [200, 212], load: [89, 93], level: [1.36, 1.77] },
  { od: 160, step: 5, share: [53.8, 68.8], isp: [218, 230], load: [63, 89], level: [1.14, 1.4] },
  { od: 160, step: 12, share: [54.6, 70.9], isp: [209, 223], load: [90, 91], level: [1.11, 1.48] },
  { od: 320, step: 2, share: [57.5, 66.9], isp: [220, 231], load: [58, 77], level: [1.33, 1.45] },
  { od: 320, step: 5, share: [57.9, 71.6], isp: [225, 240], load: [65, 86], level: [1.14, 1.28] },
  { od: 320, step: 12, share: [58.4, 74.0], isp: [210, 229], load: [85, 93], level: [1.13, 1.41] },
  { od: 640, step: 2, share: [60.2, 67.6], isp: [226, 236], load: [58, 77], level: [1.26, 1.36] },
  { od: 640, step: 5, share: [59.1, 71.8], isp: [227, 245], load: [65, 86], level: [1.14, 1.26] },
  { od: 640, step: 12, share: [63.2, 70.5], isp: [210, 231], load: [83, 93], level: [1.16, 1.42] },
  { od: 1000, step: 2, share: [61.0, 68.4], isp: [228, 239], load: [58, 77], level: [1.21, 1.36] },
  { od: 1000, step: 5, share: [59.0, 73.4], isp: [223, 245], load: [60, 87], level: [1.12, 1.31] },
];
