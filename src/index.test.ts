import { each, type Func } from "gamla";
import { assertEquals } from "jsr:@std/assert";
import indexSource from "./index.ts" with { type: "text" };
import {
  approximateSemanticEquality,
  capitalizedPrefix,
  capitalizedSuffix,
  cleanSpeakers,
  looksLikeSecret,
  matchesRegexp,
  ngramsOfAtLeastNWords,
  prefixesWithSuffix,
  quotedTexts,
  redactSecrets,
  regexpEntireString,
  regexpTimes,
  secretsInText,
  simplify,
  someKewyordMatches,
  splitSentences,
  suffixesWithPrefix,
  telegramHandlesInText,
  urlsInText,
  wholeWord,
} from "./index.ts";

const testFn = <F extends Func>(name: string, f: F) =>
  each(([args, result]: [Parameters<F>, ReturnType<F>]) =>
    Deno.test(`${name}: ${JSON.stringify(args).substring(0, 10)}`, () =>
      assertEquals(f(...args), result))
  );

const testUnaryFn =
  <F extends Func>(name: string, f: F) =>
  (cases: [Parameters<F>[0], ReturnType<F>][]) =>
    testFn(name, f)(cases.map(([x, y]) => [[x] as Parameters<F>, y]));

testUnaryFn("hebrew kw matching", someKewyordMatches(["בדסמ"]))([
  ["חוזרים ליסודות בהרצאת “מבוא לבדסמ” במענטש, ב-15/01/24", true],
  ["בדסמ+", true],
  ["בדסמ🔥", true],
]);

testUnaryFn("plurality", someKewyordMatches(["talk"]))([
  ["talks", true],
  ["talk", true],
  ["stalk", false],
]);

testUnaryFn("plurality not prefix", someKewyordMatches(["port"]))([
  ["sport", false],
  ["port", true],
  ["ports", true],
]);

testUnaryFn("wholeword", (x) => (wholeWord(/נתי/)).test(x))([
  ["הבנתי", false],
  ["ונתי", true],
]);

testFn(
  "prefixesWithSuffix",
  prefixesWithSuffix,
)([
  [[/\s+clip/gi, "hello"], []],
  [
    [
      /\s+clip/gi,
      "APOCALYPSE NOW Clip - Smell of Napalm in the Morning (1979) Robert Duvall JoBlo Movie Clips 5.77M subscribers Subscribe Subscribed 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 1...",
    ],
    [
      "APOCALYPSE NOW",
      "APOCALYPSE NOW Clip - Smell of Napalm in the Morning (1979) Robert Duvall JoBlo Movie",
    ],
  ],
  [
    [
      /\s+\(\d\d\d\d\)/gi,
      "Uncle Ben : Remember, with great power comes great responsibility (scene) - Spider-Man (2002) Movie CLIP [1080p HD]TM & © Sony (2002)Fair use.Copyright Discl...",
    ],
    [
      "Uncle Ben : Remember, with great power comes great responsibility (scene) - Spider-Man",
      "Uncle Ben : Remember, with great power comes great responsibility (scene) - Spider-Man (2002) Movie CLIP [1080p HD]TM & © Sony",
    ],
  ],
]);

Deno.test("suffixesWithPrefix", () =>
  assertEquals(suffixesWithPrefix(/from\s+/gi, "from the matrix"), [
    "the matrix",
  ]));

Deno.test("capitalizedSuffix", () => {
  assertEquals(
    capitalizedSuffix(
      "Uncle Ben : Remember, with great power comes great responsibility (scene) - Spider-Man",
    ),
    "Spider-Man",
  );
});
Deno.test("capitalizedPrefix", () => {
  assertEquals(
    capitalizedPrefix(
      "Jerry Maguire with a subscription on Peacock, rent on Amazon Prime Video, Vudu, Apple TV, or buy on Amazon Prime Video, Vudu, Apple TV.",
    ),
    "Jerry Maguire",
  );
});

Deno.test("quotedTexts", () => {
  assertEquals(
    quotedTexts(
      'the movie "the matrix" is pretty good i remember the quote "i know kung fu"',
    ),
    ["the matrix", "i know kung fu"],
  );
});

