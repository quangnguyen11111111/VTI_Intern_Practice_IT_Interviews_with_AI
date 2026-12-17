// Tác dụng: Kiểm thử trọn luồng CV theo JD.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'cvtailor_e2e_access_secret_key_at_least_32_chars_1';
  process.env.JWT_REFRESH_SECRET = 'cvtailor_e2e_refresh_secret_key_at_least_32_chars_2';
  process.env.JWT_ACCESS_EXPIRES_IN = '15m';
  process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  process.env.BCRYPT_SALT_ROUNDS = '10';
});

import app from '../../src/app';
import User from '../../src/models/user.model';
import SkillNode from '../../src/models/skill-node.model';
import FitPolicy from '../../src/models/fit-policy.model';
import CandidateProfile from '../../src/models/candidate-profile.model';
import JobRequirementProfile from '../../src/models/job-requirement-profile.model';
import FitAssessment from '../../src/models/fit-assessment.model';
import { IntakeQuotaModel } from '../../src/models/intake-quota.model';
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';
import { container } from '../../src/config/di';
import { SkillNormalizer } from '../../src/services/taxonomy/SkillNormalizer';

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([
    User.deleteMany({}),
    SkillNode.deleteMany({}),
    FitPolicy.deleteMany({}),
    CandidateProfile.deleteMany({}),
    JobRequirementProfile.deleteMany({}),
    FitAssessment.deleteMany({}),
    IntakeQuotaModel.deleteMany({}),
  ]);

  await SkillNode.insertMany([
    { code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, kind: 'PLATFORM', aliases: ['node.js', 'nodejs', 'node'] },
    { code: 'MONGODB', name: { en: 'MongoDB', vi: 'MongoDB' }, kind: 'DATABASE', aliases: ['mongodb', 'mongo'] },
    { code: 'KUBERNETES', name: { en: 'Kubernetes', vi: 'Kubernetes' }, kind: 'TOOL', aliases: ['kubernetes', 'k8s'] },
    { code: 'REDIS', name: { en: 'Redis', vi: 'Redis' }, kind: 'DATABASE', aliases: ['redis'] },
  ]);
  // SkillNormalizer is a DI singleton with an alias cache; reload it for this test's taxonomy.
  container.resolve(SkillNormalizer).invalidateCache();

  await FitPolicy.create({
    version: 1,
    status: 'PUBLISHED',
    groupWeights: { must: 0.7, nice: 0.2, domain: 0.1 },
    necessityDefaultWeight: { MUST: 1.0, NICE: 0.5, PLUS: 0.25 },
    matchStrength: { EXACT: 1.0, HIERARCHY: 0.7, RELATED: 0.45 },
    recencyFactor: { withinYears1: 1.0, withinYears3: 0.9, older: 0.75, unknown: 0.85 },
    evidenceFactor: { EXPLICIT: 1.0, INFERRED: 0.8 },
    seniorityFactor: { atOrAbove: 1.0, below1: 0.9, below2OrMore: 0.75 },
    bands: { STRONG: 75, MODERATE: 55, STRETCH: 35 },
    blockerWeightThreshold: 0.8,
    enabledCvRules: [],
    publishedAt: new Date(),
  });
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'cv-tailoring-e2e@example.com',
    passwordHash: 'not-used',
    fullName: 'CV Tailoring E2E',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return `Bearer ${accessToken}`;
};

const cvText = (skillsLine: string) =>
  `
Kinh nghiệm làm việc
Backend Developer tại Công ty ABC (2021-2024). Phát triển và vận hành dịch vụ backend
quy mô lớn, thiết kế API REST, tối ưu hiệu năng truy vấn cơ sở dữ liệu.

Kỹ năng
${skillsLine}

Học vấn
Đại học Bách Khoa, Kỹ thuật phần mềm, tốt nghiệp 2021.
`.trim();

const JD_TEXT = `
Vị trí: Backend Developer

Yêu cầu: Node.js
Yêu cầu: MongoDB
Ưu tiên: Kubernetes

Mô tả công việc: xây dựng và vận hành dịch vụ backend cho hệ thống quy mô lớn.
`.trim();

