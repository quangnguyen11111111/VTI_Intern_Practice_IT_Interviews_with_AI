import React from 'react';
import { PRACTICE_MODE_LABEL } from '../../types/intake';
import type { InterviewPracticeMode } from '../../types/intake';

const MODES: InterviewPracticeMode[] = ['TARGET', 'CALIBRATED', 'GAP_FOCUSED'];

interface ModeSelectorProps {
  value: InterviewPracticeMode;
  onChange: (mode: InterviewPracticeMode) => void;
  recommendedMode?: InterviewPracticeMode;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ value, onChange, recommendedMode }) => {
  return (
    <div className="space-y-3">
      {MODES.map((mode) => {
        const info = PRACTICE_MODE_LABEL[mode];
        const isSelected = value === mode;
        return (
          <label
            key={mode}
            className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
              isSelected ? 'border-indigo-600 bg-indigo-50/50 shadow-[0_0_0_4px_rgba(79,70,229,0.1)]' : 'border-slate-100 bg-white hover:border-indigo-300'
            }`}
          >
            <input type="radio" name="practice-mode" checked={isSelected} onChange={() => onChange(mode)} className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500" />
            <div>
              <p className="font-bold text-slate-800">
                {info.title}
                {recommendedMode === mode && (
                  <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Gợi ý cho bạn</span>
                )}
              </p>
              <p className="text-sm text-slate-500 mt-0.5">{info.description}</p>
            </div>
          </label>
        );
      })}
    </div>
  );
};
