// Tác dụng: Thanh tiến trình các bước (vòng số + tên bước), dùng chung cho stepper của /setup và /fit.
import React from 'react';

interface StepIndicatorProps {
  /** Tên từng bước, đã dịch. */
  titles: string[];
  /** Bước đang mở, đếm từ 1. */
  current: number;
}

export const StepIndicator: React.FC<StepIndicatorProps> = ({ titles, current }) => (
  <ol className="flex items-center mb-10">
    {titles.map((title, index) => {
      const stepNumber = index + 1;
      const isActive = current === stepNumber;
      const isDone = current > stepNumber;
      return (
        <li key={title} className="flex-1 flex items-center">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${
                isDone
                  ? 'bg-primary-600 text-white'
                  : isActive
                    ? 'bg-primary-500/15 text-primary-700 border-2 border-primary-600'
                    : 'bg-surface-3 text-fg-subtle'
              }`}
            >
              {isDone ? '✓' : stepNumber}
            </div>
            <span className={`text-xs font-semibold ${isActive ? 'text-primary-700' : 'text-fg-subtle'}`}>{title}</span>
          </div>
          {stepNumber < titles.length && <div className={`flex-1 h-0.5 mx-2 ${current > stepNumber ? 'bg-primary-600' : 'bg-surface-3'}`} />}
        </li>
      );
    })}
  </ol>
);
