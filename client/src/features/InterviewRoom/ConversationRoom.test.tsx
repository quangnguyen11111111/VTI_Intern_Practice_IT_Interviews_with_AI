// Tác dụng: Kiểm thử phòng phỏng vấn dạng hội thoại.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { ConversationRoom } from './ConversationRoom';
import { FeedbackList } from '../InterviewResult/components/FeedbackList';
import type { InterviewSession, Question } from './types';
import { installFakeRecorder, installFakeSpeech, uninstallFakeRecorder, uninstallFakeSpeech, voice } from './voice/testFakes';

const answerTurn = vi.fn();
const transcribe = vi.fn();
vi.mock('../../services/api/interviewApi', () => ({
  interviewApi: {
    answerTurn: (...args: unknown[]) => answerTurn(...args),
    transcribe: (...args: unknown[]) => transcribe(...args),
  },
}));

// CALL-1 C5: VAD gia. Mac dinh "khong ho tro" de cac test khac giu nguyen hanh vi; khoi test mic tu dong bat len.
const vadState = vi.hoisted(() => ({ supported: false, events: null as null | import('./voice/vadEngine').VadEvents }));
vi.mock('./voice/vadEngine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./voice/vadEngine')>()),
  vadSupported: () => vadState.supported,
  createMicVad: async (events: import('./voice/vadEngine').VadEvents) => {
    vadState.events = events;
    return { start: async () => undefined, pause: async () => undefined, destroy: async () => undefined };
  },
}));

