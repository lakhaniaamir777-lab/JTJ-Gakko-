import { JapaneseLevel, JlptTarget } from '../types';

const ROADMAP_STEPS: Array<{ id: string; label: string; jp: string; focus: string }> = [
  { id: 'Beginner', label: 'Beginner', jp: '入門', focus: 'Kana & Greetings' },
  { id: 'N5', label: 'JLPT N5', jp: '五級', focus: 'Basic Sentences' },
  { id: 'N4', label: 'JLPT N4', jp: '四級', focus: 'Everyday Life' },
  { id: 'N3', label: 'JLPT N3', jp: '三級', focus: 'Intermediate' },
  { id: 'N2', label: 'JLPT N2', jp: '二級', focus: 'University Ready' },
  { id: 'N1', label: 'JLPT N1', jp: '一級', focus: 'Advanced Fluency' },
];

function levelToIndex(level: JapaneseLevel): number {
  if (level === 'Beginner') return 0;
  if (level === 'JLPT N5') return 1;
  if (level === 'JLPT N4') return 2;
  if (level === 'JLPT N3') return 3;
  if (level === 'JLPT N2') return 4;
  return 5;
}

function targetToIndex(target: JlptTarget): number {
  return ['N5', 'N4', 'N3', 'N2', 'N1'].indexOf(target) + 1;
}

export function JlptRoadmap({
  currentLevel,
  targetLevel,
}: {
  currentLevel: JapaneseLevel;
  targetLevel: JlptTarget;
}) {
  const currentIdx = levelToIndex(currentLevel);
  const targetIdx = targetToIndex(targetLevel);

  return (
    <div className="paper-card rounded-xl p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div>
          <div className="text-[11px] font-serif tracking-[0.14em] text-[#C83D35]">
            日本語能力試験の道
          </div>
          <h2 className="font-serif text-base font-semibold text-[#24344D]">
            Your JLPT Roadmap
          </h2>
        </div>
        <div className="text-xs text-[#5C5B56]">
          Current: <strong className="text-[#24344D]">{currentLevel}</strong>
          <span aria-hidden="true"> · </span>
          Goal: <strong className="text-[#C83D35]">JLPT {targetLevel}</strong>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {ROADMAP_STEPS.map((step, idx) => {
          const isCurrent = idx === currentIdx;
          const isTarget = idx === targetIdx;
          const isCompleted = idx < currentIdx;
          const isOnPath = idx > currentIdx && idx <= targetIdx;

          return (
            <div
              key={step.id}
              className={`rounded-lg border p-3 text-center transition-colors ${
                isCurrent
                  ? 'border-[#24344D] bg-[#24344D] text-[#F7F3EA]'
                  : isTarget
                    ? 'border-[#C83D35] bg-[#F9EBEA]/75 text-[#24344D]'
                    : isCompleted
                      ? 'border-[#7A8972]/60 bg-[#EEF1EC] text-[#24344D]'
                      : isOnPath
                        ? 'border-[#E2DACB] bg-[#FAF7F2] text-[#24344D]'
                        : 'border-[#ECE5D8] bg-white text-[#828078]'
              }`}
            >
              <div
                className={`font-serif text-xs ${
                  isCurrent ? 'text-[#E9B9C2]' : isTarget ? 'text-[#C83D35]' : 'text-[#828078]'
                }`}
              >
                {step.jp}
              </div>
              <div className="font-serif text-sm font-semibold mt-0.5">{step.label}</div>
              <div
                className={`text-[10px] mt-1 ${
                  isCurrent ? 'text-[#F7F3EA]/80' : 'text-[#5C5B56]'
                }`}
              >
                {isCurrent ? 'You are here' : isTarget ? 'Target goal' : isCompleted ? 'Passed' : step.focus}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
