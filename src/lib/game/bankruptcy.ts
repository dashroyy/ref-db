// A company that is below zero may go on as before, or close and start again. This is what the new start keeps and what it leaves behind. Pure: the page asks (src/game/bankrupt.ts), and the store is changed at the
// next start of the page (src/game/swapcompany.ts), which keeps the old company for one Undo. Nothing here happens by itself, and nothing on the shared service is touched: what stands there stays there.
//
//   handOf(entries)            the money in hand of the company in a store, £
//   foundAgain(entries, when)  the company's entries after the new start
//   GOES, STAYS                the same in words, for the page that asks

import { CAMPAIGN_KEY, withCampaign } from './campaign.ts';
import { CAREER_KEY, newCareer, readCareer } from './career.ts';
import { COMPANY_KEY, UNNAMED, bestOf, fundsOf, readCompany, readMark, weekOf, type Company } from './company.ts';
import { DELIVERED_KEY, readDelivered } from './delivered.ts';
import { FLYOFF_KEY, prizesOf, readStore, storeText } from './flyoff.ts';
import { readCode } from './orders.ts';
import { looksOf } from './gifts.ts';
import { lettersOf } from './naming.ts';
import { TERMS_KEY } from './terms.ts';
import { WORKSHOP_KEY, cashOf, readWorkshop } from './workshop.ts';

/** The page that closes the campaign has been seen (board.ts). */
export const ENDED_KEY = 'refdb-motor-campaign-end';
/** The desk: the designs, and the calls that were locked at their first firings (desk.ts). */
const LAB_KEY = 'refdb-motor-lab';
/** What goes and what stays, one line each. */
export const GOES = ['The money, and what is owed', 'The machines, and what you bought for the range and the hall', 'The contracts done, with their medals', 'Your rank, the size of the company, and what customers think of it', 'The campaign: it starts again at the first contract'];
export const STAYS = ['The name and the logo', 'Your saved designs, and the motor on the bench joins them', 'Your achievements, and the colours and frames you have won', 'Your points and results of this week, and your days in a row'];

const careerIn = (e: Record<string, string>) => withCampaign(readCareer(e[CAREER_KEY]), readCareer(e[CAMPAIGN_KEY]));
/** The money in hand as the accounts say it. */
export const handOf = (e: Record<string, string>): number => cashOf(fundsOf(careerIn(e), prizesOf(readStore(e[FLYOFF_KEY]))), readWorkshop(e[WORKSHOP_KEY]));
/** The entries of the company after it has closed and started again. The finals of the fly-offs stay with their places and what they opened; their prize money was money, and goes. Every other entry stays as it is. */
export function foundAgain(entries: Record<string, string>, when: Date): Record<string, string> {
  const out = { ...entries }, c = careerIn(entries), day = when.toISOString().slice(0, 10), co: Company = readCompany(entries[COMPANY_KEY]) ?? { name: '', mark: readMark({ text: lettersOf(UNNAMED) }), founded: '' }, was = bestOf(c, weekOf(day)), looks = looksOf(c, co);
  for (const k of [CAREER_KEY, CAMPAIGN_KEY, ENDED_KEY, WORKSHOP_KEY, TERMS_KEY]) delete out[k];
  out[CAREER_KEY] = JSON.stringify({ ...newCareer(), streak: c.streak, ...(was.length ? { was } : {}) });
  out[COMPANY_KEY] = JSON.stringify({ ...co, again: { n: (co.again?.n ?? 0) + 1, when: day }, ...(looks.length ? { looks } : {}) });
  if (entries[FLYOFF_KEY] !== undefined) { const s = readStore(entries[FLYOFF_KEY]); out[FLYOFF_KEY] = storeText({ ...s, finals: s.finals.map((f) => ({ ...f, prize: 0 })) }); }
  if (entries[DELIVERED_KEY] !== undefined) out[DELIVERED_KEY] = JSON.stringify(readDelivered(entries[DELIVERED_KEY]).map(({ made: _, ...q }) => q)); // the drawings stay; the batches were the old company's, and the workshop's advice no longer counts them
  // the first contract and the campaign start again, so they are called again. The call of a drawn contract stays locked: its points are in the weekly table, and nobody may call it a second time with the answer in hand
  if (entries[LAB_KEY] !== undefined) try { const s = JSON.parse(entries[LAB_KEY]); if (s?.calls && typeof s.calls === 'object') out[LAB_KEY] = JSON.stringify({ ...s, calls: Object.fromEntries(Object.entries(s.calls).filter(([k]) => readCode(k)?.level !== 0)) }); } catch { /* not a desk: it stays as it is */ }
  return out;
}
