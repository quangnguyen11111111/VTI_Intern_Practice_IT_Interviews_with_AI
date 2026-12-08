// Tác dụng: Zustand store ngôn ngữ giao diện chung (vi/en, F-13): đọc/ghi localStorage, đồng bộ thuộc tính
//   `lang` của thẻ <html>; `getLanguage()` cho code ngoài React (apiClient dịch lỗi).
import { create } from 'zustand';

export type Lang = 'vi' | 'en';

export const LANGUAGE_STORAGE_KEY = 'ui_language';
const DEFAULT_LANGUAGE: Lang = 'vi';

const readStoredLanguage = (): Lang => {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'en' || stored === 'vi' ? stored : DEFAULT_LANGUAGE;
  } catch {
    // localStorage bi chan (che do rieng tu...): dung mac dinh.
    return DEFAULT_LANGUAGE;
  }
};

const applyToDocument = (lang: Lang) => {
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
};

interface LanguageState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

const initialLanguage = readStoredLanguage();
applyToDocument(initialLanguage);

export const useLanguageStore = create<LanguageState>((set) => ({
  lang: initialLanguage,
  setLang: (lang) => {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Khong luu duoc thi van doi trong phien hien tai.
    }
    applyToDocument(lang);
    set({ lang });
  },
}));

/** Ngôn ngữ hiện tại, dùng ở code không phải component (vd apiClient). */
export const getLanguage = (): Lang => useLanguageStore.getState().lang;

/** Locale cho toLocaleString / Intl theo ngôn ngữ giao diện. */
export const localeOf = (lang: Lang): string => (lang === 'vi' ? 'vi-VN' : 'en-US');
