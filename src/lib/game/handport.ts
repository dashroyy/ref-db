// A port drawn by hand: all that the board (src/game/sketcher.ts) knows without a page. The corners of half an arm stand in order, from the axis of the arm to the axis of
// the ridge beside it, and the rest of the port is their mirror image. Every change goes through setCorners and setField of the contract, so the board holds only what a
// link can hold. The numbers beside the drawing are those of the burn-back and the firing: a coarse one while a point is dragged, the full one when it rests.
import { DRAWN_MOST, farOf, frontAt, frontRadii, halfSector, lastWeb, piecesAt, type BurnBack, type Port } from '../grain.ts';
import { burnBackOf, cornerRange, drawnFrom, setCorners, setField, sizeThroat, tidy } from './contract.ts';
import { PRICE, coreOf } from './cost.ts';
import { burnBackFor, fire, grainOd, portToThroat, propOf, segmentsOf, type Firing, type MotorDesign } from './motor.ts';
import { mainWeb } from './record.ts';
import { scaledPort } from './size.ts';

export type Hand = Extract<Port, { kind: 'drawn' }>;
type Pt = [share: number, radius: number];
/** The smallest step between two corners, as a share of the angle of half an arm. A little more than soundPort asks for, so that it never moves a corner of the board. */
export const LEAST = 0.0084;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), r1 = (v: number) => +v.toFixed(1), r4 = (v: number) => +v.toFixed(4);
export const handOf = (d: MotorDesign): Hand => { if (d.port.kind !== 'drawn') throw new Error('not a port drawn by hand'); return d.port; };
/** Can the port of this motor be drawn as it is? A rod, sticks and an end burner cannot, and give a shape of their own to start from. */
export const keepsPort = (d: MotorDesign) => JSON.stringify(drawnFrom(d)) !== JSON.stringify(drawnFrom({ ...d, port: { kind: 'end' } }));
/** The angle of a corner from the axis of its arm, degrees, and back. */
export const degOf = (p: Hand, share: number) => (share * 180) / p.arms;
export const shareOf = (p: Hand, deg: number) => (deg * p.arms) / 180;
/** The radii that a corner may have, mm, in whole tenths. */
export const radiiOf = (d: MotorDesign): [number, number] => { const [lo, hi] = cornerRange(d); return [Math.ceil(10 * lo - 1e-9) / 10, Math.floor(10 * hi + 1e-9) / 10]; };

// ---- the corners ----
/** What stopped a corner: the propellant that stays at the case, the room for a core at the axis, or the corner before or after it. */
export type Stop = 'case' | 'core' | 'before' | 'after';
/** One corner moved, as far as it may go. The first and the last one stay on their axes, and the others in their order: so the axis always sees the whole line. */
export function moveCorner(d: MotorDesign, i: number, share: number, r: number): { d: MotorDesign; stop: Stop | null } {
  const P = handOf(d).pts, n = P.length, [lo, hi] = radiiOf(d), free = i > 0 && i < n - 1; let u = P[i][0], stop: Stop | null = r > hi + 1e-6 ? 'case' : r < lo - 1e-6 ? 'core' : null;
  if (free) { const a = P[i - 1][0] + LEAST, b = P[i + 1][0] - LEAST; if (a <= b) u = r4(clamp(share, a, b)); if (!stop && share < u - 1e-3) stop = 'before'; if (!stop && share > u + 1e-3) stop = 'after'; }
  return { d: setCorners(d, P.map((q, j): Pt => (j === i ? [u, clamp(r, lo, hi)] : q))), stop };
}
/** A new corner on the line, at this share of the angle. Null where there is no room for one, or when there are enough. */
export function addCorner(d: MotorDesign, share: number): { d: MotorDesign; i: number } | null {
  const p = handOf(d), P = p.pts, i = Math.max(1, P.findIndex((q, j) => j > 0 && (q[0] >= share || j === P.length - 1))), a = P[i - 1][0] + LEAST, b = P[i][0] - LEAST; if (P.length >= DRAWN_MOST || b < a) return null;
  const u = r4(clamp(share, a, b)), r = frontRadii({ ...p, round: 0 }, 0, [(u * Math.PI) / p.arms])[0]; return { d: setCorners(d, [...P.slice(0, i), [u, r], ...P.slice(i)]), i };
}
/** Without this corner. The two on the axes stay. */
export const dropCorner = (d: MotorDesign, i: number): MotorDesign | null => { const P = handOf(d).pts; return i > 0 && i < P.length - 1 ? setCorners(d, P.filter((_, j) => j !== i)) : null; };
export const setArms = (d: MotorDesign, n: number) => setField(d, 'arms', n, true);
export const setRound = (d: MotorDesign, r: number) => setField(d, 'round', r, true);
export const setCurve = (d: MotorDesign, curve: boolean) => setCorners(d, handOf(d).pts, curve);

