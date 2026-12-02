import {
  alljuxt,
  complement,
  includedIn,
  join,
  letIn,
  lowercase,
  map,
  max,
  nonempty,
  pipe,
  remove,
  replace,
  reverse,
  sort,
  split,
  take,
  trim,
  trimWhitespace,
} from "gamla";
import { fuzzySearch as fs } from "npm:levenshtein-search@0.1.2";
import { stopWords } from "./stopWords.ts";

export type FuzzyMatch = { start: number; end: number };

export const fuzzySearch = (
  query: string,
  text: string,
  threshold: number,
): FuzzyMatch[] => [...fs(query, text, threshold)];

type RegExpMatch = { start: number; end: number };

const regExpLocations = (pattern: RegExp, input: string): RegExpMatch[] => {
  const locations: RegExpMatch[] = [];
  let match: RegExpExecArray | null;
  // biome-ignore lint/suspicious/noAssignInExpressions: copied from chatgpt
  while ((match = pattern.exec(input)) !== null) {
    locations.push({
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return locations;
};

const sentenceToWords = split(/\s+/);
const wordsToSentence = join(" ");

export const paragraphToSentences: (s: string) => string[] = split(/\.\s/);

const preStopWords = ["the", "with", "of", "and", "in"];

const capitalizedSequence =
  (stopWordsLeft: string[], stopWordsRight: string[]) =>
  (words: string[]): string[] => {
    const sequence = [];
    for (const word of words) {
      if (
        (!word.includes('"') &&
          sequence.length &&
          [...stopWordsLeft, ...stopWordsRight].includes(word)) ||
        (/[\dA-Z]/.test(word[0]) && !word.endsWith("'s"))
      ) {
        sequence.push(word);
      } else {
        break;
      }
    }
    let start = 0;
    while (start < sequence.length) {
      if (!stopWordsRight.includes(simplify(sequence[start]))) break;
      start++;
    }
    let end = sequence.length;
    while (end > start) {
      if (!stopWordsLeft.includes(simplify(sequence[end - 1]))) break;
      end--;
    }
    return sequence.slice(start, end);
  };

export const capitalizedPrefix: (s: string) => string = pipe(
  sentenceToWords,
  capitalizedSequence(preStopWords, []),
  wordsToSentence,
);

export const capitalizedSuffix: (s: string) => string = pipe(
  sentenceToWords,
  reverse<string>,
  capitalizedSequence([], preStopWords),
  reverse<string>,
  wordsToSentence,
);

export const prefixesWithSuffix = (pattern: RegExp, input: string): string[] =>
  regExpLocations(pattern, input).map(({ start }) => input.slice(0, start));

export const suffixesWithPrefix = (regex: RegExp, input: string): string[] =>
  regExpLocations(regex, input).map(({ end }) => input.slice(end));

export const majority =
  (equivalence: (str: string) => string) => (elements: string[]): string => {
    const counts: Record<string, number> = {};
    const original: Record<string, string> = {};
    for (const element of elements) {
      const key = equivalence(element);
      original[key] = element;
      counts[key] = (counts[key] || 0) + 1;
    }
    return max(([, count]: [string, number]) => count)(
      Object.entries(counts),
    )[0];
  };

export const appearMoreThan =
  (n: number, equivalence: (str: string) => string) =>
  (elements: string[]): string[] => {
    const counts: Record<string, number> = {};
    const original: Record<string, string> = {};
    for (const element of elements) {
      const key = equivalence(element);
      original[key] = element;
      counts[key] = (counts[key] || 0) + 1;
    }
    return sort(
      Object.entries(counts)
        .filter(([, count]) => count > n)
        .map(([x]) => x),
    );
  };

export const topByCount =
  (n: number, equivalence: (str: string) => string) =>
  (elements: string[]): string[] => {
    const counts: Record<string, number> = {};
    const original: Record<string, string> = {};
    for (const element of elements) {
      const key = equivalence(element);
      original[key] = element;
      counts[key] = (counts[key] || 0) + 1;
    }
    const values = pipe(Object.values<number>, sort<number>, take<number>(n))(
      counts,
    );
    return sort(
      Object.entries(counts)
        .filter(([, count]) => values.includes(count))
        .map(([x]) => x),
    );
  };

export const equivalence: (s: string) => string = pipe(
  lowercase,
  replace(/\bthe\b/i, ""),
  trim([" ", ".", ",", "-"]),
);

export const replaceSmartQuotes: (s: string) => string = pipe(
  replace(/…/g, "..."),
  replace(/[‘’]/g, "'"),
  replace(/[“”]/g, '"'),
);

const replaceDigitNames: (s: string) => string = pipe(
  replace(/\bten\b/g, "10"),
  replace(/\bnine\b/g, "9"),
  replace(/\beight\b/g, "8"),
  replace(/\bseven\b/g, "7"),
  replace(/\bsix\b/g, "6"),
  replace(/\bfive\b/g, "5"),
  replace(/\bfour\b/g, "4"),
  replace(/\bthree\b/g, "3"),
  replace(/\btwo\b/g, "2"),
  replace(/\bone\b/g, "1"),
  replace(/\bzero\b/g, "0"),
);

export const removeDiacritics = (x: string): string =>
  // biome-ignore lint/suspicious/noMisleadingCharacterClass: seems to work i'm not sure
  x.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const allEmojis =
  /(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])/;

const addFlag = (flag: string) => ({ source, flags }: RegExp) =>
  new RegExp(
    source,
    flags.includes(flag) ? flags : (flags + flag).split("").sort().join(""),
  );

export const globalize: (re: RegExp) => RegExp = addFlag("g");

export const simplify: (x: string) => string = pipe(
  (x: string) => x.trim(),
  replaceSmartQuotes,
  lowercase,
  replaceDigitNames,
  replace(/\[.*\]/, ""),
  replace(/\{[^}]*\}/g, ""),
  replace(/[*:'"♪]/g, ""),
  replace(/[,.!?\n\-+]/g, " "),
  replace(/<[^>]+>/g, ""),
  replace(/\bdoctor\b/g, "dr"),
  removeDiacritics,
  replace(globalize(allEmojis), " "),
  replace(/\s+/g, " "),
  (x: string) => x.trim(),
);

const missingSpace = (x: string) => x.replace(/([a-z])([A-Z])/g, "$1 $2");

const removeNonSemanticDifferences: (s: string) => string = pipe(
  missingSpace,
  lowercase,
  simplify,
  replace(/\bthe\b\s*/g, ""),
);

export const approximateSemanticEquality = (x: string, y: string): boolean =>
  letIn(
    {
      xSimple: removeNonSemanticDifferences(x),
      ySimple: removeNonSemanticDifferences(y),
    },
    ({ xSimple, ySimple }) =>
      letIn(
        xSimple.length >= ySimple.length
          ? [xSimple, ySimple]
          : [ySimple, xSimple],
        ([longer, shorter]) =>
          nonempty(
            fuzzySearch(
              longer,
              shorter,
              Math.round(0.2 * shorter.length),
            ),
          ),
      ),
  );

export const isStopWord: (word: string) => boolean = pipe(
  simplify,
  includedIn(stopWords),
);

export const quotedTexts = (input: string): string[] => {
  const regex = /"([^"]*)"/g;
  const matches = input.match(regex);
  return matches ? matches.map((match) => match.slice(1, -1)) : [];
};

export const concatRegexp = (x: RegExp, y: RegExp): RegExp =>
  new RegExp(x.source + y.source, combineFlags(x, y));

export const regexpEntireString = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`^${source}$`, flags);