afterEach(() => {
  vadState.supported = false;
  vadState.events = null;
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  uninstallFakeSpeech();
  uninstallFakeRecorder();
});
// Khong tra ve mock tu beforeEach (Vitest se goi gia tri tra ve nhu ham don dep sau test).
beforeEach(() => {
  answerTurn.mockReset();
  transcribe.mockReset();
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
      inputMode: 'TEXT',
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
    // CLARIFY-1: het gio -> chac chan la cau tra loi.
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'Câu trả lời đang gõ dở', skipped: false, intent: 'ANSWER' });
  });

  it('CLARIFY-1: bam "Hoi lai" -> hien loi lam ro, cau hoi giu nguyen, o nhap lam moi', async () => {
    const at = new Date().toISOString();
    answerTurn.mockResolvedValue({
      action: 'CLARIFY',
      replayed: false,
      status: 'IN_PROGRESS',
      version: 4,
      conversation: { stage: 'MAIN', currentQuestionId: 'q1', mainAsked: 1, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3, clarificationsUsed: 1, clarificationsMax: 6, clarificationsPerQuestion: 2 },
      nextQuestion: {
        ...opening,
        clarifications: [
          { ask: 'Ý anh là kinh nghiệm đi làm hay cả dự án ở trường?', reply: { en: 'Either is fine.', vi: 'Cả hai đều được, bạn chọn phần nổi bật nhất nhé.' }, outcome: 'CLARIFIED', trigger: 'EXPLICIT', at },
        ],
      },
      clarification: { ask: 'Ý anh là kinh nghiệm đi làm hay cả dự án ở trường?', reply: { en: 'Either is fine.', vi: 'Cả hai đều được, bạn chọn phần nổi bật nhất nhé.' }, outcome: 'CLARIFIED', trigger: 'EXPLICIT', at },
    });
    render(<Harness initial={baseSession()} />);
    fireEvent.change(screen.getByTestId('answer-input'), { target: { value: 'Ý anh là kinh nghiệm đi làm hay cả dự án ở trường?' } });
    fireEvent.click(screen.getByTestId('clarify-button'));

    await waitFor(() => expect(screen.getByTestId('clarification-reply').textContent).toContain('Cả hai đều được'));
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ questionId: 'q1', intent: 'CLARIFY', expectedVersion: 3 });
    expect(screen.getByTestId('clarification-ask').textContent).toContain('kinh nghiệm đi làm');
    // Khong phai cau tra loi: khong co bong bong tra loi, khong co nut "gui lai nhu cau tra loi" (ung vien tu bam nut).
    expect(screen.queryByTestId('candidate-message')).toBeNull();
    expect(screen.queryByTestId('send-as-answer')).toBeNull();
    expect((screen.getByTestId('answer-input') as HTMLTextAreaElement).value).toBe('');
    expect(screen.getByText('Hãy giới thiệu về bản thân')).toBeTruthy();
  });

  it('CLARIFY-1: server tu nhan la hoi lai (AUTO) -> "Gui lai nhu cau tra loi" gui dung noi dung voi intent ANSWER; het luot thi an nut Hoi lai', async () => {
    const at = new Date().toISOString();
    const item = { ask: 'Dự án ở trường có tính không ạ?', reply: { en: 'Yes.', vi: 'Có, bạn cứ kể nhé.' }, outcome: 'CLARIFIED', trigger: 'AUTO', at };
    render(
      <Harness
        initial={baseSession({
          version: 4,
          conversation: { stage: 'MAIN', currentQuestionId: 'q1', mainAsked: 1, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3, clarificationsUsed: 6, clarificationsMax: 6, clarificationsPerQuestion: 2 },
          questions: [{ ...opening, clarifications: [item as never] }],
        })}
      />
    );
    expect(screen.queryByTestId('clarify-button')).toBeNull();
    answerTurn.mockResolvedValue({
      action: 'NEXT',
      replayed: false,
      status: 'IN_PROGRESS',
      version: 5,
      conversation: { stage: 'MAIN', currentQuestionId: 'q2', mainAsked: 2, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
      nextQuestion: { id: 'q2', order: 2, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL', content: { en: 'Next', vi: 'Câu kế tiếp' }, askedAt: at },
    });
    fireEvent.click(screen.getByTestId('send-as-answer'));
    await waitFor(() => expect(screen.getByText('Câu kế tiếp')).toBeTruthy());
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ questionId: 'q1', candidateAnswer: 'Dự án ở trường có tính không ạ?', intent: 'ANSWER', expectedVersion: 4 });
  });

  it('REDIRECT-1: tra loi lac de -> hien "Cau tra loi cua ban" + "Quay lai cau hoi"; "Giu nguyen cau tra loi nay" gui intent ANSWER; khong tru luot hoi lai', async () => {
    const at = new Date().toISOString();
    const offTopic = 'Ở dự án trước em dùng Kafka chia topic theo mã ví để giữ thứ tự giao dịch.';
    const item = {
      ask: offTopic,
      reply: { en: 'What I asked was...', vi: 'Câu mình hỏi là: "Hãy giới thiệu về bản thân". Bạn thử trả lời lại đúng ý đó nhé.' },
      outcome: 'REDIRECTED',
      trigger: 'AUTO',
      at,
    };
    render(
      <Harness
        initial={baseSession({
          version: 4,
          conversation: { stage: 'MAIN', currentQuestionId: 'q1', mainAsked: 1, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3, clarificationsUsed: 0, clarificationsMax: 6, clarificationsPerQuestion: 1 },
          questions: [{ ...opening, clarifications: [item as never] }],
        })}
      />
    );
    expect(screen.getByTestId('clarification-ask').textContent).toContain('Câu trả lời của bạn');
    expect(screen.getByTestId('clarification-reply').textContent).toContain('Quay lại câu hỏi');
    // Lan keo lai khong tinh vao luot hoi lai: van con nut Hoi lai (1 luot / cau).
    expect(screen.getByTestId('clarify-button')).toBeTruthy();
    answerTurn.mockResolvedValue({
      action: 'NEXT',
      replayed: false,
      status: 'IN_PROGRESS',
      version: 5,
      conversation: { stage: 'MAIN', currentQuestionId: 'q2', mainAsked: 2, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
      nextQuestion: { id: 'q2', order: 2, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL', content: { en: 'Next', vi: 'Câu kế tiếp' }, askedAt: at },
    });
    expect(screen.getByTestId('send-as-answer').textContent).toContain('Giữ nguyên câu trả lời này');
    fireEvent.click(screen.getByTestId('send-as-answer'));
    await waitFor(() => expect(screen.getByText('Câu kế tiếp')).toBeTruthy());
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ questionId: 'q1', candidateAnswer: offTopic, intent: 'ANSWER', expectedVersion: 4 });
  });
});

