// Tác dụng: Kiểm thử 4.4 "Luyện chủ đề này": GET /interviews/:id/practice-topics tìm kỹ năng làm kém của phiên đã chấm,
//   đếm câu trong kho, gợi ý chủ đề gần khi không đủ câu; POST /interviews kèm focusSkillIds; bộ chọn câu ưu tiên chủ đề.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'focus_topic_access_secret_at_least_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'focus_topic_refresh_secret_at_least_32_characters_long';
  process.env.PASSWORD_RESET_SECRET = 'focus_topic_password_reset_secret_at_least_32_chars';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import Role from '../../src/models/role.model';
import Level from '../../src/models/level.model';
import Technology from '../../src/models/technology.model';
import SkillNode from '../../src/models/skill-node.model';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import { InterviewSessionModel } from '../../src/models/interview-session.model';
import { InterviewQuestionModel } from '../../src/models/interview-question.model';
import { generateAuthTokens } from '../../src/utils/token';
import { loadFocusAwareCandidates } from '../../src/services/selection/focus-topic';

let replSet: MongoMemoryReplSet;
beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replSet.getUri());
  // Dung index that (unique code...) ngay tu dau, de chay rieng cung bat duoc loi trung khoa nhu khi chay ca suite.
  await Promise.all([User, SkillNode, QuestionBankItem, InterviewSessionModel, InterviewQuestionModel].map((m: any) => m.init()));
});
afterAll(async () => {
  await mongoose.disconnect();
  await replSet.stop();
});
beforeEach(async () => {
  await Promise.all(
    [User, Role, Level, Technology, SkillNode, QuestionBankItem, InterviewSessionModel, InterviewQuestionModel].map((m: any) =>
      m.collection.deleteMany({})
    )
  );
});

const oid = () => new mongoose.Types.ObjectId();

async function makeUser() {
  const user = await User.create({
    email: `focus-${oid()}@example.com`,
    passwordHash: 'test-only-hash',
    fullName: 'Focus Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    credentialVersion: 0,
  });
  return { userId: user._id.toString(), token: generateAuthTokens(user._id.toString(), 'CANDIDATE').accessToken };
}

// Taxonomy: PARENT (Backend) > A (SQL index), C (Transaction), D (Locking). A, D co du cau; C chi 1 cau.
async function seedTaxonomyAndBank() {
  const ids = { parent: oid(), a: oid(), b: oid(), c: oid(), d: oid() };
  await SkillNode.collection.insertMany([
    { _id: ids.parent, code: 'BACKEND', name: { en: 'Backend', vi: 'Backend' }, status: 'ACTIVE', parentId: null },
    { _id: ids.a, code: 'SQL_INDEX', name: { en: 'SQL indexing', vi: 'Chỉ mục SQL' }, status: 'ACTIVE', parentId: ids.parent },
    { _id: ids.b, code: 'REST', name: { en: 'REST API', vi: 'REST API' }, status: 'ACTIVE', parentId: null },
    { _id: ids.c, code: 'TRANSACTION', name: { en: 'Transactions', vi: 'Giao dịch' }, status: 'ACTIVE', parentId: ids.parent },
    { _id: ids.d, code: 'LOCKING', name: { en: 'Locking', vi: 'Khoá' }, status: 'ACTIVE', parentId: ids.parent },
  ]);
  // code la unique index cua QuestionBankItem: moi cau mot ma rieng.
  let seq = 0;
  const item = (skill: mongoose.Types.ObjectId, type = 'CONCEPT', status = 'PUBLISHED') => ({
    _id: oid(), code: `QB-FOCUS-${(seq += 1)}`, status, type, skillIds: [skill], roleIds: [], levelIds: [], technologyIds: [],
  });
  const bank = {
    a: [item(ids.a), item(ids.a), item(ids.a), item(ids.a, 'MCQ'), item(ids.a, 'CONCEPT', 'DRAFT')],
    b: [item(ids.b)],
    c: [item(ids.c)],
    d: [item(ids.d), item(ids.d), item(ids.d)],
  };
  await QuestionBankItem.collection.insertMany([...bank.a, ...bank.b, ...bank.c, ...bank.d]);
  return { ids, bank };
}