const combineFlags = (x: RegExp, y: RegExp) =>
  (x.flags + y.flags)
    .split("")
    .sort()
    .join("")
    .replace(/(.)(?=.*\1)/g, "");

export const stringToRegexp = (x: string): RegExp =>
  new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

export const caseInsensitive: (re: RegExp) => RegExp = addFlag("i");

export const regExpOr = (x: RegExp, y: RegExp): RegExp =>
  new RegExp(
    `(?:${bracketIfNeeded(x.source)}|${bracketIfNeeded(y.source)})`,
    combineFlags(x, y),
  );

export const selectionGroup = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`(${source})`, flags);

const bracketIfNeeded = (s: string): string =>
  (s.startsWith("(") && s.endsWith(")")) ||
    (s.startsWith("[") && s.endsWith("]"))
    ? s
    : `(?:${s})`;

export const optional = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`${bracketIfNeeded(source)}?`, flags);

export const zeroOrMore = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`${bracketIfNeeded(source)}*`, flags);

export const oneOrMore = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`${bracketIfNeeded(source)}+`, flags);

export const regexpTimes = (
  min: number,
  max: number,
  { source, flags }: RegExp,
): RegExp => new RegExp(`${bracketIfNeeded(source)}{${min},${max}}`, flags);

const namePrefix = ["ms", "mrs", "mr", "dr", "prof"]
  .map((x) => new RegExp(`${x}\\.?`))
  .map(caseInsensitive)
  .reduce(regExpOr);

