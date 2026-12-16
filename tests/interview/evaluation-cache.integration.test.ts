// Tác dụng: Kiểm thử SCORE-1 (ADR 006) bộ đệm kết quả AI chấm điểm: khoá không phụ thuộc id câu hỏi nhưng đổi khi câu
//   trả lời / ý chính / prompt / model đổi; đọc lại đúng kết quả cho id câu mới; tách theo người dùng; hết hạn thì bỏ.
import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { EvaluationCacheModel } from '../../src/models/evaluation-cache.model';
import {
  evaluationCacheKey,
  readEvaluationCache,
  writeEvaluationCache,
} from '../../src/services/interview/evaluation-cache';
import type { EvaluationResult } from '../../src/domain/interview/types';

let replSet: MongoMemoryReplSet;
beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  await EvaluationCacheModel.syncIndexes();
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
beforeEach(async () => {
  await EvaluationCacheModel.deleteMany({});
});

const ids = (prefix: string) => [`${prefix}aaaaaaaaaaaaaaaaaaaaa1`, `${prefix}aaaaaaaaaaaaaaaaaaaaa2`];
function input(questionIds: string[], answer = 'Microtask chạy trước setTimeout.') {
  return {
    promptVersion: 'SEC03-v4',
    engine: 'GeminiAiProvider:gemini-3.6-flash:0.2',
    questions: [
      { id: questionIds[0], content: { en: 'Event loop?', vi: 'Event loop?' }, phase: 'JD_TECHNICAL', kind: 'MAIN', expectedKeyPoints: ['Microtask first'] },
      { id: questionIds[1], content: { en: 'Why?', vi: 'Vì sao?' }, phase: 'JD_TECHNICAL', kind: 'FOLLOW_UP', parentQuestionId: questionIds[0] },
    ],
    answers: [
      { questionId: questionIds[0], candidateAnswer: answer },
      { questionId: questionIds[1], candidateAnswer: 'Vì microtask được ưu tiên.' },
    ],
    context: { position: 'Backend Intern', seniority: 'Intern', mustHaveSkills: ['Node.js'] },
  };
}
const RESULT = (questionIds: string[]): EvaluationResult => ({
  evaluations: [
    { questionId: questionIds[0], score: 7, feedback: { en: 'Good', vi: 'Tốt' } },
    { questionId: questionIds[1], score: 5, feedback: { en: 'Ok', vi: 'Được' } },
  ],
  overallScore: 6,
  dimensions: [{ name: 'Technical', score: 6, reasoning: 'r' }],
  learningPath: [],
});

describe('evaluationCacheKey', () => {
  it('không phụ thuộc id câu hỏi (cùng bài ở phiên khác cùng khoá), đổi khi nội dung chấm đổi', () => {
    const base = evaluationCacheKey(input(ids('a')));
    expect(evaluationCacheKey(input(ids('b')))).toBe(base);
    expect(base).toMatch(/^[a-f0-9]{64}$/);
    expect(evaluationCacheKey(input(ids('a'), 'Câu trả lời khác.'))).not.toBe(base);
    expect(evaluationCacheKey({ ...input(ids('a')), promptVersion: 'SEC03-v5' })).not.toBe(base);
    expect(evaluationCacheKey({ ...input(ids('a')), engine: 'GeminiAiProvider:gemini-3.8-flash:0.2' })).not.toBe(base);
    const changedKp = input(ids('a'));
    changedKp.questions[0].expectedKeyPoints = ['Something else'];
    expect(evaluationCacheKey(changedKp)).not.toBe(base);
  });

  it('khoảng trắng đầu / cuối câu trả lời không làm đổi khoá', () => {
    expect(evaluationCacheKey(input(ids('a'), '  Microtask chạy trước setTimeout.  '))).toBe(evaluationCacheKey(input(ids('a'))));
  });
});

describe('read / write bộ đệm', () => {
  it('ghi ở phiên A, đọc ở phiên B (id câu mới) → cùng điểm, id câu của phiên B; không lưu câu trả lời thô', async () => {
    const key = evaluationCacheKey(input(ids('a')));
    await writeEvaluationCache('user-1', key, 'SEC03-v4', ids('a'), RESULT(ids('a')));
    const hit = await readEvaluationCache('user-1', key, ids('b'));
    expect(hit?.evaluations).toEqual([
      { questionId: ids('b')[0], score: 7, feedback: { en: 'Good', vi: 'Tốt' } },
      { questionId: ids('b')[1], score: 5, feedback: { en: 'Ok', vi: 'Được' } },
    ]);
    expect(hit?.overallScore).toBe(6);
    const stored = await EvaluationCacheModel.findOne({ userId: 'user-1' }).lean();
    expect(stored?.hits).toBe(1);
    expect(JSON.stringify(stored)).not.toContain('Microtask chạy trước');
  });

  it('người dùng khác không đọc được; hết hạn thì coi như không có', async () => {
    const key = evaluationCacheKey(input(ids('a')));
    const longAgo = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    await writeEvaluationCache('user-1', key, 'SEC03-v4', ids('a'), RESULT(ids('a')), longAgo);
    expect(await readEvaluationCache('user-2', key, ids('a'))).toBeNull();
    expect(await readEvaluationCache('user-1', key, ids('a'))).toBeNull();
    await writeEvaluationCache('user-1', key, 'SEC03-v4', ids('a'), RESULT(ids('a')));
    expect(await readEvaluationCache('user-1', key, ids('a'))).not.toBeNull();
    expect(await EvaluationCacheModel.countDocuments({ userId: 'user-1' })).toBe(1);
  });

  it('kết quả có id câu không thuộc danh sách thì không ghi', async () => {
    const key = evaluationCacheKey(input(ids('a')));
    await writeEvaluationCache('user-1', key, 'SEC03-v4', ids('a'), RESULT(ids('c')));
    expect(await EvaluationCacheModel.countDocuments({})).toBe(0);
  });
});
