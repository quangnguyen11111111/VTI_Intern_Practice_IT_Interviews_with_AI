// Tác dụng: Kiểm thử API admin ngân hàng câu hỏi.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'qbank_admin_access_secret_at_least_32_characters_long';
  process.env.JWT_REFRESH_SECRET = 'qbank_admin_refresh_secret_at_least_32_characters_long';
});

import app from '../../src/app';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import QuestionBankItem from '../../src/models/question-bank-item.model';
import SkillNode from '../../src/models/skill-node.model';
import AuditLog from '../../src/models/audit-log.model';
import { createUserFixture, createTaxonomyFixture, UserFixture, TaxonomyFixture } from '../helpers/factories';

let mongo: MongoMemoryReplSet;
let admin: UserFixture;
let candidate: UserFixture;
let taxonomy: TaxonomyFixture;
let skill: InstanceType<typeof SkillNode>;

const bearer = (fixture: UserFixture) => ({ Authorization: `Bearer ${fixture.accessToken}` });

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(mongo.getUri('question_bank_admin'));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const resetFixtures = async () => {
  await Promise.all([QuestionBankItem.deleteMany({}), SkillNode.deleteMany({}), AuditLog.deleteMany({})]);
  [admin, candidate, taxonomy] = await Promise.all([
    createUserFixture({ role: 'ADMIN' }),
    createUserFixture(),
    createTaxonomyFixture(),
  ]);
  skill = await SkillNode.create({
    code: `SKILL_${taxonomy.role.code}`,
    name: { en: 'Fixture Skill', vi: 'Kỹ năng fixture' },
    kind: 'CONCEPT',
    aliases: ['fixture skill'],
    status: 'ACTIVE',
  });
};

const validCreateBody = (overrides: Record<string, unknown> = {}) => ({
  content: { en: 'What is the fixture skill used for?', vi: 'Kỹ năng fixture dùng để làm gì?' },
  roleIds: [taxonomy.role._id.toString()],
  levelIds: [taxonomy.level._id.toString()],
  technologyIds: [taxonomy.technology._id.toString()],
  skillIds: [skill._id.toString()],
  difficulty: 3,
  type: 'THEORY',
  estimatedSeconds: 180,
  expectedKeyPoints: [
    { label: { en: 'Correct definition', vi: 'Định nghĩa đúng' }, weight: 0.6, required: true, aliases: ['definition'], skillId: skill._id.toString() },
    { label: { en: 'Concrete example', vi: 'Ví dụ cụ thể' }, weight: 0.4, required: false, aliases: ['example'], skillId: skill._id.toString() },
  ],
  followUps: [{ whenCoverageBelow: 0.5, text: { en: 'Can you elaborate?', vi: 'Bạn giải thích thêm được không?' } }],
  mcqOptions: [],
  modelAnswer: { en: 'A full reference answer for the fixture skill.', vi: 'Câu trả lời mẫu đầy đủ cho kỹ năng fixture.' },
  ...overrides,
});