const nameSuffix = ["sr", "jr"]
  .map((x) => new RegExp(`${x}\\.?`))
  .map(caseInsensitive)
  .reduce(regExpOr);

const personName = [
  optional(concatRegexp(namePrefix, /\s/)),
  regexpTimes(0, 4, /'?[A-Z][\w-]*\.?'?\s/),
  regExpOr(/[\w-]+/, concatRegexp(nameSuffix, /\s/)),
].reduce(concatRegexp);

const hyphen = /[―-]/;

const plurality = /s|ים|ות/i;

export const negativeLookBehind = ({ source, flags }: RegExp): RegExp =>
  new RegExp(`(?<!${source})`, flags);

// Safari < 16.4 throws on lookbehind, crashing the whole bundle at import time,
// so a prefix not preceded by a letter is written as `(?:^|[^…])` rather than
// with lookbehind. All usages of `boundry` are boolean (full match or `.test`),
// so consuming the preceding character is unobservable.
const hebrewPrepositionalLetters = "הולב".split("").map((prefix) =>
  new RegExp(`(?:^|[^א-תa-zA-Z])${prefix}`)
).reduce(regExpOr);

// \b doesn't work for non ascii
const startBoundary: RegExp = [
  /[_@.-\s:/[\]?&%$#=*,!()]/,
  /^/,
  hebrewPrepositionalLetters,
  allEmojis,
].reduce(regExpOr);

const endBoundary: RegExp = [
  /[_@.-\s:/[\]?&%$#=*,!()]/,
  /$/,
  allEmojis,
  plurality,
].reduce(regExpOr);

const boundry = endBoundary;

const speaker = [optional(hyphen), personName, /\s?:/, boundry].reduce(
  concatRegexp,
);

const speakerInEnd = [hyphen, /\s*/, personName, /$/].reduce(concatRegexp);

const isSentenceBreak = (text: string, whitespaceIndex: number): boolean =>
  /[,!.?:]/.test(text[whitespaceIndex - 1]) &&
  !(
    whitespaceIndex >= 4 && /\w/.test(text[whitespaceIndex - 4]) &&
    text[whitespaceIndex - 3] === "." && /\w/.test(text[whitespaceIndex - 2])
  ) &&
  !(
    whitespaceIndex >= 3 && /[A-Z]/.test(text[whitespaceIndex - 3]) &&
    /[a-z]/.test(text[whitespaceIndex - 2]) &&
    text[whitespaceIndex - 1] === "."
  );

// Equivalent to splitting on whitespace preceded by punctuation, except after
// abbreviations like "e.g." or "Dr.", but written without lookbehind because
// Safari < 16.4 throws on it, crashing the whole bundle at import time.
export const splitSentences = (text: string): string[] => {
  const sentences = [];
  let start = 0;
  for (let i = 1; i < text.length; i++) {
    if (/\s/.test(text[i]) && isSentenceBreak(text, i)) {
      sentences.push(text.slice(start, i));
      start = i + 1;
    }
  }
  sentences.push(text.slice(start));
  return sentences;
};

export const matchesRegexp = (r: RegExp) => (txt: string): boolean =>
  r.test(txt);

export const cleanSpeakers: (s: string) => string = pipe(
  splitSentences,
  remove(pipe(trimWhitespace, matchesRegexp(regexpEntireString(speaker)))),
  join(" "),
  replace(/\s+/g, " "),
  replace(speakerInEnd, ""),
  trimWhitespace,
);

export const ngramsOfAtLeastNWords = (n: number) => (s: string): string[] => {
  const words = s.split(" ");
  const ngrams: string[] = [];
  for (let i = 0; i <= words.length - n; i++) {
    for (let j = i + n; j <= words.length; j++) {
      ngrams.push(words.slice(i, j).join(" "));
    }
  }
  return ngrams;
};

export const wholeWord = ({ source, flags }: RegExp): RegExp =>
  new RegExp(
    `(^|${startBoundary.source})${source}($|${endBoundary.source})`,
    flags,
  );

const containsPhrase = (str: string) => (re: RegExp) => re.test(str);
const strToRegexp = (s: string) => new RegExp(s);

const kwInText = (x: string) =>
  pipe(simplify, strToRegexp, wholeWord, containsPhrase(simplify(x)));

export const someKewyordMatches =
  (keywords: string[]) => (x: string): boolean => keywords.some(kwInText(x));

const removeEmails: (x: string) => string = replace(
  /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g,
  "",
);

const extractUrls = (text: string) => {
  const urlRegex =
    /\b(?:https?:\/\/|ftp:\/\/)?[\w.-]+\.[a-z]{2,}(?:\/[\w\-._~:/?#[\]@!$&'()*+,;=%]*)?\b/gi;
  return text.match(urlRegex) || [];
};

export const urlsInText: (text: string) => [] | RegExpMatchArray = (
  x: string,
) => extractUrls(removeEmails(x).replace(/\b[^\s]+.(jpg|png|jpeg)\b/g, ""));

type Keywords = { keywords: string[]; antiKeywords?: string[] };

type ValueToKeywords<T extends number | string | symbol> = Record<
  T,
  Keywords
>;

type PredicateAndValue<T> = [(txt: string) => boolean, T];

const keywordMatchers = <T extends number | string | symbol>(
  valuesAndKeywords: ValueToKeywords<T>,
) =>
  (Object.entries(valuesAndKeywords) as [T, Keywords][]).map(
    (
      [value, { keywords, antiKeywords }]: [T, Keywords],
    ): PredicateAndValue<T> => [
      alljuxt(
        someKewyordMatches(keywords),
        complement(someKewyordMatches(antiKeywords ?? [])),
      ),
      value,
    ],
  );
export const triggerByText: <T extends number | string | symbol>(
  x: ValueToKeywords<T>,
) => (text: string) => T[] = <T extends number | string | symbol>(
  x: ValueToKeywords<T>,
) =>
  pipe(
    keywordMatchers<T>,
    (matcher: PredicateAndValue<T>[]): (text: string) => T[] =>
      // @ts-expect-error pipe typing doesn't handle generics
      pipe(
        (text) => matcher.filter(([predicate]) => predicate(text)),
        map(([, value]) => value),
      ),
  )(x);

export const telegramHandlesInText = (x: string): string[] =>
  letIn(
    regExpOr(
      /.*\B@((?=\w{5,32}\b)[a-zA-Z0-9]+(?:_[a-zA-Z0-9]+)*).*/,
      /t.me\/(\w{4,})/,
    ).exec(x),
    (match) => match?.[1] ? [match[1]] : [],
  );

const minSecretLength = 20;

// `=` only appears as base64 padding at the end, never interior/leading, so an
// assignment like `token=<uuid>` splits rather than being swallowed whole.
const secretChars = /^[A-Za-z0-9_\-+/.~]+={0,2}$/;

const characterClasses = (token: string) =>
  [/[a-z]/, /[A-Z]/, /[0-9]/].filter((re) => re.test(token)).length;

const commonWebTerms = new Set([
  "http",
  "https",
  "com",
  "org",
  "net",
  "www",
  "gov",
  "edu",
  "html",
  "htm",
  "php",
  "js",
  "css",
  "google",
  "site",
]);

const isWordLike = (s: string): boolean =>
  s.length >= 2 &&
  /^[A-Z]?[a-z]+$/.test(s) &&
  /[aeiouy]/i.test(s) &&
  !/[bcdfghjklmnpqrstvwxz]{6,}/i.test(s);

const isAllCapsWord = (s: string): boolean =>
  /^[A-Z]{2,5}$/.test(s) ||
  (s.length >= 2 &&
    s.length <= 12 &&
    /^[A-Z]+$/.test(s) &&
    /[AEIOUY]/.test(s) &&
    !/[BCDFGHJKLMNPQRSTVWXZ]{5,}/.test(s));

const isKnownWord = (word: string): boolean =>
  commonWebTerms.has(word.toLowerCase()) || isWordLike(word);

const isPureCamelWord = (p: string): boolean =>
  /^[A-Z]{2,5}$/.test(p) || isWordLike(p);

const isShortLowerAbbrev = (s: string): boolean => /^[a-z]{1,4}$/.test(s);

const isShortAcronym = (p: string): boolean =>
  isShortLowerAbbrev(p) || /^[A-Z][a-z]{1,3}$/.test(p);

const isWordPlusDigits = (s: string): boolean =>
  letIn(
    /^([A-Za-z]+)(\d{1,3})$/.exec(s),
    (m) =>
      m
        ? /^[A-Z][a-z]{0,3}$/.test(m[1]) ||
          /^[a-z]{1,3}$/.test(m[1]) ||
          /^[A-Z]{2,5}$/.test(m[1]) ||
          (m[1].length <= 10 && isWordLike(m[1])) ||
          /^[A-Z]{2}[a-z]{2,6}$/.test(m[1])
        : false,
  );

const isShortTechLabel = (s: string): boolean =>
  s.length <= 12 &&
  !/^[0-9a-f]{6,}$/i.test(s) &&
  (isWordPlusDigits(s) ||
    /^[A-Za-z]\d{1,2}[a-z]{1,3}$/.test(s) ||
    /^[A-Za-z][a-z]{1,6}\d[a-z]{2,6}$/.test(s));

const isAuxCamelPart = (p: string): boolean =>
  /^[A-Z]$/.test(p) || isShortAcronym(p) || isShortTechLabel(p);

const isLongWord = (p: string): boolean => p.length >= 3 && isWordLike(p);

const isCamelCaseIdentifier = (token: string): boolean => {
  if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(token)) return false;
  const parts = token
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(" ");
  if (parts.length < 2) return false;
  if (parts.every(isPureCamelWord)) return true;
  if (!parts.every((p) => isPureCamelWord(p) || isAuxCamelPart(p))) {
    return false;
  }
  const pureCount = parts.filter(isPureCamelWord).length;
  const auxCount = parts.length - pureCount;
  const allCapsCount = parts.filter((p) => /^[A-Z]{2,5}$/.test(p)).length;
  if (allCapsCount > 1) return false;
  const wordChars = parts.filter(isLongWord).reduce((n, p) => n + p.length, 0);
  if (wordChars < token.length * 0.5) return false;
  if (parts.length === 2) {
    return parts.some((p) => p.length >= 4 && isWordLike(p)) && auxCount === 1;
  }
  const longWordCount = parts.filter(isLongWord).length;
  return longWordCount >= 2 && auxCount <= 2;
};

const isSlugWord = (s: string): boolean =>
  isKnownWord(s) || isAllCapsWord(s) || isCamelCaseIdentifier(s);

const isNumericSegment = (s: string): boolean => /^\d+$/.test(s);

const isUuid = (token: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);

const isLongRandomSegment = (s: string): boolean =>
  s.length >= 12 && (characterClasses(s) >= 2 || /^[0-9a-f]{12,}$/i.test(s));

// A human-readable slug or file path (e.g. `p2b-social-media-scraper`,
// `src/forwardedLinkPreview.test.ts`, `DEAD_Night_and_the_DEAD_Ruck`, or
// `call_5481615874592116866`) is a run of dictionary words, short lowercase
// abbreviations/extensions, and/or pure-decimal IDs joined by separators. Real
// secrets are random, so their separated parts contain high-entropy
// alphanumeric/hex segments rather than dictionary words or plain counters.
const dictionarySlug = (token: string): boolean => {
  if (token.includes("+") || isUuid(token)) return false;
  if (isKnownWord(token) || isCamelCaseIdentifier(token)) return true;
  const normalized = token.startsWith("~/") ? token.slice(2) : token;
  return letIn(
    normalized.split(/[-_.:/]+/).filter((s) => s.length > 0),
    (segments) => {
      if (segments.length < 2) return false;
      const wordCount = segments.filter(isSlugWord).length;
      if (wordCount === 0) return false;
      const nonWordOrNumeric = segments.filter(
        (s) => !isSlugWord(s) && !isNumericSegment(s) && !isShortLowerAbbrev(s),
      );
      if (nonWordOrNumeric.length === 0) return true;
      if (
        nonWordOrNumeric.length === 1 &&
        !isLongRandomSegment(nonWordOrNumeric[0])
      ) {
        return wordCount >= 2 || isShortTechLabel(nonWordOrNumeric[0]);
      }
      return (
        wordCount >= 2 &&
        nonWordOrNumeric.length <= 2 &&
        nonWordOrNumeric.every(isShortTechLabel)
      );
    },
  );
};

const shannonEntropy = (token: string): number => {
  const counts: Record<string, number> = {};
  for (const c of token) counts[c] = (counts[c] || 0) + 1;
  return Object.values(counts).reduce((sum, count) => {
    const p = count / token.length;
    return sum - p * Math.log2(p);
  }, 0);
};

// A provider-agnostic guess of whether a bare token is a credential/secret:
// a long, whitespace-free run of token characters that carries enough entropy
// and character-class variety to be machine-generated rather than prose.
export const looksLikeSecret = (token: string): boolean =>
  token.length >= minSecretLength &&
  !token.includes("://") &&
  secretChars.test(token) &&
  !dictionarySlug(token) &&
  (characterClasses(token) >= 2 || /^[0-9a-f]{32,}$/i.test(token)) &&
  shannonEntropy(token) >= 3;

const tokenPattern = /[A-Za-z0-9_\-+/.~]{20,}={0,2}/g;

const nonAsciiLetterOrMark = /[\p{L}\p{M}]/u;

const touchesNonAsciiWord = (text: string, { start, end }: RegExpMatch) =>
  (start > 0 && nonAsciiLetterOrMark.test(text[start - 1])) ||
  (end < text.length && nonAsciiLetterOrMark.test(text[end]));

const urlSpanPattern =
  /\b(?:(?:(?:https?:\/\/|ftp:\/\/)(?:localhost(?::\d+)?|[\w.-]+\.[a-z]{2,}(?::\d+)?)|(?:www\.[\w.-]+\.[a-z]{2,}(?::\d+)?))(?:[/?#][^\s<>"']*)?|(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}(?::\d+)?(?:[/?#][^\s<>"']*))/gi;

const overlaps = (a: FuzzyMatch) => (b: FuzzyMatch) =>
  a.start < b.end && b.start < a.end;

export const secretsInText = (text: string): FuzzyMatch[] =>
  letIn(
    regExpLocations(urlSpanPattern, text),
    (urls) =>
      regExpLocations(tokenPattern, text).filter((match) =>
        !urls.some(overlaps(match)) &&
        !touchesNonAsciiWord(text, match) &&
        looksLikeSecret(text.slice(match.start, match.end))
      ),
  );

export const redactSecrets =
  (replacer: (secret: string) => string) => (text: string): string =>
    secretsInText(text)
      .reverse()
      .reduce(
        (result, { start, end }) =>
          result.slice(0, start) + replacer(result.slice(start, end)) +
          result.slice(end),
        text,
      );