// ---- the grid, and what a corner lines up with ----
/** A step of the grid, mm. The same number is the step of the angle, in degrees, for a motor of 200 mm. */
export const gridsOf = (d: MotorDesign): number[] => { const k = d.caseOd < 70 ? 0.2 : d.caseOd < 140 ? 0.5 : d.caseOd < 320 ? 1 : d.caseOd < 640 ? 2 : 5; return [0.5, 1, 2, 5].map((v) => +(v * k).toFixed(1)); };
/** `ring`: as far out as the corner `to`. `side`: the line to that corner runs along an axis, `at` mm beside it. `end`: it stands square to the axis, `at` mm from the centre. */
export interface Guide { kind: 'ring' | 'side' | 'end'; of: 'arm' | 'ridge'; at: number; to: number }
export const guideWords = (g: Guide) => (g.kind === 'ring' ? `As far out as point ${g.to + 1}` : `${g.kind === 'side' ? 'Side parallel' : 'Square'} to the axis of the ${g.of}`);
/** Where a corner goes that the pointer has brought to (share, r): on a line with its neighbours if it is nearer than `near` mm to one, and else on the grid. `grid`: mm, or 0. `turn`: the step of the angle, degrees. */
export function snapCorner(d: MotorDesign, i: number, share: number, r: number, grid: number, turn: number, near: number): { share: number; r: number; guides: Guide[] } {
  const p = handOf(d), P = p.pts, n = P.length, S = Math.PI / p.arms, free = i > 0 && i < n - 1, a = (free ? share : P[i][0]) * S, guides: Guide[] = [], from = (of: 'arm' | 'ridge', u: number) => (of === 'arm' ? u * S : S - u * S), back = (of: 'arm' | 'ridge', q: number) => (of === 'arm' ? q : S - q) / S;
  const step = (v: number, g: number) => (g ? r4(Math.round(v / g) * g) : v), angled = (u: number) => (turn ? shareOf(p, step(degOf(p, u), turn)) : u);
  let ring: Guide | null = null, line: Guide | null = null, dRing = near, dLine = near; P.forEach((q, j) => { const off = Math.abs(q[1] - r); if (j !== i && off < dRing) { dRing = off; ring = { kind: 'ring', of: 'arm', at: q[1], to: j }; } });
  for (const j of [i - 1, i + 1]) if (P[j]) for (const ax of ['arm', 'ridge'] as const) { // an end lies on the half beside its own axis
    const b = from(ax, P[j][0]), c = from(ax, a / S), x = P[j][1] * Math.cos(b), y = P[j][1] * Math.sin(b), side = Math.abs(r * Math.sin(c) - y), end = Math.abs(r * Math.cos(c) - x);
    if (free && y > 1e-6 && r > y && side < dLine) { dLine = side; line = { kind: 'side', of: ax, at: y, to: j }; } if ((free || Math.abs(c) < 1e-9) && Math.max(b, c) < 0.6 * S && end < dLine) { dLine = end; line = { kind: 'end', of: ax, at: x, to: j }; }
  }
  const G = ring as Guide | null, L = line as Guide | null, angle = (q: Guide, v: number) => { const s = q.at / v; return s > 1 ? NaN : back(q.of, q.kind === 'side' ? Math.asin(s) : Math.acos(s)); };
  let u = angled(share), v = step(r, grid); if (!free) { const g = G && (!L || dRing <= dLine) ? G : L; if (g) { v = g.at; guides.push(g); } return { share: P[i][0], r: v, guides }; }
  if (G && L && Math.abs(angle(L, G.at) - share) * S * r < 1.6 * near) { u = angle(L, G.at); v = G.at; guides.push(G, L); } // both at once: where the ring meets the line
  else if (L && (!G || dLine < dRing)) { if (L.kind === 'side') { v = Math.max(v, 1.0001 * L.at); u = angle(L, v); } else v = L.at / Math.cos(from(L.of, u)); guides.push(L); } // along a side the radius is on the grid, and along an end the angle is
  else if (G) { v = G.at; guides.push(G); }
  return { share: u, r: v, guides };
}

