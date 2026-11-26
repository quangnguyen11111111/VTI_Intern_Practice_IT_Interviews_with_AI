// Tác dụng: Kiểm thử mục "Luyện chủ đề yếu" (4.4): chủ đề đủ câu có nút "Luyện chủ đề này" tạo phiên với focusSkillIds
//   rồi chuyển vào phòng; chủ đề thiếu câu hiện gợi ý chủ đề gần; không có chủ đề / API lỗi thì ẩn.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../../services/api/interviewApi', () => ({
  interviewApi: { fetchPracticeTopics: vi.fn(), setupInterview: vi.fn() },
}));

import { interviewApi } from '../../../services/api/interviewApi';
import { PracticeTopics } from './PracticeTopics';

afterEach(() => {
  cleanup();
  vi.mocked(interviewApi.fetchPracticeTopics).mockReset();
  vi.mocked(interviewApi.setupInterview).mockReset();
});

const Location = () => <span data-testid="location">{useLocation().pathname}</span>;
const renderTopics = () =>
  render(
    <MemoryRouter initialEntries={['/interview/s1/result']}>
      <Routes>
        <Route path="*" element={<><PracticeTopics sessionId="s1" language="vi" /><Location /></>} />
      </Routes>
    </MemoryRouter>
  );

const setup = { jobPosition: 'role1', level: 'level1', techStacks: ['tech1'], language: 'VI' as const, secondsPerQuestion: 240 };

describe('PracticeTopics', () => {
  it('chủ đề đủ câu: bấm "Luyện chủ đề này" tạo phiên với focusSkillIds và vào phòng phỏng vấn', async () => {
    vi.mocked(interviewApi.fetchPracticeTopics).mockResolvedValue({
      setup,
      topics: [{ skillId: 'sk1', name: { en: 'SQL indexing', vi: 'Chỉ mục SQL' }, averageScore: 3.5, questionCount: 2, availableQuestions: 4, practiceable: true, alternatives: [] }],
    });
    vi.mocked(interviewApi.setupInterview).mockResolvedValue({ _id: 'new-session' });
    renderTopics();
    expect(await screen.findByText('Chỉ mục SQL')).toBeTruthy();
    expect(screen.getByText('Điểm TB 3.5/10 · 2 câu')).toBeTruthy();
    fireEvent.click(screen.getByTestId('practice-start'));
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/interview/new-session'));
    expect(interviewApi.setupInterview).toHaveBeenCalledWith({ ...setup, focusSkillIds: ['sk1'] });
  });

  it('chủ đề thiếu câu: không có nút luyện, có nút chủ đề gần', async () => {
    vi.mocked(interviewApi.fetchPracticeTopics).mockResolvedValue({
      setup,
      topics: [{
        skillId: 'sk2', name: { en: 'Transactions', vi: 'Giao dịch' }, averageScore: 5, questionCount: 1, availableQuestions: 1, practiceable: false,
        alternatives: [{ skillId: 'sk3', name: { en: 'Locking', vi: 'Khoá' }, availableQuestions: 3 }],
      }],
    });
    vi.mocked(interviewApi.setupInterview).mockResolvedValue({ _id: 'alt-session' });
    renderTopics();
    expect(await screen.findByText(/mới có 1 câu/)).toBeTruthy();
    expect(screen.queryByTestId('practice-start')).toBeNull();
    fireEvent.click(screen.getByTestId('practice-alternative'));
    await waitFor(() => expect(interviewApi.setupInterview).toHaveBeenCalledWith(expect.objectContaining({ focusSkillIds: ['sk3'] })));
  });

  it('không có chủ đề yếu hoặc API lỗi → ẩn mục này', async () => {
    vi.mocked(interviewApi.fetchPracticeTopics).mockRejectedValue(new Error('409'));
    renderTopics();
    await waitFor(() => expect(interviewApi.fetchPracticeTopics).toHaveBeenCalled());
    expect(screen.queryByTestId('practice-topics')).toBeNull();
  });

  it('tạo phiên lỗi (vd chủ đề vừa hết câu) → hiện lỗi, ở lại trang', async () => {
    vi.mocked(interviewApi.fetchPracticeTopics).mockResolvedValue({
      setup,
      topics: [{ skillId: 'sk1', name: { en: 'SQL', vi: 'SQL' }, averageScore: 2, questionCount: 1, availableQuestions: 3, practiceable: true, alternatives: [] }],
    });
    vi.mocked(interviewApi.setupInterview).mockRejectedValue(new Error('Chủ đề này mới có 2 câu trong ngân hàng câu hỏi'));
    renderTopics();
    fireEvent.click(await screen.findByTestId('practice-start'));
    expect((await screen.findByRole('alert')).textContent).toContain('mới có 2 câu');
    expect(screen.getByTestId('location').textContent).toBe('/interview/s1/result');
  });
});
