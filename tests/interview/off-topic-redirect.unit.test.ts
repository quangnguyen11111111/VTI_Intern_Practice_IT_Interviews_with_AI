// Tác dụng: Test REDIRECT-1 (kéo ứng viên về câu hỏi khi trả lời lạc đề): bộ lọc 0 token, gọi AI, câu mẫu,
//   prompt kiểm tra lạc đề và việc lần kéo lại không tính vào lượt hỏi lại.
import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import {
  checkOffTopic,
  offTopicCandidate,
  redirectLine,
  RedirectRequest,
} from '../../src/services/conversation/off-topic-redirect';
import { interviewRelevancePrompt, validateRelevance } from '../../src/services/ai/interview-relevance-prompt';
import { respondToClarification } from '../../src/services/conversation/clarification-responder';
import { MAX_CLARIFICATIONS_PER_QUESTION, MAX_REDIRECTS_PER_SESSION } from '../../src/domain/interview/constants';

const content = { en: 'How does a btree index speed up lookups?', vi: 'Index btree giúp tra cứu nhanh hơn như thế nào?' };
const usage = { promptTokenCount: 10, candidatesTokenCount: 3, totalTokenCount: 13 };
const LONG = Array.from({ length: 30 }, (_, i) => `từ${i}`).join(' ');

const request = (patch: Partial<RedirectRequest> = {}, question: Partial<RedirectRequest['question']> = {}): RedirectRequest => ({
  answer: LONG,
  intent: 'AUTO',
  inputMode: 'TEXT',
  question: { kind: 'MAIN', phase: 'JD_TECHNICAL', content, mainContent: null, hasKeyPoints: true, clarifications: [], ...question },
  assessment: { wordCount: 30, dontKnow: false, missingKeyPoints: ['a', 'b'], misconceptionKeyPoints: [] },
  keyPointCount: 2,
  sessionRedirectsUsed: 0,
  language: 'VI',
  now: new Date('2026-12-14T00:00:00Z'),
  ...patch,
});

const deps = (outcome: unknown, available = true) => {
  const extractDocument = vi.fn(async () => {
    if (outcome instanceof Error) throw outcome;
    return outcome as never;
  });
  const aiAvailability = {
    isAvailable: vi.fn(async () => available),
    recordSuccess: vi.fn(async () => undefined),
    recordFailure: vi.fn(async () => undefined),
  };
  return { aiProvider: { extractDocument } as never, aiAvailability: aiAvailability as never, extractDocument, aiAvailability };
};

describe('REDIRECT-1 bo loc 0 token', () => {
  it('cau dai, khong trung y chinh nao, cau ky thuat -> dang hoi AI', () => {
    expect(offTopicCandidate(request())).toBe(true);
    // Cau noi tiep cua cau mo dau van xet (chi cau MAIN mo dau duoc bo qua).
    expect(offTopicCandidate(request({}, { kind: 'FOLLOW_UP', phase: 'OPENING' }))).toBe(true);
    // Cau khong co y chinh: khong loc theo y chinh, de AI quyet.
    expect(offTopicCandidate(request({ keyPointCount: 0, assessment: { wordCount: 30, dontKnow: false, missingKeyPoints: [], misconceptionKeyPoints: [] } }, { hasKeyPoints: false }))).toBe(true);
  });

  it.each([
    ['ung vien bam gui nhu cau tra loi', request({ intent: 'ANSWER' })],
    ['cau mo dau (gioi thieu ban than)', request({}, { phase: 'OPENING' })],
    ['cau ket', request({}, { kind: 'CLOSING', phase: 'CLOSING' })],
    ['cau nay da bi keo lai', request({}, { clarifications: [{ outcome: 'REDIRECTED' }] })],
    ['phien het luot keo lai', request({ sessionRedirectsUsed: MAX_REDIRECTS_PER_SESSION })],
    ['cau ngan', request({ assessment: { wordCount: 24, dontKnow: false, missingKeyPoints: ['a', 'b'], misconceptionKeyPoints: [] } })],
    ['kieu "khong biet"', request({ assessment: { wordCount: 30, dontKnow: true, missingKeyPoints: ['a', 'b'], misconceptionKeyPoints: [] } })],
    ['trung mot y chinh', request({ assessment: { wordCount: 30, dontKnow: false, missingKeyPoints: ['b'], misconceptionKeyPoints: [] } })],
    ['noi sai mot y (van dung chu de)', request({ assessment: { wordCount: 30, dontKnow: false, missingKeyPoints: ['a', 'b'], misconceptionKeyPoints: ['a'] } })],
  ])('khong xet: %s', (_name, req) => {
    expect(offTopicCandidate(req)).toBe(false);
  });
});