const finishTurn = {
  action: 'FINISH',
  replayed: false,
  status: 'EVALUATING',
  version: 4,
  conversation: { stage: 'DONE', currentQuestionId: null, mainAsked: 5, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
  nextQuestion: null,
};
const giveConsent = (extra: Record<string, unknown> = {}) =>
  localStorage.setItem('interviewVoice:v1', JSON.stringify({ speakerOn: false, consentAt: '2026-11-19T00:00:00.000Z', ...extra }));
const sttOk = (text: string) => ({ transcript: text, language: 'VI', provider: 'mock', truncated: false });

describe('ConversationRoom — giong noi (P4-21)', () => {
  it('trinh duyet khong ho tro ghi am/doc thi an mic, an loa va goi y go chu', () => {
    render(<Harness initial={baseSession()} />);
    expect(screen.queryByTestId('mic-button')).toBeNull();
    expect(screen.queryByTestId('speaker-toggle')).toBeNull();
    expect(screen.getByTestId('voice-unsupported')).toBeTruthy();
  });

  it('lan dau bam mic hoi dong y; noi xong chu vao o nhap, sua lai roi gui voi inputMode MIXED', async () => {
    const { getUserMedia } = installFakeRecorder();
    transcribe.mockResolvedValue(sttOk('Em dùng Redis để cache'));
    answerTurn.mockResolvedValue(finishTurn);
    render(<Harness initial={baseSession()} />);

    fireEvent.click(screen.getByTestId('mic-button'));
    expect(screen.getByTestId('voice-consent')).toBeTruthy();
    expect(getUserMedia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('voice-consent-accept'));

    await waitFor(() => expect(screen.getByTestId('mic-stop')).toBeTruthy());
    expect(JSON.parse(localStorage.getItem('interviewVoice:v1') ?? '{}').consentAt).toBeTruthy();
    fireEvent.click(screen.getByTestId('mic-stop'));

    const input = screen.getByTestId('answer-input') as HTMLTextAreaElement;
    await waitFor(() => expect(input.value).toBe('Em dùng Redis để cache'));
    expect(transcribe).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ questionId: 'q1', language: 'VI', audio: expect.any(Blob), durationMs: expect.any(Number) })
    );

    fireEvent.change(input, { target: { value: 'Em dùng Redis để cache với TTL' } });
    fireEvent.click(screen.getByTestId('send-button'));
    await waitFor(() => expect(answerTurn).toHaveBeenCalledTimes(1));
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'Em dùng Redis để cache với TTL', inputMode: 'MIXED' });
  });

  it('chi noi (khong go) o che do EN: gui language EN, inputMode VOICE; noi them thi noi tiep vao ban nhap', async () => {
    giveConsent();
    installFakeRecorder();
    transcribe.mockResolvedValueOnce(sttOk('I use Redis.')).mockResolvedValueOnce(sttOk('With a TTL.'));
    answerTurn.mockResolvedValue(finishTurn);
    render(<Harness initial={baseSession()} />);
    fireEvent.click(screen.getByText('EN'));

    for (let i = 0; i < 2; i += 1) {
      fireEvent.click(screen.getByTestId('mic-button'));
      await waitFor(() => expect(screen.getByTestId('mic-stop')).toBeTruthy());
      fireEvent.click(screen.getByTestId('mic-stop'));
      await waitFor(() => expect(transcribe).toHaveBeenCalledTimes(i + 1));
      await waitFor(() => expect(screen.getByTestId('mic-button')).toBeTruthy());
    }
    const input = screen.getByTestId('answer-input') as HTMLTextAreaElement;
    expect(input.value).toBe('I use Redis.\nWith a TTL.');
    expect(transcribe.mock.calls[0][1].language).toBe('EN');

    fireEvent.click(screen.getByTestId('send-button'));
    await waitFor(() => expect(answerTurn).toHaveBeenCalledTimes(1));
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'I use Redis.\nWith a TTL.', inputMode: 'VOICE' });
  });

  it('server bao STT_UNAVAILABLE thi bao loi va an mic cho het phien, van go duoc', async () => {
    giveConsent();
    installFakeRecorder();
    transcribe.mockRejectedValue(Object.assign(new Error('unavailable'), { status: 503, code: 'STT_UNAVAILABLE' }));
    render(<Harness initial={baseSession()} />);
    fireEvent.click(screen.getByTestId('mic-button'));
    await waitFor(() => expect(screen.getByTestId('mic-stop')).toBeTruthy());
    fireEvent.click(screen.getByTestId('mic-stop'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(screen.queryByTestId('mic-button')).toBeNull();
    expect((screen.getByTestId('answer-input') as HTMLTextAreaElement).disabled).toBe(false);
  });

  it('tu choi quyen mic thi huong dan cap quyen', async () => {
    giveConsent();
    installFakeRecorder({ deny: true });
    render(<Harness initial={baseSession()} />);
    fireEvent.click(screen.getByTestId('mic-button'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/quyền/));
  });

  it('loa bat: tu doc loi dan + cau hoi hien tai; tat loa thi dung doc va luu lua chon', async () => {
    const { synth, spoken } = installFakeSpeech([voice('vi-VN', 'Microsoft An'), voice('en-US', 'Zira')]);
    render(<Harness initial={baseSession()} />);
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
    const text = spoken.map((u) => u.text).join(' ');
    expect(text).toContain('Chào bạn, mình là người phỏng vấn.');
    expect(text).toContain('Hãy giới thiệu về bản thân');

    fireEvent.click(screen.getByTestId('speaker-toggle'));
    expect(synth.cancel).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('interviewVoice:v1') ?? '{}').speakerOn).toBe(false);
  });

  it('loa tat: khong tu doc, bam Nghe lai thi doc; doi ngon ngu thi dung doc', async () => {
    localStorage.setItem('interviewVoice:v1', JSON.stringify({ speakerOn: false }));
    const { synth, spoken } = installFakeSpeech([voice('vi-VN', 'Microsoft An'), voice('en-US', 'Zira')]);
    render(<Harness initial={baseSession()} />);
    expect(synth.speak).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('replay-button'));
    expect(spoken[0].lang).toBe('vi-VN');
    const cancels = synth.cancel.mock.calls.length;
    fireEvent.click(screen.getByText('EN'));
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(cancels);
    const spokenBefore = spoken.length;
    fireEvent.click(screen.getByTestId('replay-button'));
    expect(spoken.length).toBeGreaterThan(spokenBefore);
    expect(spoken[spoken.length - 1].lang).toBe('en-US');
  });

  it('cai dat giong doc: doi toc do va giong (rieng tung ngon ngu), luu lai va dung khi Nghe lai', () => {
    localStorage.setItem('interviewVoice:v1', JSON.stringify({ speakerOn: false }));
    const { spoken } = installFakeSpeech([
      voice('vi-VN', 'Microsoft An'),
      voice('vi-VN', 'Online Natural vi', false),
      voice('en-US', 'Zira'),
    ]);
    render(<Harness initial={baseSession()} />);

    expect(screen.queryByTestId('voice-settings-panel')).toBeNull();
    fireEvent.click(screen.getByTestId('voice-settings'));
    fireEvent.change(screen.getByTestId('voice-rate'), { target: { value: '1.5' } });
    fireEvent.change(screen.getByTestId('voice-select'), { target: { value: 'Online Natural vi-vi-VN' } });
    // Chon giong online thi bao chu cau hoi se gui toi may chu nha cung cap.
    expect(screen.getByTestId('voice-online-note')).toBeTruthy();

    const saved = JSON.parse(localStorage.getItem('interviewVoice:v1') ?? '{}');
    expect(saved.rate).toBe(1.5);
    expect(saved.voiceURI).toEqual({ vi: 'Online Natural vi-vi-VN' });

    fireEvent.click(screen.getByTestId('replay-button'));
    const last = spoken[spoken.length - 1];
    expect(last.voice?.name).toBe('Online Natural vi');
    expect(last.rate).toBe(1.5);

    // Sang EN: danh sach giong doi theo ngon ngu, lua chon tieng Viet giu nguyen.
    fireEvent.click(screen.getByText('EN'));
    const options = Array.from((screen.getByTestId('voice-select') as HTMLSelectElement).options).map((o) => o.textContent);
    expect(options.some((t) => t?.includes('Zira'))).toBe(true);
    expect(options.some((t) => t?.includes('Microsoft An'))).toBe(false);
  });

  it('bat dau ghi am thi dung doc de mic khong thu tieng loa', async () => {
    giveConsent({ speakerOn: true });
    const { synth } = installFakeSpeech([voice('vi-VN', 'Microsoft An')]);
    installFakeRecorder();
    render(<Harness initial={baseSession()} />);
    const before = synth.cancel.mock.calls.length;
    fireEvent.click(screen.getByTestId('mic-button'));
    await waitFor(() => expect(screen.getByTestId('mic-stop')).toBeTruthy());
    expect(synth.cancel.mock.calls.length).toBeGreaterThan(before);
  });

  it('het gio khi dang ghi am: dung ghi, cho chuyen chu xong roi moi tu gui', async () => {
    giveConsent();
    installFakeRecorder();
    transcribe.mockResolvedValue(sttOk('Câu trả lời bằng giọng nói'));
    answerTurn.mockResolvedValue(finishTurn);
    const almost = { ...opening, askedAt: new Date(Date.now() - 58_500).toISOString() };
    render(<Harness initial={baseSession({ setupData: { secondsPerQuestion: 60 }, questions: [almost] })} />);
    fireEvent.click(screen.getByTestId('mic-button'));
    await waitFor(() => expect(screen.getByTestId('mic-stop')).toBeTruthy());

    await waitFor(() => expect(answerTurn).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'Câu trả lời bằng giọng nói', skipped: false, inputMode: 'VOICE' });
  });
});

