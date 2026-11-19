import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { ConversationRoom } from './ConversationRoom';
import { FeedbackList } from '../ResultScreen/components/FeedbackList';
import type { InterviewSession, Question } from './types';

const answerTurn = vi.fn();
vi.mock('../../services/api/interviewApi', () => ({
  interviewApi: { answerTurn: (...args: unknown[]) => answerTurn(...args) },
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});
// Khong tra ve mock tu beforeEach (Vitest se goi gia tri tra ve nhu ham don dep sau test).
beforeEach(() => {
  answerTurn.mockReset();
});

const opening: Question = {
  id: 'q1',
  order: 1,
  difficulty: 2,
  kind: 'MAIN',
  phase: 'OPENING',
  content: { en: 'Tell me about yourself', vi: 'Hãy giới thiệu về bản thân' },
  interviewerLead: { en: 'Hi, I am your interviewer.', vi: 'Chào bạn, mình là người phỏng vấn.' },
  askedAt: new Date().toISOString(),
};

const baseSession = (overrides: Partial<InterviewSession> = {}): InterviewSession => ({
  id: 's1',
  status: 'IN_PROGRESS',
  version: 3,
  setupData: { secondsPerQuestion: 300 },
  conversation: { stage: 'MAIN', currentQuestionId: 'q1', mainAsked: 1, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
  questions: [opening],
  ...overrides,
});

function Harness({ initial, onReload = () => undefined }: { initial: InterviewSession; onReload?: () => void }) {
  const [session, setSession] = useState(initial);
  return <ConversationRoom sessionId="s1" session={session} onSessionChange={setSession} onReload={onReload} />;
}

describe('ConversationRoom', () => {
  it('gui cau tra loi, hien cau hoi noi tiep do server quyet dinh', async () => {
    answerTurn.mockResolvedValue({
      action: 'FOLLOW_UP',
      replayed: false,
      status: 'IN_PROGRESS',
      version: 4,
      conversation: { stage: 'MAIN', currentQuestionId: 'q2', mainAsked: 1, mainTotal: 5, followUpsUsed: 1, followUpsMax: 3 },
      nextQuestion: {
        id: 'q2',
        order: 2,
        difficulty: 2,
        kind: 'FOLLOW_UP',
        parentQuestionId: 'q1',
        phase: 'OPENING',
        content: { en: 'What was your own role?', vi: 'Vai trò cụ thể của bạn là gì?' },
        askedAt: new Date().toISOString(),
      },
    });

    render(<Harness initial={baseSession()} />);
    expect(screen.getByText('Hãy giới thiệu về bản thân')).toBeTruthy();
    expect(screen.getByTestId('conversation-progress').textContent).toBe('Chủ đề 1/5');

    fireEvent.change(screen.getByTestId('answer-input'), { target: { value: 'Tôi là backend developer 3 năm.' } });
    fireEvent.click(screen.getByTestId('send-button'));

    await waitFor(() => expect(screen.getByTestId('follow-up-badge')).toBeTruthy());
    expect(answerTurn).toHaveBeenCalledWith('s1', {
      expectedVersion: 3,
      questionId: 'q1',
      candidateAnswer: 'Tôi là backend developer 3 năm.',
      skipped: false,
    });
    expect(screen.getByTestId('candidate-message').textContent).toContain('Tôi là backend developer 3 năm.');
    await waitFor(() => expect(screen.getByText('Vai trò cụ thể của bạn là gì?')).toBeTruthy());
    // O nhap da reset cho luot moi.
    expect((screen.getByTestId('answer-input') as HTMLTextAreaElement).value).toBe('');
  });

  it('nut Bo qua gui skipped va tai lai khi xung dot phien ban', async () => {
    // apiClient nem doi tuong { message, status, code } khi server tra loi loi.
    answerTurn.mockImplementation(async () => {
      throw Object.assign(new Error('conflict'), { status: 409, code: 'STATE_CONFLICT' });
    });
    const onReload = vi.fn();
    render(<Harness initial={baseSession()} onReload={onReload} />);
    fireEvent.click(screen.getByTestId('skip-button'));
    await waitFor(() => expect(onReload).toHaveBeenCalled());
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ questionId: 'q1', skipped: true });
  });

  it('het gio cua luot thi tu gui phan da go', async () => {
    answerTurn.mockResolvedValue({
      action: 'FINISH',
      replayed: false,
      status: 'EVALUATING',
      version: 4,
      conversation: { stage: 'DONE', currentQuestionId: null, mainAsked: 5, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
      nextQuestion: null,
    });
    sessionStorage.setItem('conversation_s1_q1_draft', 'Câu trả lời đang gõ dở');
    const expired = { ...opening, askedAt: new Date(Date.now() - 120_000).toISOString() };
    await act(async () => {
      render(<Harness initial={baseSession({ setupData: { secondsPerQuestion: 60 }, questions: [expired] })} />);
    });
    await waitFor(() => expect(answerTurn).toHaveBeenCalledTimes(1));
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'Câu trả lời đang gõ dở', skipped: false });
  });
});

describe('FeedbackList (phien hoi thoai)', () => {
  it('nhom cau noi tiep duoi cau chinh va hien cau hoi nguoc cua ung vien o cuoi, khong cham diem', () => {
    render(
      <FeedbackList
        language="vi"
        questions={[
          { ...opening, score: 7, candidateAnswer: 'Giới thiệu', feedback: { en: 'ok', vi: 'tốt' } },
          { id: 'q2', order: 2, difficulty: 2, kind: 'FOLLOW_UP', parentQuestionId: 'q1', content: { en: 'Role?', vi: 'Vai trò?' }, score: 5 },
          { id: 'q3', order: 3, difficulty: 3, kind: 'MAIN', content: { en: 'Indexes?', vi: 'Index là gì?' }, score: 8 },
          { id: 'q4', order: 4, difficulty: 1, kind: 'CLOSING', phase: 'CLOSING', content: { en: 'Questions?', vi: 'Câu hỏi?' }, candidateAnswer: 'Team dùng CI gì?' },
        ]}
      />
    );
    expect(screen.getByText(/Câu 1:/)).toBeTruthy();
    expect(screen.getByText(/Câu 2:/)).toBeTruthy();
    expect(screen.queryByText(/Câu 3:/)).toBeNull();
    expect(screen.getByTestId('feedback-follow-up').textContent).toContain('Vai trò?');
    expect(screen.getByTestId('feedback-follow-up').textContent).toContain('5/10');
    const closing = screen.getByTestId('feedback-closing');
    expect(closing.textContent).toContain('Team dùng CI gì?');
    expect(closing.textContent).toContain('không tính điểm');
  });
});