async function completedSession(userId: string, scored: Array<[unknown, number]>, status = 'COMPLETED') {
  const session = await InterviewSessionModel.create({
    userId,
    status,
    overallScore: 5,
    setupData: { jobPosition: String(oid()), level: String(oid()), techStacks: [String(oid())], language: 'VI', secondsPerQuestion: 240 },
  });
  await InterviewQuestionModel.insertMany(
    scored.map(([bankItemId, score], i) => ({
      sessionId: session._id, order: i + 1, difficulty: 2, kind: 'MAIN',
      content: { en: `Q${i}`, vi: `Câu ${i}` }, bankItemId, score, candidateAnswer: 'x',
    }))
  );
  return session;
}

const topicsOf = (token: string, id: unknown) =>
  request(app).get(`/api/v1/interviews/${id}/practice-topics`).set('Authorization', `Bearer ${token}`);

describe('4.4: GET /interviews/:id/practice-topics', () => {
  it('chủ đề yếu (TB < 6) xếp yếu nhất trước; đủ 3 câu → luyện được; thiếu câu → gợi ý chủ đề gần có đủ câu', async () => {
    const { userId, token } = await makeUser();
    const { ids, bank } = await seedTaxonomyAndBank();
    const session = await completedSession(userId, [
      [bank.a[0]._id, 3], [bank.a[1]._id, 4], // A: TB 3,5 -> yeu
      [bank.b[0]._id, 8], // B: 8 -> khong yeu
      [bank.c[0]._id, 5], // C: 5 -> yeu nhung kho chi co 1 cau
    ]);
    const res = await topicsOf(token, session._id);
    expect(res.status).toBe(200);
    const { topics, setup } = res.body.data;
    expect(topics.map((t: any) => t.skillId)).toEqual([ids.a.toString(), ids.c.toString()]);
    // A: chi tinh cau PUBLISHED dung duoc cho luot chinh (bo MCQ, bo DRAFT) -> 3.
    expect(topics[0]).toMatchObject({ averageScore: 3.5, questionCount: 2, availableQuestions: 3, practiceable: true, alternatives: [] });
    expect(topics[0].name).toEqual({ en: 'SQL indexing', vi: 'Chỉ mục SQL' });
    // C: 1 cau -> khong luyen duoc; goi y anh em cung cha co du cau: A (3) va D (3), khong goi y cha (0 cau).
    expect(topics[1]).toMatchObject({ skillId: ids.c.toString(), practiceable: false, availableQuestions: 1 });
    expect(topics[1].alternatives.map((a: any) => a.skillId).sort()).toEqual([ids.a.toString(), ids.d.toString()].sort());
    expect(setup).toMatchObject({ language: 'VI', secondsPerQuestion: 240 });
    expect(setup.techStacks).toHaveLength(1);
  });

  it('phiên chưa chấm xong → 409 PRACTICE_TOPICS_NOT_READY; người khác → 403; không có câu yếu → danh sách rỗng', async () => {
    const { userId, token } = await makeUser();
    const { bank } = await seedTaxonomyAndBank();
    const running = await completedSession(userId, [[bank.a[0]._id, 2]], 'IN_PROGRESS');
    const notReady = await topicsOf(token, running._id);
    expect(notReady.status).toBe(409);
    expect(notReady.body.code).toBe('PRACTICE_TOPICS_NOT_READY');

    const stranger = await makeUser();
    expect((await topicsOf(stranger.token, running._id)).status).toBe(403);

    const good = await completedSession(userId, [[bank.a[0]._id, 9], [bank.b[0]._id, 7]]);
    const empty = await topicsOf(token, good._id);
    expect(empty.status).toBe(200);
    expect(empty.body.data.topics).toEqual([]);
  });
});

