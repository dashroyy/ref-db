// Names that the public table does not take. Most of the words are those of the package obscenity (MIT), which sees through letters that are borrowed from other alphabets or written as numbers, and through repeated ones.
// No list finds everything, and the owner can take a company off by hand (README.md). So this one is short, and it lets a name through when in doubt.
import { DataSet, RegExpMatcher, englishDataset, englishRecommendedTransformers, parseRawPattern, resolveConfusablesTransformer, resolveLeetSpeakTransformer, type EnglishProfaneWord } from 'obscenity';

/** Moves each letter half an alphabet on, and with a second call back again. The rude words below are written like this, so that nobody has to read them here. */
export const moved = (s: string) => s.replace(/[a-zа-я]/g, (c) => { const [from, n] = c <= 'z' ? [97, 26] : [1072, 32]; return String.fromCharCode(((c.charCodeAt(0) - from + n / 2) % n) + from); });
/** Short words of the package that also stand inside harmless ones, such as Vulcanus, Cummins or Semenov, or that a number spells, such as the alloy 7175. They count only as whole words, in ALONE. */
const SHORT = moved('nob nany nahf nefr nff obbo pbpx phpx phz qvpx qlxr snt shpx ubbxre vaprfg arteb betnfz betl cvff cevpx encr ergneq fpng frzra frk gvg gheq gjng jnax').split(' ');
const words = new DataSet<{ originalWord: EnglishProfaneWord }>().addAll(englishDataset).removePhrasesIf((p) => SHORT.includes(p.metadata!.originalWord)).addPhrase((p) => moved('s[?]px |shx| |shxf| |shxre |shxva sphx cuhpx |cuhx|').split(' ').reduce((q, w) => q.addPattern(parseRawPattern(w)), p)).build();
const matcher = new RegExpMatcher({ ...words, ...englishRecommendedTransformers });
const whole = (list: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list})(?![\\p{L}\\p{N}])`, 'iu');
/** Whole words: the short ones, what the package leaves out, and calls to harm a group of people. */
const ALONE = whole(`(?:${moved('(?:xvyy|tnf|ungr|ylapu|ohea|rkgrezvangr|orurnq)(?: nyy| gur)* (?:wrj|zhfyvz|puevfgvna|uvaqh|oynpx|juvgr|nfvna|neno|tnl|yrfovna|vzzvtenag|zvtenag)(?=f)|(?:xvyy|tnf|ungr|ylapu|ohea|rkgrezvangr|orurnq)(?: nyy| gur)* jbzra|(?:qvegl|svygul) (?:wrj|zhfyvz|neno|tnl)|nany|nahf|nefr(?:ubyr)?|nff(?:r(?=f)|ubyr)?|obbo(?:vr)?|pbpx(?:fhpxre)?|phpx(?:byq)?|phz(?:fubg)?|qvpx(?:urnq)?|qlxr|sn[td9]{2}[b0]g|snt(?:bg|tl|tvr)?|ubbxref|vaprfg|betnfz(?:vp)?|betl|betvr|sh px(?:re|vat)?|cvff(?:rq|re|vat|bss)?|cevpx|enc(?:r|rq|vat|vfg)|ergneq(?:rq)?|frzra|frkl?|gvg(?:gl|gvr)?|gheq|gjng|jnax(?:re|vat)?|wv[fm]m|pyvg|zvys|cn?rqb(?:cuvyr)?|ohgg ?(?:ubyr|cyht)|(?:oybj|unaq|evz) ?wbo|(?:wnpx|wrex) ?bss|(?:onyy|ahg) ?fnpx|nob|ornare|puvat pubat|pbba|tbyyvjbt|tbbx|tlcc?b|urro|wvtnobb|xnssve|arteb(?:r)?|a[vy1!]+[td9]{2}(?:n|re|e|hu)|cnxv|cnwrrg|cvxrl|(?:ent|gbjry) ?urnq|furznyr|fynag ?rlr|fcnm|fcvp|jrgonpx|lvq|obhtabhyr|whqrafnh|xnanxr|znevpba|artre|fhqnpn|цшф|згаър|яшф[рю]а')})s?`);
/** Murderers and those who praise them, calls to harm, and swear words of other languages. */
const MORE = whole(['hitler', 'himmler', 'goebbels', 'goering', 'mengele', 'eichmann', 'heydrich', '(neo ?)?nazis?', 'sieg ?heil', 'heil', 'waffen ?ss', 'schutzstaffel', 'gestapo', 'third reich', 'auschwitz', 'treblinka', 'holocaust', 'gas ?chambers?', 'zyklon ?b', '14[ /]?88', 'swastikas?', 'kkk', 'ku klux( klan)?', 'white (power|pride|lives matter)', 'al ?qa[ei]da', 'taliban', 'bin ?laden', 'islamic state', 'hamas', 'he[sz]boll?ah', 'jihad', 'school ?shoot(er|ing)s?', 'suicide ?bomb(er|ing)?s?', 'kys', '(kill|hang|neck) (yourself|urself|your self)', 'kill them all', 'death to \\p{L}+',
  'putain', 'merde', 'connards?', 'salopes?', 'encules?', 'scheiss\\p{L}*', 'arschloch', 'fotzen?', 'hurens(ohn|ohne)', 'wichser', 'putas?', 'mierda', 'cabron(es)?', 'gilipollas', 'pendejos?', 'cazzo', 'stronz[oi]', 'vaffanculo', 'kurwa', 'chuj', 'jeba[cn]\\p{L}*', 'pierdol\\p{L}*', '(cyka )?bly[au][dt]', 'бля(д\\p{L}*)?', 'ху[ийяе]\\p{L}*', 'пизд\\p{L}*', 'еба[тнл]\\p{L}*', 'сук[аи]', 'мудак'].join('|'));
/** Places, people and things that only look like one of these words. They are taken out before the name is looked at. */
const FINE = /(?<!\p{L})(peniston[ei]?|shiitake|pornic|ficks?|focke?r?|fackel\p{L}*|facklers?|babich|moby dick|dick (rutan|smith|tracy|turpin)|pussy ?(willow|cat)s?|octopussy|(blue|great|coal|marsh|willow|crested|bearded) tits?|tit for tat|rape seeds?|(magna )?cum laude|\p{L}+-cum-\p{L}+|(rio|cerro|monte|pico) negro|\p{L}+['’]s dykes?|(black|van) dykes?|dyke (road|street)|maine coons?|coon rapids|åbo)(?!\p{L})/giu;
/** Letters that look like a Latin one, each before its twin: small capitals, and those of the Cyrillic and the Greek alphabet, as they look in capitals. So VΛLE is the same name as Vale. */
const TWINS = new Map('ᴀaʙbᴄcᴅdᴇeꜰfɢgʜhɪiᴊjᴋkʟlᴍmɴnᴏoᴘpʀrꜱsᴛtᴜuᴠvᴡwʏyᴢzĸkʈtɑaɡgıiаaвbеeкkмmнhоoрpсcтtуyхxіiјjѕsαaβbεeζzηhιiκkμmνnοoρpτtυyχxλaδaσeςeξeθoφoωoπn'.match(/../gu)!.map((p) => [p[0], p[1]] as const));
const untwinned = (s: string) => [...s].map((c) => TWINS.get(c) ?? c).join('');
/** The name as a reader sees it: without what nobody can see, such as the joiners inside a word, and with letters for the signs that only look like them (🅰, 🅐, ⒜, and the letters of flags, which many computers show as plain letters). */
const SIGNS = [[0x1f1e6, 26], [0x1f130, 26], [0x1f150, 26], [0x1f170, 26], [0x249c, 26], [0x24b6, 26], [0x24d0, 26]], shown = (s: string) => [...s.replace(/[\p{DI}\p{Cf}]/gu, '')].map((c) => { const n = c.codePointAt(0)!, [from] = SIGNS.find(([a, many]) => n >= a && n < a + many) ?? []; return from === undefined ? c : String.fromCharCode(97 + n - from); }).join('');
/** The name as names are compared. Those that look alike are the same: without accents, gaps and signs, with one form for I, l, 1 and a stroke beside a letter, one for O and 0, one for m and rn, and one for w and vv. */
export const folded = (name: string) => untwinned(shown(name).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()).replace(/\||[!¡](?=\p{L})/gu, 'l').replace(/[^\p{L}\p{N}]/gu, '').replace(/[i1ǀ]/g, 'l').replace(/0/g, 'o').replace(/rn/g, 'm').replace(/vv/g, 'w');

const plain = (s: string) => s.replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').replace(/[\s._-]+/gu, ' ');
const twin = resolveConfusablesTransformer(), digit = resolveLeetSpeakTransformer();
/** With letters in the place of digits and signs, but not in a number, with a letter or without: A55 and 7175 are what they are. */
const bare = (s: string) => s.replace(/[\p{L}\p{N}@$!|(]+/gu, (w) => (/^\p{L}?\d+\p{L}?$/u.test(w) ? w : [...w].map((c) => String.fromCodePoint(digit.transform(twin.transform(c.codePointAt(0)!)!)!)).join('')));
const bad = (s: string) => ALONE.test(s) || MORE.test(s) || MORE.test(s.replace(/(\p{L})\1+/giu, '$1'));
/** What can stand between the letters of a word: anything beside single letters, signs inside a word, and the & and + of a firm, if there are three letters or more. */
const GAPS = [/(?<=\p{L})[^\p{L}\p{N}\p{M}&+]+(?=\p{L}(?![\p{L}\p{M}]))/gu, /(?<=\p{L})[^\p{L}\p{N}\p{M}\s.&+*-]+(?=\p{L})/gu, /(?<=(?<![\p{L}\p{N}])(?:\p{L}[&+])*\p{L})[&+](?=(?:\p{L}[&+])*\p{L}(?![\p{L}\p{N}]))/gu];
/** Looks at the name as it is written, and again without each kind of gap. A star inside a word mostly stands for a u. Strokes, rings and dots that make no letter with the one below them are left out. */
export const rude = (name: string) => {
  const s = shown(name).normalize('NFC').replace(/(?<=\p{Script=Latin})\p{M}+/gu, '').replace(FINE, ' '), looks = [s, ...GAPS.map((g) => s.replace(g, ''))].map((t) => t.replace(/(?<=\p{L})\*+(?=\p{L})/gu, 'u'));
  return [...new Set(looks)].some((t) => matcher.hasMatch(untwinned(t)) || bad(plain(t)) || bad(plain(untwinned(bare(t))))) || /[卍卐\u0fd5-\u0fd8]|ᛋᛋ/u.test(name);
};
/** Letters of two alphabets in one word: “а” of the Cyrillic one looks like “a”, so a copy of another company could stand beside it. Greek letters that are used as symbols, as in ΔV or μThrust, do not count. */
const ALPHABETS = ['Latin', 'Cyrillic', 'Greek', 'Armenian', 'Cherokee', 'Coptic', 'Lisu', 'Canadian_Aboriginal', 'Deseret'].map((s) => new RegExp(`\\p{Script=${s}}`, 'u'));
export const mixed = (name: string) => shown(name).replace(/[ΓΔΘΛΞΠΣΦΨΩδθλμξπφψ]/gu, '').split(/[^\p{L}\p{M}]+/u).some((w) => ALPHABETS.filter((a) => a.test(w)).length > 1);
/** A mark has letters or digits only. */
export const badMark = (text: string) => !/^[\p{L}\p{N}\p{M}]*$/u.test(text) || /[卍卐ᛋ]/u.test(text);
