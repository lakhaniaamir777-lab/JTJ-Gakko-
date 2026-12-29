export interface KanaCell {
  kana: string;
  romaji: string;
  row: string;
  hint: string;
}

export const HIRAGANA_CHART: KanaCell[] = [
  { kana: 'あ', romaji: 'a', row: 'a', hint: 'ah as in father' },
  { kana: 'い', romaji: 'i', row: 'a', hint: 'ee as in meet' },
  { kana: 'う', romaji: 'u', row: 'a', hint: 'oo as in soon' },
  { kana: 'え', romaji: 'e', row: 'a', hint: 'eh as in met' },
  { kana: 'お', romaji: 'o', row: 'a', hint: 'oh as in more' },

  { kana: 'か', romaji: 'ka', row: 'k', hint: 'k + ah' },
  { kana: 'き', romaji: 'ki', row: 'k', hint: 'key' },
  { kana: 'く', romaji: 'ku', row: 'k', hint: 'koo' },
  { kana: 'け', romaji: 'ke', row: 'k', hint: 'keh' },
  { kana: 'こ', romaji: 'ko', row: 'k', hint: 'koh' },

  { kana: 'さ', romaji: 'sa', row: 's', hint: 'sah' },
  { kana: 'し', romaji: 'shi', row: 's', hint: 'shee' },
  { kana: 'す', romaji: 'su', row: 's', hint: 'soo' },
  { kana: 'せ', romaji: 'se', row: 's', hint: 'seh' },
  { kana: 'そ', romaji: 'so', row: 's', hint: 'soh' },

  { kana: 'た', romaji: 'ta', row: 't', hint: 'tah' },
  { kana: 'ち', romaji: 'chi', row: 't', hint: 'chee' },
  { kana: 'つ', romaji: 'tsu', row: 't', hint: 'tsoo' },
  { kana: 'て', romaji: 'te', row: 't', hint: 'teh' },
  { kana: 'と', romaji: 'to', row: 't', hint: 'toh' },

  { kana: 'な', romaji: 'na', row: 'n', hint: 'nah' },
  { kana: 'に', romaji: 'ni', row: 'n', hint: 'nee' },
  { kana: 'ぬ', romaji: 'nu', row: 'n', hint: 'noo' },
  { kana: 'ね', romaji: 'ne', row: 'n', hint: 'neh' },
  { kana: 'の', romaji: 'no', row: 'n', hint: 'noh' },

  { kana: 'は', romaji: 'ha', row: 'h', hint: 'hah (topic wa)' },
  { kana: 'ひ', romaji: 'hi', row: 'h', hint: 'hee' },
  { kana: 'ふ', romaji: 'fu', row: 'h', hint: 'soft foo' },
  { kana: 'へ', romaji: 'he', row: 'h', hint: 'heh (dir. e)' },
  { kana: 'ほ', romaji: 'ho', row: 'h', hint: 'hoh' },

  { kana: 'ま', romaji: 'ma', row: 'm', hint: 'mah' },
  { kana: 'み', romaji: 'mi', row: 'm', hint: 'mee' },
  { kana: 'む', romaji: 'mu', row: 'm', hint: 'moo' },
  { kana: 'め', romaji: 'me', row: 'm', hint: 'meh' },
  { kana: 'も', romaji: 'mo', row: 'm', hint: 'moh' },

  { kana: 'や', romaji: 'ya', row: 'y', hint: 'yah' },
  { kana: 'ゆ', romaji: 'yu', row: 'y', hint: 'yoo' },
  { kana: 'よ', romaji: 'yo', row: 'y', hint: 'yoh' },

  { kana: 'ら', romaji: 'ra', row: 'r', hint: 'light tap r/l + a' },
  { kana: 'り', romaji: 'ri', row: 'r', hint: 'light r/l + ee' },
  { kana: 'る', romaji: 'ru', row: 'r', hint: 'light r/l + oo' },
  { kana: 'れ', romaji: 're', row: 'r', hint: 'light r/l + eh' },
  { kana: 'ろ', romaji: 'ro', row: 'r', hint: 'light r/l + oh' },

  { kana: 'わ', romaji: 'wa', row: 'w', hint: 'wah' },
  { kana: 'を', romaji: 'wo (o)', row: 'w', hint: 'object particle o' },
  { kana: 'ん', romaji: 'n', row: 'n2', hint: 'nasal n' },
];

