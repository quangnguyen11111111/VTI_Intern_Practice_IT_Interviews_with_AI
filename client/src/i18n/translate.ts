// Tác dụng: Hàm dịch thuần `translate(lang, key, params)` (thay {ten} bằng tham số), `translateRich` (tham số là
//   phần tử React), `isMessageKey`, và hook `useT()` trả { t, tKey, tRich, lang, setLang } theo ngôn ngữ chung.
import { cloneElement, isValidElement, useCallback, type ReactNode } from 'react';
import { useLanguageStore, type Lang } from './languageStore';
import { vi, type MessageKey } from './messages/vi';
import { en } from './messages/en';

export type { MessageKey };
export type TranslateParams = Record<string, string | number>;

const DICTIONARIES: Record<Lang, Record<MessageKey, string>> = { vi, en };

export const isMessageKey = (value: unknown): value is MessageKey =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(vi, value);

export function translate(lang: Lang, key: MessageKey, params?: TranslateParams): string {
  const template = DICTIONARIES[lang][key] ?? vi[key];
  if (!params) return template;
  // Tham so khong truyen thi giu nguyen {ten} de de phat hien khi test.
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match
  );
}

/**
 * Dịch chuỗi CÓ THỂ là key: là key trong từ điển thì dịch, không thì trả nguyên văn.
 * Dùng cho message lỗi form: schema zod đặt message là key (`validation.*`), còn lỗi trường do server trả là chữ thường.
 */
export function translateMaybeKey(lang: Lang, value: string | undefined | null): string {
  if (!value) return '';
  return isMessageKey(value) ? translate(lang, value) : value;
}

/**
 * Như translate nhưng tham số có thể là phần tử React (vd <strong>), để câu vẫn nằm trọn trong từ điển mà giữ được
 * định dạng: translateRich('vi', 'x', { count: <strong>3</strong> }) → ['Đã trích xuất ', <strong>3</strong>, ' yêu cầu'].
 */
export function translateRich(lang: Lang, key: MessageKey, params: Record<string, ReactNode>): ReactNode[] {
  const template = DICTIONARIES[lang][key] ?? vi[key];
  return template.split(/(\{\w+\})/g).map((part, index) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    if (!name || !(name in params)) return part;
    const value = params[name];
    return isValidElement(value) ? cloneElement(value, { key: index }) : value;
  });
}

export function useT() {
  const lang = useLanguageStore((state) => state.lang);
  const setLang = useLanguageStore((state) => state.setLang);
  const t = useCallback((key: MessageKey, params?: TranslateParams) => translate(lang, key, params), [lang]);
  const tKey = useCallback((value: string | undefined | null) => translateMaybeKey(lang, value), [lang]);
  const tRich = useCallback(
    (key: MessageKey, params: Record<string, ReactNode>) => translateRich(lang, key, params),
    [lang]
  );
  return { t, tKey, tRich, lang, setLang };
}