describe('CV tailoring loop: confirm -> rewrite suggestion -> re-upload -> before/after', () => {
  it('only rewrites after confirmation, filters invented facts, and compares the edited CV', async () => {
    // Extraction falls back to LEXICAL (same as the P1 e2e test); CV_REWRITE calls are answered below.
    let rewriteResponse: unknown = null;
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockImplementation(async (kind: string) => {
      if (kind === 'CV_REWRITE' && rewriteResponse) {
        return { data: rewriteResponse, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };
      }
      throw new Error('simulated AI provider outage');
    });

    const authorization = await createCandidate();
    const jd = (await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_TEXT }).expect(201))
      .body.data;
    const cv1 = (
      await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: cvText('Node.js, MongoDB') }).expect(201)
    ).body.data;

    const k8sRequirement = jd.requirements.find((r: any) => /kubernetes/i.test(r.rawLabel));
    expect(k8sRequirement).toBeDefined();
    const reqId = k8sRequirement.id;

    const fit1 = (
      await request(app)
        .post('/api/v1/fit-assessments')
        .set('Authorization', authorization)
        .send({ candidateProfileId: cv1._id, jobProfileId: jd._id })
        .expect(201)
    ).body.data;
    expect(fit1.previousAssessmentId).toBeNull();
    const k8sAction = fit1.gapActions.find((a: any) => a.requirementId === reqId);
    expect(k8sAction).toMatchObject({ type: 'CONFIRM' });
    expect(k8sAction.estimatedGain).toBeGreaterThan(0);

    // 1. No rewrite before the user confirms they actually know Kubernetes.
    const blocked = await request(app)
      .post(`/api/v1/fit-assessments/${fit1._id}/rewrite-suggestions`)
      .set('Authorization', authorization)
      .send({ requirementId: reqId })
      .expect(409);
    expect(blocked.body.code ?? blocked.body.error?.code ?? JSON.stringify(blocked.body)).toContain('REWRITE_NEEDS_CONFIRMATION');

    // 2. Confirming changes the action, never the score.
    const confirmed = (
      await request(app)
        .post(`/api/v1/fit-assessments/${fit1._id}/confirmations`)
        .set('Authorization', authorization)
        .send({ requirementId: reqId, answer: 'HAVE' })
        .expect(200)
    ).body.data;
    expect(confirmed.score).toBe(fit1.score);
    expect(confirmed.gapActions.find((a: any) => a.requirementId === reqId).type).toBe('SURFACE');

    // 3. AI unavailable -> deterministic template with placeholders.
    const template = (
      await request(app)
        .post(`/api/v1/fit-assessments/${fit1._id}/rewrite-suggestions`)
        .set('Authorization', authorization)
        .send({ requirementId: reqId })
        .expect(200)
    ).body.data;
    expect(template.mode).toBe('TEMPLATE');
    expect(template.items[0].suggested).toContain('Kubernetes');
    expect(template.items[0].placeholders.length).toBeGreaterThan(0);

    // 4. AI answers: suggestions with an invented metric or an unbacked technology are dropped.
    rewriteResponse = {
      suggestions: [
        { suggested: 'Triển khai dịch vụ Node.js lên Kubernetes, giảm 40% thời gian deploy', rationale: 'số liệu bịa' },
        { suggested: 'Triển khai dịch vụ Node.js lên Kubernetes kèm cache Redis', rationale: 'kỹ năng bịa' },
        { suggested: 'Triển khai dịch vụ Node.js lên Kubernetes, giảm [X%] thời gian triển khai', rationale: 'hợp lệ' },
      ],
    };
    const ai = (
      await request(app)
        .post(`/api/v1/fit-assessments/${fit1._id}/rewrite-suggestions`)
        .set('Authorization', authorization)
        .send({ requirementId: reqId, sourceText: 'Phát triển và vận hành dịch vụ backend quy mô lớn' })
        .expect(200)
    ).body.data;
    expect(ai.mode).toBe('AI');
    expect(ai.rejectedCount).toBe(2);
    expect(ai.items).toHaveLength(1);
    expect(ai.items[0].placeholders).toEqual(['[X%]']);

    // 5. The user edits the CV and re-uploads it -> new assessment linked to the previous one.
    const cv2 = (
      await request(app)
        .post('/api/v1/intake/cv')
        .set('Authorization', authorization)
        .send({ text: cvText('Node.js, MongoDB, Kubernetes') })
        .expect(201)
    ).body.data;
    const fit2 = (
      await request(app)
        .post('/api/v1/fit-assessments')
        .set('Authorization', authorization)
        .send({ candidateProfileId: cv2._id, jobProfileId: jd._id })
        .expect(201)
    ).body.data;
    expect(fit2.previousAssessmentId).toBe(fit1._id);

    const comparison = (
      await request(app).get(`/api/v1/fit-assessments/${fit2._id}/compare`).set('Authorization', authorization).expect(200)
    ).body.data;
    expect(comparison.previousAssessmentId).toBe(fit1._id);
    expect(comparison.scoreDelta).toBeGreaterThan(0);
    expect(comparison.items.find((i: any) => i.requirementId === reqId).change).toBe('IMPROVED');
  });
});

