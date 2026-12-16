// Tác dụng: Kiểm thử loadLearningPath (P5-2) trên MongoDB thật: kỹ năng lấy từ câu (hoặc câu trong kho khi câu cũ
//   không có), ý chính còn thiếu tính từ câu trả lời, gộp learningPlan của FitAssessment, lỗi DB → lộ trình rỗng.
import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import SkillNode from '../../src/models/skill-node.model';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import FitAssessment from '../../src/models/fit-assessment.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { loadLearningPath } from '../../src/services/interview/learning-path';

let replSet: MongoMemoryReplSet;
beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});

const oid = () => new mongoose.Types.ObjectId();

describe('loadLearningPath (P5-2)', () => {
  it('dựng lộ trình từ điểm + ý chính còn thiếu + learningPlan của Fit, 0 token', async () => {
    const [eventLoop, sql, docker] = [oid(), oid(), oid()];
    await SkillNode.collection.insertMany([
      { _id: eventLoop, code: 'event-loop', name: { en: 'Event loop', vi: 'Vòng lặp sự kiện' } },
      { _id: sql, code: 'sql', name: { en: 'SQL', vi: 'SQL' } },
      { _id: docker, code: 'docker', name: { en: 'Docker', vi: 'Docker' } },
    ]);
    const bankItem = oid();
    await QuestionBankItem.collection.insertOne({ _id: bankItem, skillIds: [sql] });
    const fitId = oid();
    await FitAssessment.collection.insertOne({ _id: fitId, learningPlan: [{ skillId: docker, priority: 'Medium', gapScore: 1, resourceIds: [] }] });
    const session = await InterviewSessionModel.collection.insertOne({ setupData: { fitAssessmentId: fitId.toString() } });

    const q1 = oid();
    const q2 = oid();
    const questions = [
      {
        _id: q1,
        skillIds: [eventLoop],
        content: { en: 'Explain the event loop.', vi: 'Giải thích event loop.' },
        expectedKeyPoints: [
          { label: { en: 'Call stack', vi: 'Ngăn xếp lời gọi' }, weight: 1, aliases: ['call stack'] },
          { label: { en: 'Microtask queue', vi: 'Hàng đợi microtask' }, weight: 1, aliases: ['microtask'] },
        ],
      },
      // Câu cũ chưa lưu skillIds -> lấy kỹ năng từ câu trong kho.
      { _id: q2, bankItemId: bankItem, skillIds: [], content: { en: 'JOIN?', vi: 'JOIN?' }, expectedKeyPoints: [] },
    ];
    const path = await loadLearningPath(
      session.insertedId,
      questions,
      [{ questionId: q1.toString(), candidateAnswer: 'The call stack runs code first.' }, { questionId: q2.toString(), candidateAnswer: '' }],
      new Map([[q1.toString(), 3], [q2.toString(), 0]]),
    );

    expect(path.map((p) => [p.topic.en, p.priority])).toEqual([['SQL', 'High'], ['Event loop', 'High'], ['Docker', 'Medium']]);
    const eventLoopItem = path.find((p) => p.topic.en === 'Event loop')!;
    expect(eventLoopItem.suggestion.vi).toContain('Hàng đợi microtask');
    expect(eventLoopItem.suggestion.vi).not.toContain('Ngăn xếp lời gọi');
  });

  it('lỗi đọc DB → [] (không làm hỏng việc chấm)', async () => {
    const path = await loadLearningPath(
      'not-an-object-id',
      [{ _id: oid(), skillIds: [oid()], expectedKeyPoints: [] }],
      [],
      new Map(),
    );
    expect(path).toEqual([]);
  });
});
