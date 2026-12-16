// Tác dụng: Kiểm thử Phase 4 "ý chính đạt / thiếu" trên trang kết quả: GET /interviews/:id trả `keyPointReview` cho từng
//   câu CHỈ khi phiên COMPLETED (ý chính = đáp án gợi ý, không lộ trước khi chấm); cùng quy tắc so khớp với AnswerAssessor.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'kp_review_access_secret_at_least_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'kp_review_refresh_secret_at_least_32_characters_long';
  process.env.PASSWORD_RESET_SECRET = 'kp_review_password_reset_secret_at_least_32_chars';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { generateAuthTokens } from '../../src/utils/token';
import { assessAnswer, keyPointReport } from '../../src/services/conversation/AnswerAssessor';

let replSet: MongoMemoryReplSet;
beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), InterviewSessionModel.deleteMany({}), InterviewQuestionModel.deleteMany({})]);
});

const KEY_POINTS = [
  { id: 'KP-1', label: { en: 'Microtask queue runs first', vi: 'Hàng đợi microtask chạy trước' }, weight: 0.5, required: true, aliases: ['microtask'] },
  { id: 'KP-2', label: { en: 'Blocking the loop freezes the server', vi: 'Chặn event loop làm treo server' }, weight: 0.5, required: false, aliases: ['blocking', 'chan event loop'], misconceptions: ['blocking + khong sao'] },
];

async function seed(status: 'COMPLETED' | 'IN_PROGRESS') {
  const owner = await User.create({
    email: `kp-${new mongoose.Types.ObjectId()}@example.com`,
    passwordHash: 'test-only-hash',
    fullName: 'KP Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    credentialVersion: 0,
  });
  const token = generateAuthTokens(owner._id.toString(), 'CANDIDATE').accessToken;
  const session = await InterviewSessionModel.create({
    userId: owner._id.toString(),
    status,
    version: 2,
    overallScore: status === 'COMPLETED' ? 6 : null,
    setupData: { jobPosition: 'Engineer', level: 'Intern', techStacks: ['Node.js'] },
  });
  await InterviewQuestionModel.insertMany([
    {
      sessionId: session._id, order: 1, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL',
      content: { en: 'How does the Node.js event loop work?', vi: 'Event loop của Node.js hoạt động thế nào?' },
      expectedKeyPoints: KEY_POINTS,
      candidateAnswer: 'Promise callback nằm trong microtask nên chạy trước setTimeout.',
      answeredAt: new Date(), score: status === 'COMPLETED' ? 6 : null,
    },
    {
      sessionId: session._id, order: 2, difficulty: 2, kind: 'MAIN', phase: 'OPENING',
      content: { en: 'Introduce yourself', vi: 'Giới thiệu bản thân' },
      expectedKeyPoints: [],
      candidateAnswer: 'Tôi là sinh viên năm cuối.', answeredAt: new Date(),
    },
    {
      sessionId: session._id, order: 3, difficulty: 1, kind: 'CLOSING',
      content: { en: 'Any questions?', vi: 'Bạn có câu hỏi nào không?' },
      expectedKeyPoints: KEY_POINTS,
      candidateAnswer: 'Không ạ', answeredAt: new Date(),
    },
    {
      // F-01 (30/11/2026): cau tra loi noi SAI ve y KP-2.
      sessionId: session._id, order: 4, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL',
      content: { en: 'What happens if you block the event loop?', vi: 'Làm nghẽn event loop thì sao?' },
      expectedKeyPoints: KEY_POINTS,
      candidateAnswer: 'Blocking event loop thì không sao, microtask vẫn chạy trước và server vẫn phục vụ bình thường.',
      answeredAt: new Date(), score: status === 'COMPLETED' ? 3 : null,
    },
    {
      // SCORE-1: AI cho diem cao ma cau tra loi khong neu y chinh nao -> co "can xem lai".
      sessionId: session._id, order: 5, difficulty: 2, kind: 'MAIN', phase: 'JD_TECHNICAL',
      content: { en: 'How does the Node.js event loop work?', vi: 'Event loop của Node.js hoạt động thế nào?' },
      expectedKeyPoints: KEY_POINTS,
      candidateAnswer: 'Cuối tuần tôi hay đi đá bóng với bạn bè.',
      answeredAt: new Date(), score: status === 'COMPLETED' ? 9 : null,
    },
  ]);
  return { token, sessionId: session._id.toString() };
}

