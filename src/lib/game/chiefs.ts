// The motors of the chief engineer, for the player to open beside their own: those of the campaign and of the special contracts, and each only when a customer has taken a batch of the player's for it. Before
// that the motor would give the answer away.
import type { Order } from './contract.ts';
import { MISSIONS, SPECIALS } from './missions.ts';
import type { MotorDesign } from './motor.ts';
import { changesOf, type Change } from './options.ts';

/** `about`: which contract of the campaign it is, or which special one. `order`: the batch, the limits and the days are those of the same order. */
export interface Chief { code: string; about: string; order: Order; d: MotorDesign }
type Won = readonly { code: string }[];
/** Those that may be shown now. `done`: the orders that customers have taken, out of the career. */
export const chiefsOf = (done: Won): Chief[] => [...MISSIONS.map((m) => ({ code: m.code, about: `contract ${m.n}, ${m.name}`, order: m.order, d: m.chief })), ...SPECIALS.map((s) => ({ code: s.code, about: `special contract ${s.code}`, order: s.order, d: s.chief }))].filter((c) => done.some((q) => q.code === c.code));
export const chiefFor = (code: string, done: Won): Chief | null => chiefsOf(done).find((q) => q.code === code) ?? null;
/** What the chief engineer decided otherwise: what was chosen and how it is made, and then the sizes. */
export const otherwise = (you: MotorDesign, chief: MotorDesign): { choices: Change[]; sizes: Change[] } => { const all = changesOf(you, chief); return { choices: all.filter((q) => !q.size), sizes: all.filter((q) => q.size) }; };
/** The same as a heading: "5 choices and 3 sizes". */
export const sayOtherwise = (q: { choices: Change[]; sizes: Change[] }) => { const some = (n: number, one: string) => (n ? [`${n} ${one}${n === 1 ? '' : 's'}`] : []); return [...some(q.choices.length, 'choice'), ...some(q.sizes.length, 'size')].join(' and ') || 'nothing'; };
/** The motors that stand beside the one on the bench when Compare opens for the first time: the last designs that the player saved; with none saved the chief engineer's motor for the contract on the bench, if the
 * list has it (`chief`); and else the ready-made motor `usual`. The one that says most about the motor in hand comes first. */
export const besideFirst = (saved: string[], chief: string | null, usual: string, most: number): string[] => (saved.length ? saved.slice(-most) : [chief ?? usual]);
