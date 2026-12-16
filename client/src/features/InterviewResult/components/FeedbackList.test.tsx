// Tác dụng: Kiểm thử danh sách nhận xét (Phase 4): hiện ý chính đã nêu / còn thiếu của từng câu khi server trả
//   `keyPointReview`; không có thì không hiện khối này. SCORE-1: ghi chú "điểm nên xem lại" khi có `scoreCheckFlag`.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FeedbackList } from './FeedbackList';
import type { Question } from '../../InterviewRoom/types';

afterEach(cleanup);

const base: Question = {
  id: 'q1',
  order: 1,
  difficulty: 2,
  content: { en: 'Explain the event loop', vi: 'Giải thích event loop' },
  candidateAnswer: 'Event loop chạy microtask trước.',
  score: 6,
};

describe('FeedbackList key point review', () => {
  it('hiện số ý đã nêu và từng ý đã nêu / còn thiếu theo ngôn ngữ', () => {
    render(
      <FeedbackList
        language="vi"
        questions={[
          {
            ...base,
            keyPointReview: {
              covered: [{ en: 'Microtask queue', vi: 'Hàng đợi microtask' }],
              missing: [
                { en: 'Event loop phases', vi: 'Các pha của event loop' },
                { en: 'Blocking the loop', vi: 'Chặn event loop' },
              ],
            },
          },
        ]}
      />
    );
    expect(screen.getByTestId('key-point-review').textContent).toContain('Ý chính: đã nêu 1/3');
    expect(screen.getAllByTestId('key-point-covered').map((el) => el.textContent)).toEqual(['✓Hàng đợi microtask']);
    expect(screen.getAllByTestId('key-point-missing')).toHaveLength(2);
    expect(screen.getAllByTestId('key-point-missing')[0].textContent).toContain('Các pha của event loop');
  });

  it('F-01: ý còn thiếu có dấu hiệu nói sai được ghi chú riêng; ý chỉ thiếu thì không', () => {
    const wrong = { en: 'Blocking the loop', vi: 'Chặn event loop' };
    render(
      <FeedbackList
        language="vi"
        questions={[
          {
            ...base,
            keyPointReview: {
              covered: [],
              missing: [{ en: 'Event loop phases', vi: 'Các pha của event loop' }, wrong],
              misconception: [wrong],
            },
          },
        ]}
      />
    );
    const notes = screen.getAllByTestId('key-point-misconception');
    expect(notes).toHaveLength(1);
    expect(screen.getAllByTestId('key-point-missing')[1].textContent).toContain('có dấu hiệu nói chưa đúng');
    expect(screen.getAllByTestId('key-point-missing')[0].textContent).not.toContain('có dấu hiệu nói chưa đúng');
  });

  it('SCORE-1: câu có scoreCheckFlag hiện ghi chú "nên xem lại" theo loại cờ; điểm giữ nguyên', () => {
    render(
      <FeedbackList
        language="vi"
        questions={[
          { ...base, score: 9, scoreCheckFlag: 'AI_HIGH_NO_KEY_POINTS' },
          { ...base, id: 'q2', order: 2, score: 2, scoreCheckFlag: 'AI_LOW_ALL_KEY_POINTS' },
          { ...base, id: 'q3', order: 3, scoreCheckFlag: null },
        ]}
      />
    );
    const notes = screen.getAllByTestId('score-check-note');
    expect(notes).toHaveLength(2);
    expect(notes[0].textContent).toContain('Điểm câu này nên xem lại');
    expect(notes[0].textContent).toContain('AI chấm điểm cao');
    expect(notes[1].textContent).toContain('AI chấm điểm thấp');
    expect(screen.getByText('9/10')).toBeTruthy();
  });

  it('không có keyPointReview (phiên chưa chấm / câu không có ý chính) → không hiện khối ý chính', () => {
    render(<FeedbackList language="en" questions={[base, { ...base, id: 'q2', order: 2, keyPointReview: null }]} />);
    expect(screen.queryByTestId('key-point-review')).toBeNull();
  });
});
