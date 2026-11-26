// Tác dụng: Kiểm thử biểu đồ so điểm chủ đề (4.4): số nổi bật lần này + tăng / giảm so với lần trước (kèm mũi tên, không
//   chỉ bằng màu), bảng dữ liệu cho trình đọc màn hình, lần đầu luyện, ẩn khi không có số liệu / API lỗi.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../../services/api/interviewApi', () => ({
  interviewApi: { fetchTopicProgress: vi.fn() },
}));

import { interviewApi, type TopicProgress } from '../../../services/api/interviewApi';
import { TopicProgressChart } from './TopicProgressChart';

afterEach(() => {
  cleanup();
  vi.mocked(interviewApi.fetchTopicProgress).mockReset();
});

const point = (sessionId: string, day: number, averageScore: number, current = false) => ({
  sessionId, date: `2026-11-0${day}T00:00:00.000Z`, averageScore, questionCount: 2, focused: current, current,
});
const topic = (over: Partial<TopicProgress>): TopicProgress => ({
  skillId: 'sk1', name: { en: 'SQL indexing', vi: 'Chỉ mục SQL' },
  points: [point('s1', 1, 3.5), point('s2', 3, 6.5, true)], currentScore: 6.5, previousScore: 3.5, delta: 3, ...over,
});

describe('TopicProgressChart', () => {
  it('hiện điểm lần này, mức tăng có mũi tên và bảng dữ liệu từng lần', async () => {
    vi.mocked(interviewApi.fetchTopicProgress).mockResolvedValue({ topics: [topic({})] });
    render(<TopicProgressChart sessionId="s2" language="vi" />);
    expect(await screen.findByText('Chỉ mục SQL')).toBeTruthy();
    expect(screen.getByTestId('topic-current-score').textContent).toBe('6.5');
    expect(screen.getByTestId('topic-delta').textContent).toBe('▲+3.0 so với lần trước');
    const rows = screen.getAllByTestId('topic-progress-row').map((r) => r.textContent);
    expect(rows).toEqual(['01/113.5', 'Lần này6.5']);
  });

  it('giảm điểm → mũi tên xuống; lần đầu luyện → báo chưa có lần trước', async () => {
    vi.mocked(interviewApi.fetchTopicProgress).mockResolvedValue({
      topics: [
        topic({ delta: -1.5 }),
        topic({ skillId: 'sk2', name: { en: 'Locking', vi: 'Khoá' }, points: [point('s2', 3, 4, true)], previousScore: null, delta: null, currentScore: 4 }),
      ],
    });
    render(<TopicProgressChart sessionId="s2" language="vi" />);
    expect((await screen.findByTestId('topic-delta')).textContent).toBe('▼-1.5 so với lần trước');
    expect(screen.getByText('Lần đầu luyện chủ đề này: chưa có lần trước để so.')).toBeTruthy();
  });

  it('không có số liệu hoặc API lỗi → ẩn cả mục', async () => {
    vi.mocked(interviewApi.fetchTopicProgress).mockResolvedValueOnce({ topics: [topic({ points: [] })] });
    const { unmount } = render(<TopicProgressChart sessionId="s2" language="vi" />);
    await waitFor(() => expect(interviewApi.fetchTopicProgress).toHaveBeenCalled());
    expect(screen.queryByTestId('topic-progress-section')).toBeNull();
    unmount();

    vi.mocked(interviewApi.fetchTopicProgress).mockRejectedValueOnce(new Error('409'));
    render(<TopicProgressChart sessionId="s2" language="vi" />);
    await waitFor(() => expect(interviewApi.fetchTopicProgress).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('topic-progress-section')).toBeNull();
  });
});