export const KATAKANA_CHART: KanaCell[] = [
  { kana: 'ア', romaji: 'a', row: 'a', hint: 'ah' },
  { kana: 'イ', romaji: 'i', row: 'a', hint: 'ee' },
  { kana: 'ウ', romaji: 'u', row: 'a', hint: 'oo' },
  { kana: 'エ', romaji: 'e', row: 'a', hint: 'eh' },
  { kana: 'オ', romaji: 'o', row: 'a', hint: 'oh' },

  { kana: 'カ', romaji: 'ka', row: 'k', hint: 'kah' },
  { kana: 'キ', romaji: 'ki', row: 'k', hint: 'kee' },
  { kana: 'ク', romaji: 'ku', row: 'k', hint: 'koo' },
  { kana: 'ケ', romaji: 'ke', row: 'k', hint: 'keh' },
  { kana: 'コ', romaji: 'ko', row: 'k', hint: 'koh' },

  { kana: 'サ', romaji: 'sa', row: 's', hint: 'sah' },
  { kana: 'シ', romaji: 'shi', row: 's', hint: 'shee (upstroke)' },
  { kana: 'ス', romaji: 'su', row: 's', hint: 'soo' },
  { kana: 'セ', romaji: 'se', row: 's', hint: 'seh' },
  { kana: 'ソ', romaji: 'so', row: 's', hint: 'soh (downstroke)' },

  { kana: 'タ', romaji: 'ta', row: 't', hint: 'tah' },
  { kana: 'チ', romaji: 'chi', row: 't', hint: 'chee' },
  { kana: 'ツ', romaji: 'tsu', row: 't', hint: 'tsoo (dots horizontal)' },
  { kana: 'テ', romaji: 'te', row: 't', hint: 'teh' },
  { kana: 'ト', romaji: 'to', row: 't', hint: 'toh' },

  { kana: 'ナ', romaji: 'na', row: 'n', hint: 'nah' },
  { kana: 'ニ', romaji: 'ni', row: 'n', hint: 'nee' },
  { kana: 'ヌ', romaji: 'nu', row: 'n', hint: 'noo' },
  { kana: 'ネ', romaji: 'ne', row: 'n', hint: 'neh' },
  { kana: 'ノ', romaji: 'no', row: 'n', hint: 'noh' },

  { kana: 'ハ', romaji: 'ha', row: 'h', hint: 'hah' },
  { kana: 'ヒ', romaji: 'hi', row: 'h', hint: 'hee' },
  { kana: 'フ', romaji: 'fu', row: 'h', hint: 'foo' },
  { kana: 'ヘ', romaji: 'he', row: 'h', hint: 'heh' },
  { kana: 'ホ', romaji: 'ho', row: 'h', hint: 'hoh' },

  { kana: 'マ', romaji: 'ma', row: 'm', hint: 'mah' },
  { kana: 'ミ', romaji: 'mi', row: 'm', hint: 'mee' },
  { kana: 'ム', romaji: 'mu', row: 'm', hint: 'moo' },
  { kana: 'メ', romaji: 'me', row: 'm', hint: 'meh' },
  { kana: 'モ', romaji: 'mo', row: 'm', hint: 'moh' },

  { kana: 'ヤ', romaji: 'ya', row: 'y', hint: 'yah' },
  { kana: 'ユ', romaji: 'yu', row: 'y', hint: 'yoo' },
  { kana: 'ヨ', romaji: 'yo', row: 'y', hint: 'yoh' },

  { kana: 'ラ', romaji: 'ra', row: 'r', hint: 'ra' },
  { kana: 'リ', romaji: 'ri', row: 'r', hint: 'ri' },
  { kana: 'ル', romaji: 'ru', row: 'r', hint: 'ru' },
  { kana: 'レ', romaji: 're', row: 'r', hint: 're' },
  { kana: 'ロ', romaji: 'ro', row: 'r', hint: 'ro' },

  { kana: 'ワ', romaji: 'wa', row: 'w', hint: 'wah' },
  { kana: 'ヲ', romaji: 'wo (o)', row: 'w', hint: 'particle o' },
  { kana: 'ン', romaji: 'n', row: 'n2', hint: 'nasal n (upstroke)' },
];