testFn(
  "approximateSemanticEquality",
  approximateSemanticEquality,
)([
  [["Snow White and theSeven Dwarfs", "Snow White and the Seven Dwarfs"], true],
  [
    [
      "The Lord of the Rings: The Fellowship of the Ring",
      "Lord of The Rings - Fellowship of The Ring",
    ],
    true,
  ],
  [["judge dred", "judge dredd"], true],
  [["judge dred", "Judgg Dredd"], true],
  [["MobLand", "G O R A"], false],
  [["abcdef", "ghijkl"], false],
  [["a name with more words", "a name"], false],
  [["a name", "a name with more words"], false],
]);

testUnaryFn(
  "cleanSpeakers",
  cleanSpeakers,
)([
  [
    "Anthony 'Tony' Soprano Sr. : You know where I was yesterday when you called? Dr Jennifer Melfi : I don't know. Anthony 'Tony' Soprano Sr. : I was outside a whorehouse, while a guy that works for me was inside beating the shit out of a guy that owes me money. Broke his arm. Put a bullet in his kneecap. Dr Jennifer Melfi : How'd that make you feel? Anthony 'Tony' Soprano Sr. : Wished it was me in there. Dr Jennifer Melfi : Giving the beating or taking it?",
    "You know where I was yesterday when you called? I don't know. I was outside a whorehouse, while a guy that works for me was inside beating the shit out of a guy that owes me money. Broke his arm. Put a bullet in his kneecap. How'd that make you feel? Wished it was me in there. Giving the beating or taking it?",
  ],
  [
    "Neil Clarke : I can do ANYTHING! Okay... bu... but... what do I *really* want?  Neil Clarke : GIVE ME A REALLY BIG DICK!  Neil Clarke : Augh! ouch! NOT *THAT* BIG! Obviously! Dick, return to your old size!  Neil Clarke : Agh! Ah... Ok. Um... Let me have a penis that women find exciting!  Neil Clarke : Yeah, it's good, yeah. Could I have it white?",
    "I can do ANYTHING! Okay... bu... but... what do I *really* want? GIVE ME A REALLY BIG DICK! Augh! ouch! NOT *THAT* BIG! Obviously! Dick, return to your old size! Agh! Ah... Ok. Um... Let me have a penis that women find exciting! Yeah, it's good, yeah. Could I have it white?",
  ],
  [
    "Roy 'Tin Cup' McAvoy : Sex and golf are the two things you don't have to be good at to enjoy",
    "Sex and golf are the two things you don't have to be good at to enjoy",
  ],
  [
    "Mr. Darcy: You must know... surely, you must know it was all for you. You are too generous to trifle with me. I believe you spoke with my aunt last night, and it has taught me to hope as I'd scarcely allowed myself before. If your feelings are still what they were last April, tell me so at once. My affections and wishes have not changed, but one word from you will silence me forever. If, however, your feelings have changed, I will have to tell you: you have bewitched me, body and soul, and I love--I love--I love you. I never wish to be parted from you from this day on.",
    "You must know... surely, you must know it was all for you. You are too generous to trifle with me. I believe you spoke with my aunt last night, and it has taught me to hope as I'd scarcely allowed myself before. If your feelings are still what they were last April, tell me so at once. My affections and wishes have not changed, but one word from you will silence me forever. If, however, your feelings have changed, I will have to tell you: you have bewitched me, body and soul, and I love--I love--I love you. I never wish to be parted from you from this day on.",
  ],
  [
    "Mr. Collins : Charlotte, come here. Charlotte Lucas : Has the pig escaped again?  Charlotte Lucas : Oh. It's Lady Catherine.",
    "Charlotte, come here. Has the pig escaped again? Oh. It's Lady Catherine.",
  ],
  [
    "Rachel : See? Unisex. Joey : Maybe *you* need sex. I just had it a few days ago. Rachel : No, Joey, U-N-I-sex. Joey : I wouldn't say no to that.",
    "See? Unisex. Maybe *you* need sex. I just had it a few days ago. No, Joey, U-N-I-sex. I wouldn't say no to that.",
  ],
  [
    `Ant-Man :  Oh, you're going to have to take this to the shop. Iron Man : Who's speaking? Ant-Man : It's your conscience. We don't talk a lot these days.`,
    `Oh, you're going to have to take this to the shop. Who's speaking? It's your conscience. We don't talk a lot these days.`,
  ],
  [
    "Han Solo :  Uh, everything's under control. Situation normal. Voice : What happened? Han Solo :  Uh, we had a slight weapons malfunction, but uh... everything's perfectly all right now. We're fine. We're all fine here now, thank you. How are you? Voice : We're sending a squad up. Han Solo : Uh, uh... negative, negative. We had a reactor leak here now. Give us a few minutes to lock it down. Large leak, very dangerous. Voice : Who is this? What's your operating number? Han Solo : Uh...  Han Solo :  Boring conversation anyway. LUKE, WE'RE GONNA HAVE COMPANY!",
    "Uh, everything's under control. Situation normal. What happened? Uh, we had a slight weapons malfunction, but uh... everything's perfectly all right now. We're fine. We're all fine here now, thank you. How are you? We're sending a squad up. Uh, uh... negative, negative. We had a reactor leak here now. Give us a few minutes to lock it down. Large leak, very dangerous. Who is this? What's your operating number? Uh... Boring conversation anyway. LUKE, WE'RE GONNA HAVE COMPANY!",
  ],
  [
    'Jake Sully: Neytiri calls me skxawng. It means "moron."',
    'Neytiri calls me skxawng. It means "moron."',
  ],
  [
    '"Jesus! Did I SAY that? Or just think it? Was I talking? Did they hear me? I glanced over at my attorney, but he seemed oblivious…"― Hunter S. Thompson',
    '"Jesus! Did I SAY that? Or just think it? Was I talking? Did they hear me? I glanced over at my attorney, but he seemed oblivious…"',
  ],
]);