describe('Phase 4: ý chính đạt / thiếu trên trang kết quả', () => {
  it('phiên COMPLETED: câu có ý chính có keyPointReview; câu không có ý chính và câu kết → null', async () => {
    const { token, sessionId } = await seed('COMPLETED');
    const res = await request(app).get(`/api/v1/interviews/${sessionId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const [technical, opening, closing, wrong] = res.body.data.questions;
    expect(technical.keyPointReview).toEqual({
      covered: [KEY_POINTS[0].label],
      missing: [KEY_POINTS[1].label],
      misconception: [],
    });
    // F-01 (30/11/2026): y noi sai nam trong missing va duoc danh dau rieng; cu phap misconception khong lo ra ngoai.
    expect(wrong.keyPointReview).toEqual({
      covered: [KEY_POINTS[0].label],
      missing: [KEY_POINTS[1].label],
      misconception: [KEY_POINTS[1].label],
    });
    expect(JSON.stringify(res.body)).not.toContain('blocking + khong sao');
    expect(opening.keyPointReview).toBeNull();
    expect(closing.keyPointReview).toBeNull();
    // Khong lo cau truc noi bo (alias, trong so).
    expect(JSON.stringify(res.body)).not.toContain('chan event loop');
    expect(technical.expectedKeyPoints).toBeUndefined();
  });

  it('SCORE-1: phiên COMPLETED có scoreCheckFlag; chỉ câu lệch mạnh bị gắn cờ, câu không kiểm được → null', async () => {
    const { token, sessionId } = await seed('COMPLETED');
    const res = await request(app).get(`/api/v1/interviews/${sessionId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const flags = res.body.data.questions.map((q: any) => q.scoreCheckFlag);
    // technical (6 diem, 1/2 y), opening, closing, wrong (3 diem nhung noi sai), off-topic 9 diem.
    expect(flags).toEqual([null, null, null, null, 'AI_HIGH_NO_KEY_POINTS']);
  });

  it('phiên chưa chấm xong (IN_PROGRESS): không trả keyPointReview, không lộ nhãn ý chính', async () => {
    const { token, sessionId } = await seed('IN_PROGRESS');
    const res = await request(app).get(`/api/v1/interviews/${sessionId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.questions.every((q: any) => q.keyPointReview === undefined)).toBe(true);
    expect(res.body.data.questions.every((q: any) => q.scoreCheckFlag === undefined)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('Microtask queue runs first');
  });
});

describe('keyPointReport khớp assessAnswer', () => {
  it('ý còn thiếu của keyPointReport đúng bằng missingKeyPoints của assessAnswer; câu bỏ trống → thiếu hết', () => {
    const input = {
      answer: 'Promise callback nằm trong microtask nên chạy trước setTimeout.',
      expectedKeyPoints: KEY_POINTS,
      questionText: ['How does the Node.js event loop work?', 'Event loop của Node.js hoạt động thế nào?'],
    };
    const report = keyPointReport(input);
    expect(report.filter((r) => !r.covered).map((r) => r.label.en)).toEqual(assessAnswer(input).missingKeyPoints);
    expect(keyPointReport({ ...input, answer: '' }).every((r) => !r.covered)).toBe(true);
    // H1: alias da co trong cau hoi khong tinh (cau hoi co chu "blocking" -> tra loi "blocking" khong trung).
    const echoed = keyPointReport({ ...input, answer: 'blocking', questionText: ['Is blocking bad?'] });
    expect(echoed.find((r) => r.label.en.startsWith('Blocking'))!.covered).toBe(false);
  });
});