export interface PhraseEntry {
  jp: string;
  reading: string;
  en: string;
  note: string;
}

export const BASIC_GREETINGS: PhraseEntry[] = [
  { jp: 'おはようございます', reading: 'ohayou gozaimasu', en: 'Good morning (polite)', note: 'Used until mid-morning, especially with professors or elders.' },
  { jp: 'こんにちは', reading: 'konnichiwa', en: 'Hello / Good afternoon', note: 'Standard daytime greeting across campus and daily life.' },
  { jp: 'こんばんは', reading: 'konbanwa', en: 'Good evening', note: 'Used once the sun sets.' },
  { jp: 'ありがとうございます', reading: 'arigatou gozaimasu', en: 'Thank you very much', note: 'Polite everyday gratitude; past tense is ありがとうございました.' },
  { jp: 'すみません', reading: 'sumimasen', en: 'Excuse me / I am sorry', note: 'Versatile for getting attention, passing by, or polite apologies.' },
  { jp: 'よろしくお願いします', reading: 'yoroshiku onegai shimasu', en: 'Please take care of me / I look forward to working with you', note: 'Essential after introducing yourself or starting a collaboration.' },
  { jp: 'お疲れ様です', reading: 'otsukaresama desu', en: 'Thank you for your hard work', note: 'Heard daily inside university labs and study groups.' },
];

export const NUMBERS_DATA = [
  { num: '1', kanji: '一', reading: 'いち (ichi)' },
  { num: '2', kanji: '二', reading: 'に (ni)' },
  { num: '3', kanji: '三', reading: 'さん (san)' },
  { num: '4', kanji: '四', reading: 'よん / し (yon / shi)' },
  { num: '5', kanji: '五', reading: 'ご (go)' },
  { num: '6', kanji: '六', reading: 'ろく (roku)' },
  { num: '7', kanji: '七', reading: 'なな / しち (nana / shichi)' },
  { num: '8', kanji: '八', reading: 'はち (hachi)' },
  { num: '9', kanji: '九', reading: 'きゅう / く (kyuu / ku)' },
  { num: '10', kanji: '十', reading: 'じゅう (juu)' },
  { num: '100', kanji: '百', reading: 'ひゃく (hyaku)' },
  { num: '1,000', kanji: '千', reading: 'せん (sen)' },
  { num: '10,000', kanji: '万', reading: 'まん (man)' },
];

export const DAYS_OF_WEEK = [
  { jp: '月曜日', reading: 'げつようび (getsuyoubi)', en: 'Monday', meaning: 'Moon' },
  { jp: '火曜日', reading: 'かようび (kayoubi)', en: 'Tuesday', meaning: 'Fire' },
  { jp: '水曜日', reading: 'すいようび (suiyoubi)', en: 'Wednesday', meaning: 'Water' },
  { jp: '木曜日', reading: 'もくようび (mokuyoubi)', en: 'Thursday', meaning: 'Wood' },
  { jp: '金曜日', reading: 'きんようび (kinyoubi)', en: 'Friday', meaning: 'Gold' },
  { jp: '土曜日', reading: 'どようび (doyoubi)', en: 'Saturday', meaning: 'Earth' },
  { jp: '日曜日', reading: 'にちようび (nichiyoubi)', en: 'Sunday', meaning: 'Sun' },
];

export const MONTHS_DATA = [
  { num: '1', jp: '一月', reading: 'いちがつ (ichigatsu)', en: 'January' },
  { num: '2', jp: '二月', reading: 'にがつ (nigatsu)', en: 'February' },
  { num: '3', jp: '三月', reading: 'さんがつ (sangatsu)', en: 'March' },
  { num: '4', jp: '四月', reading: 'しがつ (shigatsu)', en: 'April' },
  { num: '5', jp: '五月', reading: 'ごがつ (gogatsu)', en: 'May' },
  { num: '6', jp: '六月', reading: 'ろくがつ (rokugatsu)', en: 'June' },
  { num: '7', jp: '七月', reading: 'しちがつ (shichigatsu)', en: 'July' },
  { num: '8', jp: '八月', reading: 'はちがつ (hachigatsu)', en: 'August' },
  { num: '9', jp: '九月', reading: 'くがつ (kugatsu)', en: 'September' },
  { num: '10', jp: '十月', reading: 'じゅうがつ (juugatsu)', en: 'October' },
  { num: '11', jp: '十一月', reading: 'じゅういちがつ (juuichigatsu)', en: 'November' },
  { num: '12', jp: '十二月', reading: 'じゅうにがつ (juunigatsu)', en: 'December' },
];