testUnaryFn(
  "ngramsOfAtLeastNWords",
  ngramsOfAtLeastNWords(2),
)([
  [
    "hello this is dog",
    [
      "hello this",
      "hello this is",
      "hello this is dog",
      "this is",
      "this is dog",
      "is dog",
    ],
  ],
]);

testUnaryFn("simplify", simplify)([
  ["M*A*S*H", "mash"],
  ["Israël", "israel"],
  ["MASSIMO 🇫🇷", "massimo"],
]);

testUnaryFn(
  "times",
  matchesRegexp(regexpEntireString(regexpTimes(1, 3, /a/))),
)([
  ["aa", true],
  ["aaaa", false],
]);

testUnaryFn("urlsInText", urlsInText)([
  [
    `Micro production
hahev11@walla.com


מקום

ישראל
תגיות`,
    [],
  ],
  [
    ` 
  מתלבט.ת? בוא.י נדבר
  להרשמה
  IMG_6773.jpg
  שמחה שבחרת להצטרף אלינו :)
  מיד אחרי ההרשמה יפתח עבורך דף תשלום
  שם מלא
  טלפון
  מייל another-image.jpg`,
    [],
  ],
  [
    `🌵מקומות אחרונים לריטריט בשישי הקרוב!! ריטריט יום ADAMA- חזרה לשלווה הפנימית, היטענות בכוחות ומשאבים עם שירי לבני 🌼

הזדמנות אחרונה להצטרף לריטריט של יום אחד, שיאפשר לנו לחזור פנימה חזרה לסנטר שלנו, לשקט הפנימי שקצת הלך לאיבוד בתקופה הזאת. לקחת פסק זמן מהכל ופשוט לבחור רגע בעצמנו 

🌼 מדיטציה ודמיון מודרך 
🌼 תקשורת מקרבת 
🌼 כלים לוויסות מערכת העצבים 
🌼 הקשבה לגוף 
🌼זימון ובריאת מציאות 
🌼מגע מקרקע 
🌼 אנשים ממש ממש טובים 😍

סטודיו נעים, מרווח ובמיקום מדהים במרכז תל אביב, 
שלווה אורבנית 🌬️

* הריטריט מתאים לכל גיל, מתחילים ומנוסים כאחד 

יום שישי הקרוב 3.5// 11:00-17:00 // בית להיוולד מחדש, תל אביב
 
לעמוד הנחיתה עם כל הפרטים >> Shiri-livny.com/adamaretreat


✧✧✧✧✧

רוצה לדעת לפני כולם מה קורה?
להצטרפות לקבוצות של מה קורה היום? >> makorehayom.info/48YR0Sw`,
    ["Shiri-livny.com/adamaretreat", "makorehayom.info/48YR0Sw"],
  ],
  ["מחר ה-3.7 ב-21:00 בתל אביב", []],
  ["", []],
  [
    "https://arabcollege.lineapp.co.il/p/%D7%94%D7%9E%D7%A1%D7%A2_%D7%94%D7%9E%D7%95%D7%A4%D7%9C%D7%90_%D7%9C%D7%A2%D7%95%D7%9C%D7%9D_%D7%94%D7%90%D7%92%D7%93%D7%95%D7%AA-_%D7%91%D7%9C%D7%98_%D7%99%D7%A8%D7%95%D7%9C%D7%A9%D7%99%D7%9D",
    ["https://arabcollege.lineapp.co.il/p/%D7%94%D7%9E%D7%A1%D7%A2_%D7%94%D7%9E%D7%95%D7%A4%D7%9C%D7%90_%D7%9C%D7%A2%D7%95%D7%9C%D7%9D_%D7%94%D7%90%D7%92%D7%93%D7%95%D7%AA-_%D7%91%D7%9C%D7%98_%D7%99%D7%A8%D7%95%D7%9C%D7%A9%D7%99%D7%9D"],
  ],
  [
    "https://gigtickets.co.il/il//eid/101",
    ["https://gigtickets.co.il/il//eid/101"],
  ],
]);

