// What a player sees of race day, worked out without a page: which captions stand at which rocket and when, who passes whom on the way up, the player's place while they climb, and the report in words. The rules and the luck are in
// raceday.ts, the staging in flyoff.ts, the picture in src/game/flyoffscene.ts. Nothing here changes a height: every moment and every pass is read from the flights of the day.
//
//   raceTime, raceShown           the clock of the film on race day: slower where things happen
//   captionsOf(rows, plan, own)   what happened, as short captions at the names: at most two at once, those of the player's rocket and of the leaders first, each long enough to be read
//   passesOf(rows, plan, own)     the overtakings among the first three that can be seen: each pair once, one after the other
//   placeAt(rows, plan, i, t)     the place of a rocket at a moment of the flight, and its place on the day once it has dropped off
//   sayRow, sayReport             the line of a rocket in the ranking, and the sentence on the player's own race
import { SHOW, heightAt, nth, type Placed, type Staging } from './flyoff.ts';
import { BODY_PARTS, HAPPENINGS, bodyOn, readBody, timesOf, type Body, type Happening, type Weather } from './raceday.ts';

/** A rocket of the picture, in the order of the day. */
type Seen = Pick<Placed, 'flight' | 'place'> & { name: string; happened?: readonly Happening[] };
/** GAME: the clock of the film on race day. The film is as long as any other, and everything happens in the first `mid` of the flight, where the rockets do most of their climbing: that part gets more of the screen, up to `at[0]` s after lift-off,
 *  the quiet way up to where they drop off less, up to `at[1]`, and the rest is theirs. */
const PACE = { mid: 0.42, at: [9.6, 13] as [number, number] }, ALL = SHOW.climb + SHOW.last;
/** The corners of that clock: [s after lift-off, s of the flight]. */
const corners = (p: Staging): [number, number][] => { const [real, shown] = SHOW.liftoff, a = Math.min(real, 0.5 * p.split), m = Math.max(a + 0.01, Math.min(0.9 * p.split, PACE.mid * p.end)); return [[0, 0], [shown, a], [PACE.at[0], m], [PACE.at[1], p.split], [ALL, p.end]]; };
const along = (c: [number, number][], v: number, from: 0 | 1, to: 0 | 1) => { if (v <= c[0][from]) return c[0][to]; for (let i = 1; i < c.length; i++) if (v < c[i][from]) return c[i - 1][to] + ((c[i][to] - c[i - 1][to]) * (v - c[i - 1][from])) / (c[i][from] - c[i - 1][from]); return c[c.length - 1][to]; };
/** The moment of the flight that is on the screen `s` seconds after lift-off, and the other way round. They only go forward, and end at the top of the winner, as flightTime and shownAt do. */
export const raceTime = (p: Staging, s: number) => along(corners(p), s, 0, 1), raceShown = (p: Staging, t: number) => along(corners(p), t, 1, 0);