export const SELF_INTRO_TEMPLATE = [
  { jp: 'はじめまして。', reading: 'Hajimemashite.', en: 'Nice to meet you (for the first time).' },
  { jp: '[名前] と 申します。', reading: '[Name] to moushimasu.', en: 'My name is [Name]. (Humble polite form)' },
  { jp: '[国] から 来ました。', reading: '[Country] kara kimashita.', en: 'I come from [Country].' },
  { jp: '専門は [専攻] です。', reading: 'Senmon wa [Major] desu.', en: 'My field of study is [Major].' },
  { jp: '日本で研究をしたいです。', reading: 'Nihon de kenkyuu o shitai desu.', en: 'I want to conduct research in Japan.' },
  { jp: 'どうぞよろしくお願いします。', reading: 'Douzo yoroshiku onegai shimasu.', en: 'I sincerely look forward to working with you.' },
];

export const ESSENTIAL_VOCAB: PhraseEntry[] = [
  { jp: '大学', reading: 'だいがく (daigaku)', en: 'University', note: 'Noun' },
  { jp: '学生', reading: 'がくせい (gakusei)', en: 'Student', note: 'Noun' },
  { jp: '先生', reading: 'せんせい (sensei)', en: 'Teacher / Professor', note: 'Noun' },
  { jp: '図書館', reading: 'としょかん (toshokan)', en: 'Library', note: 'Place' },
  { jp: '奨学金', reading: 'しょうがくきん (shougakukin)', en: 'Scholarship', note: 'Academic' },
  { jp: '研究', reading: 'けんきゅう (kenkyuu)', en: 'Research', note: 'Noun / Suru-verb' },
  { jp: '勉強する', reading: 'べんきょうする (benkyou suru)', en: 'To study', note: 'Verb' },
  { jp: '読む', reading: 'よむ (yomu)', en: 'To read', note: 'Verb' },
  { jp: '書く', reading: 'かく (kaku)', en: 'To write', note: 'Verb' },
  { jp: '毎日', reading: 'まいにち (mainichi)', en: 'Every day', note: 'Time' },
  { jp: '時間', reading: 'じかん (jikan)', en: 'Time / Hour', note: 'Noun' },
  { jp: '日本語', reading: 'にほんご (nihongo)', en: 'Japanese language', note: 'Language' },
];

export interface GrammarPoint {
  pattern: string;
  meaning: string;
  exampleJp: string;
  exampleReading: string;
  exampleEn: string;
  explanation: string;
}

export const BASIC_GRAMMAR: GrammarPoint[] = [
  {
    pattern: 'A は B です',
    meaning: 'A is B (polite affirmative)',
    exampleJp: '私は学生です。',
    exampleReading: 'Watashi wa gakusei desu.',
    exampleEn: 'I am a student.',
    explanation: 'The particle は (pronounced "wa") marks the topic of the sentence, while です politely ends noun statements.',
  },
  {
    pattern: 'A の B',
    meaning: 'B of A / A’s B (possession & connection)',
    exampleJp: '日本の大学',
    exampleReading: 'Nihon no daigaku',
    exampleEn: 'A university in Japan',
    explanation: 'Connects two nouns cleanly where the first noun modifies or describes the second.',
  },
  {
    pattern: 'Place に 行きます',
    meaning: 'Go to [Place]',
    exampleJp: '図書館に行きます。',
    exampleReading: 'Toshokan ni ikimasu.',
    exampleEn: 'I am going to the library.',
    explanation: 'Use に (or へ) after the destination to indicate direction of travel.',
  },
  {
    pattern: 'Object を Verb-ます',
    meaning: 'Polite action on a direct object',
    exampleJp: '毎日日本語を勉強します。',
    exampleReading: 'Mainichi nihongo o benkyou shimasu.',
    exampleEn: 'I study Japanese every day.',
    explanation: 'を (pronounced "o") marks the object directly receiving the action of the verb.',
  },
  {
    pattern: 'Noun が 好きです',
    meaning: 'To like [Noun]',
    exampleJp: '物理が好きです。',
    exampleReading: 'Butsuri ga suki desu.',
    exampleEn: 'I like physics.',
    explanation: '好き (suki) is an adjective in Japanese, so the thing you like is marked with が.',
  },
];

