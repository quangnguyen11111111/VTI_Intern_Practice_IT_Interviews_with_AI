// Tác dụng: Thông báo khi file JD/CV khó đọc (không có lớp chữ, bố cục phức tạp, ...).
import React from 'react';
import type { IParseQuality } from '../../types/intake';
import { useT } from '../../i18n/translate';

interface ParseQualityBannerProps {
  parseQuality: IParseQuality;
}

export const ParseQualityBanner: React.FC<ParseQualityBannerProps> = ({ parseQuality }) => {
  const { t } = useT();
  if (parseQuality.warnings.length === 0) return null;

  return (
    <div className="p-4 bg-amber-500/15 border border-amber-400/40 rounded-2xl flex items-start gap-3 text-amber-700">
      <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <div>
        <p className="font-semibold">{t('intake.parseQuality', { percent: Math.round(parseQuality.confidence * 100) })}</p>
        <ul className="mt-1 list-disc list-inside text-sm">
          {parseQuality.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
