// How near a line of a contract is to its limit, for a short bar in its row. A bare ratio such as “Room for the gas 3.15, min 2.0” gives a newcomer no sense of near or far: the bar has the limit as a mark,
// the allowed side tinted, and the motor as a dot. No page in here.
//
//   nearOf(is, need, better)   where the dot stands, 0 to 100, with the limit at LIMIT_AT; null where there is nothing to draw
/** GAME: the limit stands here on every bar, in per cent of its width, so that the eye learns one picture: left of the mark is less, right of it is more. */
export const LIMIT_AT = 60;
export interface Near { at: number; ok: boolean; from: number; to: number }
/** `better`: 'more' for a least value (the allowed side is right of the mark), 'less' for a greatest one. `from`, `to`: the allowed side. The dot never leaves the bar. */
export function nearOf(is: number, need: number, better: 'more' | 'less'): Near | null {
  if (!Number.isFinite(is) || !Number.isFinite(need) || need <= 0 || is < 0) return null; const at = Math.max(2, Math.min(98, (LIMIT_AT * is) / need)), ok = better === 'more' ? is >= need : is <= need;
  return { at, ok, from: better === 'more' ? LIMIT_AT : 0, to: better === 'more' ? 100 : LIMIT_AT };
}