// ---- steps back and forward ----
/** The steps of the board. A value with the same `key` as the one before it, less than a second later, carries on with that step: so a held arrow key is one of them. */
export function makeSteps<T>(first: T) {
  let all = [first], at = 0, last = '', when = -Infinity;
  return {
    now: () => all[at], back: () => at, ahead: () => all.length - 1 - at, undo: () => { last = ''; return all[(at = Math.max(0, at - 1))]; }, redo: () => { last = ''; return all[(at = Math.min(all.length - 1, at + 1))]; },
    put(v: T, key = '', t = Date.now()) { if (key && key === last && t - when < 1000 && at) all[at] = v; else { all = [...all.slice(Math.max(0, at - 98), at + 1), v]; at = all.length - 1; } all.length = at + 1; last = key; when = t; },
  };
}

// ---- shapes to start from ----
/** Drawn for a charge of 192 mm in a motor of 200 mm. `say`: what there is to learn from it. */
export interface Start { key: string; name: string; say: string; port: Omit<Hand, 'kind'> }
export const STARTS: Start[] = [
  { key: 'round', name: 'Round', say: 'All of its edge is round, so it can only grow, and the thrust climbs.', port: { arms: 6, pts: [[0, 38], [1, 38]], curve: true } },
  { key: 'star', name: 'Star', say: 'The ridges lose as much as the round parts gain, so it burns level.', port: { arms: 8, pts: [[0, 62], [1, 26]] } },
  { key: 'cross', name: 'Cross', say: 'The flame reaches the case at four places only, and leaves much between them.', port: { arms: 4, pts: [[0, 66], [0.229, 67], [1, 17]] } },
  { key: 'flower', name: 'Flower', say: 'A smooth line with no sharp corner. It burns nearly level.', port: { arms: 6, pts: [[0, 66], [0.4, 62], [1, 32]], curve: true } },
  { key: 'wheel', name: 'Wagon wheel', say: 'Thin spokes give a long edge: a hard push at the start, and less after it.', port: { arms: 6, pts: [[0, 66], [0.6, 66], [0.72, 24], [1, 22]] } },
  { key: 'turns', name: 'Long and short arms', say: 'The short arms stand where four arms alone would leave slivers. It burns level.', port: { arms: 4, pts: [[0, 60], [0.35, 24], [1, 54]] } },
];
/** One of them, for the size of this motor. */
export function startFrom(d: MotorDesign, key: string): MotorDesign {
  const s = STARTS.find((q) => q.key === key), k = d.caseOd / 200; if (!s) return d; const { arms, pts, round, curve } = s.port;
  return tidy({ ...d, port: { kind: 'drawn', arms, pts: pts.map(([u, r]): Pt => [u, r1(r * k)]), ...(round ? { round: r1(round * k) } : {}), ...(curve ? { curve } : {}) } });
}

/** The drawing of another motor, as large as this one needs it. Every size comes out on the steps of the board, so the boxes show no long tail of digits and a link gives the same motor. */
export function broughtTo(d: MotorDesign, was: MotorDesign): MotorDesign { const p = scaledPort(handOf(was), d.caseOd / was.caseOd) as Hand, e = setCorners({ ...d, port: p }, p.pts); return p.round ? setRound(e, p.round) : e; }

