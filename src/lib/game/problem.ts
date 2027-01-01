// "Report a problem" in Settings of the game, and the two plain sentences that a stranger should read once. The report is the form for a new issue on GitHub, as on the pages of the site (lib/report.ts): the player sees
// the whole text there, can change it, and sends it. The game itself sends nothing.
import { issueUrl } from '../report.ts';

/** On the home page, under the opening film of a first visit, and in Settings. */
export const SAFETY = 'REF·DB and Rocket Engineer Simulator are for learning. The customers, rivals, prices and propellants in the game are invented. Do not use a result of the game to build a real motor.';
/** What the form already says, in the words of Settings. */
export const REPORT_SAYS = 'Opens a form on GitHub, where you need a free account. Your report is public there. The version of the game, your browser and the contract are filled in: you can read and change them before you send it.';

/** What is filled in, and nothing else: no name of a company, no design and no key. */
export interface Facts { rules: number; build: string; browser: string; window: string; contract: string }
/** The part of the address of the code that changes with every version: "…/index.astro_astro_type_script_index_0_lang.CZLuiSqT.js" gives "CZLuiSqT". */
export const buildOf = (url: string) => /[.-]([\w-]{6,12})\.js(?:$|[?#])/.exec(url)?.[1] ?? 'not published';
const one = (s: string) => s.replace(/[\s`]+/g, ' ').trim().slice(0, 300);
export const problemBody = (f: Facts) => ['What went wrong?', '', '', 'What did you do just before?', '', '', '---', `Game: rules ${f.rules}, build ${one(f.build)}`, `Browser: ${one(f.browser)}`, `Window: ${one(f.window)}`, `Contract: ${one(f.contract)}`].join('\n');
export const problemUrl = (f: Facts) => issueUrl('Game: ', problemBody(f)).url;
/** The same form without the facts: for a page that cannot know them. */
export const plainUrl = () => issueUrl('Game: ', 'What went wrong?\n\n\nWhat did you do just before?\n\n').url;
