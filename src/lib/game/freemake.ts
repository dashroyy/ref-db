// How a charge in separate pieces is made and paid for: a rod with its tube, or loose sticks, and the grid that holds them. Their tools, their work, their days, and what the shop says about them.
// Every number here is a GAME value, set against those of a charge in one piece (cost.ts and plan.ts). So are the two rules: a shop needs one tool for all the sticks, and it makes them beside the cases and not in them.
// No DOM.
import type { MotorDesign } from './motor.ts';
import type { Step } from './plan.ts';
import type { ChargeLook } from './make.ts';

/** For a motor of 200 mm. `tool`: £ once, and `days` until the tools are there. `work`: on one charge ÷ that on a charge with a shaped port, for the charge and for each stick of it. `each`: the days that one charge takes on top of the half day of a charge in one piece, in the same way. */
export const FREE = {
  rod: { tool: 2600, days: 19, work: [1.1, 0], each: [0.15, 0] },
  sticks: { tool: 2300, days: 20, work: [0.6, 0.07], each: [-0.1, 0.03] },
  /** The support grid and the holder in front, cut from steel: £ per kg, kg bought per kg used, £ of work for the two, the days until the first are there and for each motor, and the days that it takes to put the pieces and the grid into one motor. */
  grid: { price: 4, buy: 3, work: 260, days: [9, 0.1], fit: 0.1 },
} as const;
const of = (d: MotorDesign) => (d.port.kind === 'sticks' ? { ...FREE.sticks, n: d.port.sticks } : { ...FREE.rod, n: 1 });
/** The tools for the pieces, as coreOf() gives them for a charge in one piece. */
export const toolsOf = (d: MotorDesign): { cost: number; days: number; apart: boolean } => { const { tool, days } = of(d); return { cost: tool, days, apart: false }; };
/** The work on one charge ÷ that on a charge with a shaped port. */
export const workOf = (d: MotorDesign) => { const { work, n } = of(d); return work[0] + work[1] * n; };
/** Into how many equal pieces the charge comes apart. With a crack in one of them only that one is made again; the tube of a rod is most of its charge. */
export const piecesOf = (d: MotorDesign) => (d.port.kind === 'sticks' ? d.port.sticks : 1);
/** The support grid and the holder in front of one motor, £. `mass`: kg. `k`: the size of the motor against 200 mm. */
export const gridCost = (mass: number, k: number) => mass * FREE.grid.price * FREE.grid.buy + FREE.grid.work * k;

/** The steps of a batch, for a charge in pieces. `load`: motors × their size. Nothing of a bundle is stuck to the case, so its sticks are made while the cases are, and both meet when the motor is put together. */
export function freeSteps(d: MotorDesign, load: number, steps: Step[]): Step[] {
  const sticks = d.port.kind === 'sticks', { each, n } = of(d), grid: Step = { key: 'grid', name: 'Support grids', days: FREE.grid.days[0] + FREE.grid.days[1] * load, after: ['draw'] };
  return steps.flatMap((s) => (s.key === 'core' ? [{ ...s, name: sticks ? 'Tool for the sticks' : 'Tools for tube and rod' }] : s.key === 'cast' ? [{ ...s, name: sticks ? 'Make the sticks' : 'Make the charges', days: s.days + (each[0] + each[1] * n) * load, ...(sticks ? { after: ['core'] } : {}) }]
    : s.key === 'fit' ? [grid, { ...s, days: s.days + FREE.grid.fit * load, after: [...s.after, 'grid', ...(sticks ? ['line'] : [])] }] : [s]));
}

// ---- in words ----

/** A line in the notes of the shop: what was found in a charge, and what became of it. Null for a charge in one piece. */
export const crackNote = (d: MotorDesign, crack: boolean) => (d.port.kind === 'sticks' ? 'A crack in a stick: another stick made.' : d.port.kind === 'rod' ? (crack ? 'A crack in the charge: made again.' : 'The tube had come away from the case at one place: made again.') : null);
/** What a crack in a stick was, and what it did, for the story of a motor. `depth`: mm. `share`: of the length of the stick. */
export const stickCrack = (c: { count: number; share: number; depth: number }): [is: string, did: string] => [`${c.count > 1 ? `${c.count} cracks` : 'A crack'} in one of the sticks, ${c.depth.toFixed(1)} mm deep, along ${Math.round(100 * c.share)}% of its length.`,
  'The pressure is the same all round a loose stick, so nothing pulls the crack open. Its two faces burn too, and add surface until the stick is nearly gone.'];
/** What an inspection of the charge does here, where that is not what it does with a charge that is stuck to the case. */
export const lookSay = (d: MotorDesign, v: ChargeLook): string | null => (d.port.kind !== 'sticks' ? null : { none: 'Cracks stay unknown.', bore: 'Every stick is looked at, outside and in its bore, before it goes in. It finds cracks that are open to a surface.', xray: 'Finds deep cracks in the sticks. Misses fine ones.', both: 'Together they find most cracks.' }[v]);
/** The line about the charges in the report on a batch: `n` motors, `again` pieces rejected. `how`: 'X-rayed', and so on. */
export function chargeReport(d: MotorDesign, n: number, again: number, how: string): string {
  const s = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`; if (d.port.kind !== 'sticks') return `${s(n + again, 'charge')} ${how}: ${again ? `${s(again, 'charge')} rejected and made again` : 'nothing found'}.`;
  return `${s(n * d.port.sticks + again, 'stick')} ${how}: ${again ? `${s(again, 'stick')} rejected and made again` : 'nothing found'}.`;
}