describe('4.4: tạo phiên luyện chủ đề', () => {
  async function seedCatalog() {
    const role = oid();
    const level = oid();
    const tech = oid();
    await Role.collection.insertOne({ _id: role, name: 'Backend', status: 'ACTIVE' });
    await Level.collection.insertOne({ _id: level, name: 'Intern', status: 'ACTIVE' });
    await Technology.collection.insertOne({ _id: tech, name: 'Node.js', status: 'ACTIVE', roles: [role] });
    return { jobPosition: role.toString(), level: level.toString(), techStacks: [tech.toString()] };
  }
  const create = (token: string, body: Record<string, unknown>) =>
    request(app).post('/api/v1/interviews').set('Authorization', `Bearer ${token}`).send(body);

  it('chủ đề đủ câu → 201, setupData.focusSkillIds được lưu; chủ đề thiếu câu → 409; kèm fitAssessmentId → 400', async () => {
    const { token } = await makeUser();
    const { ids } = await seedTaxonomyAndBank();
    const catalog = await seedCatalog();

    const ok = await create(token, { ...catalog, strategy: 'ADAPTIVE', focusSkillIds: [ids.a.toString()] });
    expect(ok.status).toBe(201);
    const stored = await InterviewSessionModel.findById(ok.body.data.id).lean();
    expect(stored!.setupData.focusSkillIds).toEqual([ids.a.toString()]);

    const tooFew = await create(token, { ...catalog, focusSkillIds: [ids.c.toString()] });
    expect(tooFew.status).toBe(409);
    expect(tooFew.body.code).toBe('FOCUS_TOPIC_TOO_FEW_QUESTIONS');

    const withFit = await create(token, { ...catalog, focusSkillIds: [ids.a.toString()], fitAssessmentId: oid().toString() });
    expect(withFit.status).toBe(400);

    const tooMany = await create(token, { ...catalog, focusSkillIds: [oid(), oid(), oid(), oid()].map(String) });
    expect(tooMany.status).toBe(400);
  });
});

describe('4.4: loadFocusAwareCandidates', () => {
  const item = (id: string, type = 'CONCEPT') => ({ _id: { toString: () => id }, type }) as any;
  const repo = (focused: any[], base: any[]) => ({
    findPublishedCandidates: vi.fn(async (filter: any) => (filter.skillIds ? focused : base)),
  }) as any;

  it('không có chủ đề → giữ nguyên bộ lọc thường', async () => {
    const r = repo([item('f1')], [item('b1')]);
    expect((await loadFocusAwareCandidates(r, { roleIds: ['r'] }, undefined, 4)).map((i) => i._id.toString())).toEqual(['b1']);
    expect(r.findPublishedCandidates).toHaveBeenCalledTimes(1);
  });

  it('đủ câu chủ đề → chỉ dùng câu chủ đề; thiếu → câu chủ đề đứng trước rồi nối câu thường, bỏ trùng và câu đã hỏi', async () => {
    const enough = repo([item('f1'), item('f2')], [item('b1')]);
    expect((await loadFocusAwareCandidates(enough, {}, ['s'], 2)).map((i) => i._id.toString())).toEqual(['f1', 'f2']);

    // MCQ khong tinh la "dung duoc"; f2 da hoi -> loai.
    const short = repo([item('f1'), item('f2'), item('f3', 'MCQ')], [item('f1'), item('b1')]);
    const out = await loadFocusAwareCandidates(short, {}, ['s'], 2, new Set(['f2']));
    expect(out.map((i) => i._id.toString())).toEqual(['f1', 'f3', 'b1']);
  });
});

