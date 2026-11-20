// Tác dụng: Kiểm thử thẻ câu hỏi hiển thị đúng giai đoạn và ngữ cảnh.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QuestionCard } from './QuestionCard';
import { JdCoverageSummary } from '../../InterviewResult/components/JdCoverageSummary';
import type { Question } from '../types';

afterEach(cleanup);

const base: Question = {
  id: 'q1',
  order: 1,
  difficulty: 3,
  content: { en: 'Tell me about the payment project', vi: 'Kể về dự án thanh toán' },
};

describe('QuestionCard (JD + CV session)', () => {
  it('shows the interview phase and the CV/JD context label', () => {
    render(
      <QuestionCard
        question={{ ...base, phase: 'CV_DEEP_DIVE', contextLabel: { en: 'Project: Payment', vi: 'Dự án: Payment' } }}
        currentAnswer=""
        onAnswerChange={() => undefined}
        index={1}
      />
    );
    expect(screen.getByTestId('question-phase').textContent).toBe('Dự án trong CV');
    expect(screen.getByTestId('question-context').textContent).toBe('Dự án: Payment');
  });

  it('renders like before for questions without phase/context', () => {
    render(<QuestionCard question={base} currentAnswer="" onAnswerChange={() => undefined} index={0} />);
    expect(screen.queryByTestId('question-phase')).toBeNull();
    expect(screen.queryByTestId('question-context')).toBeNull();
  });
});

describe('JdCoverageSummary', () => {
  it('groups scores by phase and lists each JD/CV topic', () => {
    render(
      <JdCoverageSummary
        language="vi"
        jobTitle="Backend Engineer"
        questions={[
          { ...base, id: 'a', phase: 'OPENING', score: 8, contextLabel: { en: 'Intro', vi: 'Giới thiệu bản thân' } },
          { ...base, id: 'b', phase: 'JD_TECHNICAL', score: 4, contextLabel: { en: 'JD: Kafka', vi: 'Yêu cầu JD: Kafka' } },
          { ...base, id: 'c', phase: 'JD_TECHNICAL', score: 6 },
        ]}
      />
    );
    const summary = screen.getByTestId('jd-coverage-summary');
    expect(summary.textContent).toContain('Backend Engineer');
    expect(summary.textContent).toContain('Kỹ thuật theo JD');
    expect(summary.textContent).toContain('5/10');
    expect(summary.textContent).toContain('Yêu cầu JD: Kafka');
  });

  it('renders nothing for sessions without phases', () => {
    const { container } = render(<JdCoverageSummary language="vi" questions={[base]} />);
    expect(container.innerHTML).toBe('');
  });
});
