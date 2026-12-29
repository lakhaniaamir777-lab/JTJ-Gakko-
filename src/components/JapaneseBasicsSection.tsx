import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Shuffle, Check } from 'lucide-react';
import {
  BASIC_GRAMMAR,
  BASIC_GREETINGS,
  BEGINNER_KANJI,
  DAYS_OF_WEEK,
  ESSENTIAL_VOCAB,
  FLASHCARD_DECK,
  HIRAGANA_CHART,
  KanaCell,
  KATAKANA_CHART,
  MINI_QUIZ_QUESTIONS,
  MONTHS_DATA,
  NUMBERS_DATA,
  SELF_INTRO_TEMPLATE,
  SENTENCE_STRUCTURES,
} from '../data/japaneseBasics';
import { HankoStamp } from './JapaneseMotifs';

type LessonTab = 'kana' | 'phrases' | 'calendar' | 'core' | 'flashcards' | 'quiz';

export function JapaneseBasicsSection() {
  const [lessonTab, setLessonTab] = useState<LessonTab>('kana');
  const [kanaScript, setKanaScript] = useState<'hiragana' | 'katakana'>('hiragana');
  const [selectedKana, setSelectedKana] = useState<KanaCell>(HIRAGANA_CHART[0]);

  // Flashcards state
  const [deckFilter, setDeckFilter] = useState<'All' | 'Kana' | 'Greetings' | 'Kanji' | 'Vocabulary'>('All');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Quiz state
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const deck = useMemo(() => {
    const base =
      deckFilter === 'All'
        ? FLASHCARD_DECK
        : FLASHCARD_DECK.filter((c) => c.deck === deckFilter);
    if (shuffleSeed === 0) return base;
    const copy = [...base];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 7 + shuffleSeed * 13) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [deckFilter, shuffleSeed]);

  const activeCard = deck[cardIndex % Math.max(1, deck.length)];
  const currentQ = MINI_QUIZ_QUESTIONS[quizIdx];

  const handleToggleKnown = () => {
    if (!activeCard) return;
    setKnownIds((prev) =>
      prev.includes(activeCard.id)
        ? prev.filter((id) => id !== activeCard.id)
        : [...prev, activeCard.id],
    );
  };

  const handleAnswerQuiz = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNextQuestion = () => {
    if (quizIdx + 1 >= MINI_QUIZ_QUESTIONS.length) {
      setQuizDone(true);
    } else {
      setQuizIdx((i) => i + 1);
      setSelectedOption(null);
    }
  };

  const resetQuiz = () => {
    setQuizIdx(0);
    setSelectedOption(null);
    setScore(0);
    setQuizDone(false);
  };

  const kanaList = kanaScript === 'hiragana' ? HIRAGANA_CHART : KATAKANA_CHART;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex gap-1.5 p-1 bg-[#EFE9DC] rounded-lg border border-[#E2DACB] w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar flex-nowrap">
        {(
          [
            ['kana', 'Hiragana & Katakana'],
            ['phrases', 'Greetings & Intro'],
            ['calendar', 'Numbers & Dates'],
            ['core', 'Vocab, Grammar & Kanji'],
            ['flashcards', 'Flashcards'],
            ['quiz', 'Mini Quiz'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setLessonTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              lessonTab === id
                ? 'bg-white text-[#24344D] shadow-xs'
                : 'text-[#5C5B56] hover:text-[#24344D]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. KANA CHARTS */}
      {lessonTab === 'kana' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 paper-card rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#24344D]">
                  {kanaScript === 'hiragana' ? 'Hiragana Chart — 平仮名' : 'Katakana Chart — 片仮名'}
                </h3>
                <p className="text-xs text-[#5C5B56] mt-0.5">
                  Select any character to inspect its reading and pronunciation guide.
                </p>
              </div>
              <div className="flex gap-1 p-1 bg-[#F7F3EA] border border-[#E2DACB] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setKanaScript('hiragana');
                    setSelectedKana(HIRAGANA_CHART[0]);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    kanaScript === 'hiragana' ? 'bg-[#24344D] text-white' : 'text-[#5C5B56]'
                  }`}
                >
                  Hiragana
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKanaScript('katakana');
                    setSelectedKana(KATAKANA_CHART[0]);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    kanaScript === 'katakana' ? 'bg-[#24344D] text-white' : 'text-[#5C5B56]'
                  }`}
                >
                  Katakana
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-5 gap-2">
              {kanaList.map((cell) => {
                const isActive = selectedKana.kana === cell.kana;
                return (
                  <button
                    key={cell.kana}
                    type="button"
                    onClick={() => setSelectedKana(cell)}
                    className={`py-3 px-2 rounded-lg border text-center transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#24344D] text-[#F7F3EA] border-[#24344D]'
                        : 'bg-[#F7F3EA]/60 border-[#E2DACB] text-[#24344D] hover:bg-[#EFE9DC]'
                    }`}
                  >
                    <div className="font-serif text-xl sm:text-2xl leading-none">{cell.kana}</div>
                    <div
                      className={`mt-1 text-[11px] font-mono ${
                        isActive ? 'text-[#E9B9C2]' : 'text-[#5C5B56]'
                      }`}
                    >
                      {cell.romaji}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="lg:col-span-4 paper-card rounded-xl p-6 text-center lg:sticky lg:top-24">
            <div className="text-[11px] tracking-[0.16em] text-[#C83D35] font-serif">
              {kanaScript === 'hiragana' ? 'ひらがな' : 'カタカナ'}
            </div>
            <div className="mt-4 font-serif text-7xl font-medium text-[#24344D] leading-none">
              {selectedKana.kana}
            </div>
            <div className="mt-4 font-mono text-lg font-semibold text-[#C83D35]">
              {selectedKana.romaji}
            </div>
            <p className="mt-2 text-xs text-[#5C5B56] leading-relaxed">
              Sound cue: {selectedKana.hint}
            </p>
            <div className="mt-5 pt-4 border-t border-[#ECE5D8] text-[11px] text-[#828078]">
              Tip: Write each character gently ten times in a grid notebook while reading it aloud.
            </div>
          </aside>
        </div>
      )}

      {/* 2. GREETINGS & SELF-INTRO */}
      {lessonTab === 'phrases' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 paper-card rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60">
              <h3 className="font-serif text-base font-semibold text-[#24344D]">
                Everyday Greetings — 挨拶
              </h3>
            </div>
            <div className="divide-y divide-[#ECE5D8]">
              {BASIC_GREETINGS.map((g) => (
                <div key={g.jp} className="px-6 py-4">
                  <div className="font-serif text-base font-semibold text-[#24344D]">{g.jp}</div>
                  <div className="text-xs font-mono text-[#C83D35] mt-0.5">{g.reading}</div>
                  <div className="text-xs font-medium text-[#292A28] mt-1">{g.en}</div>
                  <p className="text-[11.5px] text-[#5C5B56] mt-0.5">{g.note}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 paper-card rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-[11px] font-serif text-[#C83D35] tracking-[0.14em]">
                  自己紹介
                </div>
                <h3 className="font-serif text-base font-semibold text-[#24344D]">
                  Self-Introduction Template
                </h3>
              </div>
              <HankoStamp char="礼" size="sm" />
            </div>
            <div className="space-y-3.5 divide-y divide-[#ECE5D8]">
              {SELF_INTRO_TEMPLATE.map((line, i) => (
                <div key={line.jp} className={i === 0 ? '' : 'pt-3.5'}>
                  <div className="font-serif text-[15px] text-[#24344D]">{line.jp}</div>
                  <div className="text-[11px] font-mono text-[#7A8972] mt-0.5">{line.reading}</div>
                  <div className="text-xs text-[#5C5B56] mt-0.5">{line.en}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. NUMBERS, DAYS & MONTHS */}
      {lessonTab === 'calendar' && (
        <div className="space-y-6">
          <div className="paper-card rounded-xl p-6">
            <h3 className="font-serif text-base font-semibold text-[#24344D] mb-4">
              Numbers — 数字
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
              {NUMBERS_DATA.map((n) => (
                <div
                  key={n.num}
                  className="rounded-lg border border-[#E2DACB] bg-[#F7F3EA]/60 p-3 text-center"
                >
                  <div className="font-mono text-xs text-[#828078] tabular-nums">{n.num}</div>
                  <div className="font-serif text-2xl text-[#24344D] my-1">{n.kanji}</div>
                  <div className="text-[11px] text-[#5C5B56]">{n.reading}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="paper-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60">
                <h3 className="font-serif text-base font-semibold text-[#24344D]">
                  Days of the Week — 曜日
                </h3>
              </div>
              <div className="divide-y divide-[#ECE5D8]">
                {DAYS_OF_WEEK.map((d) => (
                  <div key={d.en} className="px-6 py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <span className="font-serif text-sm font-semibold text-[#24344D]">{d.jp}</span>
                      <span className="text-[#828078] ml-2">{d.reading}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-medium text-[#292A28]">{d.en}</span>
                      <span className="text-[#7A8972] ml-2">({d.meaning})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="paper-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60">
                <h3 className="font-serif text-base font-semibold text-[#24344D]">
                  Months of the Year — 月
                </h3>
              </div>
              <div className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-[#ECE5D8]">
                {MONTHS_DATA.map((m) => (
                  <div key={m.num} className="bg-white px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-serif font-semibold text-[#24344D]">{m.jp}</span>
                      <div className="text-[11px] text-[#828078]">{m.reading}</div>
                    </div>
                    <span className="font-medium text-[#5C5B56]">{m.en}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. VOCAB, GRAMMAR, KANJI & SENTENCES */}
      {lessonTab === 'core' && (
        <div className="space-y-8">
          <div className="paper-card rounded-xl p-6">
            <h3 className="font-serif text-base font-semibold text-[#24344D] mb-4">
              Essential Vocabulary — 基本語彙
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ESSENTIAL_VOCAB.map((v) => (
                <div key={v.jp} className="p-3.5 rounded-lg border border-[#E2DACB] bg-[#F7F3EA]/45">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif text-base font-semibold text-[#24344D]">{v.jp}</span>
                    <span className="text-[11px] text-[#7A8972]">{v.note}</span>
                  </div>
                  <div className="text-xs font-mono text-[#C83D35] mt-0.5">{v.reading}</div>
                  <div className="text-xs text-[#292A28] mt-1">{v.en}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="paper-card rounded-xl p-6">
            <h3 className="font-serif text-base font-semibold text-[#24344D] mb-4">
              Beginner Kanji — 基本漢字
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {BEGINNER_KANJI.map((k) => (
                <div key={k.char} className="p-4 rounded-lg border border-[#E2DACB] bg-white">
                  <div className="flex items-start justify-between">
                    <span className="font-serif text-3xl text-[#24344D] leading-none">{k.char}</span>
                    <span className="text-xs font-semibold text-[#C83D35]">{k.meaning}</span>
                  </div>
                  <div className="mt-3 space-y-0.5 text-[11px] text-[#5C5B56]">
                    <div>On: <span className="font-serif">{k.onyomi}</span></div>
                    <div>Kun: <span className="font-serif">{k.kunyomi}</span></div>
                    <div className="pt-1 text-[#24344D] font-medium">{k.example}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="paper-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60">
                <h3 className="font-serif text-base font-semibold text-[#24344D]">
                  Basic Grammar — 基本文法
                </h3>
              </div>
              <div className="divide-y divide-[#ECE5D8]">
                {BASIC_GRAMMAR.map((g) => (
                  <div key={g.pattern} className="p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-serif text-[15px] font-semibold text-[#24344D]">
                        {g.pattern}
                      </span>
                      <span className="text-xs text-[#C83D35] font-medium">{g.meaning}</span>
                    </div>
                    <p className="mt-2 font-serif text-sm text-[#292A28]">{g.exampleJp}</p>
                    <p className="text-[11px] font-mono text-[#7A8972]">{g.exampleReading}</p>
                    <p className="text-xs text-[#5C5B56] mt-0.5">{g.exampleEn}</p>
                    <p className="text-[11.5px] text-[#828078] mt-2 leading-relaxed">{g.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="paper-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2DACB] bg-[#F7F3EA]/60">
                <h3 className="font-serif text-base font-semibold text-[#24344D]">
                  Core Sentence Structures — 文の構造
                </h3>
              </div>
              <div className="divide-y divide-[#ECE5D8]">
                {SENTENCE_STRUCTURES.map((s) => (
                  <div key={s.name} className="p-5">
                    <h4 className="font-serif text-[15px] font-semibold text-[#24344D]">{s.name}</h4>
                    <div className="mt-2 px-3 py-2 rounded-md bg-[#F7F3EA] border border-[#E2DACB] font-mono text-[11px] text-[#24344D]">
                      {s.formula}
                    </div>
                    <p className="mt-2.5 font-serif text-sm text-[#292A28]">{s.example}</p>
                    <p className="text-xs text-[#5C5B56] mt-0.5">{s.translation}</p>
                    <p className="text-[11.5px] text-[#828078] mt-2">{s.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. INTERACTIVE FLASHCARDS */}
      {lessonTab === 'flashcards' && activeCard && (
        <div className="max-w-xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1 p-1 bg-[#EFE9DC] rounded-lg border border-[#E2DACB]">
              {(['All', 'Kana', 'Greetings', 'Kanji', 'Vocabulary'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDeckFilter(d);
                    setCardIndex(0);
                    setFlipped(false);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    deckFilter === d ? 'bg-white text-[#24344D]' : 'text-[#5C5B56]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setShuffleSeed((s) => s + 1);
                setCardIndex(0);
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5B56] hover:text-[#24344D] cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>
          </div>

          <div className="flashcard-scene">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className={`flashcard-inner w-full min-h-[260px] text-center cursor-pointer block ${
                flipped ? 'is-flipped' : ''
              }`}
              aria-label="Flip flashcard"
            >
              {/* Front */}
              <div className="flashcard-face absolute inset-0 paper-card rounded-2xl p-8 flex flex-col items-center justify-center seigaiha-subtle">
                <span className="text-[11px] font-medium tracking-[0.16em] text-[#C83D35]">
                  {activeCard.deck} · Tap to reveal
                </span>
                <span className="mt-5 font-serif text-4xl sm:text-5xl font-medium text-[#24344D]">
                  {activeCard.front}
                </span>
              </div>

              {/* Back */}
              <div className="flashcard-face flashcard-back absolute inset-0 rounded-2xl p-8 flex flex-col items-center justify-center bg-[#24344D] text-[#F7F3EA] border border-[#24344D]">
                <span className="text-xs font-mono text-[#E9B9C2]">{activeCard.reading}</span>
                <span className="mt-2 font-serif text-2xl font-semibold">{activeCard.meaning}</span>
                {activeCard.example && (
                  <span className="mt-4 text-xs text-[#F7F3EA]/80 max-w-xs">{activeCard.example}</span>
                )}
              </div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i - 1 + deck.length) % deck.length);
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-[#24344D] bg-white border border-[#E2DACB] rounded-lg hover:bg-[#EFE9DC] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs tabular-nums text-[#5C5B56]">
                {(cardIndex % deck.length) + 1} / {deck.length}
              </span>
              <button
                type="button"
                onClick={handleToggleKnown}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                  knownIds.includes(activeCard.id)
                    ? 'bg-[#7A8972] text-white border-[#7A8972]'
                    : 'bg-white text-[#5C5B56] border-[#E2DACB] hover:text-[#24344D]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{knownIds.includes(activeCard.id) ? 'Reviewed' : 'Mark reviewed'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setCardIndex((i) => (i + 1) % deck.length);
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#24344D] rounded-lg hover:bg-[#1B283C] cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <p className="text-center text-[11px] text-[#828078]">
            {knownIds.length} of {FLASHCARD_DECK.length} cards marked reviewed this session
          </p>
        </div>
      )}

      {/* 6. MINI QUIZ */}
      {lessonTab === 'quiz' && (
        <div className="max-w-xl mx-auto paper-card rounded-2xl p-6 sm:p-8">
          {quizDone ? (
            <div className="text-center py-6">
              <HankoStamp char="良" size="lg" className="mx-auto" />
              <h3 className="mt-4 font-serif text-2xl font-semibold text-[#24344D]">
                お疲れ様でした — Well done!
              </h3>
              <p className="mt-2 text-sm text-[#5C5B56]">
                You answered{' '}
                <span className="font-mono font-bold text-[#24344D] tabular-nums">
                  {score} / {MINI_QUIZ_QUESTIONS.length}
                </span>{' '}
                questions accurately.
              </p>
              <button
                type="button"
                onClick={resetQuiz}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#24344D] rounded-lg hover:bg-[#1B283C] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-xs text-[#828078] mb-5">
                <span className="font-mono tabular-nums">
                  Question {quizIdx + 1} of {MINI_QUIZ_QUESTIONS.length}
                </span>
                <span className="font-mono tabular-nums text-[#24344D] font-medium">
                  Score: {score}
                </span>
              </div>

              <h3 className="font-serif text-base font-semibold text-[#24344D]">
                {currentQ.prompt}
              </h3>

              {currentQ.display && (
                <div className="my-5 py-6 px-4 rounded-xl bg-[#F7F3EA] border border-[#E2DACB] text-center font-serif text-3xl text-[#24344D]">
                  {currentQ.display}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5">
                {currentQ.options.map((opt, idx) => {
                  const chosen = selectedOption === idx;
                  const isCorrect = idx === currentQ.correctIndex;
                  let style = 'bg-white border-[#E2DACB] text-[#24344D] hover:bg-[#F7F3EA]';
                  if (selectedOption !== null) {
                    if (isCorrect) {
                      style = 'bg-[#EEF1EC] border-[#7A8972] text-[#292A28] font-semibold';
                    } else if (chosen) {
                      style = 'bg-[#F9EBEA] border-[#C83D35] text-[#AA3029]';
                    } else {
                      style = 'bg-white border-[#ECE5D8] text-[#828078]';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleAnswerQuiz(idx)}
                      className={`px-4 py-3 text-left text-xs border rounded-lg transition-colors cursor-pointer ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="mt-5 pt-4 border-t border-[#ECE5D8] space-y-3">
                  <p className="text-xs text-[#5C5B56] leading-relaxed">
                    {selectedOption === currentQ.correctIndex ? 'Correct — ' : 'Note — '}
                    {currentQ.explanation}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#24344D] rounded-lg hover:bg-[#1B283C] cursor-pointer"
                    >
                      {quizIdx + 1 >= MINI_QUIZ_QUESTIONS.length ? 'See Result' : 'Next Question'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
