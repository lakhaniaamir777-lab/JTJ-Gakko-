import React from 'react';
import {
  ABOUT_HORIZON_IMAGE,
  ABOUT_LANTERN_IMAGE,
  ABOUT_STUDY_CIRCLE_IMAGE,
} from '../lib/mediaAssets';
import { ImageWithFallback } from './ImageWithFallback';
import { HankoStamp, JournalDivider, SakuraBlossom } from './JapaneseMotifs';

interface PurposePillar {
  index: string;
  jp: string;
  stamp: string;
  title: string;
  description: string;
}

const PURPOSE_PILLARS: PurposePillar[] = [
  {
    index: '01',
    jp: '共に学ぶ',
    stamp: '学',
    title: 'Learn Together',
    description:
      'Learn Japanese, explore Japanese culture, share resources, and improve together.',
  },
  {
    index: '02',
    jp: '共に備える',
    stamp: '備',
    title: 'Prepare Together',
    description:
      'Support students preparing for MEXT scholarships, university admissions, KOSEN, STC, and other study opportunities in Japan.',
  },
  {
    index: '03',
    jp: '共に繋がる',
    stamp: '縁',
    title: 'Connect Together',
    description:
      'Meet aspiring students, interact with selected scholars, exchange experiences, and build meaningful connections.',
  },
  {
    index: '04',
    jp: '共に育つ',
    stamp: '育',
    title: 'Grow Together',
    description:
      'Participate in community events, quizzes, competitions, discussions, and collaborative activities.',
  },
];

interface JtjStoryViewProps {
  /** Optional top utility slot (e.g. "Skip introduction" button during first-login welcome) */
  topAction?: React.ReactNode;
  /** Optional CTA buttons rendered inside the closing section */
  closingActions?: React.ReactNode;
  /** Optional subtle eyebrow label override for first-login greeting */
  welcomeName?: string;
}

