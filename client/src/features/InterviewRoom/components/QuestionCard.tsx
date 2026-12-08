// Tác dụng: Thẻ hiển thị một câu hỏi (giai đoạn, ngữ cảnh từ CV/JD).
import React, { useState, useEffect } from 'react';
import type { Question } from '../types';
import { PHASE_LABEL } from '../constants';
import { useT } from '../../../i18n/translate';

interface QuestionCardProps {
  question: Question;
  currentAnswer: string;
  onAnswerChange: (answer: string) => void;
  index: number;
}

// difficulty la so 1-5 tu ngan hang cau hoi (P2-10), hoac chuoi Easy/Medium/Hard tu duong AI cu.
function difficultyTier(difficulty: string | number): 'easy' | 'medium' | 'hard' {
  if (typeof difficulty === 'number') {
    if (difficulty >= 4) return 'hard';
    if (difficulty >= 3) return 'medium';
    return 'easy';
  }
  const normalized = difficulty.toLowerCase();
  if (normalized === 'hard') return 'hard';
  if (normalized === 'medium') return 'medium';
  return 'easy';
}

function difficultyBadgeClass(difficulty: string | number): string {
  const tier = difficultyTier(difficulty);
  if (tier === 'hard') return 'bg-red-500/15 text-red-700';
  if (tier === 'medium') return 'bg-amber-500/15 text-amber-700';
  return 'bg-emerald-500/15 text-emerald-700';
}

function difficultyLabel(difficulty: string | number): string {
  if (typeof difficulty === 'number') return `${difficulty}/5`;
  return difficulty;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  currentAnswer,
  onAnswerChange,
  index
}) => {
  const [lang, setLang] = useState<'vi' | 'en'>('vi');
  // Chu giao dien theo ngon ngu chung; `lang` o tren chi la ngon ngu hien noi dung cau hoi (nut vi/en cua the).
  const { t } = useT();

  // Reset language to VI when question changes (optional UX choice, but good for consistency)
  useEffect(() => {
    // Avoid calling setState synchronously within an effect body
    setTimeout(() => setLang('vi'), 0);
  }, [question._id]);

  return (
    <div className="bg-surface/80 backdrop-blur-xl rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-line p-6 sm:p-8 flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-start mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-fg">
            {t('room.exam.questionTitle', { number: index + 1 })}
          </h2>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            {question.phase && PHASE_LABEL[question.phase] && (
              <span
                data-testid="question-phase"
                className="px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider bg-primary-500/15 text-primary-700"
              >
                {PHASE_LABEL[question.phase][lang]}
              </span>
            )}
            <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${difficultyBadgeClass(question.difficulty)}`}>
              {difficultyLabel(question.difficulty)}
            </span>
            {question.category && (
              <span className="text-xs font-semibold text-fg-muted bg-surface-3 px-2.5 py-1 rounded-md">
                {question.category}
              </span>
            )}
          </div>
          {question.contextLabel?.[lang] && (
            <p data-testid="question-context" className="mt-2 text-sm text-fg-muted">
              {question.contextLabel[lang]}
            </p>
          )}
        </div>
        
        <div className="bg-surface-3 p-1 rounded-lg inline-flex">
          <button
            onClick={() => setLang('vi')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${lang === 'vi' ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted hover:text-fg-soft hover:bg-surface-4/50'}`}
          >
            VI
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${lang === 'en' ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted hover:text-fg-soft hover:bg-surface-4/50'}`}
          >
            EN
          </button>
        </div>
      </div>

      <div className="prose prose-slate max-w-none mb-8">
        <p className="text-lg leading-relaxed text-fg-soft font-medium">
          {question.content[lang]}
        </p>
      </div>

      <div className="flex-1 flex flex-col min-h-[250px]">
        <label className="block text-sm font-bold text-fg-soft mb-2 uppercase tracking-wider flex justify-between items-center">
          <span>{t('room.exam.yourAnswer')}</span>
          {currentAnswer.length > 0 && (
            <span className="text-xs font-medium text-fg-subtle capitalize normal-case">
              {t('room.chars', { count: currentAnswer.length })}
            </span>
          )}
        </label>
        <textarea
          value={currentAnswer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder={t('room.exam.answerPlaceholder')}
          className="flex-1 w-full bg-surface-2/50 border border-line rounded-2xl p-4 sm:p-6 text-fg-soft text-base resize-none transition-all duration-200 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/10 focus:border-primary-400 placeholder:text-fg-subtle"
        />
      </div>
    </div>
  );
};
