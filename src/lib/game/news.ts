// What is new in the game, for a player who comes back: a short list in one place, the newest first. The page shows what a player has not been told yet as quiet lines under the toolbar
// (src/game/news.ts): at most three, each one line with one key that leads to the thing. A first visit is told nothing, because everything is new then. Pure: no page and no store.
//
//   NEWS                  the list. A new thing goes on top, with the day it went live. Old ones may be taken out at any time
//   newsFor(kept, back)   the lines for this player, and what to keep
//   usedNews(kept, key)   one line has been used. shutNews(kept): all are closed, for good
//   readNews(text)        what was kept, from anything

/** Where the key of a line leads. `at`: the thing on the page that it opens or shows; a test holds that it is there. */
export const NEWS_TO = {
  people: { at: '#b-people', button: 'Open Settings' }, // Settings, with the switch "People in the scene" in sight
  files: { at: '#b-print', button: 'Open the download' }, // the window with 3MF, STL and STEP
  guide: { at: '#b-guide', button: 'Open Guide' },
  wear: { at: '#v-studio', button: 'Show the wear' }, // the wear of the wall on the cutaway
  lines: { at: '#card', button: 'Show the contract' }, // the card of the order, whose lines show a forecast after a check
  make: { at: '#making', button: 'Open Make' }, // the Make tab, with the routes of the case
  board: { at: '#b-board', button: 'Open Contracts' }, // the board of contracts, where the weekly fly-off has its card
  community: { at: '#b-board', button: 'Open Community' }, // the company's window at its Community tab
  career: { at: '#b-board', button: 'Open Career' }, // the company's window at its Career tab, with the achievements
} as const;
export type NewsTo = keyof typeof NEWS_TO;
/** `key`: its name in the player's note, never used twice. `date`: the day it went live, UTC. `text`: one line, MOST_TEXT characters at most. */
export interface News { key: string; date: string; text: string; to: NewsTo }
export const MOST_NEWS = 3, MOST_TEXT = 70;
export const NEWS: News[] = [
  { key: 'paint', date: '2027-01-02', text: 'Paint your fly-off rocket: patterns, colours, and gold to earn.', to: 'board' },
  { key: 'raceday', date: '2027-01-02', text: 'Race day: shape your rocket for the fly-off, and fly practice races.', to: 'board' },
  { key: 'begun', date: '2027-01-02', text: 'Contracts that you have begun wait at the top of Contracts.', to: 'board' },
  { key: 'aim', date: '2027-01-01', text: 'Advice on points says which way to turn a size, and how far.', to: 'guide' },
  { key: 'kept', date: '2027-01-01', text: 'A contract that you have begun stays as you took it.', to: 'board' },
  { key: 'starts', date: '2027-01-01', text: 'Campaign contracts 2, 3, 6 and 9 begin with a better first motor.', to: 'board' },
  { key: 'spread', date: '2027-01-01', text: 'The strain view now follows the heat through the metal after the burn.', to: 'guide' },
  { key: 'ahead', date: '2027-01-01', text: 'The game says before the batch is made when it would lose money.', to: 'lines' },
  { key: 'trade', date: '2027-01-01', text: 'Make shows what points cost in money, and warns of risky batches.', to: 'make' },
  { key: 'advice', date: '2027-01-01', text: 'Advice names only what brings your motor points.', to: 'lines' },
  { key: 'nextto', date: '2027-01-01', text: 'The weekly table stands under Contracts, and says who is near you.', to: 'board' },
  { key: 'tenfold', date: '2027-01-01', text: 'Ten times the motors in every contract, and ten times the money.', to: 'board' },
  { key: 'capital', date: '2027-01-01', text: 'You start with £500,000, and customers who know you pay more.', to: 'board' },
  { key: 'bare', date: '2027-01-01', text: 'Bare metal cases stay hot longer: paint one, or add more rubber.', to: 'lines' },
  { key: 'fees', date: '2027-01-01', text: 'Pay follows the level, and named rivals keep a record with you.', to: 'board' },
  { key: 'shown', date: '2027-01-01', text: 'Buy a flag, a van or warm lights, and see them at the range.', to: 'board' },
  { key: 'waits', date: '2027-01-01', text: 'If the weekly table is down, your motor is kept and sent later.', to: 'board' },
  { key: 'sturdy', date: '2027-01-01', text: 'Runs on older iPhones, and says so when something goes wrong.', to: 'people' },
  { key: 'yields', date: '2027-01-01', text: 'See where the metal yields, on the bench and during the firing.', to: 'guide' },
  { key: 'infrared', date: '2026-12-31', text: 'Infrared now follows each part’s material and how it was made.', to: 'guide' },
  { key: 'shall', date: '2026-12-31', text: 'Contracts now say what a motor shall do, and what it should do.', to: 'lines' },
  { key: 'graphite', date: '2026-12-31', text: 'A sharper look: clearer keys, calmer greys, and blue is the next step.', to: 'guide' },
  { key: 'amber', date: '2026-12-31', text: 'Amber before a risky batch, and one key that sets the spare.', to: 'lines' },
  { key: 'stepkeys', date: '2026-12-31', text: 'On a phone − and + stay under your finger, and Simple stays Simple.', to: 'people' },
  { key: 'home', date: '2026-12-31', text: 'Contracts as short rows. New page Company: rank, money, next goal.', to: 'board' },
  { key: 'level4', date: '2026-12-31', text: 'Level 4: a sharper rival, and a loss in the first lot costs gold.', to: 'board' },
  { key: 'keep', date: '2026-12-31', text: 'Keep your company as a file, and go back to an earlier check.', to: 'people' },
  { key: 'versus', date: '2026-12-31', text: 'The rival on one bar, each campaign decision named, Make in Simple.', to: 'lines' },
  { key: 'flybench', date: '2026-12-31', text: 'Fly-off: the bench says how high your motor flies, and its place.', to: 'board' },
  { key: 'flyoff', date: '2026-12-30', text: 'Weekly fly-off: every motor flies a test rocket. Watch them race.', to: 'board' },
  { key: 'flow', date: '2026-12-30', text: 'Helper drafts go straight to the contract; money and ticks move.', to: 'lines' },
  { key: 'wear', date: '2026-12-30', text: 'The opening of the nozzle now gets hot before it wears. Watch it.', to: 'wear' },
  { key: 'mix', date: '2026-12-30', text: 'Sound: smoother changes of place, better rain, five new small sounds.', to: 'people' },
  { key: 'wet', date: '2026-12-30', text: 'Rain looks wet now: the ground mirrors the lamps and the flame.', to: 'people' },
  { key: 'community', date: '2026-12-30', text: 'Community: share your motors, like others, and build on them.', to: 'community' },
  { key: 'eggs', date: '2026-12-30', text: 'Small surprises hide at the range, in the workshop and on the page.', to: 'career' },
  { key: 'awards', date: '2026-12-30', text: 'Achievements: a patch for what you have done, on the Career page.', to: 'career' },
  { key: 'film', date: '2026-12-28', text: 'Press “Play the plan” on Make and watch your motor being made.', to: 'make' },
  { key: 'printed', date: '2026-12-27', text: 'The case can be 3D-printed now: from metal powder, or from wire.', to: 'make' },
  { key: 'live', date: '2026-12-26', text: 'The lines of a contract show what a change would do, before the check.', to: 'lines' },
  { key: 'people', date: '2026-12-26', text: 'People work at the range and in the workshop, once you switch them on.', to: 'people' },
  { key: 'cad', date: '2026-12-26', text: 'Your motor as a 3D model: now as STL and STEP, as well as 3MF.', to: 'files' },
  { key: 'ask', date: '2026-12-26', text: 'Guide answers questions now. Ask it in your own words.', to: 'guide' },
];