export interface KanjiEntry {
  char: string;
  meaning: string;
  onyomi: string;
  kunyomi: string;
  example: string;
}

export const BEGINNER_KANJI: KanjiEntry[] = [
  { char: '日', meaning: 'Sun / Day', onyomi: 'ニチ・ジツ', kunyomi: 'ひ・か', example: '日本 (にほん) Japan' },
  { char: '本', meaning: 'Book / Origin', onyomi: 'ホン', kunyomi: 'もと', example: '本 (ほん) Book' },
  { char: '学', meaning: 'Study / Learn', onyomi: 'ガク', kunyomi: 'まな.ぶ', example: '大学 (だいがく) University' },
  { char: '生', meaning: 'Life / Student', onyomi: 'セイ・ショウ', kunyomi: 'い.きる', example: '学生 (がくせい) Student' },
  { char: '語', meaning: 'Language / Word', onyomi: 'ゴ', kunyomi: 'かた.る', example: '日本語 (にほんご) Japanese' },
  { char: '時', meaning: 'Time / Hour', onyomi: 'ジ', kunyomi: 'とき', example: '時間 (じかん) Time' },
  { char: '山', meaning: 'Mountain', onyomi: 'サン', kunyomi: 'やま', example: '富士山 (ふじさん) Mt. Fuji' },
  { char: '川', meaning: 'River', onyomi: 'セン', kunyomi: 'かわ', example: '川 (かわ) River' },
  { char: '読', meaning: 'Read', onyomi: 'ドク', kunyomi: 'よ.む', example: '読む (よむ) To read' },
  { char: '書', meaning: 'Write', onyomi: 'ショ', kunyomi: 'か.く', example: '書く (かく) To write' },
  { char: '行', meaning: 'Go', onyomi: 'コウ・ギョウ', kunyomi: 'い.く', example: '行く (いく) To go' },
  { char: '友', meaning: 'Friend', onyomi: 'ユウ', kunyomi: 'とも', example: '友達 (ともだち) Friend' },
];

export const SENTENCE_STRUCTURES = [
  {
    name: 'Subject – Object – Verb (SOV)',
    formula: '[Topic は] + [Time] + [Place で] + [Object を] + [Verb]',
    example: '私は 朝 図書館で 論文を 読みます。',
    translation: 'I read research papers at the library in the morning.',
    note: 'The main verb almost always arrives at the end of the sentence.',
  },
  {
    name: 'Polite Question (〜か)',
    formula: '[Statement] + か',
    example: '明日のセミナーに行きますか。',
    translation: 'Are you going to tomorrow’s seminar?',
    note: 'Simply attach か to the end of a polite sentence to form a question.',
  },
  {
    name: 'Existence (あります / います)',
    formula: '[Place に] + [Thing が] + あります / います',
    example: '机の上にノートがあります。',
    translation: 'There is a notebook on the desk.',
    note: 'Use あります for inanimate objects and います for living beings.',
  },
];

export interface FlashcardItem {
  id: string;
  deck: 'Kana' | 'Greetings' | 'Kanji' | 'Vocabulary';
  front: string;
  reading: string;
  meaning: string;
  example?: string;
}