/** GAME: how long a caption stands, s on the screen; the least that is worth showing; how late one may come after its moment, if the place is taken, and how late one of the player's own; how many stand at once; and the smallest share of the height that gets one. */
export const CAPTION = { stands: 2.6, least: 1.4, late: 0.9, own: 2.7, most: 2, small: 0.004 }, FIRST = 1;
/** What happened, twice: short, for a caption at a rocket in flight, and as part of a sentence of the report. The full words of each are in HAPPENINGS; a new one without an entry here is told in those. */
export const WORDS: Record<string, [short: string, part: string]> = {
  clean: ['Clean start', 'a clean start'], crew: ['Good breakfast', 'a launch team after a good breakfast'], sticky: ['Jerk on the rail', 'a jerk on the rail'], seagull: ['Seagull on the pad', 'a seagull on the pad'], hat: ['Hat on the rail', 'a hat on the launch rail'],
  lift: ['Warm air', 'warm air'], still: ['Still air', 'a layer of still air'], straight: ['Flies straight', 'a climb as straight as a ruler'], goose: ['Goose ahead', 'a goose that showed the way'], wobble: ['Wobble', 'a slow wobble'], cloud: ['Bumpy cloud', 'a bumpy cloud'], sink: ['Rough air', 'a patch of rough air'], wasp: ['Wasp inside', 'a wasp among the instruments'],
  gust: ['Gust', 'a gust from the side'], turn: ['Wind turns', 'a turn of the wind'],
};
/** A share of the height as it is read: +3%, −4%; halves only under 2%. */
export const share = (v: number) => { const p = 100 * Math.abs(v), t = p < 1.95 ? String(+p.toFixed(1)) : String(Math.round(p)); return `${v < 0 ? '−' : '+'}${t}%`; };
/** One caption. `row`: whose. `at`, `to`: from when to when it stands, s of the picture (0 is the start of the film). `t`: its moment in the flight, s. */
export interface Caption { row: number; at: number; to: number; t: number; key: string; gain: number; text: string; good: boolean }
/** When a moment of the flight is on the screen, s of the film. What happens on the pad is told while the rockets stand there. */
const onScreen = (plan: Staging, t: number) => (t <= 0 ? FIRST : SHOW.intro + raceShown(plan, t));
/** The place of each rocket among those still in the picture at a moment, 0 for the highest. */
const orderAt = (rows: readonly Seen[], t: number) => { const h = rows.map((r) => heightAt(r.flight, Math.min(t, r.flight.at))), by = rows.map((_, i) => i).sort((a, b) => h[b] - h[a] || a - b); return rows.map((_, i) => by.indexOf(i)); };
/** What happened, as captions. `own`: the row of the player, or -1. */
export function captionsOf(rows: readonly Seen[], plan: Staging, own: number): Caption[] {
  const all = rows.flatMap((r, row) => (r.happened ?? []).filter((q) => Math.abs(q.gain) >= CAPTION.small && HAPPENINGS[q.key]).map((q) => ({ q, row, rank: row === own ? -1 : orderAt(rows, Math.max(2, q.t))[row] }))).sort((a, b) => a.rank - b.rank || (a.row === own ? a.q.t - b.q.t : 0) || Math.abs(b.q.gain) - Math.abs(a.q.gain) || a.q.t - b.q.t), out: Caption[] = [];
  for (const { q, row } of all) {
    const gone = plan.cues[row].how === 'wins' ? Infinity : SHOW.intro + raceShown(plan, plan.cues[row].drop) + 0.6, from = onScreen(plan, q.t), lift = q.t <= 0 ? SHOW.intro + 0.4 : Infinity; // one of the pad is over soon after the rocket has left it
    for (let at = from; at <= from + (q.t <= 0 ? SHOW.intro : row === own ? CAPTION.own : CAPTION.late) + 1e-9; at += 0.1) {
      const to = Math.min(at + CAPTION.stands, gone, lift); if (to - at < CAPTION.least) break; const with_ = out.filter((c) => c.at < to && c.to > at), busy = with_.some((c) => c.row === row) || with_.some((c) => with_.filter((d) => d.at < Math.min(to, c.to) && d.to > Math.max(at, c.at)).length >= CAPTION.most);
      if (!busy) { out.push({ row, at, to, t: q.t, key: q.key, gain: q.gain, text: `${WORDS[q.key]?.[0] ?? HAPPENINGS[q.key].says} ${share(q.gain)}`, good: q.gain > 0 }); break; }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** One overtaking. `by` passes `of` and is then at `place`. `t`: when, s of the flight. `at`, `to`: when it is told, s of the film. */
export interface Pass { by: number; of: number; place: number; t: number; at: number; to: number; text: string }
/** GAME: how long an overtaking is told, s; how long it has to hold; the gap before and after it that can be seen, as a share of the highest top; how many are told at the most; and the share of the flight before which the order is not yet one. */
export const PASS = { stands: 2.4, holds: 0.8, gap: 0.003, most: 6, from: 0.1 };
/** Who passes whom among the first three while both are in the picture. Only what the flights do: a rocket that has dropped off is passed by nobody. */
export function passesOf(rows: readonly Seen[], plan: Staging, own: number): Pass[] {
  const N = 400, t0 = PASS.from * plan.end, ts = Array.from({ length: N + 1 }, (_, k) => t0 + ((plan.end - t0) * k) / N), top = Math.max(1, rows[0]?.flight.top ?? 1), h = rows.map((r) => ts.map((t) => heightAt(r.flight, t))), until = plan.cues.map((c) => (c.how === 'wins' ? plan.end : c.drop)), found: Omit<Pass, 'at' | 'to' | 'text'>[] = [];
  const s = ts.map((t) => raceShown(plan, t));
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const end = Math.min(until[i], until[j]); let last = 0, when = -1, seen = 0, before = 0; // `seen`: the widest gap since the last change; the last change that holds is the one that counts
    for (let k = 0; k <= N && ts[k] <= end; k++) { const d = h[i][k] - h[j][k], side = Math.sign(d); if (side && last && side !== last) { when = k; before = seen; seen = 0; } if (side) last = side; seen = Math.max(seen, Math.abs(d)); }
    if (when < 0 || before < PASS.gap * top || seen < PASS.gap * top || raceShown(plan, end) - s[when] < PASS.holds) continue; const [by, of] = last > 0 ? [i, j] : [j, i];
    const place = 1 + rows.filter((_, q) => q !== by && ts[when] < until[q] && h[q][when] > h[by][when] + (q === of ? 1e9 : 0)).length; if (place <= 3) found.push({ by, of, place, t: ts[when] });
  }
  const weight = (p: (typeof found)[number]) => (p.by === own || p.of === own ? 0 : 1) + 0.3 * p.place, out: Pass[] = [];
  for (const p of found.sort((a, b) => weight(a) - weight(b) || a.t - b.t)) { const at = SHOW.intro + raceShown(plan, p.t); if (out.length < PASS.most && out.every((q) => Math.abs(q.at - at) >= PASS.stands)) out.push({ ...p, at, to: at + PASS.stands, text: p.by === own ? `You pass ${rows[p.of].name}` : p.of === own ? `${rows[p.by].name} passes you` : `${rows[p.by].name} passes ${rows[p.of].name}` }); }
  return out.sort((a, b) => a.at - b.at);
}

/** The place of a rocket while it climbs: how many that are still in the picture are higher now, and one. Once it has dropped off, or failed, its place on the day. `rest`: flights of the field that are not in the picture. */
export function placeAt(rows: readonly Seen[], plan: Staging, i: number, t: number, rest: readonly Seen['flight'][] = []): number {
  const c = plan.cues[i]; if (c.how === 'wins' ? t >= plan.end : t >= c.drop) return rows[i].place; const mine = heightAt(rows[i].flight, t); let n = 1;
  rows.forEach((r, j) => { if (j !== i && (plan.cues[j].how === 'wins' || t < plan.cues[j].drop) && heightAt(r.flight, t) > mine) n++; }); for (const f of rest) if (!(f.fail && t >= f.fail) && heightAt(f, Math.min(t, f.at)) > mine) n++; return n;
}
/** The same for a moment of the film, s. */
export const placeShown = (rows: readonly Seen[], plan: Staging, i: number, tau: number, rest: readonly Seen['flight'][] = []) => placeAt(rows, plan, i, raceTime(plan, tau - SHOW.intro), rest);

// ---- in words ----

const tells = (q: Happening) => Math.abs(q.gain) >= CAPTION.small;
/** A rocket of a race as the ranking has it. */
export type Told = Pick<Placed, 'flight' | 'place' | 'body' | 'shape' | 'paper' | 'paperPlace' | 'happened'>;
/** A body in a few words: "6 fins, needle, punchy". */
export const sayBody = (b: Body) => BODY_PARTS.map((p) => p.steps.find((q) => q.v === b[p.key])!.name.toLowerCase()).join(', ');
/** The small line under a name in the ranking: its place on paper, its body, and what happened to it. '' if there was no race day. */
export const sayRow = (r: Told) => (r.paperPlace === undefined || !r.body ? '' : [`${nth(r.paperPlace)} on paper`, sayBody(readBody(r.body)), ...(r.happened?.some(tells) ? [r.happened.filter(tells).map((q) => `${WORDS[q.key]?.[0] ?? HAPPENINGS[q.key]?.says ?? 'Something'} ${share(q.gain)}`.replaceAll(' ', '\u00a0')).join(', ')] : [])].join(' · '));
/** What a part had to do with a happening: as a clause of a sentence, with "it" for the happening. `more`: it counted for more than in a plain rocket. */
function partIn(part: keyof Body, b: Body, q: Happening, more: boolean): string {
  if (part === 'nose') return more ? `your ${b.nose} nose caught it` : `your ${b.nose} nose gave it little to push on`; if (part === 'fins') return more ? `your ${b.fins} fins let it count for more` : `your ${b.fins} fins took the worst out of it`;
  return q.t > 0 ? (more ? `your ${b.igniter} start gave it time` : `your ${b.igniter} start left it little time`) : more ? `your ${b.igniter} igniter made ${q.gain > 0 ? 'more' : 'it worse'}${q.gain > 0 ? ' of it' : ''}` : `your ${b.igniter} igniter ${q.gain > 0 ? 'made less of it' : 'softened it'}`;
}
/** What the body did to a happening: the part that did most of it that way, and how much height it came to, as a share. Undefined where no part had a hand in it. */
function bodyIn(q: Happening, b: Body): { part: keyof Body; more: boolean; by: number } | undefined { const times = timesOf(q.key, b), on = bodyOn(q.key, b).filter((p) => p.times > 1 === times > 1).sort((x, y) => Math.abs(y.times - 1) - Math.abs(x.times - 1))[0]; return on && Math.abs(times - 1) > 0.02 ? { part: on.part, more: times > 1, by: q.gain - q.gain / times } : undefined; }
/** GAME: from this share of the height on the report tells what the shape of the rocket did besides. */
const TOLD_FROM = 0.018;
/** The sentence on the player's own race: where the motor stood on paper and on the day, what did most of it, and what the shape of the rocket had to do with it. */
export function sayReport(r: Told, _weather: Weather): string {
  if (r.paperPlace === undefined) return ''; const head = `${nth(r.paperPlace)} on paper, ${nth(r.place)} on the day`, up = r.paperPlace - r.place; if (r.flight.fail) return `${head}: the motor failed, and no luck helps there.`;
  const all = r.happened ?? [], body = readBody(r.body), shape = r.shape ?? 0, sum = all.reduce((s, q) => s + q.gain, shape), way = Math.sign(up) || Math.sign(sum) || 1, main = all.filter((q) => Math.sign(q.gain) === way).sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))[0], part = main ? WORDS[main.key]?.[1] ?? 'something on the way' : '', when = (q: Happening) => (q.t > 0 ? ` at ${Math.round(q.t)} s` : '');
  const did = main && bodyIn(main, body), told = main ? `${part}${when(main)} (${share(main.gain)})${did ? `, and ${partIn(did.part, body, main, did.more)}` : ''}.` : '';
  // a place can be won or lost without one's own doing: then the sentence says so, and does not make up a reason
  const named = (!up && main) || (up && main && Math.sign(sum) === way), why = !up && main ? `What counted most was ${told}` : named ? told : up ? `the others had ${up > 0 ? 'less' : 'more'} luck.` : '';
  // and what the shape of the rocket did besides, if the sentence has not told of it yet: its drag, or its hand in another thing that happened
  const other = all.filter((q) => !named || q !== main).flatMap((q) => { const d = bodyIn(q, body); return d ? [{ q, d }] : []; }).sort((a, b) => Math.abs(b.d.by) - Math.abs(a.d.by))[0], more = named && did ? '' : other && Math.abs(other.d.by) >= Math.max(TOLD_FROM, Math.abs(shape)) ? ` ${WORDS[other.q.key]?.[0] ?? 'On the way'} ${share(other.q.gain)}: ${partIn(other.d.part, body, other.q, other.d.more)}.` : Math.abs(shape) >= TOLD_FROM ? ` The shape of your rocket ${shape > 0 ? 'slipped through the air' : 'had more drag'} (${share(shape)}).` : '';
  return `${head}${why && up ? ': ' : '. '}${why}${more}`.replace('.  ', '. ').trimEnd();
}
