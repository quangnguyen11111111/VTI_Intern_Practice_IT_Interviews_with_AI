// Tác dụng: Danh sách số câu để chuyển nhanh giữa các câu (phòng phỏng vấn kiểu cũ).
import React from 'react';
import { useT } from '../../../i18n/translate';

interface QuestionNavigatorProps {
  totalQuestions: number;
  currentIndex: number;
  onSelectQuestion: (index: number) => void;
  answeredIndices: Set<number>;
}

export const QuestionNavigator: React.FC<QuestionNavigatorProps> = ({
  totalQuestions,
  currentIndex,
  onSelectQuestion,
  answeredIndices
}) => {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: totalQuestions }).map((_, index) => {
        const isCurrent = index === currentIndex;
        const isAnswered = answeredIndices.has(index);

        let baseClass = "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold transition-all duration-200 border-2 outline-none focus:ring-2 focus:ring-primary-400 focus:ring-offset-1 ";
        
        if (isCurrent) {
          baseClass += "bg-primary-600 text-white border-primary-600 shadow-md shadow-forest-900/10 scale-110 z-10";
        } else if (isAnswered) {
          baseClass += "bg-emerald-500/15 text-emerald-700 border-emerald-400/40 hover:bg-emerald-500/15 hover:border-emerald-400/40";
        } else {
          baseClass += "bg-surface text-fg-muted border-line hover:bg-surface-2 hover:border-line-strong";
        }

        return (
          <button
            key={index}
            onClick={() => onSelectQuestion(index)}
            className={baseClass}
            aria-label={t('room.exam.questionTitle', { number: index + 1 })}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
};
