// Tác dụng: Kiểm thử SEC03-v4.1 (P3-11 + P5-3): prompt chấm điểm gửi ngôn ngữ nhận xét của phiên, nhận nhận xét là
//   chuỗi một ngôn ngữ (chép vào cả en/vi), không còn yêu cầu learningPath và bỏ qua learningPath nếu AI vẫn gửi.
import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import {
  EVALUATION_SYSTEM,
  evaluationPrompt,
  validateEvaluation,
} from '../../src/services/ai/prompt-security';
import { validateEvaluationResult } from '../../src/services/ai/output-validation';
import { DIMENSIONS } from '../../src/services/ai/prompt-security';

const ID = 'a'.repeat(24);
const questions = [{ id: ID, content: { en: 'What is a closure?', vi: 'Closure là gì?' } }];
const answers = [{ questionId: ID, candidateAnswer: 'A function that keeps its lexical scope.' }];
const aiOutput = (feedback: unknown, extra: Record<string, unknown> = {}) => ({
  evaluations: [{ questionId: ID, feedback, score: 7 }],
  overallScore: 7,
  dimensions: DIMENSIONS.map((name) => ({ name, score: 7, reasoning: 'Rõ ràng.' })),
  ...extra,
});

describe('Nhận xét một ngôn ngữ + bỏ learningPath (SEC03-v4.1)', () => {
  it('prompt không còn yêu cầu learningPath, nói rõ chỉ viết theo feedbackLanguage', () => {
    expect(EVALUATION_SYSTEM).not.toContain('learningPath');
    expect(EVALUATION_SYSTEM).toContain('Return {evaluations, overallScore, dimensions}.');
    expect(EVALUATION_SYSTEM).toContain('ONLY in interview.feedbackLanguage');
  });

  it('feedbackLanguage đi vào dữ liệu gửi AI (kể cả phiên không có JD); giá trị lạ bị bỏ', () => {
    const vi = evaluationPrompt(questions, answers, { feedbackLanguage: 'VI' });
    expect(vi.context).toEqual({ feedbackLanguage: 'VI' });
    expect(vi.userContent).toContain('"feedbackLanguage":"VI"');
    const odd = evaluationPrompt(questions, answers, { feedbackLanguage: 'FR' as never });
    expect(odd.context).toBeUndefined();
  });

  it('nhận xét dạng chuỗi được chép vào cả en và vi; dạng {en,vi} cũ vẫn nhận', () => {
    const single = validateEvaluation(aiOutput('Đúng ý chính, thiếu ví dụ.'), questions, answers);
    expect(single.evaluations[0].feedback).toEqual({ en: 'Đúng ý chính, thiếu ví dụ.', vi: 'Đúng ý chính, thiếu ví dụ.' });
    const both = validateEvaluation(aiOutput({ en: 'Good.', vi: 'Tốt.' }), questions, answers);
    expect(both.evaluations[0].feedback).toEqual({ en: 'Good.', vi: 'Tốt.' });
  });

  it('AI vẫn gửi learningPath → không từ chối kết quả, bỏ trường đó', () => {
    const data = validateEvaluation(aiOutput('Tốt.', {
      learningPath: [{ topic: { en: 'x', vi: 'x' }, priority: 'High', suggestion: { en: 'y', vi: 'y' } }],
    }), questions, answers);
    expect('learningPath' in data).toBe(false);
    const final = validateEvaluationResult({ ...data, learningPath: [{ junk: true }] }, [{ id: ID }]);
    expect(final.learningPath).toEqual([]);
    expect(final.evaluations[0].score).toBe(7);
  });
});