export const FLASHCARD_DECK: FlashcardItem[] = [
  { id: 'fc-1', deck: 'Kana', front: 'あ', reading: 'a', meaning: 'Hiragana vowel "a"', example: 'あさ (asa) — morning' },
  { id: 'fc-2', deck: 'Kana', front: 'し', reading: 'shi', meaning: 'Hiragana consonant "shi"', example: 'しごと (shigoto) — work' },
  { id: 'fc-3', deck: 'Kana', front: 'ツ', reading: 'tsu', meaning: 'Katakana "tsu" (vertical dots)', example: 'ツアー (tsuaa) — tour' },
  { id: 'fc-4', deck: 'Kana', front: 'シ', reading: 'shi', meaning: 'Katakana "shi" (horizontal dots)', example: 'システム (shisutemu) — system' },
  { id: 'fc-5', deck: 'Greetings', front: 'おはようございます', reading: 'ohayou gozaimasu', meaning: 'Good morning (polite)', example: 'Used before noon in formal settings' },
  { id: 'fc-6', deck: 'Greetings', front: 'よろしくお願いします', reading: 'yoroshiku onegai shimasu', meaning: 'I look forward to working with you', example: 'Closing of self-introductions' },
  { id: 'fc-7', deck: 'Greetings', front: 'お疲れ様です', reading: 'otsukaresama desu', meaning: 'Thank you for your effort', example: 'Standard campus lab greeting' },
  { id: 'fc-8', deck: 'Kanji', front: '学', reading: 'ガク / まなぶ', meaning: 'Study, learn', example: '大学 (daigaku) — university' },
  { id: 'fc-9', deck: 'Kanji', front: '語', reading: 'ゴ / かたる', meaning: 'Language, word', example: '日本語 (nihongo) — Japanese' },
  { id: 'fc-10', deck: 'Kanji', front: '時', reading: 'ジ / とき', meaning: 'Time, hour', example: '時間 (jikan) — time' },
  { id: 'fc-11', deck: 'Vocabulary', front: '奨学金', reading: 'しょうがくきん (shougakukin)', meaning: 'Scholarship', example: '文部科学省奨学金 (MEXT)' },
  { id: 'fc-12', deck: 'Vocabulary', front: '図書館', reading: 'としょかん (toshokan)', meaning: 'Library', example: 'Quiet study hall on campus' },
  { id: 'fc-13', deck: 'Vocabulary', front: '研究', reading: 'けんきゅう (kenkyuu)', meaning: 'Research', example: '研究計画書 — research plan' },
  { id: 'fc-14', deck: 'Vocabulary', front: '毎日', reading: 'まいにち (mainichi)', meaning: 'Every day', example: '毎日漢字を練習します。' },
];

export interface QuizQuestion {
  id: string;
  prompt: string;
  display?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MINI_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q-1',
    prompt: 'Which romaji reading matches this Hiragana character?',
    display: 'ね',
    options: ['nu', 'ne', 'me', 'wa'],
    correctIndex: 1,
    explanation: 'ね is read "ne" (as in ねこ, neko — cat). Its right loop ends curled inward.',
  },
  {
    id: 'q-2',
    prompt: 'How do you politely introduce your field of study in Japanese?',
    display: '専門は [専攻] です。',
    options: [
      'Watashi wa [Major] kara kimashita.',
      'Senmon wa [Major] desu.',
      'Otsukaresama desu.',
      'Toshokan ni ikimasu.',
    ],
    correctIndex: 1,
    explanation: '専門 (senmon) means academic specialty or major.',
  },
  {
    id: 'q-3',
    prompt: 'What is the meaning of the Japanese word 奨学金 (shougakukin)?',
    display: '奨学金',
    options: ['Library', 'Dormitory', 'Scholarship', 'Examination'],
    correctIndex: 2,
    explanation: '奨学金 refers to a scholarship or financial fellowship for students.',
  },
  {
    id: 'q-4',
    prompt: 'Which particle marks the direct object of a verb in "I study Japanese"?',
    display: '日本語 __ 勉強します。',
    options: ['に', 'は', 'で', 'を'],
    correctIndex: 3,
    explanation: 'The particle を (pronounced "o") marks the direct object receiving the verb.',
  },
  {
    id: 'q-5',
    prompt: 'Which Katakana character represents "tsu" (strokes slant vertically)?',
    display: 'ts-u',
    options: ['シ', 'ソ', 'ツ', 'ン'],
    correctIndex: 2,
    explanation: 'ツ (tsu) has two short vertical dashes above a steep downward stroke.',
  },
  {
    id: 'q-6',
    prompt: 'What day of the week is 水曜日 (suiyoubi)?',
    display: '水曜日',
    options: ['Monday', 'Tuesday', 'Wednesday', 'Friday'],
    correctIndex: 2,
    explanation: '水 means "water" — 水曜日 is Wednesday.',
  },
];
