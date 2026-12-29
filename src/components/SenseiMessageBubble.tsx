import React, { useState } from 'react';
import {
  CheckCircle2,
  CornerDownRight,
  HelpCircle,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import { SenseiMessage, SenseiReplyMeta } from '../types';
import { parseSenseiMeta } from '../lib/senseiService';
import { SENSEI_AVATAR_IMAGE } from '../lib/mediaAssets';
import { HankoStamp } from './JapaneseMotifs';

interface SenseiMessageBubbleProps {
  message: SenseiMessage;
  includeRomaji: boolean;
  includeEnglish: boolean;
  onSelectAnswer: (messageId: string, selectedKey: string, isCorrect: boolean) => void;
  onQuickReply?: (text: string) => void;
  isLatestAssistant?: boolean;
}

/**
 * Safely renders inline kanji-reading pairs like 勉強（べんきょう） or 日本語(にほんご)
 * as authentic Japanese <ruby> furigana annotations without raw HTML injection.
 */
function renderWithFurigana(text: string): React.ReactNode {
  if (!text) return null;
  const pattern = /([\u4E00-\u9FFF々〆ヵヶ]+)[（(]([\u3040-\u309F\u30A0-\u30FFー・\s]+)[）)]/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const base = match[1];
    const reading = match[2].trim();
    parts.push(
      <ruby key={`ruby-${keyIdx++}`} className="jtj-ruby">
        {base}
        <rt>{reading}</rt>
      </ruby>,
    );
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
}

export function SenseiMessageBubble({
  message,
  includeRomaji,
  includeEnglish,
  onSelectAnswer,
  onQuickReply,
  isLatestAssistant,
}: SenseiMessageBubbleProps) {
  const [showHint, setShowHint] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[74%] rounded-2xl rounded-tr-sm bg-[#24344D] text-[#F7F3EA] px-4 py-3 break-words min-w-0">
          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">
            {message.text}
          </p>
          <div className="mt-1.5 text-[10px] text-[#E2DACB]/70 text-right font-mono tracking-wide">
            You
          </div>
        </div>
      </div>
    );
  }

  const meta: SenseiReplyMeta = parseSenseiMeta(message.metaJson);
  const pq = meta.practiceQuestion;
  const hasAnswered = Boolean(meta.answeredKey);
  const hasStudyCard = Boolean(
    meta.grammarCard?.structure ||
      meta.vocabularyCard?.word ||
      meta.kanjiCard?.character ||
      pq?.prompt,
  );

  return (
    <div className="flex items-start gap-2.5 sm:gap-3.5 min-w-0 animate-fade-in">
      <img
        src={SENSEI_AVATAR_IMAGE}
        alt="JTJ Sensei"
        loading="lazy"
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-[#E2DACB] shrink-0 mt-0.5 bg-[#F7F3EA]"
      />
      <div className="min-w-0 flex-1 sm:max-w-[88%] space-y-3">
        {/* Primary Teacher Utterance Surface */}
        <div className="bg-white border border-[#E2DACB] rounded-2xl rounded-tl-sm p-4 sm:p-5 space-y-4 overflow-hidden break-words shadow-[0_1px_2px_rgba(41,42,40,0.03)]">
          {/* Calm Editorial Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECE5D8]">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-serif font-semibold text-[#24344D] tracking-wide">
                JTJ Sensei <span className="text-[#C83D35]">先生</span>
              </span>
              {meta.detectedTopic && (
                <>
                  <span aria-hidden="true" className="text-[#CFC6B4]">·</span>
                  <span className="text-[#7A8972] font-medium truncate max-w-[200px]">
                    {meta.detectedTopic}
                  </span>
                </>
              )}
            </div>
            {meta.encouragement && !hasStudyCard && (
              <span className="text-[11px] font-serif italic text-[#7A8972]">
                {meta.encouragement}
              </span>
            )}
          </div>

          {/* Highlighted Japanese Example Block with Furigana */}
          {meta.japaneseText && (
            <div className="rounded-xl bg-[#FAF7F2] border border-[#E2DACB] px-4 py-3.5 sm:px-5 sm:py-4 space-y-1.5">
              <p className="font-serif text-[19px] sm:text-[21px] font-medium text-[#24344D] leading-[2.05] tracking-[0.02em]">
                {renderWithFurigana(meta.japaneseText)}
              </p>
              {(includeRomaji && meta.romaji) || (includeEnglish && meta.englishTranslation) ? (
                <div className="pt-2 border-t border-[#ECE5D8] space-y-0.5">
                  {includeRomaji && meta.romaji && (
                    <p className="text-xs font-mono text-[#7A8972] tracking-wide">
                      {meta.romaji}
                    </p>
                  )}
                  {includeEnglish && meta.englishTranslation && (
                    <p className="text-[12.5px] text-[#5C5B56] leading-relaxed">
                      {meta.englishTranslation}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {/* Teacher Explanation Prose */}
          {message.text && (
            <p className="text-[13.5px] sm:text-[14px] leading-[1.75] text-[#292A28] whitespace-pre-wrap max-w-[68ch]">
              {renderWithFurigana(message.text)}
            </p>
          )}

          {/* Distinct Polite Correction Callout */}
          {meta.correction?.hasCorrection && (
            <div className="rounded-xl bg-[#FBF0F2] border border-[#E9B9C2] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-serif font-semibold text-[#C83D35] tracking-[0.06em]">
                  Gentle Correction · 添削
                </span>
              </div>
              {meta.correction.original && (
                <div className="text-[13px] flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="line-through text-[#828078]">{meta.correction.original}</span>
                  {meta.correction.corrected && (
                    <span className="font-serif font-semibold text-[#24344D]">
                      → {renderWithFurigana(meta.correction.corrected)}
                    </span>
                  )}
                </div>
              )}
              {meta.correction.explanation && (
                <p className="text-xs text-[#292A28] leading-relaxed">
                  {meta.correction.explanation}
                </p>
              )}
            </div>
          )}

          {/* Natural Expression Suggestion */}
          {meta.naturalExpression?.expression && (
            <div className="rounded-xl bg-[#EEF1EC]/75 border border-[#7A8972]/35 p-4 space-y-1.5">
              <div className="text-[11px] font-serif font-semibold text-[#55634E] tracking-[0.05em]">
                More Natural Way · 自然な表現
              </div>
              <div className="font-serif text-[15px] font-semibold text-[#24344D] leading-[1.9]">
                {renderWithFurigana(meta.naturalExpression.expression)}
                {includeRomaji && meta.naturalExpression.romaji && (
                  <span className="ml-2 font-mono text-[11px] font-normal text-[#5C5B56]">
                    {meta.naturalExpression.romaji}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5C5B56] leading-relaxed">
                {meta.naturalExpression.note}
              </p>
            </div>
          )}

          {/* Follow-up prompt & gentle encouragement */}
          {meta.followUpQuestion && (
            <div className="pt-3 border-t border-[#ECE5D8] flex items-start gap-2.5">
              <CornerDownRight className="w-4 h-4 text-[#C83D35] shrink-0 mt-0.5" />
              <p className="text-[13px] font-medium text-[#24344D] leading-relaxed">
                {renderWithFurigana(meta.followUpQuestion)}
              </p>
            </div>
          )}

          {meta.encouragement && hasStudyCard && (
            <p className="text-[11.5px] font-serif italic text-[#7A8972]">
              {meta.encouragement}
            </p>
          )}
        </div>

        {/* Distinct Study Sheet: Grammar Classroom */}
        {meta.grammarCard?.structure && (
          <section className="rounded-2xl border border-[#24344D]/18 bg-[#FAF7F2] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2DACB]">
              <div className="min-w-0">
                <div className="text-[11px] font-serif text-[#C83D35] tracking-[0.08em]">
                  Grammar Classroom · 文法カード
                </div>
                <h4 className="mt-1 font-serif text-lg font-semibold text-[#24344D] break-words">
                  {renderWithFurigana(meta.grammarCard.structure)}
                </h4>
              </div>
              <HankoStamp char="文" size="sm" />
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-semibold text-[#24344D] mb-1">Meaning</div>
                <p className="text-[#5C5B56] leading-relaxed">{meta.grammarCard.meaning}</p>
              </div>
              <div>
                <div className="font-semibold text-[#24344D] mb-1">When to use it</div>
                <p className="text-[#5C5B56] leading-relaxed">{meta.grammarCard.usage}</p>
              </div>
            </div>

            {meta.grammarCard.examples?.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold text-[#24344D]">Examples</div>
                <div className="divide-y divide-[#ECE5D8] bg-white border border-[#E2DACB] rounded-xl overflow-hidden">
                  {meta.grammarCard.examples.map((ex, i) => (
                    <div key={i} className="px-4 py-3 space-y-0.5">
                      <div className="font-serif text-[15px] font-medium text-[#24344D] leading-[1.95]">
                        {renderWithFurigana(ex.japanese)}
                      </div>
                      {includeRomaji && ex.romaji && (
                        <div className="text-[11px] font-mono text-[#7A8972]">{ex.romaji}</div>
                      )}
                      {includeEnglish && ex.english && (
                        <div className="text-xs text-[#5C5B56]">{ex.english}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {meta.grammarCard.commonMistakes && (
              <div className="text-xs text-[#5C5B56] bg-[#FBF0F2] border border-[#E9B9C2] rounded-xl px-4 py-3 leading-relaxed">
                <span className="font-semibold text-[#C83D35]">Common mistake: </span>
                {meta.grammarCard.commonMistakes}
              </div>
            )}
          </section>
        )}

        {/* Distinct Study Sheet: Vocabulary Trainer */}
        {meta.vocabularyCard?.word && (
          <section className="rounded-2xl border border-[#24344D]/18 bg-[#FAF7F2] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E2DACB]">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-serif text-[#C83D35] tracking-[0.08em]">
                  Vocabulary Card · 語彙カード
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <span className="font-serif text-2xl font-semibold text-[#24344D] break-words">
                    {renderWithFurigana(meta.vocabularyCard.word)}
                  </span>
                  <span className="text-xs text-[#7A8972] font-medium">
                    {meta.vocabularyCard.kana}
                    {includeRomaji && meta.vocabularyCard.romaji && (
                      <span className="font-mono text-[#5C5B56]">
                        {' · '}{meta.vocabularyCard.romaji}
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-[#828078]">Meaning</div>
                <div className="font-serif text-sm font-semibold text-[#C83D35]">
                  {meta.vocabularyCard.meaning}
                </div>
              </div>
            </div>

            {meta.vocabularyCard.exampleSentence?.japanese && (
              <div className="rounded-xl bg-white border border-[#E2DACB] px-4 py-3 space-y-1">
                <div className="text-[11px] font-medium text-[#828078]">In a sentence</div>
                <div className="font-serif text-[15px] text-[#24344D] leading-[1.95]">
                  {renderWithFurigana(meta.vocabularyCard.exampleSentence.japanese)}
                </div>
                {includeRomaji && meta.vocabularyCard.exampleSentence.romaji && (
                  <div className="text-[11px] font-mono text-[#7A8972]">
                    {meta.vocabularyCard.exampleSentence.romaji}
                  </div>
                )}
                {includeEnglish && meta.vocabularyCard.exampleSentence.english && (
                  <div className="text-xs text-[#5C5B56]">
                    {meta.vocabularyCard.exampleSentence.english}
                  </div>
                )}
              </div>
            )}

            {meta.vocabularyCard.relatedWords?.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-[#24344D]">Related words</div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {meta.vocabularyCard.relatedWords.map((rw, i) => (
                    <div
                      key={i}
                      className="text-xs bg-white border border-[#ECE5D8] rounded-lg px-3.5 py-2 flex items-baseline justify-between gap-2"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-serif font-semibold text-[#24344D]">{rw.word}</span>
                        {rw.reading && (
                          <span className="text-[#7A8972] ml-1.5 text-[11px]">{rw.reading}</span>
                        )}
                      </span>
                      <span className="text-[#5C5B56] text-[11.5px] shrink-0">{rw.meaning}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Distinct Study Sheet: Kanji Studio with Genkouyoushi Manuscript Grid */}
        {meta.kanjiCard?.character && (
          <section className="rounded-2xl border border-[#24344D]/18 bg-[#FAF7F2] p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#E2DACB]">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-lg kanji-grid-box border border-[#C83D35]/55 flex items-center justify-center font-serif text-4xl sm:text-[44px] font-medium text-[#24344D] shrink-0">
                  {meta.kanjiCard.character}
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="text-[11px] font-serif text-[#C83D35] tracking-[0.08em]">
                    Kanji Studio · 漢字工房
                  </div>
                  <div className="font-serif text-lg font-semibold text-[#24344D] leading-snug">
                    {meta.kanjiCard.meaning}
                  </div>
                  <div className="text-xs text-[#5C5B56] flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>
                      <strong className="text-[#C83D35] font-medium">On: </strong>
                      {meta.kanjiCard.onyomi || '—'}
                    </span>
                    <span>
                      <strong className="text-[#24344D] font-medium">Kun: </strong>
                      {meta.kanjiCard.kunyomi || '—'}
                    </span>
                  </div>
                </div>
              </div>
              <HankoStamp char="漢" size="sm" className="hidden sm:inline-flex" />
            </div>

            {meta.kanjiCard.strokeOrderGuidance && (
              <div className="text-xs text-[#5C5B56] leading-relaxed bg-white border border-[#ECE5D8] rounded-xl px-4 py-3">
                <span className="font-semibold text-[#24344D]">Stroke order guide: </span>
                {meta.kanjiCard.strokeOrderGuidance}
              </div>
            )}

            {meta.kanjiCard.exampleWords?.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {meta.kanjiCard.exampleWords.map((ew, i) => (
                  <div
                    key={i}
                    className="text-xs bg-white border border-[#E2DACB] rounded-xl px-3.5 py-2.5 flex items-baseline justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-serif text-sm font-semibold text-[#24344D]">
                        {ew.word}
                      </span>
                      <span className="text-[#7A8972] ml-1.5 text-[11px]">{ew.reading}</span>
                    </div>
                    <div className="text-[11.5px] text-[#5C5B56] shrink-0">{ew.meaning}</div>
                  </div>
                ))}
              </div>
            )}

            {meta.kanjiCard.exampleSentence?.japanese && (
              <div className="rounded-xl bg-white border border-[#E2DACB] px-4 py-3 space-y-1">
                <div className="font-serif text-[15px] text-[#24344D] leading-[1.95]">
                  {renderWithFurigana(meta.kanjiCard.exampleSentence.japanese)}
                </div>
                {includeRomaji && meta.kanjiCard.exampleSentence.romaji && (
                  <div className="text-[11px] font-mono text-[#7A8972]">
                    {meta.kanjiCard.exampleSentence.romaji}
                  </div>
                )}
                {includeEnglish && meta.kanjiCard.exampleSentence.english && (
                  <div className="text-xs text-[#5C5B56]">
                    {meta.kanjiCard.exampleSentence.english}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Distinct Interactive Practice Exercise Card */}
        {pq?.prompt && (
          <section className="rounded-2xl border border-[#24344D]/25 bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_1px_3px_rgba(36,52,77,0.05)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECE5D8]">
              <div className="flex items-center gap-2 text-xs font-serif font-semibold text-[#24344D]">
                <HelpCircle className="w-4 h-4 text-[#C83D35] shrink-0" />
                <span>{pq.category ? `Practice Exercise · ${pq.category}` : 'Practice Exercise'}</span>
              </div>
              {pq.hint && !hasAnswered && (
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#7A8972] hover:text-[#24344D] cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{showHint ? 'Hide hint' : 'Show hint'}</span>
                </button>
              )}
            </div>

            <p className="text-[13.5px] font-medium text-[#292A28] leading-relaxed">
              {pq.prompt}
            </p>
            {pq.japanesePrompt && (
              <div className="font-serif text-[17px] font-medium text-[#24344D] bg-[#FAF7F2] border border-[#E2DACB] rounded-xl px-4 py-3 leading-[1.95]">
                {renderWithFurigana(pq.japanesePrompt)}
              </div>
            )}
            {showHint && pq.hint && !hasAnswered && (
              <div className="text-xs text-[#5C5B56] bg-[#EEF1EC]/75 border border-[#7A8972]/35 rounded-xl px-3.5 py-2.5 leading-relaxed">
                <span className="font-semibold text-[#55634E]">Hint: </span>
                {pq.hint}
              </div>
            )}

            {pq.options && pq.options.length > 0 && (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {pq.options.map((opt) => {
                  const isSelected = meta.answeredKey === opt.key;
                  const isRight = pq.correctKey === opt.key;
                  let cls =
                    'border-[#E2DACB] bg-[#FAF7F2] hover:border-[#24344D]/55 hover:bg-white text-[#24344D] cursor-pointer';
                  if (hasAnswered) {
                    if (isRight) {
                      cls = 'border-[#7A8972] bg-[#EEF1EC] text-[#24344D] cursor-default';
                    } else if (isSelected && !isRight) {
                      cls = 'border-[#C83D35] bg-[#FBF0F2] text-[#24344D] cursor-default';
                    } else {
                      cls = 'border-[#ECE5D8] bg-white text-[#828078] cursor-default opacity-75';
                    }
                  }

                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() => onSelectAnswer(message.id, opt.key, opt.key === pq.correctKey)}
                      className={`text-left px-3.5 py-3 rounded-xl border text-xs transition-colors flex items-start gap-2.5 min-h-[46px] ${cls}`}
                    >
                      <span className="font-mono font-semibold text-[11px] shrink-0 mt-0.5 tabular-nums">
                        {opt.key}.
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-serif text-[13.5px] font-medium block leading-snug">
                          {renderWithFurigana(opt.label)}
                        </span>
                        {includeRomaji && opt.reading && (
                          <span className="text-[10.5px] font-mono text-[#7A8972] block mt-0.5">
                            {opt.reading}
                          </span>
                        )}
                      </span>
                      {hasAnswered && isRight && (
                        <CheckCircle2 className="w-4 h-4 text-[#7A8972] shrink-0 mt-0.5" />
                      )}
                      {hasAnswered && isSelected && !isRight && (
                        <XCircle className="w-4 h-4 text-[#C83D35] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {hasAnswered && (
              <div className="pt-3 border-t border-[#ECE5D8] space-y-2 text-xs">
                <div
                  className={`font-serif text-sm font-semibold ${
                    meta.answeredCorrectly ? 'text-[#55634E]' : 'text-[#C83D35]'
                  }`}
                >
                  {meta.answeredCorrectly
                    ? 'Correct — よくできました！'
                    : `Not quite — the correct answer is ${pq.correctKey}.`}
                </div>
                {pq.explanation && (
                  <p className="text-[#292A28] leading-relaxed">{pq.explanation}</p>
                )}
                {pq.wrongOptionExplanations && pq.wrongOptionExplanations.length > 0 && (
                  <div className="space-y-1 pt-1.5">
                    <div className="text-[11px] font-semibold text-[#5C5B56]">
                      Why the other options differ:
                    </div>
                    {pq.wrongOptionExplanations.map((wx, i) => (
                      <div key={i} className="text-[11.5px] text-[#5C5B56] leading-relaxed">
                        <span className="font-mono font-semibold text-[#24344D]">{wx.key}:</span>{' '}
                        {wx.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Suggested Follow-Up Prompts */}
        {isLatestAssistant &&
          onQuickReply &&
          meta.suggestedReplies &&
          meta.suggestedReplies.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {meta.suggestedReplies.slice(0, 3).map((reply, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onQuickReply(reply)}
                  className="text-xs font-medium text-[#24344D] bg-white hover:bg-[#FAF7F2] border border-[#E2DACB] hover:border-[#C83D35]/45 rounded-lg px-3.5 py-2 transition-colors cursor-pointer"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}
