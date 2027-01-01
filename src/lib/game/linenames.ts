// The names of the lines of a contract, each decided once. `name` is the plain one: it stands on the board, in the letter, on the card, in the check, the forecast, the advice and the report. `term` is what an engineer
// calls the same number: it stands small as the second name, and in the results, the data sheet and the files it stands first. `short` is for a mark beside a row. No page and no other part of the game in here.
//
//   LINE_NAMES        all of them, by the key of the line (linesOf in contract.ts)
//   saysOfLine(key)   what the line means, in plain words. The box of the word adds the engineer's name
//   termOf(name)      the engineer's name for a plain one, or ''
//   sayLimit(limit)   "≥ 75 kN·s" as a contract writes it: "min 75 kN·s"

/** What the case temperature leaves out. An independent 2-D check found it (1 January 2027); counting it moves the rivals and the drawn orders, so it waits for the next version of the contracts. */
export const STORED = 'The heat that the nozzle and the end closure store and send into the end of the case after the burn is not counted. In a real small motor the end of the case gets hotter than this.';
export interface LineName { name: string; term: string; short: string; says: string }
const EVERY = 'Every motor has to pass this check.';
export const LINE_NAMES = {
  impulse: { name: 'Total push', term: 'Total impulse', short: 'Push', says: 'All the push of the motor added up: how hard it pushes, times how long. 1 kN is about the weight of 100 kg. The coldest and the hottest day are both checked, and the lower number counts.' },
  area: { name: 'Even push', term: 'Burning area, max ÷ min', short: 'Even push', says: 'The charge burns on the wall of a hole inside, and that surface changes as it burns. This is the largest one ÷ the smallest one. More fire at once gives more push, so 1 is a perfectly even push.' },
  burst: { name: 'Strength against bursting', term: 'Burst ÷ maximum expected', short: 'Strength', says: 'How many times its highest pressure the motor can hold before it breaks. No two motors are the same, so the highest pressure to expect in any motor of the batch counts.' },
  heat: { name: 'Case temperature', term: 'Case behind insulation', short: 'Case heat', says: 'The hottest that the case gets, in the burn or after it. A layer of rubber keeps the flame away from it. The customer sets a limit, and the material of the case may set a lower one. ' + STORED },
  nozzle: { name: 'Fit of the nozzle', term: 'Exit ÷ outside pressure', short: 'Nozzle fit', says: `How well the wide end of the nozzle fits the jet: the pressure of the jet ÷ that of the air. 1 is a perfect fit. In a cone that is too wide the jet comes off the wall. ${EVERY}` },
  port: { name: 'Room for the gas', term: 'Port ÷ throat area', short: 'Gas room', says: `How much room the gas has in the hole through the charge, against the narrowest place of the nozzle. In a tight hole the gas rushes, and the charge near the nozzle burns too fast. ${EVERY}` },
  length: { name: 'Length of the motor', term: 'Overall length', short: 'Length', says: 'From the front plug to the end of the nozzle. The place where the motor goes is only so long. A fuller charge with a smaller hole, flatter ends or a shorter cone all save length.' },
  ash: { name: 'Smoke in the exhaust', term: 'Particles in the exhaust', short: 'Smoke', says: 'Solid particles make the smoke that nobody can see through, and their glow heats the insulation. The propellant decides this line alone.' },
  burnMin: { name: 'Long push', term: 'Action time, at least', short: 'Time', says: 'How long the motor pushes. This customer wants a long push. More propellant to burn through, a slower propellant or a lower pressure makes it longer.' },
  burnMax: { name: 'Short push', term: 'Action time, at most', short: 'Time', says: 'How long the motor pushes. This customer wants a short, hard push. Less propellant to burn through, a faster propellant or a higher pressure makes it shorter.' },
  wear: { name: 'Wear of the nozzle', term: 'Growth of the throat', short: 'Wear', says: 'Hot gas wears the narrowest place of the nozzle wider once its surface is hot, and the push drifts away from the plan. A ring there that wears less, a lower pressure or a shorter burn all help.' },
  skin: { name: 'Surface temperature', term: 'Outside of the case', short: 'Surface', says: 'How hot the outside of the motor gets. Something that cannot take the heat sits against it. It is often hottest a minute or more after the burn, when heat has soaked through.' },
  boost: { name: 'Strong start', term: 'Boost ÷ sustain thrust', short: 'Strong start', says: 'How much harder the motor pushes at the start than after it. The start is the first quarter of the total push, and what follows counts from 40 to 90% of it. Two shapes of hole in one charge can do it.' },
  sustain: { name: 'Steady push after the start', term: 'Evenness of the sustain', short: 'Steadiness', says: 'How steady the weaker, longer push is that follows the strong start: its strongest moment ÷ its weakest one, from 40 to 90% of the total push. 1 is perfectly steady. A push that only fades is not steady.' },
  tail: { name: 'Length of the slim tail', term: 'Slim tail behind the case', short: 'Tail', says: 'Something has to fit round the back of the motor. A thin tube sets the nozzle that far behind the case. It costs length, weight and some pressure.' },
  thrust: { name: 'Strongest push', term: 'Peak thrust', short: 'Peak push', says: 'The strongest push at any moment of the hottest firing. What holds the motor can take no more than this. A longer burn or a more even one lowers it for the same total push.' },
} satisfies Record<string, LineName>;
export type LineKeys = keyof typeof LINE_NAMES;
const ALL = Object.values(LINE_NAMES) as LineName[];
export const nameOfLine = (key: string): string => (LINE_NAMES as Record<string, LineName>)[key]?.name ?? key;
export const saysOfLine = (key: string): string => (LINE_NAMES as Record<string, LineName>)[key]?.says ?? '';
export const termOf = (name: string): string => ALL.find((l) => l.name === name)?.term ?? '';
/** The box of each plain name: what it means, and what an engineer calls it. */
export const LINE_WORDS: Record<string, string> = Object.fromEntries(ALL.map((l) => [l.name, `${l.says} Engineers call it “${l.term}”.`]));
/** The limit of a line as a contract writes it. The results and the data sheet keep the signs. */
export const sayLimit = (limit: string) => limit.replace(/^≥ /, 'min ').replace(/^≤ /, 'max ');
/**
 * One name for one thing. The contract says “Total push”, and the same number stood as “Impulse” over the rows, in the motor summary and in the report, as “Total impulse” in the design helper: a newcomer cannot
 * know that these are one. In Simple the word of the contract and of the call stands in those places; in Expert the engineer's name stays, as it is in the results and the data sheet. By the engineer's name.
 */
export const SAME_NAME: Record<string, string> = { Impulse: LINE_NAMES.impulse.name, 'Total impulse': LINE_NAMES.impulse.name, 'Peak pressure': 'Highest pressure', 'Action time': 'Time of the push', 'Burn time': 'Time of the push', 'Burst factor': LINE_NAMES.burst.name, 'Erosive start': 'Rush at the start' };
/** The line of the chart that shows the same start without it: in Simple by the plain word too. */
export const NO_RUSH = { plain: 'Without the rush at the start', term: 'Without erosive burning' };
/** `simple`: the switch of Design stands on Simple. */
export const sameName = (label: string, simple: boolean): string => (simple ? (SAME_NAME[label] ?? label) : label);
/** The four lines of the score by the names of the contract's card, for a sentence: “Most is left to win in the delivery”. The strip, the bench and the report say the same four words. */
export const SCORE_NAMES = { mass: 'weight', cost: 'cost', days: 'delivery', reliability: 'failures' } as const;