describe('"Gợi ý sửa tất cả" qua HTTP (MATCH-2 bước 4): một lần gọi AI, tính / trả lượt hạn mức intake', () => {
  it('AI lỗi → 503 và trả lượt; AI trả lời → câu viết lại đúng câu gốc, tính một lượt', async () => {
    let batchResponse: unknown = null;
    const extract = vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockImplementation(async (kind: string) => {
      if (kind === 'CV_REWRITE' && batchResponse) {
        return { data: batchResponse, audit: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };
      }
      throw new Error('simulated AI provider outage');
    });
    const authorization = await createCandidate();
    const jd = (await request(app).post('/api/v1/intake/jd').set('Authorization', authorization).send({ text: JD_TEXT }).expect(201))
      .body.data;
    const cv = (
      await request(app).post('/api/v1/intake/cv').set('Authorization', authorization).send({ text: cvText('Node.js, MongoDB') }).expect(201)
    ).body.data;
    const fit = (
      await request(app)
        .post('/api/v1/fit-assessments')
        .set('Authorization', authorization)
        .send({ candidateProfileId: cv._id, jobProfileId: jd._id })
        .expect(201)
    ).body.data;
    const reqId = jd.requirements.find((r: any) => /kubernetes/i.test(r.rawLabel)).id;
    await request(app)
      .post(`/api/v1/fit-assessments/${fit._id}/confirmations`)
      .set('Authorization', authorization)
      .send({ requirementId: reqId, answer: 'HAVE' })
      .expect(200);

    // Bản nháp có một mục kinh nghiệm thật để AI viết lại.
    const original = 'Phát triển và vận hành dịch vụ backend bằng Node.js, tối ưu truy vấn';
    const view = (await request(app).get(`/api/v1/fit-assessments/${fit._id}/tailored-cv`).set('Authorization', authorization).expect(200))
      .body.data;
    const draft = {
      ...view.draft,
      experiences: [{ title: 'Backend Developer', subtitle: '', period: '2021 – 2024', technologies: [], bullets: [original] }],
    };
    await request(app).put(`/api/v1/fit-assessments/${fit._id}/tailored-cv`).set('Authorization', authorization).send(draft).expect(200);

    // MATCH-6: câu đề xuất chưa Giữ đi trọn vòng PUT → Mongo → GET và không được tính điểm; Giữ rồi mới tính.
    const suggestion = 'Triển khai dịch vụ lên Kubernetes';
    const waitingDraft = {
      ...draft,
      experiences: [{ ...draft.experiences[0], bullets: [original, suggestion] }],
      pending: [{ requirementId: reqId, actionType: 'SURFACE', text: suggestion }],
    };
    const cvUrl = `/api/v1/fit-assessments/${fit._id}/tailored-cv`;
    await request(app).put(cvUrl).set('Authorization', authorization).send(waitingDraft).expect(200);
    const waiting = (await request(app).get(cvUrl).set('Authorization', authorization).expect(200)).body.data;
    expect(waiting.draft.pending).toEqual(waitingDraft.pending);
    expect(waiting.projection.appliedRequirementIds).not.toContain(reqId);
    const kept = (
      await request(app).put(cvUrl).set('Authorization', authorization).send({ ...waitingDraft, pending: [] }).expect(200)
    ).body.data;
    expect(kept.projection.appliedRequirementIds).toContain(reqId);
    expect(kept.projection.score).toBeGreaterThan(waiting.projection.score);
    await request(app).put(cvUrl).set('Authorization', authorization).send(draft).expect(200);

    const used = async () => {
      await new Promise((r) => setTimeout(r, 50)); // lượt được chốt / trả khi response 'finish'
      return (await IntakeQuotaModel.findOne({}))?.used ?? 0;
    };
    const before = await used();
    const items = [{ requirementId: reqId, actionType: 'SURFACE' }];

    const down = await request(app)
      .post(`/api/v1/fit-assessments/${fit._id}/rewrite-suggestions/all`)
      .set('Authorization', authorization)
      .send({ items })
      .expect(503);
    expect(JSON.stringify(down.body)).toContain('AI_REWRITE_UNAVAILABLE');
    expect(await used()).toBe(before);

    batchResponse = {
      suggestions: [{ id: 'r1', basedOn: 0, suggested: 'Phát triển và vận hành dịch vụ backend Node.js trên Kubernetes, tối ưu truy vấn', rationale: 'nêu Kubernetes' }],
    };
    const calls = extract.mock.calls.length;
    const result = (
      await request(app)
        .post(`/api/v1/fit-assessments/${fit._id}/rewrite-suggestions/all`)
        .set('Authorization', authorization)
        .send({ items })
        .expect(200)
    ).body.data;
    expect(extract.mock.calls.length - calls).toBe(1);
    expect(result.summary).toMatchObject({ requested: 1, ai: 1, aiKeys: [`${reqId}:SURFACE`] });
    const insert = result.view.inserts.find((i: any) => i.requirementId === reqId && i.actionType === 'SURFACE');
    expect(insert).toMatchObject({ replaces: original, target: { kind: 'EXPERIENCE', index: 0 } });
    expect(insert.text).toContain('Kubernetes');
    expect(await used()).toBe(before + 1);
  });
});
