// Tác dụng: Thanh tiến độ số câu đã trả lời.
import React from 'react';
import { useT } from '../../../i18n/translate';

interface ProgressBarProps {
  total: number;
  completed: number;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ total, completed }) => {
  const { t } = useT();
  const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2">
        <span className="text-sm font-medium text-fg-muted">{t('room.exam.progress')}</span>
        <span className="text-sm font-bold text-primary-600">{percentage}%</span>
      </div>
      <div className="w-full bg-surface-4 rounded-full h-2.5 overflow-hidden shadow-inner">
        <div 
          className="bg-primary-600 h-2.5 rounded-full transition-all duration-500 ease-out relative" 
          style={{ width: `${percentage}%` }}
        >
          <div className="absolute top-0 right-0 bottom-0 left-0 bg-surface/20 animate-[shimmer_2s_infinite]"></div>
        </div>
      </div>
    </div>
  );
};