testUnaryFn("telegram handlers", telegramHandlesInText)([
  ["", []],
  ["john@gmail.com", []],
  ["my telegram handle is @jonny", ["jonny"]],
]);

// Assembled at runtime so real secret scanners don't flag these fixtures.
const fakeToken = ["Z9x", "Q12pLm3n", "OpQrStUv", "WxYz0123", "456789Ab"].join(
  "",
);
const fakeHex = ["9bdef048", "4aa04b49", "8855a54c", "2d4ec039", "abcd1234"]
  .join("");

testUnaryFn("looksLikeSecret", looksLikeSecret)([
  // machine-generated tokens
  [fakeToken, true],
  [fakeHex, true],
  ["Ab3-" + fakeToken + "-9Zx", true],
  ["MIIEpAIBAAKCAQEA0Z3VS5JJcds3xfn/ygWyF", true],
  [["skLive99", "aBcDeFgH", "iJkLmNoP", "qRsTuVwX"].join(""), true],
  // natural language / short / low entropy — not secrets
  ["hello", false],
  ["supercalifragilisticexpialidocious", false],
  ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", false],
  ["1234567890123456789012345", false],
  ["this_is_a_normal_variable_name", false],
  // dashed dictionary-word slugs (e.g. package/repo names) are not secrets,
  // even when a numeric prefix adds a second character class
  ["p2b-social-media-scraper", false],
  ["some-long-dashed-package-name", false],
  ["site:https://google.com", false],
  ["Schreibwaren-Paradies", false],
  ["Schreibwarenparadies", false],
  ["Geschwindigkeitsbegrenzung", false],
  ["Wahrscheinlichkeitstheorie", false],
  ["Kiyosumi-shirakawa/Monzen-nakacho", false],
  ["Bachelor/Bachelorette", false],
  ["Shirts/T-Shirts/Tops", false],
  ["contactWhatsAppNumber", false],
  ["viewOnceMessageV2Extension", false],
  ["encodeBase64UrlString", false],
  ["createOAuth2ClientToken", false],
  ["computeSha256HexDigest", false],
  ["Halloumi/Tofu/Paneer", false],
  ["Bulgarian/Feta/Tzfatit", false],
  ["Nakano/Koenji/Suginami", false],
  ["Arashiyama/Kiyomizu-dera", false],
  // wiki anchor slugs with repeated ALL-CAPS words are not secrets
  ["DEAD_Night_and_the_DEAD_Ruck", false],
  ["The_USA_and_NATO_Summit_Report", false],
  ["Episode_12_All_DEAD_Attack", false],
  // word + pure-decimal identifiers (e.g. LLM tool call / scratch pad IDs)
  ["call_5481615874592116866", false],
  ["call_17189478162901892897", false],
  ["summary-1795161954974-1795162027135", false],
  // source file paths and camelCase identifiers with short acronyms/extensions
  ["src/sourceCoverage.ts", false],
  ["src/forwardedLinkPreview.test.ts", false],
  ["src/whatsappGroups.ts", false],
  ["src/prompt2bot.test.ts", false],
  ["web/src/components/EventSwiper.tsx", false],
  ["backend/src/securityAudit.test.ts", false],
  ["backend/src/ssrfGuard.ts", false],
  ["scripts/cleanBadEventsInDb.ts", false],
  ["scripts/cleanF0moLinksFromDb.ts", false],
  ["e2e/mocks/instant-ws.ts", false],
  ["cmd/server/httpHandler.rs", false],
  ["~/src/sourceCoverage.ts", false],
  ["src/veryLongModuleName.d.ts", false],
  ["src/auth/jwtVerifier.ts", false],
  ["src/v2/userController.ts", false],
  ["src/i18n/translations.ts", false],
  ["formatHttpResponseBody", false],
  ["verifyJwtAccessToken", false],
  // real secrets with dashes/underscores/slashes must still be caught
  ["0fee62d3-16cc-4e06-8e88-a88547d668bc", true],
  ["12345678-1234-4321-8901-abcdefabcdef", true],
  [
    ["xoxb", "123456789012", "123456789012", "AbCdEfGhIjKlMnOpQrStUvWx"].join(
      "-",
    ),
    true,
  ],
  [["my", "api", "key", fakeToken].join("-"), true],
  [["ghp", "16C7e42F292c6912E7710c838347Ae178B4a"].join("_"), true],
  [["sk", "proj", "AbCdEfGhIjKlMnOpQrStUvWxYz012345"].join("-"), true],
  [["sk", "live", "a1b2c3d4e5f6g7h8i9j0"].join("_"), true],
  [["wJalrXUtnFEMI", "K7MDENG", "bPxRfiCYEXAMPLEKEY"].join("/"), true],
  [["tok", "9a8b7c6d", "1e2f3a4b"].join("-"), true],
]);