/** A port for a motor that is made at random: one of these shapes, a little other in its arms and corners, that burns sensibly. The throat keeps the peak pressure that the motor had. */
export function randomHand(d: MotorDesign, r: () => number): MotorDesign {
  const k = d.caseOd / 200, peak = fire(d, { tempC: 20, holds: true }, burnBackOf(d)).peak; let best = d, least = Infinity; for (let i = 0; i < 5 && least > 0; i++) {
    let e = startFrom(d, STARTS[1 + Math.floor(r() * (STARTS.length - 1))].key); const by = 0.9 + 0.2 * r(), arms = handOf(e).arms + Math.round(2 * r() - 1), fine = 1 + 4 * r();
    e = setCorners(setArms(e, arms), handOf(e).pts.map(([u, q]): Pt => [u, q * (by + 0.06 * r() - 0.03)])); if (!handOf(e).curve) e = setRound(e, fine * k); const v = look(handOf(e), grainOd(e) / 2), bad = Math.max(0, v.ratio - 1.5) + 3 * Math.max(0, v.left - 0.2); if (bad < least) { least = bad; best = e; }
  } return sizeThroat(best, clamp(peak, 5, 10));
}
/** What is other in the points of two drawn ports, in words. The arms and the corner radius are sizes, and have words of their own. */
export function movedWords(a: Hand, b: Hand): string[] {
  const out: string[] = [], P = a.pts, Q = b.pts, moved = Q.map((_, i) => i).filter((i) => P[i] && (P[i][0] !== Q[i][0] || P[i][1] !== Q[i][1])), at = (p: Hand, i: number) => `${p.pts[i][1].toFixed(1)} mm at ${degOf(p, p.pts[i][0]).toFixed(1)}°`;
  if (P.length !== Q.length) out.push(`Points of the port: ${P.length} to ${Q.length}`); else if (moved.length === 1) { const i = moved[0], [u, r] = P[i], [v, q] = Q[i]; out.push(`Point ${i + 1} of the port${u === v ? `, radius: ${r.toFixed(1)} to ${q.toFixed(1)} mm` : r === q ? `, angle: ${degOf(a, u).toFixed(1)}° to ${degOf(b, v).toFixed(1)}°` : `: ${at(a, i)} to ${at(b, i)}`}`); } else if (moved.length) out.push(`Points of the port: ${moved.length} moved`);
  if (!!a.curve !== !!b.curve) out.push(`Line of the port: ${a.curve ? 'smooth to straight' : 'straight to smooth'}`); return out;
}
/** With the table of the points, all that it takes to draw this port again: for the data sheet. */
export const drawnWords = (p: Hand) => `The port has ${p.arms} arms alike, each its own mirror image. ${p.curve ? 'A smooth line' : 'Straight lines'} through the points of half an arm${!p.curve && p.round ? `, and R ${p.round} at the corners that reach into the charge` : ''}:`;

// ---- the numbers beside the drawing ----
/** `web` mm until the flame first reaches the case, `left` the share of the propellant that is there then, `ratio` the largest ÷ the smallest burning area until then, `port` port ÷ throat area, `prop` kg, `core` £ and working days, once for a batch (game values). */
export interface Live { d: MotorDesign; bb: BurnBack; f: Firing; web: number; left: number; ratio: number; port: number; prop: number; peak: number; impulse: number; time: number; core: { cost: number; days: number } }
const burnt = (d: MotorDesign, bb: BurnBack): Live => {
  const f = fire(d, { tempC: 20, holds: true }, bb), s = segmentsOf(d), c = coreOf(d);
  return { d, bb, f, web: mainWeb(bb), left: bb.cells ? bb.sliverFraction : (bb.sliverFraction * Math.max(0, s.each - s.ends * bb.web)) / s.each, ratio: f.areaRatio, port: portToThroat(d, bb), prop: f.propMass, peak: f.peak, impulse: f.impulse / 1e3, time: f.action, core: { cost: (PRICE * c.cost * d.caseOd) / 200, days: c.days } };
};
/** The numbers of a motor. `keep`: the peak pressure that it should have, MPa, with another throat; or 0, and the throat stays. */
export const liveOf = (d: MotorDesign, keep = 0): Live => { const bb = burnBackOf(d); return burnt(keep ? sizeThroat(d, keep, bb) : d, bb); };
/** The same in a tenth of the time, for a point that is being dragged: a coarse burn-back, and a throat that starts from the one before. */
export function roughOf(d: MotorDesign, keep = 0, was?: Live): Live {
  const bb = burnBackFor(d, 40, 60); if (!keep) return burnt(d, bb); let e = was ? { ...d, throatD: was.d.throatD, exitD: was.d.exitD } : d;
  for (let i = 0; i < 2; i++) { const now = burnt(e, bb), next = setField(e, 'throatD', e.throatD * (now.peak / keep) ** ((1 - propOf(e).n) / 2), true); if (next.throatD === e.throatD) return now; e = setField(next, 'exitD', (e.exitD * next.throatD) / e.throatD, true); } return burnt(e, bb);
}