export function JtjStoryView({
  topAction,
  closingActions,
  welcomeName,
}: JtjStoryViewProps) {
  return (
    <div className="space-y-14 sm:space-y-20 animate-fade-in">
      {/* 1. Main Hero — One Dream. One Journey. Japan. */}
      <section className="space-y-8">
        {topAction && (
          <div className="flex items-center justify-end">{topAction}</div>
        )}

        <div className="relative overflow-hidden rounded-2xl border border-[#E2DACB] bg-[#24344D]">
          <ImageWithFallback
            src={ABOUT_HORIZON_IMAGE}
            alt="Wooden bridge across misty water leading toward distant Mount Fuji beneath pale sakura blossoms at dawn"
            loading="eager"
            className="w-full h-[360px] sm:h-[460px] lg:h-[520px] object-cover object-center"
            fallbackLabel="JTJ — Journey to Japan"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#24344D]/92 via-[#24344D]/52 to-[#24344D]/18"
            aria-hidden="true"
          />

          <div
            className="hidden sm:flex absolute top-8 right-8 flex-col items-center gap-3 text-[#F7F3EA]/85 select-none"
            aria-hidden="true"
          >
            <span className="writing-vertical font-serif text-xs tracking-[0.28em]">
              一つの夢、一つの旅
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 lg:p-14 flex flex-col justify-end">
            <div className="max-w-3xl space-y-3 sm:space-y-4">
              <div className="font-serif text-xs tracking-[0.2em] text-[#E9B9C2]">
                {welcomeName ? `ようこそ、${welcomeName}さん · ` : ''}JTJ — Journey to Japan
              </div>
              <h1 className="font-serif text-[clamp(2rem,5vw,3.6rem)] font-semibold text-[#F7F3EA] leading-[1.08] tracking-tight">
                One Dream. One Journey. Japan.
              </h1>
              <p className="font-serif text-base sm:text-xl text-[#F7F3EA]/90 italic leading-snug">
                &ldquo;Different backgrounds. Different journeys. One shared dream — Japan.&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Supporting Editorial Introduction */}
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-start pt-2">
          <div className="lg:col-span-4 space-y-2">
            <div className="flex items-center gap-2.5">
              <HankoStamp char="旅" size="sm" />
              <span className="font-serif text-xs tracking-[0.16em] text-[#C83D35]">
                私たちの物語
              </span>
            </div>
            <p className="font-serif text-lg sm:text-xl font-medium text-[#24344D] leading-snug">
              A student-led community built on shared ambition.
            </p>
          </div>
          <div className="lg:col-span-8 space-y-4 text-[15px] sm:text-base text-[#292A28]/88 leading-[1.85] max-w-[66ch]">
            <p>
              Welcome to a community of aspiring students, MEXT applicants, Japanese learners, and
              scholars who share a common dream of Japan.
            </p>
            <p className="text-[#5C5B56]">
              Whether you&apos;re just beginning to learn Japanese, preparing for the MEXT
              Scholarship, exploring study opportunities, or already selected to study in Japan,
              JTJ is a place where your journey can grow alongside others.
            </p>
          </div>
        </div>
      </section>

      <JournalDivider label="私たちの目的" />

      {/* 2. Our Purpose — Four Editorial Chapters */}
      <section className="space-y-10">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-6 space-y-2">
            <div className="font-serif text-xs tracking-[0.18em] text-[#C83D35]">
              Our Purpose
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#24344D] leading-[1.16]">
              Four ways we move forward together
            </h2>
          </div>
          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-2xl border border-[#E2DACB] bg-white">
              <div className="aspect-[16/10] sm:aspect-[4/3] lg:aspect-[16/10] overflow-hidden bg-[#EFE9DC]">
                <ImageWithFallback
                  src={ABOUT_STUDY_CIRCLE_IMAGE}
                  alt="Students studying Japanese together at a warm oak table in a quiet timber library"
                  loading="lazy"
                  className="w-full h-full object-cover"
                  fallbackLabel="Learn Together"
                />
              </div>
              <figcaption className="px-4 py-2.5 text-[11.5px] font-serif italic text-[#828078] bg-[#FAF7F2] border-t border-[#ECE5D8]">
                Every conversation, study note, and milestone contributes to someone else&apos;s step forward.
              </figcaption>
            </figure>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-x-12 gap-y-0 border-t border-[#E2DACB]">
          {PURPOSE_PILLARS.map((pillar) => (
            <article
              key={pillar.index}
              className="py-8 border-b border-[#E2DACB] flex items-start gap-5"
            >
              <div className="flex flex-col items-center gap-2.5 shrink-0 pt-0.5">
                <span className="font-mono text-xs tabular-nums text-[#828078] tracking-widest">
                  {pillar.index}
                </span>
                <HankoStamp char={pillar.stamp} size="sm" />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="font-serif text-[11.5px] tracking-[0.14em] text-[#7A8972]">
                  {pillar.jp}
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#24344D]">
                  {pillar.index} — {pillar.title}
                </h3>
                <p className="text-[14.5px] text-[#5C5B56] leading-[1.75] max-w-[50ch]">
                  {pillar.description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Our Community Philosophy — Atmospheric Indigo Feature */}
      <section className="relative overflow-hidden rounded-2xl border border-[#24344D]/25 bg-[#24344D] text-[#F7F3EA]">
        <ImageWithFallback
          src={ABOUT_LANTERN_IMAGE}
          alt="Warm paper lanterns glowing along a quiet stone walkway in Kyoto at dusk"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="JTJ Philosophy"
        />
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#24344D]/92 via-[#24344D]/82 to-[#1B283C]/88"
          aria-hidden="true"
        />

        <div className="relative z-10 px-6 py-12 sm:px-12 sm:py-16 lg:px-16 lg:py-20 max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2.5 text-xs font-serif tracking-[0.18em] text-[#E9B9C2]">
            <SakuraBlossom size={16} />
            <span>Our Community Philosophy</span>
          </div>

          <blockquote className="font-serif text-[clamp(1.75rem,3.6vw,2.75rem)] font-semibold leading-[1.2] text-[#F7F3EA]">
            &ldquo;Your journey doesn&apos;t have to be a solo journey.&rdquo;
          </blockquote>

          <div className="w-14 h-px bg-[#E9B9C2]/50 mx-auto" aria-hidden="true" />

          <div className="space-y-4 text-[15px] sm:text-base text-[#F7F3EA]/88 leading-[1.85] max-w-[62ch] mx-auto">
            <p>
              Some are just beginning to learn Hiragana. Some are preparing for their MEXT
              examinations. Some have already been selected. But everyone has something to learn
              and something to share.
            </p>
            <p className="text-[#F7F3EA]">
              At JTJ, we believe that when people with the same dream come together, the journey
              becomes more meaningful.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Closing Section — The Journey Starts Here */}
      <section className="paper-card rounded-2xl px-6 py-12 sm:px-12 sm:py-16 text-center space-y-6 washi-ruled">
        <div className="flex justify-center">
          <SakuraBlossom size={26} />
        </div>

        <div className="space-y-2.5 max-w-xl mx-auto">
          <div className="font-serif text-xs tracking-[0.2em] text-[#C83D35]">
            日本への旅はここから
          </div>
          <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#24344D] leading-tight">
            The journey to Japan starts here.
          </h2>
          <p className="font-serif text-base sm:text-lg text-[#5C5B56] tracking-[0.04em]">
            Learn. Prepare. Connect. Grow.
          </p>
          <p className="pt-2 font-serif text-lg sm:text-xl font-medium text-[#24344D]">
            Welcome to JTJ. <span aria-label="Japan">🇯🇵</span>
          </p>
        </div>

        {closingActions && (
          <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
            {closingActions}
          </div>
        )}
      </section>
    </div>
  );
}
