// Names that the public table does not take. The list of words is that of the package obscenity (MIT), which also sees through letters written as numbers and through repeated letters.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
/** Surnames, towns and things that only look like one of those words. They are taken out before the name is looked at. */
const FINE = /\b(cockpits?|cock(burn|croft|er|erel|erham|ermouth|erill|le|ayne|spur|tail)s?|(han|hitch|pea|wood|shuttle|stop|gam|moor|bab|adam|al|lay|wil|haw|petti|sim)cocks?|dick(ens|enson|inson|son|ie|ey|man)|penistone|shiitake|scunthorpe|lightwater|sussex|essex|middlesex|wessex)\b/giu;
/** The name as it is written, and once more without the gaps between single letters. */
export const rude = (name: string) => { const s = name.replace(FINE, ' '); return matcher.hasMatch(s) || matcher.hasMatch(s.replace(/(?<=\b\p{L})[\s._-]+(?=\p{L}\b)/gu, '')); };