testUnaryFn(
  "secretsInText finds a token anywhere",
  (x: string) => secretsInText(x).length,
)([
  [`here is my key ${fakeToken} ok`, 1],
  ["no secrets here just words and words", 0],
  [`two ${fakeToken} and ${fakeHex}`, 2],
  [`https://example.com/very/long/path/to/resource/${fakeToken}`, 0],
  [`check https://api.github.com/repos/uriva/silly-nlp/${fakeHex} out`, 0],
  [`site:https://google.com`, 0],
  [`token in url https://x.io/${fakeToken} but ${fakeHex} is bare`, 1],
  [`token in url x.io/${fakeToken} but ${fakeHex} is bare`, 1],
  ["פרטים: f0mo.com/event/4620299f61", 0],
  [
    '<a href="https://f0mo.com/event/fbf44dc878">פרטים - f0mo.com/event/fbf44dc878</a>',
    0,
  ],
  [
    "link: view-chat.com/conversation/c629e5f7-ea23-426c-aace-7ebe5e569f24#80320bf5-7a14-4f7c-80cc-8ed698a27b2e",
    0,
  ],
  [
    "check github.com/uriva/silly-nlp/commit/4abee4e4ac45d3c23134153e4624564aca156ffb",
    0,
  ],
  [
    "https://shop.super-pharm.co.il/electricity-and-electronics/monitors-and-sound/sound-projectors/מקרן-קול-2-1-כולל-סאבוופר-אלחוטי-Premier-פרימייר-PS622/p/mp-00558025",
    0,
  ],
  ["in einer edlen Steampunk-Atmosphäre – faszinierend", 0],
  ["das Schreibwaren-Paradies Itoya", 0],
  ["das Schreibwarenparadies Itoya", 0],
]);

