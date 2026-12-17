// Tác dụng: Kiểm thử thanh "✨ Gợi ý sửa tất cả" (MATCH-2 bước 4): ẩn khi không còn gì, nút + lời giải thích, trạng thái
//   đang chạy, thông báo kết quả (có / không có câu AI).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLanguageStore } from '../../i18n/languageStore';
import { SuggestAllBar } from './SuggestAllBar';

afterEach(cleanup);
beforeEach(() => {
  act(() => useLanguageStore.getState().setLang('vi'));
});

describe('SuggestAllBar', () => {
  it('ẩn khi không còn dòng nào và chưa có thông báo', () => {
    const { container } = render(<SuggestAllBar count={0} busy={false} notice={null} onRun={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('hiện số dòng, nói rõ tốn 1 lượt, bấm thì chạy', () => {
    const onRun = vi.fn();
    render(<SuggestAllBar count={4} busy={false} notice={null} onRun={onRun} />);
    fireEvent.click(screen.getByRole('button', { name: /Gợi ý sửa tất cả \(4\)/ }));
    expect(onRun).toHaveBeenCalledOnce();
    expect(screen.getByText(/1 lượt trong hạn mức/)).toBeTruthy();
  });

  it('khoá nút khi AI đang viết', () => {
    render(<SuggestAllBar count={2} busy notice={null} onRun={() => {}} />);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('AI đang viết lại CV…')).toBeTruthy();
  });

  it('thông báo số câu đã đưa vào CV và số dòng còn câu mẫu; không có câu nào thì nói rõ', () => {
    const { rerender } = render(<SuggestAllBar count={0} busy={false} notice={{ added: 3, template: 1 }} onRun={() => {}} />);
    expect(screen.getByTestId('suggest-all-notice').textContent).toMatch(/Đã đưa 3 câu đề xuất.*1 yêu cầu AI chưa viết/);
    rerender(<SuggestAllBar count={2} busy={false} notice={{ added: 0, template: 2 }} onRun={() => {}} />);
    expect(screen.getByTestId('suggest-all-notice').textContent).toMatch(/chưa viết được câu nào/);
  });
});