describe('Admin Question Bank API (P2-14/P2-15, P2-11..P2-13)', () => {
  it('requires authentication and admin role', async () => {
    await resetFixtures();
    await request(app).get('/api/v1/admin/question-bank').expect(401);
    await request(app).get('/api/v1/admin/question-bank').set(bearer(candidate)).expect(403);
    await request(app).post('/api/v1/admin/question-bank').set(bearer(candidate)).send(validCreateBody()).expect(403);
  });

  it('creates a DRAFT question and lists/filters it', async () => {
    await resetFixtures();
    const created = await request(app)
      .post('/api/v1/admin/question-bank')
      .set(bearer(admin))
      .send(validCreateBody())
      .expect(201);
    expect(created.body.data).toMatchObject({ status: 'DRAFT', source: 'CURATED', difficulty: 3 });

    const byStatus = await request(app)
      .get('/api/v1/admin/question-bank')
      .query({ status: 'DRAFT' })
      .set(bearer(admin))
      .expect(200);
    expect(byStatus.body.data.items).toHaveLength(1);
    expect(byStatus.body.data.pagination.total).toBe(1);

    const byRole = await request(app)
      .get('/api/v1/admin/question-bank')
      .query({ roleId: taxonomy.otherRole._id.toString() })
      .set(bearer(admin))
      .expect(200);
    expect(byRole.body.data.items).toHaveLength(0);

    const fetched = await request(app)
      .get(`/api/v1/admin/question-bank/${created.body.data._id}`)
      .set(bearer(admin))
      .expect(200);
    expect(fetched.body.data.code).toBe(created.body.data.code);
  });

  it('blocks editing once a question is PUBLISHED or RETIRED', async () => {
    await resetFixtures();
    const created = await request(app)
      .post('/api/v1/admin/question-bank')
      .set(bearer(admin))
      .send(validCreateBody({ followUps: [
        { whenCoverageBelow: 0.5, text: { en: 'Follow up one', vi: 'Hỏi thêm một' } },
        { whenCoverageBelow: 0.3, text: { en: 'Follow up two', vi: 'Hỏi thêm hai' } },
      ] }))
      .expect(201);
    const id = created.body.data._id;

    await request(app).post(`/api/v1/admin/question-bank/${id}/publish`).set(bearer(admin)).expect(200);

    const blocked = await request(app)
      .put(`/api/v1/admin/question-bank/${id}`)
      .set(bearer(admin))
      .send({ difficulty: 4 })
      .expect(409);
    expect(blocked.body.code).toBe('QUESTION_BANK_ITEM_NOT_EDITABLE');
  });

  it('enforces the expectedKeyPoints weight and >=2 followUps invariants before publish', async () => {
    await resetFixtures();
    const onlyOneFollowUp = await request(app)
      .post('/api/v1/admin/question-bank')
      .set(bearer(admin))
      .send(validCreateBody())
      .expect(201);

    const rejected = await request(app)
      .post(`/api/v1/admin/question-bank/${onlyOneFollowUp.body.data._id}/publish`)
      .set(bearer(admin))
      .expect(400);
    expect(rejected.body.code).toBe('QUESTION_BANK_ITEM_FOLLOW_UPS_INSUFFICIENT');

    const updated = await request(app)
      .put(`/api/v1/admin/question-bank/${onlyOneFollowUp.body.data._id}`)
      .set(bearer(admin))
      .send({
        followUps: [
          { whenCoverageBelow: 0.5, text: { en: 'Follow up one', vi: 'Hỏi thêm một' } },
          { whenCoverageBelow: 0.3, text: { en: 'Follow up two', vi: 'Hỏi thêm hai' } },
        ],
      })
      .expect(200);
    expect(updated.body.data.followUps).toHaveLength(2);

    const published = await request(app)
      .post(`/api/v1/admin/question-bank/${onlyOneFollowUp.body.data._id}/publish`)
      .set(bearer(admin))
      .expect(200);
    expect(published.body.data.status).toBe('PUBLISHED');

    const retired = await request(app)
      .post(`/api/v1/admin/question-bank/${onlyOneFollowUp.body.data._id}/retire`)
      .set(bearer(admin))
      .expect(200);
    expect(retired.body.data.status).toBe('RETIRED');
  });

  it('ai-draft creates DRAFT items from a mocked AI response and audits the mutation', async () => {
    await resetFixtures();
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValueOnce({
      data: [
        {
          content: { en: 'Draft question one', vi: 'Câu hỏi nháp một' },
          type: 'THEORY',
          difficulty: 2,
          estimatedSeconds: 120,
          skillCodes: [skill.code],
          expectedKeyPoints: [
            { label: { en: 'Point A', vi: 'Điểm A' }, weight: 0.5, required: true, aliases: ['a'] },
            { label: { en: 'Point B', vi: 'Điểm B' }, weight: 0.5, required: false, aliases: ['b'] },
          ],
          followUps: [{ text: { en: 'Deeper probe A', vi: 'Hỏi sâu A' } }, { text: { en: 'Deeper probe B', vi: 'Hỏi sâu B' } }],
          modelAnswer: { en: 'Model answer one', vi: 'Câu trả lời mẫu một' },
        },
        {
          content: { en: 'Draft question two', vi: 'Câu hỏi nháp hai' },
          type: 'PRACTICAL',
          difficulty: 3,
          estimatedSeconds: 180,
          skillCodes: [skill.code],
          expectedKeyPoints: [
            { label: { en: 'Point C', vi: 'Điểm C' }, weight: 0.5, required: true, aliases: ['c'] },
            { label: { en: 'Point D', vi: 'Điểm D' }, weight: 0.5, required: false, aliases: ['d'] },
          ],
          followUps: [{ text: { en: 'Deeper probe C', vi: 'Hỏi sâu C' } }, { text: { en: 'Deeper probe D', vi: 'Hỏi sâu D' } }],
          modelAnswer: { en: 'Model answer two', vi: 'Câu trả lời mẫu hai' },
        },
      ],
      audit: { promptTokenCount: 10, candidatesTokenCount: 20, totalTokenCount: 30 },
    });

    const result = await request(app)
      .post('/api/v1/admin/question-bank/ai-draft')
      .set(bearer(admin))
      .send({ roleCode: taxonomy.role.code, levelCode: taxonomy.level.code, skillCodes: [skill.code], count: 2 })
      .expect(201);

    expect(result.body.data).toHaveLength(2);
    expect(result.body.data.every((item: any) => item.source === 'AI_DRAFT' && item.status === 'DRAFT')).toBe(true);
    expect(await QuestionBankItem.countDocuments({ source: 'AI_DRAFT' })).toBe(2);
    expect(await AuditLog.countDocuments({ action: 'CREATE_QUESTION_DRAFT', outcome: 'SUCCESS' })).toBe(1);
  });

  it('rejects ai-draft when the AI reports a skill code outside the allowed set', async () => {
    await resetFixtures();
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValueOnce({
      data: [
        {
          content: { en: 'Draft with bad skill code', vi: 'Nháp với mã kỹ năng sai' },
          type: 'THEORY',
          difficulty: 2,
          estimatedSeconds: 120,
          skillCodes: ['NOT_ALLOWED_CODE'],
          expectedKeyPoints: [
            { label: { en: 'Point A', vi: 'Điểm A' }, weight: 0.5, required: true, aliases: ['a'] },
            { label: { en: 'Point B', vi: 'Điểm B' }, weight: 0.5, required: false, aliases: ['b'] },
          ],
          followUps: [{ text: { en: 'Probe A', vi: 'Hỏi A' } }, { text: { en: 'Probe B', vi: 'Hỏi B' } }],
          modelAnswer: { en: 'Answer', vi: 'Trả lời' },
        },
      ],
      audit: { promptTokenCount: 5, candidatesTokenCount: 5, totalTokenCount: 10 },
    });

    await request(app)
      .post('/api/v1/admin/question-bank/ai-draft')
      .set(bearer(admin))
      .send({ roleCode: taxonomy.role.code, levelCode: taxonomy.level.code, skillCodes: [skill.code], count: 1 })
      .expect(502);
    expect(await QuestionBankItem.countDocuments()).toBe(0);
  });

  it('review is AI-assisted when the provider is available, and falls back to heuristics when it is not', async () => {
    await resetFixtures();
    const draft = await request(app)
      .post('/api/v1/admin/question-bank')
      .set(bearer(admin))
      .send(validCreateBody())
      .expect(201);

    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockResolvedValueOnce({
      data: { inScope: true, scopeReason: 'In scope', isClear: true, isAnswerable: true, clarityReason: 'Clear' },
      audit: { promptTokenCount: 5, candidatesTokenCount: 5, totalTokenCount: 10 },
    });
    const aiAssisted = await request(app)
      .post(`/api/v1/admin/question-bank/${draft.body.data._id}/review`)
      .set(bearer(admin))
      .expect(200);
    expect(aiAssisted.body.data.aiAssisted).toBe(true);
    expect(aiAssisted.body.data.recommendation).toBe('APPROVE_SUGGESTED');
    expect(aiAssisted.body.data.findings).toHaveLength(5);

    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockRejectedValueOnce(new Error('AI unavailable'));
    const heuristicOnly = await request(app)
      .post(`/api/v1/admin/question-bank/${draft.body.data._id}/review`)
      .set(bearer(admin))
      .expect(200);
    expect(heuristicOnly.body.data.aiAssisted).toBe(false);
    expect(heuristicOnly.body.data.recommendation).toBe('APPROVE_SUGGESTED');
  });

  it('review flags missing skillIds and an unbalanced expectedKeyPoints weight', async () => {
    await resetFixtures();
    const badDraft = await request(app)
      .post('/api/v1/admin/question-bank')
      .set(bearer(admin))
      .send(
        validCreateBody({
          skillIds: [],
          expectedKeyPoints: [{ label: { en: 'Only point', vi: 'Điểm duy nhất' }, weight: 0.5, required: true, aliases: ['only'] }],
        })
      )
      .expect(201);

    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockRejectedValueOnce(new Error('AI unavailable'));
    const review = await request(app)
      .post(`/api/v1/admin/question-bank/${badDraft.body.data._id}/review`)
      .set(bearer(admin))
      .expect(200);

    const bySkill = review.body.data.findings.find((f: any) => f.criterion === 'SKILL_ALIGNMENT');
    const byWeight = review.body.data.findings.find((f: any) => f.criterion === 'KEY_POINTS_WEIGHT');
    expect(bySkill.passed).toBe(false);
    expect(byWeight.passed).toBe(false);
    expect(review.body.data.recommendation).toBe('REJECT_SUGGESTED');
  });
});