describe('4.4: GET /interviews/:id/topic-progress (so điểm chủ đề giữa các lần luyện)', () => {
  const at = (day: number) => new Date(Date.UTC(2026, 10, day));
  async function sessionAt(userId: string, day: number, scored: Array<[unknown, number]>, extra: Record<string, unknown> = {}) {
    const session = await InterviewSessionModel.create({
      userId, status: 'COMPLETED', overallScore: 5, setupData: { jobPosition: 'r', level: 'l', techStacks: ['t'], ...extra },
    });
    await InterviewSessionModel.collection.updateOne({ _id: session._id }, { $set: { createdAt: at(day) } });
    await InterviewQuestionModel.insertMany(
      scored.map(([bankItemId, score], i) => ({
        sessionId: session._id, order: i + 1, difficulty: 2, kind: 'MAIN',
        content: { en: `Q${i}`, vi: `Câu ${i}` }, bankItemId, score, candidateAnswer: 'x',
      }))
    );
    return session;
  }
  const progressOf = (token: string, id: unknown) =>
    request(app).get(`/api/v1/interviews/${id}/topic-progress`).set('Authorization', `Bearer ${token}`);

  it('điểm TB chủ đề theo từng lần, xếp theo thời gian, delta so với lần gần nhất trước đó; bỏ phiên sau phiên này', async () => {
    const { userId, token } = await makeUser();
    const { ids, bank } = await seedTaxonomyAndBank();
    const a = ids.a.toString();
    await sessionAt(userId, 1, [[bank.a[0]._id, 3], [bank.a[1]._id, 4], [bank.b[0]._id, 9]]); // A: 3,5
    await sessionAt(userId, 2, [[bank.b[0]._id, 8]]); // khong co cau A -> khong phai mot diem
    const current = await sessionAt(userId, 3, [[bank.a[0]._id, 6], [bank.a[2]._id, 7]], { focusSkillIds: [a] }); // A: 6,5
    await sessionAt(userId, 4, [[bank.a[1]._id, 9]], { focusSkillIds: [a] }); // sau phien nay -> khong tinh

    const res = await progressOf(token, current._id);
    expect(res.status).toBe(200);
    expect(res.body.data.topics).toHaveLength(1);
    const topic = res.body.data.topics[0];
    expect(topic).toMatchObject({ skillId: a, currentScore: 6.5, previousScore: 3.5, delta: 3 });
    expect(topic.name.vi).toBe('Chỉ mục SQL');
    expect(topic.points.map((p: any) => [p.averageScore, p.questionCount, p.focused, p.current])).toEqual([
      [3.5, 2, false, false],
      [6.5, 2, true, true],
    ]);
  });

  it('lần luyện đầu tiên → delta null; giữ tối đa 5 lần gần nhất; phiên không phải luyện chủ đề → rỗng; chưa chấm → 409', async () => {
    const { userId, token } = await makeUser();
    const { ids, bank } = await seedTaxonomyAndBank();
    const a = ids.a.toString();
    const first = await sessionAt(userId, 1, [[bank.a[0]._id, 4]], { focusSkillIds: [a] });
    const firstRes = await progressOf(token, first._id);
    expect(firstRes.body.data.topics[0]).toMatchObject({ currentScore: 4, previousScore: null, delta: null });

    for (let day = 2; day <= 7; day += 1) await sessionAt(userId, day, [[bank.a[0]._id, day]]);
    const last = await sessionAt(userId, 8, [[bank.a[1]._id, 8]], { focusSkillIds: [a] });
    const lastTopic = (await progressOf(token, last._id)).body.data.topics[0];
    expect(lastTopic.points).toHaveLength(5);
    expect(lastTopic.points.map((p: any) => p.averageScore)).toEqual([4, 5, 6, 7, 8]);
    expect(lastTopic.points.at(-1).current).toBe(true);
    expect(lastTopic.delta).toBe(1);

    const plain = await sessionAt(userId, 9, [[bank.a[0]._id, 5]]);
    expect((await progressOf(token, plain._id)).body.data.topics).toEqual([]);

    const running = await InterviewSessionModel.create({ userId, status: 'IN_PROGRESS', setupData: { focusSkillIds: [a] } });
    const notReady = await progressOf(token, running._id);
    expect(notReady.status).toBe(409);
    expect(notReady.body.code).toBe('TOPIC_PROGRESS_NOT_READY');
  });

  it('chỉ tính phiên của chính người dùng; người khác xem → 403', async () => {
    const me = await makeUser();
    const other = await makeUser();
    const { ids, bank } = await seedTaxonomyAndBank();
    const a = ids.a.toString();
    await sessionAt(other.userId, 1, [[bank.a[0]._id, 1]]);
    const mine = await sessionAt(me.userId, 2, [[bank.a[0]._id, 7]], { focusSkillIds: [a] });
    const topic = (await progressOf(me.token, mine._id)).body.data.topics[0];
    expect(topic.points).toHaveLength(1);
    expect(topic.previousScore).toBeNull();
    expect((await progressOf(other.token, mine._id)).status).toBe(403);
  });
});
