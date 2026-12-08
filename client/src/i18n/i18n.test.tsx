// Tác dụng: Kiểm thử i18n (F-13): hàm dịch + tham số, từ điển en khớp key/tham số với vi, translateRich,
//   translateMaybeKey, describeError, quy tắc dịch lỗi theo code (en / vi / mã lạ), store localStorage + <html lang>, nút VI/EN.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LANGUAGE_STORAGE_KEY, useLanguageStore } from './languageStore';
import { translate, translateMaybeKey, translateRich, useT } from './translate';
import { describeError, ERROR_MESSAGES, localizeError, localizeThrownError } from './errorMessages';
import { LanguageToggle } from './LanguageToggle';
import { vi as viMessages } from './messages/vi';
import { en as enMessages } from './messages/en';

afterEach(cleanup);
beforeEach(() => {
  act(() => useLanguageStore.getState().setLang('vi'));
});

describe('translate', () => {
  it('trả chữ theo ngôn ngữ và thay tham số {ten}', () => {
    expect(translate('vi', 'nav.history')).toBe('Lịch sử');
    expect(translate('en', 'nav.history')).toBe('History');
  });

  it('từ điển en có đủ key của vi và không có chuỗi rỗng', () => {
    expect(Object.keys(enMessages).sort()).toEqual(Object.keys(viMessages).sort());
    for (const value of Object.values(enMessages)) expect(value.trim()).not.toBe('');
  });

  it('bản en dùng đúng các tham số {ten} như bản vi (sai tên tham số thì giao diện hiện nguyên {ten})', () => {
    const params = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(viMessages) as Array<keyof typeof viMessages>) {
      expect({ key, params: params(enMessages[key]) }).toEqual({ key, params: params(viMessages[key]) });
    }
  });

  it('translateRich giữ phần tử React ở vị trí tham số', () => {
    render(<p data-testid="rich">{translateRich('en', 'setup.jd.extracted', { count: <strong>3</strong>, label: 'JD A' })}</p>);
    const node = screen.getByTestId('rich');
    expect(node.textContent).toBe('Extracted 3 requirements from JD “JD A”.');
    expect(node.querySelector('strong')?.textContent).toBe('3');
  });

  it('translateMaybeKey: key thì dịch (lỗi form zod), chữ thường thì giữ nguyên (lỗi trường từ server)', () => {
    expect(translateMaybeKey('en', 'setup.manual.levelRequired')).toBe('Please choose a level');
    expect(translateMaybeKey('en', 'Email đã tồn tại')).toBe('Email đã tồn tại');
    expect(translateMaybeKey('en', undefined)).toBe('');
  });

  it('describeError: lỗi có message thì hiện message, không có thì dùng câu dự phòng theo ngôn ngữ', () => {
    expect(describeError(new Error('Boom'), 'cv.error.save', 'en')).toBe('Boom');
    expect(describeError({ code: 'X', message: 'Lỗi server' }, 'cv.error.save', 'vi')).toBe('Lỗi server');
    expect(describeError(null, 'cv.error.save', 'en')).toBe('Could not save the draft.');
  });
});

describe('localizeError', () => {
  it('en: dùng bản en của bảng', () => {
    expect(localizeError('STT_EMPTY', 'Không nghe rõ lời nói', 'en')).toBe(ERROR_MESSAGES.STT_EMPTY.en);
  });

  it('vi: giữ message server (cụ thể nhất) khi bảng không khai báo bản vi', () => {
    const server = 'Cần trả lời ít nhất 2 câu chính để chấm phần đã trả lời';
    expect(localizeError('EARLY_EVALUATION_NOT_ALLOWED', server, 'vi')).toBe(server);
  });

  it('vi: thay message tiếng Anh của server bằng bản vi', () => {
    expect(localizeError('QUOTA_EXCEEDED', 'Daily interview quota exceeded. Please try again tomorrow.', 'vi')).toBe(
      ERROR_MESSAGES.QUOTA_EXCEEDED.vi
    );
  });

  it('mã lạ: giữ message server; không có gì thì câu chung theo ngôn ngữ', () => {
    expect(localizeError('SOMETHING_NEW', 'Lỗi mới', 'en')).toBe('Lỗi mới');
    expect(localizeError(undefined, undefined, 'en')).toBe(translate('en', 'common.requestFailed'));
  });

  it('localizeThrownError dịch lại theo ngôn ngữ chỉ định từ serverMessage gốc', () => {
    const apiError = { message: 'đã dịch theo ngôn ngữ chung', serverMessage: 'Bản ghi âm quá dài', code: 'AUDIO_TOO_LONG' };
    expect(localizeThrownError(apiError, 'en')).toBe(ERROR_MESSAGES.AUDIO_TOO_LONG.en);
    expect(localizeThrownError(apiError, 'vi')).toBe('Bản ghi âm quá dài');
    expect(localizeThrownError(null, 'en')).toBeUndefined();
  });
});

describe('languageStore + LanguageToggle', () => {
  const Probe = () => {
    const { t } = useT();
    return <p>{t('nav.analytics')}</p>;
  };

  it('bấm EN: chữ đổi ngay, lưu localStorage, cập nhật <html lang>', () => {
    render(
      <>
        <LanguageToggle />
        <Probe />
      </>
    );
    expect(screen.getByText('Thống kê')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));

    expect(screen.getByText('Analytics')).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(screen.getByRole('button', { name: 'EN' })).toHaveAttribute('aria-pressed', 'true');
  });
});
