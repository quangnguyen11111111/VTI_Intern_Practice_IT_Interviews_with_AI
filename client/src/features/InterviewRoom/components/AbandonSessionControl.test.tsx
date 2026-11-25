// Tác dụng: Kiểm thử nút "Kết thúc buổi" (M2): phiên bài thi chỉ có "Bỏ phiên"; phiên hội thoại < 2 câu chính không
//   được chấm sớm; ≥ 2 câu chính thì "Chấm phần đã trả lời" gọi API với evaluateAnswered = true.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../../services/api/interviewApi', () => ({
  interviewApi: { abandonSession: vi.fn() },
}));

import { interviewApi } from '../../../services/api/interviewApi';
import { AbandonSessionControl } from './AbandonSessionControl';

afterEach(() => {
  cleanup();
  vi.mocked(interviewApi.abandonSession).mockReset();
});

describe('AbandonSessionControl', () => {
  it('phiên bài thi: chỉ có bỏ phiên, gọi API với evaluateAnswered = false', async () => {
    vi.mocked(interviewApi.abandonSession).mockResolvedValue({ status: 'ABANDONED', version: 4, endedEarly: false, replayed: false });
    const onDone = vi.fn();
    render(<AbandonSessionControl sessionId="s1" version={3} lang="vi" mainAnswered={null} onDone={onDone} />);
    fireEvent.click(screen.getByTestId('abandon-open'));
    expect(screen.queryByTestId('abandon-evaluate')).toBeNull();
    expect(screen.queryByTestId('abandon-early-note')).toBeNull();
    fireEvent.click(screen.getByTestId('abandon-drop'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ status: 'ABANDONED' })));
    expect(interviewApi.abandonSession).toHaveBeenCalledWith('s1', 3, false);
  });

  it('phiên hội thoại mới trả lời 1 câu chính: báo cần ≥ 2 câu, không có nút chấm', () => {
    render(<AbandonSessionControl sessionId="s1" version={3} lang="vi" mainAnswered={1} onDone={() => undefined} />);
    fireEvent.click(screen.getByTestId('abandon-open'));
    expect(screen.getByTestId('abandon-early-note').textContent).toContain('ít nhất 2 câu chính');
    expect(screen.queryByTestId('abandon-evaluate')).toBeNull();
  });

  it('phiên hội thoại 2 câu chính: "Chấm phần đã trả lời" gọi API với evaluateAnswered = true', async () => {
    vi.mocked(interviewApi.abandonSession).mockResolvedValue({ status: 'EVALUATING', version: 6, endedEarly: true, operationId: 'op', replayed: false });
    const onDone = vi.fn();
    render(<AbandonSessionControl sessionId="s1" version={5} lang="vi" mainAnswered={2} onDone={onDone} />);
    fireEvent.click(screen.getByTestId('abandon-open'));
    fireEvent.click(screen.getByTestId('abandon-evaluate'));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ status: 'EVALUATING', endedEarly: true })));
    expect(interviewApi.abandonSession).toHaveBeenCalledWith('s1', 5, true);
  });

  it('API lỗi: giữ hộp thoại, hiện lỗi, không gọi onDone', async () => {
    vi.mocked(interviewApi.abandonSession).mockRejectedValue(new Error('Trạng thái hoặc phiên bản phiên đã thay đổi'));
    const onDone = vi.fn();
    render(<AbandonSessionControl sessionId="s1" version={3} lang="vi" mainAnswered={null} onDone={onDone} />);
    fireEvent.click(screen.getByTestId('abandon-open'));
    fireEvent.click(screen.getByTestId('abandon-drop'));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Trạng thái hoặc phiên bản phiên đã thay đổi');
    expect(onDone).not.toHaveBeenCalled();
  });
});
