// Tác dụng: Kiểm thử trọn luồng tải JD + CV → báo cáo độ phù hợp.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'jdcv_e2e_access_secret_key_at_least_32_characters_1';
  process.env.JWT_REFRESH_SECRET = 'jdcv_e2e_refresh_secret_key_at_least_32_characters_2';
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
import { generateAuthTokens } from '../../src/utils/token';
import { MockAiProvider } from '../../src/services/ai/providers/MockAiProvider';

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
  ]);

  await SkillNode.insertMany([
    { code: 'NODEJS', name: { en: 'Node.js', vi: 'Node.js' }, kind: 'PLATFORM', aliases: ['node.js', 'nodejs', 'node'] },
    { code: 'MONGODB', name: { en: 'MongoDB', vi: 'MongoDB' }, kind: 'DATABASE', aliases: ['mongodb', 'mongo'] },
    { code: 'KUBERNETES', name: { en: 'Kubernetes', vi: 'Kubernetes' }, kind: 'TOOL', aliases: ['kubernetes', 'k8s'] },
  ]);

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
    enabledCvRules: ['CV-R01', 'CV-R02', 'CV-R03', 'CV-R04', 'CV-R05', 'CV-R06', 'CV-R07', 'CV-R08', 'CV-R09', 'CV-R10', 'CV-R11'],
    publishedAt: new Date(),
  });
});

const createCandidate = async () => {
  const user = await User.create({
    email: 'jdcv-e2e-candidate@example.com',
    passwordHash: 'not-used',
    fullName: 'JD CV E2E Candidate',
    role: 'CANDIDATE',
    status: 'ACTIVE',
    cvConsentAt: new Date(),
  });
  const { accessToken } = generateAuthTokens(user._id.toString(), user.role);
  return `Bearer ${accessToken}`;
};

// >=200 non-whitespace chars, >=2 recognizable section headings, no GitHub/portfolio
// link (so CV-R07 fires), and no Kubernetes mention (so that requirement is MISSING).
// F-05: Node.js / MongoDB phải xuất hiện trong mục kinh nghiệm thì mới "đạt"; chỉ liệt kê ở mục Kỹ năng
// thì tối đa WEAK_EVIDENCE (FIT-v2.3).
const CV_TEXT = `
Kinh nghiệm làm việc
Backend Developer tại Công ty ABC (2021-2024). Phát triển và vận hành dịch vụ backend
quy mô lớn, thiết kế API REST bằng Node.js, tối ưu hiệu năng truy vấn MongoDB.

Kỹ năng
Node.js, MongoDB

Học vấn
Đại học Bách Khoa, Kỹ thuật phần mềm, tốt nghiệp 2021.
`.trim();

// One requirement per line so each becomes its own breakdown row:
// Node.js (MUST, met), MongoDB (MUST, met), Kubernetes (NICE, missing -> learning plan gap).
const JD_TEXT = `
Vị trí: Backend Developer

Yêu cầu: Node.js
Yêu cầu: MongoDB
Ưu tiên: Kubernetes

Mô tả công việc: xây dựng và vận hành dịch vụ backend cho hệ thống quy mô lớn.
`.trim();

describe('P1 end-to-end: upload JD + CV -> fit report with score, breakdown, CV findings, learning plan', () => {
  it('walks the real HTTP API from JD/CV upload through to a readable fit report', async () => {
    // MockAiProvider.extractDocument normally returns `{}`, which the strict-but-all-optional
    // extraction schemas accept as "zero skills/requirements found" rather than rejecting -
    // so force the provider call to fail here, exercising the same LEXICAL fallback path a
    // real Gemini outage or malformed response would take (see tests/fit/fit-degraded.unit.test.ts).
    vi.spyOn(MockAiProvider.prototype, 'extractDocument').mockRejectedValue(
      new Error('simulated AI provider outage for the JD/CV e2e test')
    );

    const authorization = await createCandidate();

    const jdResponse = await request(app)
      .post('/api/v1/intake/jd')
      .set('Authorization', authorization)
      .send({ text: JD_TEXT })
      .expect(201);
    expect(jdResponse.body.data.extractionMode).toBe('LEXICAL');
    expect(jdResponse.body.data.requirements.length).toBeGreaterThanOrEqual(3);

    const cvResponse = await request(app)
      .post('/api/v1/intake/cv')
      .set('Authorization', authorization)
      .send({ text: CV_TEXT })
      .expect(201);
    expect(cvResponse.body.data.extractionMode).toBe('LEXICAL');

    const fitResponse = await request(app)
      .post('/api/v1/fit-assessments')
      .set('Authorization', authorization)
      .send({
        candidateProfileId: cvResponse.body.data._id,
        jobProfileId: jdResponse.body.data._id,
      })
      .expect(201);

    const report = fitResponse.body.data;

    // 1. Score: a number in [0, 100] with a recognizable band.
    expect(typeof report.score).toBe('number');
    expect(report.score).toBeGreaterThanOrEqual(0);
    expect(report.score).toBeLessThanOrEqual(100);
    expect(['STRONG', 'MODERATE', 'STRETCH', 'MISMATCH']).toContain(report.band);

    // 2. Danh sách đạt/thiếu: one breakdown row per JD requirement, each traceable.
    expect(report.breakdown.length).toBe(3);
    const statuses = report.breakdown.map((b: any) => b.status);
    expect(statuses.some((s: string) => s === 'MET' || s === 'PARTIAL')).toBe(true);
    expect(statuses.some((s: string) => s === 'MISSING' || s === 'WEAK_EVIDENCE' || s === 'PARTIAL')).toBe(true);
    for (const row of report.breakdown) {
      expect(typeof row.requirementId).toBe('string');
      expect(row.requirementId.length).toBeGreaterThan(0);
      expect(typeof row.reasonCode).toBe('string');
      expect(row.reasonCode.length).toBeGreaterThan(0);
    }

    // 3. Lỗi CV: at least the missing-portfolio-link finding (no GitHub/LinkedIn in the CV).
    expect(report.cvFindings.some((f: any) => f.ruleId === 'CV-R07')).toBe(true);
    for (const finding of report.cvFindings) {
      expect(finding.message.length).toBeGreaterThan(0);
      expect(finding.suggestion.length).toBeGreaterThan(0);
    }

    // 4. Lộ trình học: the missing Kubernetes requirement surfaces as a learning-plan gap.
    expect(report.learningPlan.length).toBeGreaterThan(0);
    expect(report.learningPlan[0]).toHaveProperty('skillId');
    expect(report.learningPlan[0]).toHaveProperty('priority');
    expect(report.learningPlan[0]).toHaveProperty('gapScore');

    // Both CV and JD fell back to LEXICAL extraction -> degraded banner must be flagged.
    expect(report.degradedInputs).toBe(true);

    // Report is retrievable again by ID (as the FE report page would fetch it).
    const getResponse = await request(app)
      .get(`/api/v1/fit-assessments/${report._id}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(getResponse.body.data.score).toBe(report.score);
  });
});
