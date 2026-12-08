// Tác dụng: Ô chọn chế độ luyện tập (TARGET / CALIBRATED / GAP_FOCUSED).
import React from 'react';
import { PRACTICE_MODE_LABEL_KEY } from '../../types/intake';
import { useT } from '../../i18n/translate';
import type { InterviewPracticeMode } from '../../types/intake';

const MODES: InterviewPracticeMode[] = ['TARGET', 'CALIBRATED', 'GAP_FOCUSED'];

interface ModeSelectorProps {
  value: InterviewPracticeMode;
  onChange: (mode: InterviewPracticeMode) => void;
  recommendedMode?: InterviewPracticeMode;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({ value, onChange, recommendedMode }) => {
  const { t } = useT();
  return (
    <div className="space-y-3">
      {MODES.map((mode) => {
        const info = PRACTICE_MODE_LABEL_KEY[mode];
        const isSelected = value === mode;
        return (
          <label
            key={mode}
            className={`flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${
              isSelected ? 'border-primary-600 bg-primary-500/15 shadow-[0_0_0_4px_rgba(200,121,44,0.15)]' : 'border-line bg-surface hover:border-primary-400/60'
            }`}
          >
            <input type="radio" name="practice-mode" checked={isSelected} onChange={() => onChange(mode)} className="mt-1 h-4 w-4 text-primary-600 focus:ring-primary-500" />
            <div>
              <p className="font-bold text-fg">
                {t(info.title)}
                {recommendedMode === mode && (
                  <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700">{t('setup.mode.recommended')}</span>
                )}
              </p>
              <p className="text-sm text-fg-muted mt-0.5">{t(info.description)}</p>
            </div>
          </label>
        );
      })}
    </div>
  );
};