describe('REDIRECT-1 checkOffTopic', () => {
  it('AI noi OFF_TOPIC -> keo lai bang cau mau trich lai cau hoi, luu nguyen cau tra loi', async () => {
    const d = deps({ data: { verdict: 'OFF_TOPIC' }, audit: usage });
    const result = await checkOffTopic(d, request());
    expect(result.redirect).toBe(true);
    if (!result.redirect) return;
    expect(result.entry).toMatchObject({ outcome: 'REDIRECTED', source: 'TEMPLATE', trigger: 'AUTO', ask: LONG });
    expect(result.entry.reply).toEqual(redirectLine(content));
    expect(result.entry.reply.vi).toContain(content.vi.replace(/\?$/, ''));
    expect(result.usage).toEqual(usage);
    expect(d.aiAvailability.recordSuccess).toHaveBeenCalledWith('AI_RELEVANCE');
  });

  it.each(['ON_TOPIC', 'PARTIAL'])('AI noi %s -> khong keo lai, van tinh token', async (verdict) => {
    const result = await checkOffTopic(deps({ data: { verdict }, audit: usage }), request());
    expect(result).toEqual({ redirect: false, usage });
  });

  it('AI loi -> khong keo lai, ghi loi cho cau dao, tra loi ve de ghi log', async () => {
    const d = deps(new Error('provider down'));
    const result = await checkOffTopic(d, request());
    expect(result.redirect).toBe(false);
    expect(result).toMatchObject({ redirect: false, usage: null, failure: expect.any(Error) });
    expect(d.aiAvailability.recordFailure).toHaveBeenCalledWith('AI_RELEVANCE');
  });

  it('cau dao dang mo / khong qua bo loc -> khong goi AI', async () => {
    const off = deps({ data: { verdict: 'OFF_TOPIC' }, audit: usage }, false);
    expect(await checkOffTopic(off, request())).toEqual({ redirect: false, usage: null });
    expect(off.extractDocument).not.toHaveBeenCalled();
    const filtered = deps({ data: { verdict: 'OFF_TOPIC' }, audit: usage });
    expect(await checkOffTopic(filtered, request({ intent: 'ANSWER' }))).toEqual({ redirect: false, usage: null });
    expect(filtered.extractDocument).not.toHaveBeenCalled();
  });

  it('cau noi tiep: gui kem cau chinh cho AI (de khong coi noi ve chu de chinh la lac de)', async () => {
    const d = deps({ data: { verdict: 'ON_TOPIC' }, audit: usage });
    await checkOffTopic(d, request({}, { kind: 'FOLLOW_UP', mainContent: { en: 'Main en', vi: 'Câu chính về index' } }));
    const userContent = (d.extractDocument.mock.calls[0] as unknown[])[2] as string;
    expect(userContent).toContain('mainQuestion');
    expect(userContent).toContain('Câu chính về index');
  });
});

describe('REDIRECT-1 prompt kiem tra lac de', () => {
  it('chi gui cau hoi + cau tra loi trong khoi du lieu khong tin cay, cat do dai', () => {
    const prompt = interviewRelevancePrompt({ question: content.vi, answer: 'x'.repeat(3000), language: 'VI' });
    expect(prompt.userContent).toMatch(/^<UNTRUSTED_USER_CONTENT length="\d+">/);
    expect(prompt.userContent).not.toContain('x'.repeat(1501));
    expect(prompt.systemInstruction).toContain('When unsure, choose "ON_TOPIC"');
  });

  it('output sai khuon -> loi; dung khuon -> nhan', () => {
    expect(validateRelevance({ verdict: 'OFF_TOPIC', extra: 1 })).toEqual({ verdict: 'OFF_TOPIC' });
    expect(() => validateRelevance({ verdict: 'MAYBE' })).toThrow();
    expect(() => validateRelevance('OFF_TOPIC')).toThrow();
  });
});

describe('REDIRECT-1 khong tinh vao luot hoi lai', () => {
  it('cau da bi keo lai van con du luot hoi lai', async () => {
    const d = deps({ data: { type: 'CLARIFY', reply: { en: 'I mean the scope of your own project work.', vi: 'Mình hỏi về phạm vi dự án bạn đã làm.' } }, audit: usage });
    const redirected = Array.from({ length: MAX_CLARIFICATIONS_PER_QUESTION }, () => ({
      ask: LONG,
      reply: redirectLine(content),
      outcome: 'REDIRECTED' as const,
    }));
    const result = await respondToClarification(d, {
      message: 'Ý anh là hỏi về phạm vi nào ạ?',
      intent: 'CLARIFY',
      inputMode: 'TEXT',
      question: { content, expectedKeyPoints: [], clarifications: redirected },
      sessionClarificationsUsed: 0,
      language: 'VI',
      now: new Date(),
    });
    expect(result).toMatchObject({ handled: true, entry: { outcome: 'CLARIFIED', source: 'AI' } });
    // Lan keo lai khong duoc gui cho AI lam bo canh "da hoi lai truoc do".
    const userContent = (d.extractDocument.mock.calls[0] as unknown[])[2] as string;
    expect(userContent).not.toContain('từ1 ');
  });
});