testUnaryFn(
  "redactSecrets replaces detected tokens",
  redactSecrets(() => "[redacted]"),
)([
  [`key ${fakeToken} done`, "key [redacted] done"],
  ["nothing to hide here", "nothing to hide here"],
  ["פרטים: f0mo.com/event/4620299f61", "פרטים: f0mo.com/event/4620299f61"],
  [
    '<a href="https://f0mo.com/event/fbf44dc878">פרטים - f0mo.com/event/fbf44dc878</a>',
    '<a href="https://f0mo.com/event/fbf44dc878">פרטים - f0mo.com/event/fbf44dc878</a>',
  ],
  [
    "Wrapped in viewOnceMessageV2 or viewOnceMessageV2Extension before calling downloadMediaMessage on WhiskeySockets/Baileys.",
    "Wrapped in viewOnceMessageV2 or viewOnceMessageV2Extension before calling downloadMediaMessage on WhiskeySockets/Baileys.",
  ],
  [
    "[1.8 DEAD Night and the DEAD Ruck](#DEAD_Night_and_the_DEAD_Ruck)",
    "[1.8 DEAD Night and the DEAD Ruck](#DEAD_Night_and_the_DEAD_Ruck)",
  ],
  [
    'read_scratch_file({"id": "call_5481615874592116866", "grep": "Attack"})',
    'read_scratch_file({"id": "call_5481615874592116866", "grep": "Attack"})',
  ],
  [
    "including 7/7 new tests in src/forwardedLinkPreview.test.ts and src/sourceCoverage.ts",
    "including 7/7 new tests in src/forwardedLinkPreview.test.ts and src/sourceCoverage.ts",
  ],
]);

// The pre-0.2.5 splitter, kept here as the reference implementation. It relies
// on lookbehind, which Safari < 16.4 cannot parse.
const lookbehindSplitSentences = (s: string): string[] =>
  s.split(/(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=[,!.?:])\s/);

const sentenceSplitInputs = [
  "Mr. Darcy walked. He talked.",
  "e.g. this and that. Next sentence.",
  "Dr. Smith arrived. She left.",
  "a.b! what now? yes.",
  "Hello world. How are you? Fine! Great: yes.",
  "No punctuation at all",
  "x.y z w.",
  "Mrs. Baker went home. It was late.",
  "First.  Double space here.",
  "End with period.",
  "U.S. economy grew. Markets rose.",
  "One... two? three!",
  "שלום עולם. מה שלומך? טוב!",
  "",
  ". ",
  "a. b. c. d.",
  "e.g. ",
  "word.",
  ...[
    "Mr.",
    "e.g.",
    "a.b",
    "x!",
    "Word",
    "word",
    ":",
    "?",
    ".",
  ].flatMap((a) =>
    ["Mr.", "e.g.", "a.b!", "word", "Word.", "x:y"].flatMap((b) => [
      `${a} ${b}`,
      `${a} ${b} tail`,
      `head ${a} ${b}`,
    ])
  ),
];

Deno.test("splitSentences matches the lookbehind-based reference", () => {
  for (const input of sentenceSplitInputs) {
    assertEquals(splitSentences(input), lookbehindSplitSentences(input), input);
  }
});

testUnaryFn(
  "hebrew keyword matching with prepositional letter prefixes",
  someKewyordMatches(["מלך"]),
)([
  ["המלך גדול", true],
  ["ומלך גדול", true],
  ["אמלך גדול", false],
  ["מלך", true],
  ["יש מלך פה", true],
]);

Deno.test(
  "lookbehind is confined to negativeLookBehind so Safari < 16.4 can evaluate the module",
  () => {
    const lines = indexSource.split("\n");
    assertEquals(
      lines.filter((line, i) =>
        line.includes("(?<") &&
        !line.includes("negativeLookBehind") &&
        !(i > 0 && lines[i - 1].includes("negativeLookBehind"))
      ),
      [],
    );
  },
);