/** What a browser keeps. `seen`: the keys of the list as it was at the last look. `open`: the lines that are still shown. */
export interface NewsKept { seen: string[]; open: string[] }
const keys = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 24).slice(0, 60) : []);
/** Takes anything and never throws. Null: nothing was kept. */
export function readNews(text: string | null): NewsKept | null { try { const v = JSON.parse(text ?? 'null') as Partial<NewsKept> | null; return v && typeof v === 'object' && Array.isArray(v.seen) ? { seen: keys(v.seen), open: keys(v.open) } : null; } catch { return null; } }
/**
 * The lines to show, the newest first, and the note to keep. `kept`: null for a browser that has no note. `back`: has this browser had the game open before?
 * A first visit shows nothing and starts from the list of today. Somebody from before this list is told its newest things once. After that only what has come since the last look, and what still stands open.
 */
export function newsFor(kept: NewsKept | null, back: boolean, list: News[] = NEWS): { show: News[]; keep: NewsKept } {
  const show = list.filter((n) => (kept ? !kept.seen.includes(n.key) || kept.open.includes(n.key) : back)).slice(0, MOST_NEWS);
  return { show, keep: { seen: list.map((n) => n.key), open: show.map((n) => n.key) } };
}
/** A line whose key was pressed goes, and the others stay. */
export const usedNews = (kept: NewsKept, key: string): NewsKept => ({ ...kept, open: kept.open.filter((k) => k !== key) });
/** Closed: none of these lines comes again. */
export const shutNews = (kept: NewsKept): NewsKept => ({ ...kept, open: [] });
