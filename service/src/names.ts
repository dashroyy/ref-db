// Names that the public table does not take. The list of words is that of the package obscenity (MIT), which also sees through letters written as numbers and through repeated letters.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
/** Surnames, towns and things that only look like one of those words. They are taken out before the name is looked at. */
const FINE = /\b(cockpits?|cock(burn|croft|er|erel|erham|ermouth|erill|le|ayne|spur|tail)s?|(han|hitch|pea|wood|shuttle|stop|gam|moor|bab|adam|al|lay|wil|haw|petti|sim)cocks?|dick(ens|enson|inson|son|ie|ey|man)|penistone|shiitake|scunthorpe|lightwater|wankels?|sussex|essex|middlesex|wessex)\b/giu;
/** What that list leaves out: swear words of other languages, praise of murderers, and calls to harm. Whole words, without accents. */
const MORE = new RegExp(`(?<![\\p{L}\\p{N}])(${['hitler', 'himmler', 'nazis?', 'sieg heil', 'heil', 'kkk', 'ku klux( klan)?', 'white power', 'kill (yourself|your self|them all|all)', 'kys', 'al ?qaeda', 'putain', 'merde', 'connards?', 'salopes?', 'encules?', 'scheiss\\p{L}*', 'arschloch', 'fotzen?', 'hurensohn', 'putas?', 'mierda', 'cabron(es)?', 'gilipollas', 'pendejos?', 'cazzo', 'stronz[oi]', 'vaffanculo', 'kurwa', 'chuj', 'jeba[cn]\\p{L}*', 'pierdol\\p{L}*', 'бляд\\p{L}*', 'ху[йяе]\\p{L}*', 'пизд\\p{L}*', 'еба[тнл]\\p{L}*', 'сук[аи]'].join('|')})(?![\\p{L}\\p{N}])`, 'iu');
const plain = (s: string) => s.replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').replace(/[\s._-]+/gu, ' ');
/** The name as it is written, and once more without the gaps beside single letters. */
export const rude = (name: string) => { const s = name.replace(FINE, ' '); return [s, s.replace(/(?<=\p{L})[\s._-]+(?=\p{L}(?!\p{L}))/gu, '')].some((t) => matcher.hasMatch(t) || MORE.test(plain(t))); };
/** Letters of two alphabets in one name: “а” of the Cyrillic one looks like “a”, so a copy of another company could stand beside it. */
export const mixed = (name: string) => [/\p{Script=Latin}/u, /\p{Script=Cyrillic}/u, /\p{Script=Greek}/u].filter((r) => r.test(name)).length > 1;
/** A mark has letters or digits only. */
export const badMark = (text: string) => !/^[\p{L}\p{N}\p{M}]*$/u.test(text) || /[卍卐]/u.test(text);