/** What makes the burning area of this charge go another way than the edge of one section, in words. Empty where every section burns alike. */
export const besides = (d: MotorDesign): string => { const s = segmentsOf(d), all = [d.rear && 'the port at the nozzle end', d.grooves?.n && 'the grooves', d.draft && 'the tapered core', d.hotInsulation && 'the thick insulation', s.ends > 0 && 'the burning ends'].filter((v): v is string => !!v); return all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`; };

// ---- why it burns level, or not ----
/**
 * The burning edge in one section against the web y, mm: how much of it is round, and how much is straight. `gain`: what the round parts have grown by since the start, and `loss`: what the ridges
 * between the arms have taken away, where two fronts meet. The edge is what it was at the start, and the one, less the other. `around`: once round the case, which is about what every port ends with.
 */
export interface Split { y: number[]; round: number[]; side: number[]; gain: number[]; loss: number[]; web: number; around: number }
export function splitOf(p: Port, R: number, n = 40): Split {
  const end = lastWeb(p, R), web = Math.min(end, R - farOf(p)), y = [...new Set([...Array.from({ length: n + 1 }, (_, i) => (end * i) / n), web * (1 - 1e-6)])].sort((a, b) => a - b), all = y.map((v) => piecesAt(p, Math.min(v || 1e-4, end * (1 - 1e-6)), R)), gain = [0]; for (let i = 1; i < y.length; i++) gain.push(gain[i - 1] + ((all[i].open + all[i - 1].open) / 2) * (y[i] - y[i - 1]));
  return { y, round: all.map((q) => q.round), side: all.map((q) => q.side), gain, loss: all.map((q, i) => all[0].round + all[0].side + gain[i] - q.round - q.side), web, around: 2 * Math.PI * R };
}
export type Way = 'level' | 'climbs' | 'falls' | 'dips' | 'humps';
/** With more than this share of the propellant left when the flame reaches the case, a level edge until then is no level burn. */
const MOST_LEFT = 1 / 3;
/** What the edge does until the flame reaches the case, and why, in words. `left`: the share of the propellant that is there then. */
export function whyOf(q: Split, left = 0): { way: Way; ratio: number; head: string; say: string; how: string } {
  const w = wayOf(q); if (w.ratio > 1.25 || left <= MOST_LEFT) return w;
  return { ...w, way: 'falls', head: 'Level only at first', say: `The edge stays level for only ${q.web.toFixed(1)} mm of burning. Then the flame reaches the case, and ${Math.round(100 * left)}% of the propellant is still there: it burns with less and less edge, so the thrust falls.`, how: 'For a level burn leave more propellant between the arms and the case: pull the outer points in.' };
}
function wayOf(q: Split): { way: Way; ratio: number; head: string; say: string; how: string } {
  const on = q.y.map((_, i) => i).filter((i) => q.y[i] <= q.web), sum = on.map((i) => q.round[i] + q.side[i]), last = on.length - 1, a = sum[0], b = sum[last], hi = Math.max(...sum), lo = Math.min(...sum), ratio = hi / lo, mm = (v: number) => `${Math.round(v).toLocaleString('en-GB')} mm`, gain = q.gain[last], loss = Math.max(0, q.loss[last]), none = loss < 0.03 * gain;
  const way: Way = ratio <= 1.1 ? 'level' : lo < 0.95 * Math.min(a, b) ? 'dips' : hi > 1.05 * Math.max(a, b) ? 'humps' : b > a ? 'climbs' : 'falls', low = q.y[sum.indexOf(lo)], top = q.y[sum.indexOf(hi)], both = `The round parts gain ${mm(gain)}, and the ridges between the arms take ${mm(loss)} away`;
  return {
    way, ratio, head: ratio > 1.1 && ratio <= 1.25 ? 'Nearly level' : { level: 'It burns level', climbs: 'The thrust climbs', falls: 'The thrust falls', dips: 'The thrust falls, then climbs', humps: 'The thrust climbs, then falls' }[way],
    say: none ? `All of the edge is round, so it can only grow: from ${mm(a)} to ${mm(b)}.` : way === 'level' ? `${both}. One makes up for the other.` : way === 'climbs' ? `${both}, which is too little. So the edge grows from ${mm(a)} to ${mm(b)}, about once round the case.` : way === 'falls' ? `${both}, which is too much. So the edge gets shorter, from ${mm(a)} to ${mm(b)}.`
      : way === 'dips' ? `At first the ridges take more away than the round parts gain: after ${mm(low)} the edge is down from ${mm(a)} to ${mm(lo)}. Then the ridges are gone or thin, and it grows.` : `At first the round parts gain more than the ridges take away: after ${mm(top)} the edge is up from ${mm(a)} to ${mm(hi)}. Then it gets shorter.`,
    how: way === 'level' ? '' : none ? 'Pull a point towards the axis: a ridge appears between two arms, and the flame eats it from both sides.' : a < 0.93 * b ? 'For a level burn it needs a longer edge at the start: more arms, or ridges that reach further in.' : a > 1.07 * b ? 'For a level burn it needs a shorter edge at the start: fewer arms, or ridges that reach in less.' : way === 'dips' ? 'Start and end are right. Thicker ridges last longer.' : '',
  };
}
/** The largest ÷ the smallest burning edge until the flame reaches the case, the web, and the share that is left. A quick look, for trying many shapes. */
function look(p: Hand, R: number) { const web = R - farOf(p), all = Array.from({ length: 13 }, (_, i) => frontAt(p, ((1 - 1e-6) * web * i) / 12, R).perimeter), full = Math.PI * R * R, a0 = frontAt(p, 0, R).area; return { ratio: Math.max(...all) / Math.min(...all), web, left: (full - frontAt(p, web, R).area) / (full - a0), a0 }; }
/** The one small step that levels a port the most: a corner in or out, or an arm more or less. A thinner web and more slivers count against it. Null when none helps. */
export function levelStep(d: MotorDesign): { d: MotorDesign; words: string; from: number; to: number } | null {
  const p = handOf(d), R = grainOd(d) / 2, k = d.caseOd / 200, now = look(p, R), tries: { d: MotorDesign; words: string }[] = [];
  p.pts.forEach((q, i) => { for (const s of [-6, -2, 2, 6]) { const e = moveCorner(d, i, q[0], r1(q[1] + s * k)).d, r = handOf(e).pts[i][1]; if (r !== q[1]) tries.push({ d: e, words: `point ${i + 1} ${s < 0 ? 'in' : 'out'} to ${r.toFixed(1)} mm` }); } });
  for (const s of [-1, 1]) { const e = setArms(d, p.arms + s); if (handOf(e).arms !== p.arms) tries.push({ d: e, words: `${handOf(e).arms} arms instead of ${p.arms}` }); }
  let best: { d: MotorDesign; words: string; from: number; to: number } | null = null, most = Math.log(now.ratio) - 0.015; for (const t of tries) { const v = look(handOf(t.d), R), score = Math.log(v.ratio) + Math.max(0, Math.log(now.web / v.web)) + Math.max(0, v.left - now.left) + Math.max(0, 0.5 * Math.log((0.9 * now.a0) / v.a0)); if (score < most) { most = score; best = { ...t, from: now.ratio, to: v.ratio }; } } return best;
}
/** Has it a sharp corner that reaches into the propellant? `least` mm: what counts as round. */
export const sharpOf = (p: Hand, least: number) => !p.curve && halfSector(p).circles.some(([, , r, , , ax, ay, bx, by], i, all) => (ax || ay) && r < least && Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * (i && i < all.length - 1 ? 1 : 2) > 0.35);
