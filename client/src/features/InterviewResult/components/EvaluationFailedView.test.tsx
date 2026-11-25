// Tác dụng: Kiểm thử màn "AI chưa chấm được" (C1): hiện câu trả lời + điểm sơ bộ từng câu, nút chấm lại gọi
//   onRetry, hiện lỗi khi chấm lại thất bại, không hiện câu kết (không chấm).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EvaluationFailedView } from './EvaluationFailedView';
import type { InterviewSession } from '../../InterviewRoom/types';

afterEach(cleanup);

const session = {
  id: 's1',
  status: 'FAILED',
  failedStage: 'EVALUATION',
  version: 7,
  setupData: {},
  questions: [
    { id: 'q1', order: 1, kind: 'MAIN', phase: 'JD_TECHNICAL', content: { vi: 'Event loop là gì?', en: 'What is the event loop?' }, candidateAnswer: 'Là vòng lặp xử lý sự kiện…' },
    { id: 'q2', order: 2, kind: 'MAIN', phase: 'SCENARIO', content: { vi: 'Xử lý sự cố?', en: 'Incident?' }, candidateAnswer: null },
    { id: 'q3', order: 3, kind: 'CLOSING', phase: 'CLOSING', content: { vi: 'Bạn có câu hỏi gì?', en: 'Any questions?' }, candidateAnswer: 'Không ạ' },
  ],
  provisionalEvaluation: {
    overallScore: 3.4,
    computedAt: '2026-11-25T00:00:00.000Z',
    items: [
      { questionId: 'q1', score: 6.8, quality: 'STRONG', missingKeyPoints: 0 },
      { questionId: 'q2', score: 0, quality: 'SKIPPED', missingKeyPoints: 2 },
    ],
  },
} as unknown as InterviewSession;

describe('EvaluationFailedView', () => {
  it('hiện câu trả lời, điểm sơ bộ tổng và từng câu; bỏ câu kết', () => {
    render(<EvaluationFailedView session={session} language="vi" retrying={false} retryError={null} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Câu trả lời của bạn vẫn được lưu đầy đủ');
    expect(screen.getByLabelText('Điểm sơ bộ')).toHaveTextContent('3.4/10');
    expect(screen.getByText('Là vòng lặp xử lý sự kiện…')).toBeInTheDocument();
    expect(screen.getByText('Sơ bộ: 6.8/10')).toBeInTheDocument();
    expect(screen.getByText('Bỏ qua')).toBeInTheDocument();
    expect(screen.getByText('· Chưa nhắc 2 ý chính')).toBeInTheDocument();
    expect(screen.queryByText('Bạn có câu hỏi gì?')).not.toBeInTheDocument();
  });

  it('nút "Chấm lại bằng AI" gọi onRetry; đang gửi thì khoá nút; có lỗi thì hiện lỗi', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <EvaluationFailedView session={session} language="vi" retrying={false} retryError={null} onRetry={onRetry} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Chấm lại bằng AI' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <EvaluationFailedView
        session={session}
        language="vi"
        retrying
        retryError="Đã chấm lại 3 lần trong 24 giờ, vui lòng thử lại sau"
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole('button', { name: 'Đang gửi yêu cầu…' })).toBeDisabled();
    expect(screen.getByText('Đã chấm lại 3 lần trong 24 giờ, vui lòng thử lại sau')).toBeInTheDocument();
  });
});
