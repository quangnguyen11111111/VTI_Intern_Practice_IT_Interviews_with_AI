// Tác dụng: Nút chuyển ngôn ngữ giao diện VI / EN (F-13), dùng trên thanh điều hướng; ghi vào languageStore.
import React from 'react';
import { useT } from './translate';
import type { Lang } from './languageStore';

const OPTIONS: Array<{ value: Lang; short: string }> = [
  { value: 'vi', short: 'VI' },
  { value: 'en', short: 'EN' },
];

export const LanguageToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t, lang, setLang } = useT();
  return (
    <div role="group" aria-label={t('common.language')} className={`inline-flex items-center bg-surface-3 rounded-lg p-0.5 ${className}`}>
      {OPTIONS.map(({ value, short }) => (
        <button
          key={value}
          type="button"
          onClick={() => setLang(value)}
          aria-pressed={lang === value}
          title={t(`common.languageName.${value}`)}
          className={`px-2 py-1 rounded-md text-xs font-bold transition-all ${
            lang === value ? 'bg-surface text-primary-700 shadow-sm' : 'text-fg-muted hover:text-fg-soft'
          }`}
        >
          {short}
        </button>
      ))}
    </div>
  );
};
