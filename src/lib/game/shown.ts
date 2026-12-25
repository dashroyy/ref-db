// A change is the difference of the two numbers as they stand on the page, or the player who takes one from the other finds the page wrong: 219 days and 229 days are 10 apart, also when 219.4 and 228.6 were
// worked out. Every place that says how much more or less something costs, takes or weighs takes the difference here.
export const wholes = Math.round, tens = (v: number) => Math.round(v / 10) * 10, tenths = (v: number) => +v.toFixed(1); // days, £ and kg
/** `as`: how the page rounds both numbers. */
export const apart = (to: number, now: number, as: (v: number) => number) => +(as(to) - as(now)).toFixed(6);
