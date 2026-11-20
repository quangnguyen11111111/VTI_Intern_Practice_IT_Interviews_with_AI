// Tác dụng: Kiểm thử các hàm gọi API phỏng vấn.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMocks = vi.hoisted(() => ({
  request: vi.fn(),
  authenticatedFetch: vi.fn(),
}));

vi.mock('../../auth/apiClient', () => apiMocks);

import { interviewApi } from './interviewApi';

describe('interview API concurrency contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    apiMocks.request.mockResolvedValue({});
  });

  it('reuses one idempotency key for generate retries in the same session', async () => {
    await interviewApi.generateQuestions('session-1');
    await interviewApi.generateQuestions('session-1');

    const firstHeaders = apiMocks.request.mock.calls[0][1].headers;
    const secondHeaders = apiMocks.request.mock.calls[1][1].headers;
    expect(firstHeaders['Idempotency-Key']).toBe(secondHeaders['Idempotency-Key']);
    expect(firstHeaders['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it('submits the expected aggregate version and a stable idempotency key', async () => {
    const answers = [{ questionId: 'question-1', state: 'ANSWERED', candidateAnswer: 'answer' }];
    await interviewApi.submitInterview('session-2', 8, answers);
    await interviewApi.submitInterview('session-2', 8, answers);

    const [, firstInit] = apiMocks.request.mock.calls[0];
    const [, secondInit] = apiMocks.request.mock.calls[1];
    expect(JSON.parse(firstInit.body)).toEqual({ expectedVersion: 8, answers });
    expect(firstInit.headers['Idempotency-Key']).toBe(secondInit.headers['Idempotency-Key']);
  });

  it('sends progress with optimistic-concurrency state and no client actor identifier', async () => {
    const answers = [{ questionId: 'question-1', state: 'SKIPPED' }];
    await interviewApi.saveInterviewProgress('session-3', 4, answers);
    await interviewApi.setupInterview({ jobPosition: 'role', level: 'level', techStacks: ['ts'] });

    expect(JSON.parse(apiMocks.request.mock.calls[0][1].body)).toEqual({ expectedVersion: 4, answers });
    expect(JSON.parse(apiMocks.request.mock.calls[1][1].body)).toEqual({
      // Mac dinh phong van hoi thoai theo luot.
      strategy: 'ADAPTIVE',
      jobPosition: 'role',
      level: 'level',
      techStacks: ['ts'],
    });
  });

  it('answers a conversation turn with a per-question idempotency key', async () => {
    await interviewApi.answerTurn('session-9', { expectedVersion: 7, questionId: 'q-1', candidateAnswer: 'Tôi dùng Redis' });
    await interviewApi.answerTurn('session-9', { expectedVersion: 8, questionId: 'q-2', skipped: true });
    const [firstPath, first] = apiMocks.request.mock.calls[0];
    const [, second] = apiMocks.request.mock.calls[1];
    expect(firstPath).toBe('interviews/session-9/turns');
    expect(JSON.parse(first.body)).toEqual({ expectedVersion: 7, questionId: 'q-1', candidateAnswer: 'Tôi dùng Redis' });
    expect(JSON.parse(second.body)).toEqual({ expectedVersion: 8, questionId: 'q-2', skipped: true });
    expect(first.headers['Idempotency-Key']).toBeTruthy();
    expect(first.headers['Idempotency-Key']).not.toBe(second.headers['Idempotency-Key']);
  });

  it('sends inputMode with a turn only when provided', async () => {
    await interviewApi.answerTurn('session-9', { expectedVersion: 7, questionId: 'q-1', candidateAnswer: 'Redis', inputMode: 'VOICE' });
    expect(JSON.parse(apiMocks.request.mock.calls[0][1].body)).toEqual({
      expectedVersion: 7,
      questionId: 'q-1',
      candidateAnswer: 'Redis',
      inputMode: 'VOICE',
    });
  });

  it('uploads recorded audio as multipart for transcription and surfaces the error code', async () => {
    apiMocks.authenticatedFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      data: { transcript: 'Tôi dùng Redis', language: 'VI', provider: 'gemini', truncated: false },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const audio = new Blob(['abc'], { type: 'audio/webm;codecs=opus' });
    const result = await interviewApi.transcribe('session-5', { audio, questionId: 'q-1', language: 'VI', durationMs: 4200 });

    expect(result.transcript).toBe('Tôi dùng Redis');
    const [path, init] = apiMocks.authenticatedFetch.mock.calls[0];
    expect(path).toBe('interviews/session-5/transcribe');
    expect(init.method).toBe('POST');
    const form = init.body as FormData;
    expect(form.get('questionId')).toBe('q-1');
    expect(form.get('language')).toBe('VI');
    expect(form.get('durationMs')).toBe('4200');
    expect((form.get('audio') as File).name).toBe('answer.webm');

    apiMocks.authenticatedFetch.mockResolvedValueOnce(new Response(JSON.stringify({
      success: false, message: 'Không khả dụng', code: 'STT_UNAVAILABLE',
    }), { status: 503, headers: { 'Content-Type': 'application/json' } }));
    await expect(interviewApi.transcribe('session-5', { audio, questionId: 'q-1', language: 'VI', durationMs: 4200 }))
      .rejects.toMatchObject({ status: 503, code: 'STT_UNAVAILABLE' });
  });

  it('uses the refresh-aware authenticated path for JD uploads', async () => {
    apiMocks.authenticatedFetch.mockResolvedValue(new Response(JSON.stringify({
      data: { _id: 'session-4' },
    }), { status: 201, headers: { 'Content-Type': 'application/json' } }));
    const formData = new FormData();
    formData.append('jdFile', new File(['pdf'], 'jd.pdf', { type: 'application/pdf' }));

    await expect(interviewApi.uploadJdInterview(formData)).resolves.toEqual({ _id: 'session-4' });
    expect(apiMocks.authenticatedFetch).toHaveBeenCalledWith('interviews/generate-from-jd', {
      method: 'POST',
      body: formData,
    });
    expect(formData.has('userId')).toBe(false);
  });

  it('loads authenticated taxonomy data and safely encodes the role filter', async () => {
    const role = { _id: 'role-1', code: 'BE', name: 'Backend' };
    const level = { _id: 'level-1', code: 'INTERN', name: 'Intern' };
    const technology = { _id: 'tech-1', code: 'NODE', name: 'Node.js' };
    apiMocks.request
      .mockResolvedValueOnce({ items: [role] })
      .mockResolvedValueOnce({ levels: [level] })
      .mockResolvedValueOnce({ data: { technologies: [technology] } });

    await expect(interviewApi.fetchRoles()).resolves.toEqual([role]);
    await expect(interviewApi.fetchLevels()).resolves.toEqual([level]);
    await expect(interviewApi.fetchTechnologies('role/with spaces')).resolves.toEqual([technology]);
    expect(apiMocks.request.mock.calls.map(([path]) => path)).toEqual([
      'roles?limit=1000',
      'levels?limit=1000',
      'technologies?limit=1000&roleId=role%2Fwith%20spaces',
    ]);
  });

  it('reads a session through the authenticated no-store request path', async () => {
    apiMocks.request.mockResolvedValue({ _id: 'session-5', status: 'IN_PROGRESS', version: 3 });

    await expect(interviewApi.fetchInterviewSession('session-5')).resolves.toMatchObject({ version: 3 });
    expect(apiMocks.request).toHaveBeenCalledWith(
      expect.stringMatching(/^interviews\/session-5\?t=\d+$/),
      { cache: 'no-store' }
    );
  });

  it('returns safe taxonomy fallbacks and surfaces the server JD upload message', async () => {
    apiMocks.request.mockRejectedValueOnce(new Error('offline'));
    await expect(interviewApi.fetchRoles()).resolves.toEqual([]);

    apiMocks.authenticatedFetch.mockResolvedValue(new Response(JSON.stringify({
      message: 'JD không hợp lệ',
    }), { status: 422, headers: { 'Content-Type': 'application/json' } }));
    await expect(interviewApi.uploadJdInterview(new FormData())).rejects.toThrow('JD không hợp lệ');
  });
});