// CALL-1 C4: che do goi video. jsdom khong co RTCPeerConnection/camera nen di nhanh du phong (anh tinh + giong trinh duyet).
describe('ConversationRoom: che do goi video', () => {
  function CallHarness({ initial }: { initial: InterviewSession }) {
    const [session, setSession] = useState(initial);
    return (
      <ConversationRoom sessionId="s1" session={session} onSessionChange={setSession} onReload={() => undefined} callEnabled />
    );
  }

  it('man hinh cho: bao may video tat, chon chat thi vao phong chat va nho lua chon', async () => {
    const { unmount } = render(<CallHarness initial={baseSession()} />);
    expect(screen.getByTestId('call-prejoin')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('prejoin-status').textContent).toMatch(/Máy video/));
    fireEvent.click(screen.getByTestId('choose-chat'));
    expect(screen.queryByTestId('call-prejoin')).toBeNull();
    expect(screen.queryByTestId('call-stage')).toBeNull();
    expect(screen.getByTestId('conversation-progress')).toBeTruthy();
    expect(sessionStorage.getItem('interview_call_mode_s1')).toBe('chat');

    // Tai lai trang: khong hien man hinh cho nua, van co nut quay lai goi video
    unmount();
    render(<CallHarness initial={baseSession()} />);
    expect(screen.queryByTestId('call-prejoin')).toBeNull();
    fireEvent.click(screen.getByTestId('switch-to-call'));
    expect(screen.getByTestId('call-prejoin')).toBeTruthy();
  });

  it('vao phong goi khi khong co WebRTC: anh tinh + nhan du phong + phu de cau dang hoi; chuyen sang chat duoc', async () => {
    render(<CallHarness initial={baseSession()} />);
    await waitFor(() => expect((screen.getByTestId('join-call') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('join-call'));

    expect(screen.getByTestId('call-stage')).toBeTruthy();
    expect(screen.getByTestId('interviewer-still')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('call-status').textContent).toMatch(/dự phòng/));
    expect(screen.getByTestId('call-caption').textContent).toContain('Hãy giới thiệu về bản thân');

    fireEvent.click(screen.getByTestId('toggle-captions'));
    expect(screen.queryByTestId('call-caption')).toBeNull();

    fireEvent.click(screen.getByTestId('switch-to-chat'));
    expect(screen.queryByTestId('call-stage')).toBeNull();
    expect(sessionStorage.getItem('interview_call_mode_s1')).toBe('chat');
  });

  it('C5 mic tu dong: noi -> ngung -> chuyen chu vao o tra loi -> dem nguoc 3s -> tu gui luot (VOICE)', async () => {
    vadState.supported = true;
    giveConsent();
    installFakeRecorder();
    transcribe.mockResolvedValue(sttOk('Em dùng Node.js và MongoDB'));
    answerTurn.mockResolvedValue(finishTurn);
    render(<CallHarness initial={baseSession()} />);
    await waitFor(() => expect((screen.getByTestId('join-call') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('join-call'));

    await waitFor(() => expect(screen.getByTestId('turn-status').textContent).toMatch(/Đang nghe/));
    expect(screen.getByTestId('auto-listen-toggle').textContent).toMatch(/bật/);
    expect(screen.queryByTestId('mic-button')).toBeNull();

    act(() => {
      vadState.events!.onSpeechStart();
      vadState.events!.onSpeechRealStart();
    });
    expect(screen.getByTestId('turn-status').textContent).toMatch(/Bạn đang nói/);
    expect(screen.getByTestId('self-tile').getAttribute('data-speaking')).toBe('true');
    act(() => vadState.events!.onSpeechEnd(new Float32Array(16000)));

    await waitFor(() => expect((screen.getByTestId('answer-input') as HTMLTextAreaElement).value).toBe('Em dùng Node.js và MongoDB'));
    expect(transcribe.mock.calls[0][1]).toMatchObject({ questionId: 'q1', language: 'VI', durationMs: 1000 });
    await waitFor(() => expect(screen.getByTestId('turn-countdown')).toBeTruthy());
    expect(answerTurn).not.toHaveBeenCalled();
    await waitFor(() => expect(answerTurn).toHaveBeenCalledTimes(1), { timeout: 4500 });
    expect(answerTurn.mock.calls[0][1]).toMatchObject({ candidateAnswer: 'Em dùng Node.js và MongoDB', skipped: false, inputMode: 'VOICE' });
  });

  it('C5 tat mic tu dong thi hien lai nut mic bam tay; chua dong y mic thi bat len phai qua hop dong y', async () => {
    vadState.supported = true;
    installFakeRecorder();
    render(<CallHarness initial={baseSession()} />);
    await waitFor(() => expect((screen.getByTestId('join-call') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByTestId('join-call'));

    // Chua dong y: mic tu dong chua chay, bam bat -> hop dong y
    expect(screen.getByTestId('auto-listen-toggle').textContent).toMatch(/tắt/);
    expect(screen.getByTestId('mic-button')).toBeTruthy();
    fireEvent.click(screen.getByTestId('auto-listen-toggle'));
    expect(screen.getByTestId('voice-consent')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Đồng ý/ }));
    await waitFor(() => expect(screen.getByTestId('auto-listen-toggle').textContent).toMatch(/bật/));
    expect(screen.queryByTestId('mic-button')).toBeNull();

    fireEvent.click(screen.getByTestId('submit-mode-review'));
    expect(JSON.parse(localStorage.getItem('interviewVoice:v1') ?? '{}')).toMatchObject({ autoListen: true, submitMode: 'review' });

    fireEvent.click(screen.getByTestId('auto-listen-toggle'));
    expect(screen.getByTestId('auto-listen-toggle').textContent).toMatch(/tắt/);
    expect(screen.getByTestId('mic-button')).toBeTruthy();
  });

  it('khong bat callEnabled (trinh duyet khong ho tro) thi vao thang phong chat', () => {
    render(<Harness initial={baseSession()} />);
    expect(screen.queryByTestId('call-prejoin')).toBeNull();
    expect(screen.queryByTestId('switch-to-call')).toBeNull();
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

// CLOSE-1: luot cau ket -> nguoi phong van tra loi cau hoi cua ung vien + chao ket, roi moi sang man hinh cham diem.
describe('ConversationRoom — chao ket (CLOSE-1)', () => {
  const closingQ: Question = {
    id: 'q9',
    order: 9,
    difficulty: 1,
    kind: 'CLOSING',
    phase: 'CLOSING',
    content: { en: 'Any questions for us?', vi: 'Bạn có câu hỏi gì cho chúng tôi không?' },
    askedAt: new Date().toISOString(),
  };
  const closingSession = () =>
    baseSession({
      conversation: { stage: 'CLOSING', currentQuestionId: 'q9', mainAsked: 5, mainTotal: 5, followUpsUsed: 0, followUpsMax: 3 },
      questions: [closingQ],
    });
  const reply = {
    vi: 'Mô tả công việc chưa nói về điều này, bạn nên hỏi nhà tuyển dụng nhé. Cảm ơn bạn đã dành thời gian cho buổi phỏng vấn hôm nay.',
    en: 'The job description does not cover that. Thank you for your time today.',
  };

  function Spy({ onChange }: { onChange: (s: InterviewSession) => void }) {
    const [session, setSession] = useState(closingSession());
    return (
      <ConversationRoom
        sessionId="s1"
        session={session}
        onSessionChange={(next) => {
          onChange(next);
          setSession(next);
        }}
        onReload={() => undefined}
      />
    );
  }

  it('hien loi cuoi, giu phong lai; bam "Xem ket qua" moi bao phien EVALUATING', async () => {
    answerTurn.mockResolvedValue({ ...finishTurn, closingReply: reply });
    const onChange = vi.fn();
    render(<Spy onChange={onChange} />);
    fireEvent.change(screen.getByTestId('answer-input'), { target: { value: 'Team dùng CI gì ạ?' } });
    fireEvent.click(screen.getByTestId('send-button'));

    await waitFor(() => expect(screen.getByTestId('interviewer-farewell').textContent).toContain(reply.vi));
    expect(screen.getByTestId('candidate-message').textContent).toContain('Team dùng CI gì ạ?');
    expect(screen.queryByTestId('answer-input')).toBeNull();
    expect(screen.getByTestId('conversation-progress').textContent).toBe('Kết thúc buổi phỏng vấn');
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('farewell-continue'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({ status: 'EVALUATING', version: 4 });
    expect(onChange.mock.calls[0][0].questions[0]).toMatchObject({ candidateAnswer: 'Team dùng CI gì ạ?', interviewerReply: reply });
  });

  it('tat loa: tu chuyen sang cham diem sau thoi gian doc uoc tinh', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      answerTurn.mockResolvedValue({ ...finishTurn, closingReply: reply });
      const onChange = vi.fn();
      render(<Spy onChange={onChange} />);
      fireEvent.click(screen.getByTestId('skip-button'));
      await waitFor(() => expect(screen.getByTestId('interviewer-farewell')).toBeTruthy());
      // Cho effect hen gio chay xong roi moi tua dong ho.
      await act(async () => undefined);
      expect(onChange).not.toHaveBeenCalled();
      await act(async () => {
        vi.advanceTimersByTime(20_500);
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0]).toMatchObject({ status: 'EVALUATING' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('trang ket qua hien loi tra loi cua nguoi phong van duoi cau hoi cua ung vien', () => {
    render(
      <FeedbackList
        language="vi"
        questions={[{ ...closingQ, candidateAnswer: 'Team dùng CI gì ạ?', answeredAt: new Date().toISOString(), interviewerReply: reply }]}
      />
    );
    expect(screen.getByTestId('feedback-closing-reply').textContent).toContain(reply.vi);
  });
});
