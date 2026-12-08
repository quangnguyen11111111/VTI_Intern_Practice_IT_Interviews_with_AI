// Tác dụng: Kiểm thử seed ngân hàng câu hỏi biên soạn trên DB thật (mongodb-memory-server): câu mới có ngày
//   duyệt của chủ dự án (08/12/2026); câu đã có mà chưa có ngày duyệt chỉ được gắn ngày, không tăng version.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

import Role from '../../src/models/role.model';
import Level from '../../src/models/level.model';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import { seedCuratedQuestionBank } from '../../src/seeds/question-bank-curated.seed';
import { CURATED_QUESTIONS, CURATED_REVIEWED_AT } from '../../src/seeds/question-bank-curated.data';

let mongo: MongoMemoryReplSet;

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri('question_bank_curated_seed'));
  await Role.create(['FRONTEND_DEVELOPER', 'BACKEND_DEVELOPER', 'QA_ENGINEER'].map((code) => ({ code, name: code })));
  await Level.create(['FRESHER', 'JUNIOR', 'SENIOR'].map((code) => ({ code, name: code })));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

describe('seedCuratedQuestionBank: ngày duyệt', () => {
  it('câu tạo mới có reviewedAt = ngày chủ dự án duyệt', async () => {
    const result = await seedCuratedQuestionBank();
    expect(result.inserted).toBeGreaterThanOrEqual(CURATED_QUESTIONS.length);
    const items = await QuestionBankItem.find({ code: /^QC-/ }).select('reviewedAt').lean();
    expect(items.length).toBe(result.inserted);
    for (const item of items) expect(item.reviewedAt?.toISOString()).toBe(CURATED_REVIEWED_AT.toISOString());
  });

  it('câu đã có nhưng chưa duyệt (DB cũ) chỉ được gắn ngày duyệt, version giữ nguyên', async () => {
    const code = CURATED_QUESTIONS[0].code;
    await QuestionBankItem.updateOne({ code }, { $set: { reviewedAt: null } });
    const before = await QuestionBankItem.findOne({ code }).select('version').lean();

    const result = await seedCuratedQuestionBank();

    const after = await QuestionBankItem.findOne({ code }).select('version reviewedAt').lean();
    expect(result.updated).toBe(0);
    expect(after?.version).toBe(before?.version);
    expect(after?.reviewedAt?.toISOString()).toBe(CURATED_REVIEWED_AT.toISOString());
  });
});
